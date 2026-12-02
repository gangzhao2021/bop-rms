import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  chooseCopy,
  installationDirectories,
  readKeyFile,
  rolesSql,
} from "./pilot-host-restore.mjs";

const parts = (dump) => [
  `${dump}.enc`,
  `${dump}.manifest.json.enc`,
  `${dump}.media.tar.enc`,
  `${dump}.runtime.tar.enc`,
];

describe("DEC-PILOT-HOST-LOSS-RESTORE choosing and preparing a restore", () => {
  it("picks the newest copy that has all four parts, or the named one", async () => {
    const from = await fs.mkdtemp(path.join(os.tmpdir(), "host-restore-"));
    const older = "bop_rms_pilot_v15-20261129T093000Z.dump";
    const newest = "bop_rms_pilot_v15-20261201T093000Z.dump";
    const partial = "bop_rms_pilot_v15-20261130T093000Z.dump";
    for (const name of [...parts(older), ...parts(newest), ...parts(partial).slice(0, 3)])
      await fs.writeFile(path.join(from, name), "x");
    // A copy made before runtime archives existed cannot rebuild a host.
    expect(await chooseCopy(from)).toBe(newest);
    expect(await chooseCopy(from, older)).toBe(older);
    await expect(chooseCopy(from, partial)).rejects.toThrow("PILOT_HOST_RESTORE_COPY_INCOMPLETE");
    await expect(chooseCopy(from, "../x.dump")).rejects.toThrow("PILOT_HOST_RESTORE_COPY_INVALID");
    for (const name of [...parts(older), ...parts(newest)]) await fs.rm(path.join(from, name));
    await expect(chooseCopy(from)).rejects.toThrow("PILOT_HOST_RESTORE_NO_COMPLETE_COPY");
    await fs.rm(from, { recursive: true });
  });

  it("creates only missing roles, never a superuser, and sets passwords as SCRAM verifiers", async () => {
    // TEST-ONLY password standing in for a restored password file.
    const password = "c".repeat(64);
    const { sql, created } = await rolesSql({
      roles: [
        { name: "bop_api", login: true, inherit: true, bypassrls: false, memberOf: ["bop_store"] },
        { name: "bop_store", login: false, inherit: false, bypassrls: false, memberOf: [] },
        { name: "already_here", login: false, memberOf: ["pg_read_all_data"] },
      ],
      existing: ["already_here", "postgres"],
      services: [
        { role: "bop_api", password },
        { role: "bop_worker", password },
      ],
      verifier: (value) => `SCRAM-SHA-256$4096:test$${value.length}:verifier`,
    });
    expect(created).toBe(3);
    expect(sql).toContain(
      'CREATE ROLE "bop_api" LOGIN INHERIT NOCREATEROLE NOCREATEDB NOBYPASSRLS NOSUPERUSER NOREPLICATION;',
    );
    expect(sql).toContain('CREATE ROLE "bop_store" NOLOGIN NOINHERIT');
    expect(sql).not.toContain('CREATE ROLE "already_here"');
    expect(sql).toContain('GRANT "bop_store" TO "bop_api";');
    expect(sql).toContain('GRANT "pg_read_all_data" TO "already_here";');
    expect(sql).toContain('CREATE ROLE "bop_worker" LOGIN NOSUPERUSER NOBYPASSRLS');
    expect(sql).toContain(
      `ALTER ROLE "bop_api" LOGIN PASSWORD 'SCRAM-SHA-256$4096:test$64:verifier';`,
    );
    expect(sql).not.toContain(password);
    expect(sql).not.toMatch(/\bSUPERUSER\b(?<!NOSUPERUSER)/u);
    expect(sql.startsWith("BEGIN;\n") && sql.endsWith("COMMIT;\n")).toBe(true);
    await expect(
      rolesSql({ roles: [{ name: 'x"; DROP' }], existing: [], services: [], verifier: String }),
    ).rejects.toThrow("PILOT_HOST_RESTORE_ROLE_INVALID");
  });

  it("reads the off-site key from the Owner's copy and the Store directories from stores.json", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "host-restore-"));
    await fs.writeFile(path.join(dir, "key"), "ab".repeat(32) + "\n");
    expect((await readKeyFile(path.join(dir, "key"))).length).toBe(32);
    await fs.writeFile(path.join(dir, "bad"), "not a key");
    await expect(readKeyFile(path.join(dir, "bad"))).rejects.toThrow("PILOT_OFFSITE_KEY_INVALID");
    await expect(readKeyFile(path.join(dir, "missing"))).rejects.toThrow(
      "PILOT_OFFSITE_KEY_INVALID",
    );
    expect(await installationDirectories(dir)).toEqual([dir]);
    await fs.writeFile(
      path.join(dir, "stores.json"),
      '{"schemaVersion":1,"stores":["stores/tea","stores/dessert"]}',
    );
    expect(await installationDirectories(dir)).toEqual([
      dir,
      path.join(dir, "stores/tea"),
      path.join(dir, "stores/dessert"),
    ]);
    await fs.writeFile(path.join(dir, "stores.json"), '{"schemaVersion":1,"stores":["../x"]}');
    await expect(installationDirectories(dir)).rejects.toThrow("PILOT_HOST_RESTORE_STORES_INVALID");
    await fs.rm(dir, { recursive: true });
  });
});
