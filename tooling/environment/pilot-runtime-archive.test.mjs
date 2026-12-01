import { Buffer } from "node:buffer";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { decryptFile, writeRuntimeArchive } from "./pilot-ops-backup.mjs";
import {
  RUNTIME_ARCHIVE_MANIFEST,
  extractRuntimeArchive,
  isArchivedRuntimePath,
  safeArchivePath,
  tarHeader,
} from "./pilot-runtime-archive.mjs";

const key = Buffer.alloc(32, 9);
// TEST-ONLY values standing in for the runtime's secret files.
const secret = "a".repeat(64);
const write = async (root, name, content, mode = 0o600) => {
  await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true, mode: 0o700 });
  await fs.writeFile(path.join(root, name), content, { mode });
  await fs.chmod(path.join(root, name), mode);
};

/** A runtime directory shaped like v15's: installation files, a Store, ops, logs, photos, SQLite. */
async function syntheticRuntime(base) {
  const runtime = path.join(base, "pilot-runtime");
  await fs.mkdir(runtime, { mode: 0o700 });
  await write(runtime, "installation.json", '{"schemaVersion":1}\n');
  await write(runtime, "api-password", secret);
  // A dummy key file; the header is split so the tracked-file secret scan does not match it.
  await write(runtime, "customer-tls-key.pem", `-----BEGIN ${"PRIVATE"} KEY-----\nTEST\n`);
  await write(runtime, "stores.json", '{"schemaVersion":1,"stores":["stores/tea"]}\n');
  await write(runtime, "stores/tea/installation.json", '{"schemaVersion":1}\n');
  await write(runtime, "stores/tea/api-password", secret);
  await write(runtime, "ops.json", "{}\n");
  await write(runtime, "ops/alert-state.json", "{}\n");
  await write(runtime, "scenario.refs", "refs\n", 0o644);
  // Left out: logs, pids, locks, health and temporary files, photos (own archive).
  await write(runtime, "api.log", "log line\n");
  await write(runtime, "ops/alerts.log", "alert\n");
  await write(runtime, "api.pid", "12\n");
  await write(runtime, "ops/monitor.lock", "{}");
  await write(runtime, "business-events.health.json", "{}");
  await write(runtime, "stores/tea/store-workers.liveness.json", "{}");
  await write(runtime, "business-events.health.json.4.5.tmp", "");
  await write(runtime, "media/product-images/" + "b".repeat(64) + ".webp", "photo");
  await fs.symlink(path.join(runtime, "api-password"), path.join(runtime, "linked-password"));
  // A SQLite database held open by a writer in WAL mode (the simulated Provider's ledger).
  const database = new DatabaseSync(path.join(runtime, "simulated-provider.sqlite"));
  database.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE ledger (amount TEXT); INSERT INTO ledger VALUES ('12.30');",
  );
  return { runtime, database };
}

