import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "vitest";
import {
  MerchantDataError,
  describeMerchantDataFailure,
  merchantExportRoleName,
  merchantRecordsRetainedUntil,
  merchantRetireGrants,
  merchantRetireRoleName,
  parseMerchantDataArguments,
  readMerchantOfStoreDirectory,
  runMerchantDataCommand,
} from "./pilot-merchant-data.mjs";

const common = [
  "--store",
  "stores/tea",
  "--database",
  "bop_rms_pilot_v15",
  "--migration-env",
  "migrate.env",
  "--operator",
  "TEST Operator",
  "--reason",
  "merchant asked",
];
const refusal = (reason) => (error) => {
  assert.ok(error instanceof MerchantDataError);
  assert.equal(error.kind, "Refused");
  assert.equal(error.reason, reason);
  assert.match(error.message, /\p{Script=Han}/u);
  return true;
};

describe("pilot-merchant-data arguments (DEC-MERCHANT-DATA-EXPORT-RETIRE)", () => {
  it("reads an export and a dry-run or applied retirement", () => {
    assert.equal(
      parseMerchantDataArguments(["export", "/runtime", ...common, "--out", "/exports"]).out,
      "/exports",
    );
    const dry = parseMerchantDataArguments([
      "retire",
      "/runtime",
      ...common,
      "--export-manifest",
      "m.json",
    ]);
    assert.equal(dry.apply, false);
    const applied = parseMerchantDataArguments([
      "retire",
      "/runtime",
      ...common,
      "--export-manifest",
      "m.json",
      "--apply",
      "--confirm",
      "TEST_TEA",
    ]);
    assert.equal(applied.apply, true);
    assert.equal(applied.confirm, "TEST_TEA");
  });
  it("refuses in plain words what is missing", () => {
    assert.throws(
      () => parseMerchantDataArguments(["export", "/runtime", ...common]),
      refusal("arguments-invalid"),
    );
    assert.throws(
      () => parseMerchantDataArguments(["retire", "/runtime", ...common]),
      refusal("export-missing"),
    );
    assert.throws(
      () =>
        parseMerchantDataArguments([
          "retire",
          "/runtime",
          ...common,
          "--export-manifest",
          "m.json",
          "--apply",
        ]),
      refusal("confirm-missing"),
    );
    assert.throws(
      () =>
        parseMerchantDataArguments([
          "retire",
          "/runtime",
          ...common,
          "--export-manifest",
          "m.json",
          "--confirm",
          "TEST_TEA",
        ]),
      refusal("arguments-invalid"),
    );
    assert.throws(
      () => parseMerchantDataArguments(["delete", "/runtime", ...common]),
      refusal("arguments-invalid"),
    );
    const other = [...common];
    other[1] = "../elsewhere";
    assert.throws(
      () => parseMerchantDataArguments(["export", "/runtime", ...other, "--out", "/x"]),
      refusal("arguments-invalid"),
    );
  });
  it("keeps records to 31 December of the seventh year after leaving", () => {
    assert.equal(merchantRecordsRetainedUntil("2026-12-10T15:00:00.000Z"), "2033-12-31");
    assert.equal(merchantRecordsRetainedUntil("2027-01-01T05:00:00.000Z"), "2034-12-31");
  });
  it("names each command's own role after the database", () => {
    assert.equal(merchantExportRoleName("bop_rms_pilot_v15"), "bop_rms_pilot_v15_merchant_export");
    assert.equal(merchantRetireRoleName("bop_rms_pilot_v15"), "bop_rms_pilot_v15_merchant_retire");
    assert.throws(() => merchantRetireRoleName('x"; DROP ROLE y; --'));
  });
  it("grants the retire role no delete on any history, only on the member contact data", () => {
    const deletes = merchantRetireGrants
      .filter(([, privileges]) => privileges.split(",").includes("DELETE"))
      .map(([table]) => table);
    assert.deepEqual(deletes, [
      "rms_loyalty.loyalty_member_contact",
      "rms_loyalty.loyalty_member_session",
      "rms_loyalty.loyalty_phone_challenge",
    ]);
    for (const [table, privileges] of merchantRetireGrants)
      if (/^(rms_payment|rms_ordering\.order_|platform_audit\.audit_record)/u.test(table))
        assert.ok(!/UPDATE|DELETE/u.test(privileges), table);
  });
});

