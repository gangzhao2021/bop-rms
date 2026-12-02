import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import { expect, it, vi } from "vitest";
import {
  emptyBackupStatus,
  generateOffsiteKey,
  offsiteKeyFingerprint,
  readOffsiteKey,
  runBackupCycle,
  runBackupScript,
} from "../../../tooling/environment/pilot-ops-backup.mjs";
import { restoreHost } from "../../../tooling/environment/pilot-host-restore.mjs";
import { renderInstallationAcl } from "../../../tooling/environment/pilot-installation-issue.mjs";
import { withIsolatedDatabase } from "../test-support/isolated-database.mjs";

const { Client } = pg;
const root = path.resolve(import.meta.dirname, "../../..");
const container = (runId) => `bop-rms-test-${runId}-postgres-1`;
const hex = () => randomBytes(32).toString("hex");
const write = async (file, content, mode = 0o600) => {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await fs.writeFile(file, content, { mode });
  await fs.chmod(file, mode);
};
const connect = async (config, overrides = {}) => {
  const client = new Client({ ...config, ...overrides, ssl: false });
  await client.connect();
  return client;
};
// What the restore must bring back on the new server: the services' roles and their grants.
const grantsOf = async (client, roles) =>
  (
    await client.query(
      `SELECT grantee, table_schema, table_name, privilege_type FROM information_schema.role_table_grants
        WHERE grantee = ANY($1) ORDER BY 1, 2, 3, 4`,
      [roles],
    )
  ).rows.map((row) => Object.values(row).join(" "));

/**
 * WP-2423 DEC-PILOT-HOST-LOSS-RESTORE — the whole host is lost and rebuilt from the off-site copy.
 *
 * Old host (its own PostgreSQL server): a migrated database whose services' NOBYPASSRLS api and
 * worker roles hold the rendered pilot ACL, plus a NOLOGIN Store role they are members of; a
 * runtime directory shaped like v15's (installation files, a second Store in stores.json, password
 * files, TLS key, ops.json, a product photo, logs). The real scheduled backup cycle
 * (`runBackupCycle`, pilot-backup.sh through `docker exec`) dumps, checks the restore, archives the
 * runtime and writes the encrypted off-site copies. The Owner's copy of the off-site key is kept
 * outside. Then the old server, its runtime and its local backups are destroyed.
 *
 * New host (a second, empty PostgreSQL server with only its admin role): `restoreHost` refuses a
 * wrong key without writing anything, then rebuilds the runtime directory and the database, creates
 * the roles, and proves the services would start: both installations load as the services load
 * them, each api and worker role signs in with its restored password file and is NOBYPASSRLS, the
 * supervisor's start check passes, and the roles hold exactly the grants they held before.
 */