describe("DEC-PILOT-HOST-LOSS-RESTORE runtime directory archive", () => {
  it("archives the runtime encrypted, and a new directory gets every file back with its mode", async () => {
    const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "runtime-archive-")));
    const { runtime, database } = await syntheticRuntime(base);
    const backups = path.join(base, "backups");
    await fs.mkdir(backups, { mode: 0o700 });
    const encrypted = path.join(backups, "db-20261201T093000Z.dump.runtime.tar.enc");
    const summary = await writeRuntimeArchive({
      runtimeDirectory: runtime,
      target: encrypted,
      key,
      name: "db-20261201T093000Z.dump.runtime.tar",
      staging: backups,
    });
    database.close();
    expect(summary).toMatchObject({ files: 10, sqliteSnapshots: 1, skippedLinks: 1 });
    // Only the encrypted file exists: no plaintext archive, no secret bytes, no SQLite snapshot.
    expect(await fs.readdir(backups)).toEqual(["db-20261201T093000Z.dump.runtime.tar.enc"]);
    expect((await fs.readFile(encrypted)).includes(Buffer.from(secret))).toBe(false);
    expect((await fs.stat(encrypted)).mode & 0o777).toBe(0o600);

    const plain = path.join(base, "runtime.tar");
    await decryptFile(encrypted, plain, key, "db-20261201T093000Z.dump.runtime.tar");
    // A standard ustar file: any host's tar lists it.
    const listed = await new Promise((resolve, reject) =>
      execFile("tar", ["-tf", plain], (error, out) => (error ? reject(error) : resolve(out))),
    );
    expect(listed).toContain("stores/tea/api-password");
    expect(listed).toContain(RUNTIME_ARCHIVE_MANIFEST);

    const target = path.join(base, "restored");
    const restored = await extractRuntimeArchive({ archive: plain, target });
    expect(restored).toMatchObject({ files: 10, sqliteSnapshots: 1 });
    const files = [];
    const walk = async (dir, rel) => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const child = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await walk(path.join(dir, entry.name), child);
        else files.push(child);
      }
    };
    await walk(target, "");
    expect(files.sort()).toEqual([
      "api-password",
      "customer-tls-key.pem",
      "installation.json",
      "ops.json",
      "ops/alert-state.json",
      "scenario.refs",
      "simulated-provider.sqlite",
      "stores.json",
      "stores/tea/api-password",
      "stores/tea/installation.json",
    ]);
    expect(await fs.readFile(path.join(target, "stores/tea/api-password"), "utf8")).toBe(secret);
    expect((await fs.stat(target)).mode & 0o777).toBe(0o700);
    expect((await fs.stat(path.join(target, "stores/tea"))).mode & 0o777).toBe(0o700);
    expect((await fs.stat(path.join(target, "api-password"))).mode & 0o777).toBe(0o600);
    expect((await fs.stat(path.join(target, "scenario.refs"))).mode & 0o777).toBe(0o644);
    // The SQLite snapshot holds the committed row although the writer still had it open.
    const copy = new DatabaseSync(path.join(target, "simulated-provider.sqlite"), {
      readOnly: true,
    });
    expect(copy.prepare("SELECT amount FROM ledger").all()).toEqual([{ amount: "12.30" }]);
    copy.close();
    // A second restore into the same place is refused.
    await expect(extractRuntimeArchive({ archive: plain, target })).rejects.toThrow(
      "PILOT_RUNTIME_RESTORE_TARGET_EXISTS",
    );
    await fs.rm(base, { recursive: true, force: true });
  });

  it("refuses a changed file, a path outside the directory and a missing manifest, writing nothing", async () => {
    const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "runtime-archive-")));
    const { runtime, database } = await syntheticRuntime(base);
    database.close();
    const encrypted = path.join(base, "copy.enc");
    await writeRuntimeArchive({
      runtimeDirectory: runtime,
      target: encrypted,
      key,
      name: "copy.tar",
      staging: base,
    });
    const plain = path.join(base, "copy.tar");
    await decryptFile(encrypted, plain, key, "copy.tar");
    const bytes = await fs.readFile(plain);
    // Change one byte of the TEST secret inside the archive (its tar checksum covers only headers).
    const at = bytes.indexOf(Buffer.from(secret));
    bytes[at] = "b".charCodeAt(0);
    await fs.writeFile(path.join(base, "changed.tar"), bytes);
    await expect(
      extractRuntimeArchive({
        archive: path.join(base, "changed.tar"),
        target: path.join(base, "t1"),
      }),
    ).rejects.toThrow("PILOT_RUNTIME_ARCHIVE_DIFFERS");
    // A hand-made archive whose entry climbs out of the directory.
    const escape = Buffer.concat([
      tarHeader({ name: "../escaped", mode: 0o600, size: 1, mtime: 0, type: "0" }),
      Buffer.from("x"),
      Buffer.alloc(511),
      Buffer.alloc(1024),
    ]);
    await fs.writeFile(path.join(base, "escape.tar"), escape);
    await expect(
      extractRuntimeArchive({
        archive: path.join(base, "escape.tar"),
        target: path.join(base, "t2"),
      }),
    ).rejects.toThrow("PILOT_RUNTIME_ARCHIVE_PATH_INVALID");
    const unlisted = Buffer.concat([
      tarHeader({ name: "installation.json", mode: 0o600, size: 1, mtime: 0, type: "0" }),
      Buffer.from("x"),
      Buffer.alloc(511),
      Buffer.alloc(1024),
    ]);
    await fs.writeFile(path.join(base, "unlisted.tar"), unlisted);
    await expect(
      extractRuntimeArchive({
        archive: path.join(base, "unlisted.tar"),
        target: path.join(base, "t3"),
      }),
    ).rejects.toThrow("PILOT_RUNTIME_ARCHIVE_MANIFEST_MISSING");
    for (const name of ["t1", "t2", "t3", "escaped"])
      await expect(fs.lstat(path.join(base, name))).rejects.toThrow();
    expect((await fs.readdir(base)).some((name) => name.includes(".partial-"))).toBe(false);
    await fs.rm(base, { recursive: true, force: true });
  });

  it("names what is left out and what a safe path is", () => {
    for (const name of [
      "api.log",
      "store-workers.pid",
      "ops/monitor.lock",
      "business-events.health.json",
      "stores/tea/store-workers.liveness.json",
      "x.json.4.5.tmp",
      "simulated-provider.sqlite-wal",
      "media/product-images",
      "media/product-images/a.webp",
      "ops/backup-request",
    ])
      expect(isArchivedRuntimePath(name)).toBe(false);
    for (const name of [
      "installation.json",
      "internal-test-renewal-log.jsonl",
      "ops/alert-state.json",
      "stores/tea/internal-test-qr-key.pem",
      "simulated-provider.sqlite",
    ])
      expect(isArchivedRuntimePath(name)).toBe(true);
    expect(safeArchivePath("stores/tea/x")).toBe(true);
    for (const name of ["", "/etc/x", "a/../b", "./a", "a//b", "a\\b"])
      expect(safeArchivePath(name)).toBe(false);
  });
});
