// WP-2423 (DEC-PILOT-HOST-LOSS-RESTORE): rebuild a pilot host from the off-site copies after the
// whole host (machine, disk or account) is lost. Runbook: "Whole host lost".
//
//   pilot-host-restore.mjs fingerprint --key-file <off-site key file>
//   pilot-host-restore.mjs restore --from <folder with the off-site copies> --key-file <key file>
//     --target <new runtime directory> --port <port> --user <admin role> --password-file <file>
//     (--container <postgres container> | --client local) [--copy <database>-<UTC time>.dump]
//     [--service-port <port the services connect to>]
//   pilot-host-restore.mjs verify --target <runtime directory> [--service-port <port>]
//
// restore: picks the newest complete copy (dump, manifest, photo archive and runtime archive) or
// `--copy`, decrypts each one with the off-site key (a wrong key or a damaged copy writes
// nothing), rebuilds the runtime directory from its archive (every file checked against the
// archive's own SHA-256 list), creates the roles the dump's grants name, gives each installation's
// api and worker role the password its restored password file holds, restores the database into
// the installation's database name with every table's row count compared (pilot-backup.sh
// restore), puts the product photos back and then runs `verify`.
//
// verify: the restored runtime loads as the services load it (root and every Store directory),
// each api and worker role signs in with its restored password file and is NOBYPASSRLS, and the
// supervisor's start check passes. It does not start the services.
//
// Prints file names, counts and fixed codes only: never keys, passwords, verifiers or row data.
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import console from "node:console";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import process from "node:process";
import { pathToFileURL, URL } from "node:url";
import { decryptFile, offsiteKeyFingerprint } from "./pilot-ops-backup.mjs";
import { extractRuntimeArchive } from "./pilot-runtime-archive.mjs";

const pg = createRequire(new URL("../../packages/database/package.json", import.meta.url))("pg");
const IDENTIFIER = /^[a-z][a-z0-9_]{0,62}$/u;
const COPY = /^([a-z][a-z0-9_]{0,40})-([0-9]{8}T[0-9]{6}Z)\.dump$/u;
const PHOTO = /^[0-9a-f]{64}\.(?:jpg|webp)$/u;
const fail = (code) => {
  throw Error(code);
};
const quote = (name) =>
  IDENTIFIER.test(name) ? `"${name}"` : fail("PILOT_HOST_RESTORE_ROLE_INVALID");

/** The off-site key from the file the Owner kept away from the host (64 hex characters). */
export async function readKeyFile(file) {
  const stat = await fs.lstat(file).catch(() => null);
  if (!stat?.isFile() || stat.size > 1024) fail("PILOT_OFFSITE_KEY_INVALID");
  const hex = (await fs.readFile(file, "utf8")).trim();
  if (!/^[0-9a-f]{64}$/u.test(hex)) fail("PILOT_OFFSITE_KEY_INVALID");
  return Buffer.from(hex, "hex");
}

/**
 * The newest copy in `from` that has all four parts (dump, manifest, photo archive, runtime
 * archive), or the named one. Copies made before the runtime archive existed cannot rebuild a host.
 */
export async function chooseCopy(from, wanted) {
  const names = new Set(await fs.readdir(from));
  const parts = (dump) => [
    `${dump}.enc`,
    `${dump}.manifest.json.enc`,
    `${dump}.media.tar.enc`,
    `${dump}.runtime.tar.enc`,
  ];
  const complete = [...names]
    .map((name) => /^(.+\.dump)\.enc$/u.exec(name)?.[1])
    .filter((dump) => dump !== undefined && COPY.test(dump))
    .filter((dump) => parts(dump).every((part) => names.has(part)))
    .sort((a, b) => COPY.exec(b)[2].localeCompare(COPY.exec(a)[2]));
  if (wanted !== undefined) {
    if (!COPY.test(wanted)) fail("PILOT_HOST_RESTORE_COPY_INVALID");
    if (!complete.includes(wanted)) fail("PILOT_HOST_RESTORE_COPY_INCOMPLETE");
    return wanted;
  }
  return complete[0] ?? fail("PILOT_HOST_RESTORE_NO_COMPLETE_COPY");
}