it("rebuilds a lost host from the off-site copy and the Owner's key alone", async () => {
  const scratch = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "bop-host-loss-")));
  try {
    await withIsolatedDatabase({ caseId: "newhost" }, async (newHost) => {
      const offsite = path.join(scratch, "offsite");
      const ownerKey = path.join(scratch, "owner-password-manager", "offsite-key");
      await fs.mkdir(offsite, { mode: 0o700 });
      const old = {};
      await withIsolatedDatabase({ caseId: "lost" }, async (lostHost) => {
        const database = lostHost.databaseName;
        old.adminRole = lostHost.clientConfig.user;
        const roles = {
          api: `${database}_api`.slice(0, 60),
          worker: `${database}_wrk`.slice(0, 60),
        };
        const storeRole = `${database}_store`.slice(0, 60);
        const admin = await connect(lostHost.clientConfig);
        const passwords = { api: hex(), worker: hex() };
        try {
          await admin.query(`CREATE ROLE "${storeRole}" NOLOGIN NOBYPASSRLS`);
          for (const service of ["api", "worker"]) {
            await admin.query(
              `CREATE ROLE "${roles[service]}" LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD '${passwords[service]}'`,
            );
            await admin.query(`GRANT "${storeRole}" TO "${roles[service]}"`);
          }
          await admin.query("BEGIN");
          await admin.query(await renderInstallationAcl(roles));
          await admin.query("COMMIT");
          old.grants = await grantsOf(admin, [roles.api, roles.worker]);
        } finally {
          await admin.end();
        }
        expect(old.grants.length).toBeGreaterThan(50);

        // The old host's runtime directory (TEST-ONLY values throughout).
        const runtime = path.join(scratch, "old-host", "pilot-runtime");
        await fs.mkdir(runtime, { recursive: true, mode: 0o700 });
        await fs.chmod(path.dirname(runtime), 0o700);
        const installation = JSON.stringify({
          schemaVersion: 1,
          environment: "InternalTest",
          database,
          // The services' fixed database address on a pilot host (compose publishes it unchanged).
          port: newHost.clientConfig.port,
          roles,
        });
        for (const directory of [runtime, path.join(runtime, "stores", "tea")]) {
          await write(path.join(directory, "installation.json"), installation);
          await write(path.join(directory, "api-password"), passwords.api);
          await write(path.join(directory, "worker-password"), passwords.worker);
        }
        await fs.chmod(path.join(runtime, "stores"), 0o700);
        await write(
          path.join(runtime, "stores.json"),
          '{"schemaVersion":1,"stores":["stores/tea"]}',
        );
        await write(path.join(runtime, "customer-tls-key.pem"), "TEST-ONLY KEY\n");
        await write(path.join(runtime, "migration-admin-password"), lostHost.clientConfig.password);
        await write(
          path.join(runtime, "ops.json"),
          JSON.stringify({ backup: { passwordFile: "migration-admin-password" } }),
        );
        await write(path.join(runtime, "api.log"), "a log line\n");
        const photo = Buffer.from("TEST photo");
        const photoName = createHash("sha256").update(photo).digest("hex") + ".webp";
        await write(path.join(runtime, "media", "product-images", photoName), photo, 0o644);
        await generateOffsiteKey(runtime, "offsite-backup-key");
        await write(ownerKey, await fs.readFile(path.join(runtime, "offsite-backup-key")));
        old.files = (await fs.readdir(runtime)).sort();

        // The real scheduled cycle; only the database client runs through `docker exec` here.
        const backups = path.join(scratch, "old-host", "pilot-runtime-backups");
        const script = (args) =>
          runBackupScript(
            args.flatMap((value, index) =>
              value === "--client"
                ? ["--container", container(lostHost.runId)]
                : args[index - 1] === "--client"
                  ? []
                  : args[index - 1] === "--port"
                    ? ["5432"]
                    : [value],
            ),
            { cwd: root },
          );
        const status = await runBackupCycle({
          now: Date.now(),
          runtimeDirectory: runtime,
          installation: { port: 5432, database },
          backup: {
            role: lostHost.clientConfig.user,
            passwordFile: "migration-admin-password",
            timeZone: "America/Toronto",
            localTime: "04:30",
            keep: 3,
            directory: backups,
            restoreCheck: true,
            offsite: { kind: "directory", path: offsite, keyFile: "offsite-backup-key", keep: 3 },
          },
          status: emptyBackupStatus(),
          script,
        });
        expect(status).toMatchObject({
          restoreCheck: { result: "Matched" },
          offsite: {
            result: "Copied",
            runtimeFiles: 11,
            keyFingerprint: offsiteKeyFingerprint(
              await readOffsiteKey(runtime, "offsite-backup-key"),
            ),
          },
        });
        old.dump = status.lastSuccessFile;
        // Nothing off-host is readable without the key: no plaintext secret in any copy.
        for (const name of await fs.readdir(offsite)) {
          const bytes = await fs.readFile(path.join(offsite, name));
          expect(name).toMatch(/\.enc$/u);
          expect(bytes.includes(Buffer.from(passwords.api))).toBe(false);
          expect(bytes.includes(Buffer.from("TEST-ONLY KEY"))).toBe(false);
        }
      });
      // The old server is gone (its compose project was removed); so are its files.
      await fs.rm(path.join(scratch, "old-host"), { recursive: true, force: true });

      // New host: an empty server. Its admin role gets the old admin role's name (ops.json
      // `backup.role`, which owns the dumped objects) and a new password (runbook).
      const newAdminPassword = hex();
      const newAdminPasswordFile = path.join(scratch, "new-admin-password");
      await write(newAdminPasswordFile, newAdminPassword);
      const bootstrap = await connect(newHost.clientConfig);
      try {
        await bootstrap.query(
          `CREATE ROLE "${old.adminRole}" SUPERUSER LOGIN PASSWORD '${newAdminPassword}'`,
        );
      } finally {
        await bootstrap.end();
      }
      const target = path.join(scratch, "new-host", "pilot-runtime");
      await fs.mkdir(path.dirname(target), { mode: 0o700 });
      const connection = {
        client: "docker",
        container: container(newHost.runId),
        port: 5432,
        user: old.adminRole,
        passwordFile: newAdminPasswordFile,
      };
      const lines = [];
      // A wrong key is refused before anything is written.
      const wrongKey = path.join(scratch, "wrong-key");
      await write(wrongKey, hex());
      await expect(
        restoreHost({ from: offsite, keyFile: wrongKey, target, connection, log: () => undefined }),
      ).rejects.toThrow("PILOT_OFFSITE_DECRYPT_FAILED");
      await expect(fs.lstat(target)).rejects.toThrow();
      expect(await fs.readdir(path.dirname(target))).toEqual([]);

      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("BOP_PILOT_ENVIRONMENT", undefined);
      let restored;
      try {
        restored = await restoreHost({
          from: offsite,
          keyFile: ownerKey,
          target,
          connection,
          log: (line) => lines.push(line),
        });
      } finally {
        vi.unstubAllEnvs();
      }
      expect(restored).toMatchObject({
        dump: old.dump,
        installations: 2,
        logins: 4,
        readiness: "InternalTest",
        photos: 1,
      });
      expect(restored.rolesCreated).toBeGreaterThanOrEqual(3);
      expect(lines.at(-1)).toMatch(
        /^PILOT_HOST_RESTORED \S+ installations=2 logins=4 start=InternalTest$/u,
      );
      expect(lines.join("\n")).not.toMatch(/[0-9a-f]{64}/u);
      // Every table's row count matched the backup's manifest on the new server.
      const completed = lines.find((line) => line.startsWith("PILOT_RESTORE_COMPLETED "));
      expect(Number(/ tables=([0-9]+) /u.exec(completed)?.[1])).toBeGreaterThan(300);
      expect(Number(/ rows=([0-9]+) /u.exec(completed)?.[1])).toBeGreaterThan(0);
      expect(completed).toMatch(/ media=1 /u);
      // Every runtime file is back except what a new host makes anew (logs), plus the photos.
      expect((await fs.readdir(target)).sort()).toEqual(
        old.files.filter((name) => name !== "api.log"),
      );
      expect((await fs.readdir(path.join(target, "media", "product-images"))).length).toBe(1);
      expect((await fs.stat(target)).mode & 0o777).toBe(0o700);
      // The restored admin password file now holds the new server's admin password.
      expect(await fs.readFile(path.join(target, "migration-admin-password"), "utf8")).toBe(
        newAdminPassword,
      );
      const check = await connect(newHost.clientConfig, {
        database: JSON.parse(await fs.readFile(path.join(target, "installation.json"), "utf8"))
          .database,
      });
      try {
        const { roles } = JSON.parse(
          await fs.readFile(path.join(target, "installation.json"), "utf8"),
        );
        expect(await grantsOf(check, [roles.api, roles.worker])).toEqual(old.grants);
      } finally {
        await check.end();
      }
      // A second restore into the same place is refused.
      await expect(
        restoreHost({ from: offsite, keyFile: ownerKey, target, connection, log: () => undefined }),
      ).rejects.toThrow("PILOT_RUNTIME_RESTORE_TARGET_EXISTS");
    });
  } finally {
    await fs.rm(scratch, { recursive: true, force: true });
  }
});