describe("pilot-merchant-data merchant of a store directory", () => {
  let root;
  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });
  const ref = (n) => "0193d0a0-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  async function runtime() {
    root = await mkdtemp(path.join(tmpdir(), "merchant-data-"));
    await writeFile(path.join(root, "installation.json"), JSON.stringify({ database: "db" }));
    const profile = (tenant, brand, store) =>
      JSON.stringify({
        binding: {
          tenantReference: ref(tenant),
          brandReference: ref(brand),
          storeReference: ref(store),
        },
      });
    await writeFile(path.join(root, "internal-test-profile.json"), profile(1, 2, 3));
    await mkdir(path.join(root, "stores", "tea"), { recursive: true });
    await writeFile(
      path.join(root, "stores", "tea", "internal-test-profile.json"),
      profile(11, 12, 13),
    );
    await mkdir(path.join(root, "stores", "second"), { recursive: true });
    await writeFile(
      path.join(root, "stores", "second", "internal-test-profile.json"),
      profile(1, 2, 4),
    );
    return root;
  }
  it("takes the merchant from the Store's own runtime record", async () => {
    const directory = await runtime();
    assert.deepEqual(await readMerchantOfStoreDirectory(directory, "stores/tea", "db"), {
      tenantReference: ref(11),
      brandReference: ref(12),
    });
  });
  it("refuses the installation's own merchant, another database and an unknown Store", async () => {
    const directory = await runtime();
    await assert.rejects(
      readMerchantOfStoreDirectory(directory, ".", "db"),
      refusal("installation-merchant"),
    );
    await assert.rejects(
      readMerchantOfStoreDirectory(directory, "stores/second", "db"),
      refusal("installation-merchant"),
    );
    await assert.rejects(
      readMerchantOfStoreDirectory(directory, "stores/tea", "other"),
      refusal("database-mismatch"),
    );
    await assert.rejects(
      readMerchantOfStoreDirectory(directory, "stores/none", "db"),
      refusal("store-not-found"),
    );
  });
});

describe("pilot-merchant-data configuration refusals (WP-2423 polish item 89)", () => {
  let root;
  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });
  const ref = (n) => "0193d0a0-0000-7000-8000-" + n.toString(16).padStart(12, "0");
  it("refuses an absolute runtime path as a configuration problem naming the field, before connecting", async () => {
    // As on v15 with `/app/.local/pilot-v15`: ops.json's backup.directory needs `.local/<name>`.
    root = await mkdtemp(path.join(tmpdir(), "merchant-data-config-"));
    await writeFile(path.join(root, "installation.json"), JSON.stringify({ database: "db" }));
    const profile = (n) =>
      JSON.stringify({
        binding: {
          tenantReference: ref(n),
          brandReference: ref(n + 1),
          storeReference: ref(n + 2),
        },
      });
    await writeFile(path.join(root, "internal-test-profile.json"), profile(1));
    await mkdir(path.join(root, "stores", "tea"), { recursive: true });
    await writeFile(path.join(root, "stores", "tea", "internal-test-profile.json"), profile(11));
    await writeFile(
      path.join(root, "ops.json"),
      JSON.stringify({
        schemaVersion: 1,
        backup: {
          role: "backup",
          passwordFile: "backup-password",
          timeZone: "America/Toronto",
          localTime: "03:30",
          offsite: { kind: "directory", keyFile: "offsite-key" },
        },
      }),
      { mode: 0o600 },
    );
    const options = parseMerchantDataArguments([
      "export",
      root,
      ...common.map((value) => (value === "bop_rms_pilot_v15" ? "db" : value)),
      "--out",
      path.join(root, "out"),
    ]);
    // The env file does not exist: reaching the connection would answer env-file-invalid.
    const error = await runMerchantDataCommand(options).then(
      () => assert.fail("export ran"),
      (failure) => failure,
    );
    assert.ok(refusal("config-invalid")(error));
    assert.equal(error.field, "backup.directory");
    assert.match(error.message, /backup\.directory/u);
    assert.match(error.message, /\.local\/<名称>/u);
    const { line, exitCode } = describeMerchantDataFailure(error);
    assert.equal(exitCode, 2);
    assert.match(line, /^PILOT_MERCHANT_DATA_REFUSED \(config-invalid\) /u);
    assert.doesNotMatch(line, /数据库/u);
  });
  it("calls only a PostgreSQL error a database error", () => {
    const database = describeMerchantDataFailure(Object.assign(Error("x"), { code: "40001" }));
    assert.match(database.line, /\(database-error 40001\) 数据库出错/u);
    for (const other of [
      Object.assign(Error("PILOT_OPS_SECRET_INVALID"), {}),
      Object.assign(Error("no such file"), { code: "ENOENT" }),
    ]) {
      const { line, exitCode } = describeMerchantDataFailure(other);
      assert.equal(exitCode, 1);
      assert.match(line, /^PILOT_MERCHANT_DATA_UNAVAILABLE \(unexpected\) /u);
      assert.doesNotMatch(line, /数据库|PILOT_OPS|ENOENT/u);
    }
  });
});