function child(command, args, { input, cwd } = {}) {
  return new Promise((resolve) => {
    const proc = spawn(command, args, {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env: { PATH: process.env.PATH, LANG: "C.UTF-8" },
    });
    let out = "",
      err = "";
    proc.stdout.on("data", (chunk) => (out = (out + chunk).slice(-65_536)));
    proc.stderr.on("data", (chunk) => (err = (err + chunk).slice(-8_192)));
    proc.on("error", () => resolve({ code: -1, out, err }));
    proc.on("close", (code) => resolve({ code, out, err }));
    proc.stdin.on("error", () => undefined);
    proc.stdin.end(input ?? "");
  });
}

/** psql as the admin role through the same path pilot-backup.sh uses (password on stdin only). */
export function createPsql({ client, container, port, user, passwordFile }) {
  return async (database, sql) => {
    const password = (await fs.readFile(passwordFile, "utf8")).replace(/[\r\n]/gu, "");
    const script =
      'IFS= read -r p; export PGPASSWORD="$p"; exec psql -h 127.0.0.1 -p "$1" -U "$2" -d "$3" -v ON_ERROR_STOP=1 -qAtX';
    const args = ["-c", script, "sh", String(port), user, database];
    const result =
      client === "local"
        ? await child("sh", args, { input: `${password}\n${sql}` })
        : await child("docker", ["exec", "-i", container, "sh", ...args], {
            input: `${password}\n${sql}`,
          });
    if (result.code !== 0) fail("PILOT_HOST_RESTORE_DATABASE_UNAVAILABLE");
    return result.out;
  };
}

/** The installation directories of a runtime: the root, then each Store in stores.json. */
export async function installationDirectories(runtime) {
  let stores = [];
  const text = await fs.readFile(path.join(runtime, "stores.json"), "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (text !== null) stores = JSON.parse(text).stores ?? [];
  if (!Array.isArray(stores) || stores.some((s) => !/^stores\/[a-z0-9][a-z0-9-]{0,62}$/u.test(s)))
    fail("PILOT_HOST_RESTORE_STORES_INVALID");
  return [runtime, ...stores.map((store) => path.join(runtime, store))];
}
async function readInstallation(directory) {
  const value = JSON.parse(await fs.readFile(path.join(directory, "installation.json"), "utf8"));
  if (
    !IDENTIFIER.test(value?.database ?? "") ||
    !IDENTIFIER.test(value?.roles?.api ?? "") ||
    !IDENTIFIER.test(value?.roles?.worker ?? "") ||
    !Number.isSafeInteger(value.port)
  )
    fail("PILOT_HOST_RESTORE_INSTALLATION_INVALID");
  return value;
}
async function readPassword(file) {
  const value = (await fs.readFile(file, "utf8").catch(() => "")).trim();
  if (!/^[0-9a-f]{64}$/u.test(value)) fail("PILOT_HOST_RESTORE_PASSWORD_FILE_INVALID");
  return value;
}

/**
 * The SQL that creates the roles of the backup's cluster missing here (attributes and memberships
 * as recorded; never superuser) and sets each installation service role's password from its
 * restored password file, as a SCRAM verifier (the server never receives the password).
 */
export async function rolesSql({ roles, existing, services, verifier }) {
  const lines = ["BEGIN;"];
  const known = new Set(existing);
  let created = 0;
  for (const role of roles) {
    if (!IDENTIFIER.test(role?.name ?? "")) fail("PILOT_HOST_RESTORE_ROLE_INVALID");
    if (known.has(role.name)) continue;
    lines.push(
      `CREATE ROLE ${quote(role.name)} ${[
        role.login ? "LOGIN" : "NOLOGIN",
        role.inherit === false ? "NOINHERIT" : "INHERIT",
        role.createrole ? "CREATEROLE" : "NOCREATEROLE",
        role.createdb ? "CREATEDB" : "NOCREATEDB",
        role.bypassrls ? "BYPASSRLS" : "NOBYPASSRLS",
        "NOSUPERUSER NOREPLICATION",
      ].join(" ")};`,
    );
    known.add(role.name);
    created += 1;
  }
  for (const role of roles)
    for (const group of role.memberOf ?? []) {
      if (!IDENTIFIER.test(group)) fail("PILOT_HOST_RESTORE_ROLE_INVALID");
      if (known.has(group) || group.startsWith("pg_"))
        lines.push(`GRANT ${quote(group)} TO ${quote(role.name)};`);
    }
  for (const { role, password } of services) {
    // A service role must exist and log in: recorded roles cover it, otherwise it is created here.
    if (!known.has(role)) {
      lines.push(
        `CREATE ROLE ${quote(role)} LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;`,
      );
      known.add(role);
      created += 1;
    }
    lines.push(`ALTER ROLE ${quote(role)} LOGIN PASSWORD '${verifier(password)}';`);
  }
  lines.push("COMMIT;");
  return { sql: lines.join("\n") + "\n", created };
}

/** `backup.passwordFile` of the restored ops.json (a file name in the runtime), or null. */
async function adminPasswordFileOf(runtime) {
  const text = await fs.readFile(path.join(runtime, "ops.json"), "utf8").catch(() => null);
  if (text === null) return null;
  const name = JSON.parse(text)?.backup?.passwordFile;
  if (name === undefined) return null;
  if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/u.test(name))
    fail("PILOT_HOST_RESTORE_OPS_INVALID");
  return name;
}

/** Checks a restored runtime would start: loads, logs in, start check. Returns counts. */
export async function verifyRestoredRuntime({ target, servicePort, Client = pg.Client }) {
  const absolute = await fs.realpath(target);
  const { loadPilotInstallation } = await import("./pilot-installation.mjs");
  const { checkPilotStartReadiness } = await import("./pilot-supervisor.mjs");
  const directories = await installationDirectories(absolute);
  let logins = 0;
  for (const directory of directories) {
    await loadPilotInstallation(directory).catch(() =>
      fail("PILOT_HOST_RESTORE_INSTALLATION_NOT_LOADING"),
    );
    const installation = await readInstallation(directory);
    for (const service of ["api", "worker"]) {
      const client = new Client({
        host: "127.0.0.1",
        port: servicePort ?? installation.port,
        database: installation.database,
        user: installation.roles[service],
        password: await readPassword(path.join(directory, `${service}-password`)),
        ssl: false,
      });
      try {
        await client.connect();
        const { rows } = await client.query(
          "SELECT current_database() AS database, r.rolbypassrls AS bypass, r.rolsuper AS super FROM pg_roles r WHERE r.rolname = current_user",
        );
        if (rows[0]?.database !== installation.database || rows[0].bypass || rows[0].super)
          fail("PILOT_HOST_RESTORE_ROLE_NOT_RESTRICTED");
        logins += 1;
      } catch (error) {
        throw /^PILOT_/u.test(error?.message ?? "")
          ? error
          : Error("PILOT_HOST_RESTORE_LOGIN_FAILED");
      } finally {
        await client.end().catch(() => undefined);
      }
    }
  }
  const problems = [];
  const readiness = await checkPilotStartReadiness({
    runtimeDirectory: absolute,
    absoluteDirectory: absolute,
    report: (line) => problems.push(line),
  }).catch(() => null);
  if (readiness === null) {
    for (const line of problems) console.error(line);
    fail("PILOT_HOST_RESTORE_NOT_READY");
  }
  return { installations: directories.length, logins, readiness };
}

async function extractPhotos(archive, target) {
  const listed = await child("tar", ["-tf", archive]);
  if (listed.code !== 0) fail("PILOT_HOST_RESTORE_MEDIA_INVALID");
  const names = listed.out.split("\n").filter(Boolean);
  if (names.some((name) => !PHOTO.test(name))) fail("PILOT_HOST_RESTORE_MEDIA_INVALID");
  const directory = path.join(target, "media", "product-images");
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  if (names.length > 0 && (await child("tar", ["-xf", archive, "-C", directory])).code !== 0)
    fail("PILOT_HOST_RESTORE_MEDIA_INVALID");
  for (const name of names) {
    const bytes = await fs.readFile(path.join(directory, name));
    if (createHash("sha256").update(bytes).digest("hex") !== name.replace(/\.[a-z]+$/u, ""))
      fail("PILOT_HOST_RESTORE_MEDIA_INVALID");
  }
  return names.length;
}

/** Runs pilot-backup.sh restore; resolves with its result line. */
async function restoreDatabase({ dump, into, connection }) {
  const script = path.resolve(import.meta.dirname, "pilot-backup.sh");
  const args = [
    script,
    "restore",
    ...(connection.client === "local"
      ? ["--client", "local"]
      : ["--container", connection.container]),
    "--port",
    String(connection.port),
    "--database",
    into,
    "--user",
    connection.user,
    "--password-file",
    connection.passwordFile,
    "--dir",
    path.dirname(dump),
    "--backup",
    dump,
    "--into",
    into,
  ];
  const result = await child("bash", args);
  const line = result.out.trim().split("\n").at(-1) ?? "";
  if (result.code !== 0 || !line.startsWith("PILOT_RESTORE_COMPLETED ")) {
    const reason = /PILOT_BACKUP_UNAVAILABLE: ([a-z ]{1,40})/u.exec(result.err)?.[1];
    const differs = /PILOT_RESTORE_DIFFERS table=([a-z_.0-9]{1,130})/u.exec(result.err)?.[1];
    console.error(
      `PILOT_HOST_RESTORE_DATABASE_FAILED${reason ? ` reason=${reason.replaceAll(" ", "-")}` : ""}${differs ? ` table=${differs}` : ""}`,
    );
    fail("PILOT_HOST_RESTORE_DATABASE_FAILED");
  }
  return line;
}

export async function restoreHost({
  from,
  keyFile,
  target,
  copy,
  connection,
  servicePort,
  log = (line) => console.log(line),
}) {
  const { scramVerifier } = await import("./pilot-installation-issue.mjs");
  const key = await readKeyFile(keyFile);
  const absoluteTarget = path.resolve(target);
  if (await fs.lstat(absoluteTarget).catch(() => null)) fail("PILOT_RUNTIME_RESTORE_TARGET_EXISTS");
  const dump = await chooseCopy(from, copy);
  log(`PILOT_HOST_RESTORE_COPY ${dump} key=${offsiteKeyFingerprint(key)}`);
  const work = `${absoluteTarget}.restore-work-${process.pid}`;
  await fs.mkdir(work, { mode: 0o700 });
  try {
    for (const name of [dump, `${dump}.manifest.json`, `${dump}.media.tar`, `${dump}.runtime.tar`])
      await decryptFile(path.join(from, `${name}.enc`), path.join(work, name), key, name);
    const manifest = JSON.parse(
      await fs.readFile(path.join(work, `${dump}.manifest.json`), "utf8"),
    );
    if (!Array.isArray(manifest.roles)) fail("PILOT_HOST_RESTORE_MANIFEST_WITHOUT_ROLES");
    // The dump's objects are owned by the role that made it; the new server's admin role must be it.
    if (manifest.backupUser !== connection.user) fail("PILOT_HOST_RESTORE_ADMIN_ROLE_DIFFERS");
    const runtime = await extractRuntimeArchive({
      archive: path.join(work, `${dump}.runtime.tar`),
      target: absoluteTarget,
    });
    log(`PILOT_HOST_RESTORE_RUNTIME files=${runtime.files} directories=${runtime.directories}`);
    // The new server's admin password replaces the lost one in the file the backups use.
    const adminFile = await adminPasswordFileOf(absoluteTarget);
    if (adminFile !== null)
      await fs.writeFile(
        path.join(absoluteTarget, adminFile),
        await fs.readFile(connection.passwordFile),
        {
          mode: 0o600,
        },
      );
    const directories = await installationDirectories(absoluteTarget);
    const installations = await Promise.all(directories.map(readInstallation));
    const database = installations[0].database;
    if (installations.some((item) => item.database !== database) || manifest.database !== database)
      fail("PILOT_HOST_RESTORE_DATABASE_NAME_DIFFERS");
    const services = [];
    const seen = new Map();
    for (const [index, directory] of directories.entries())
      for (const service of ["api", "worker"]) {
        const role = installations[index].roles[service];
        const password = await readPassword(path.join(directory, `${service}-password`));
        // Stores sharing a role must hold the same password file.
        if (seen.has(role) && seen.get(role) !== password)
          fail("PILOT_HOST_RESTORE_PASSWORD_FILES_DIFFER");
        if (!seen.has(role)) services.push({ role, password });
        seen.set(role, password);
      }
    const psql = createPsql(connection);
    const existing = (await psql("postgres", "SELECT rolname FROM pg_roles;\n"))
      .split("\n")
      .filter(Boolean);
    const { sql, created } = await rolesSql({
      roles: manifest.roles,
      existing,
      services,
      verifier: scramVerifier,
    });
    await psql("postgres", sql);
    log(`PILOT_HOST_RESTORE_ROLES created=${created} recorded=${manifest.roles.length}`);
    log(await restoreDatabase({ dump: path.join(work, dump), into: database, connection }));
    const photos = await extractPhotos(path.join(work, `${dump}.media.tar`), absoluteTarget);
    log(`PILOT_HOST_RESTORE_PHOTOS files=${photos}`);
    const verified = await verifyRestoredRuntime({ target: absoluteTarget, servicePort });
    log(
      `PILOT_HOST_RESTORED ${dump} installations=${verified.installations} logins=${verified.logins} start=${verified.readiness}`,
    );
    return { dump, runtime, rolesCreated: created, photos, ...verified };
  } finally {
    await fs.rm(work, { recursive: true, force: true });
  }
}

function options(argv, allowed) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!allowed.includes(argv[i]) || argv[i + 1] === undefined || argv[i] in out)
      fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");
    out[argv[i]] = argv[i + 1];
  }
  return out;
}
const port = (value) =>
  /^[1-9][0-9]{0,4}$/u.test(value ?? "")
    ? Number(value)
    : fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...rest] = process.argv.slice(2);
  try {
    if (command === "fingerprint") {
      const o = options(rest, ["--key-file"]);
      console.log(
        `PILOT_OFFSITE_KEY_FINGERPRINT ${offsiteKeyFingerprint(await readKeyFile(o["--key-file"]))}`,
      );
    } else if (command === "verify") {
      const o = options(rest, ["--target", "--service-port"]);
      const verified = await verifyRestoredRuntime({
        target: o["--target"] ?? fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID"),
        servicePort: o["--service-port"] === undefined ? undefined : port(o["--service-port"]),
      });
      console.log(
        `PILOT_HOST_RESTORE_VERIFIED installations=${verified.installations} logins=${verified.logins} start=${verified.readiness}`,
      );
    } else if (command === "restore") {
      const o = options(rest, [
        "--from",
        "--key-file",
        "--target",
        "--port",
        "--user",
        "--password-file",
        "--container",
        "--client",
        "--copy",
        "--service-port",
      ]);
      for (const required of ["--from", "--key-file", "--target", "--user", "--password-file"])
        if (o[required] === undefined) fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");
      if ((o["--client"] === "local") === (o["--container"] !== undefined))
        fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");
      if (!IDENTIFIER.test(o["--user"])) fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");
      await restoreHost({
        from: o["--from"],
        keyFile: o["--key-file"],
        target: o["--target"],
        copy: o["--copy"],
        servicePort: o["--service-port"] === undefined ? undefined : port(o["--service-port"]),
        connection: {
          client: o["--client"] === "local" ? "local" : "docker",
          container: o["--container"],
          port: port(o["--port"]),
          user: o["--user"],
          passwordFile: o["--password-file"],
        },
      });
    } else fail("PILOT_HOST_RESTORE_ARGUMENT_INVALID");
  } catch (error) {
    console.error(
      /^PILOT_[A-Z_]+$/u.test(error?.message ?? "")
        ? error.message
        : "PILOT_HOST_RESTORE_UNAVAILABLE",
    );
    process.exitCode = 1;
  }
}
