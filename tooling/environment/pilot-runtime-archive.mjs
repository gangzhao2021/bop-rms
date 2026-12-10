// WP-2423 (DEC-PILOT-HOST-LOSS-RESTORE): the pilot runtime directory as one archive, so a new host
// can be rebuilt from the off-site copy after the old host (disk, machine, account) is lost.
//
// The runtime directory holds what the database dump does not: the installation files, bindings,
// service passwords, keys, TLS material, stores.json, each Store's own directory and ops.json. The
// archive is a plain ustar file (so `tar -tf` can list it on any host) that is streamed straight
// into the AES-256-GCM off-site encryption: its plaintext never touches a disk. The last entry,
// `.bop-runtime-manifest.json`, lists every file's SHA-256, size and mode; extraction refuses any
// file the manifest does not match. Only names, sizes, modes and SHA-256 values are recorded.
//
// Left out, because a restored host makes them anew or they travel elsewhere: logs, pid, lock,
// health and liveness files, temporary and partial files, SQLite journal side files and the
// product photos (`media/product-images`, in the dump's own photo archive). SQLite databases are
// copied as a consistent snapshot (`VACUUM INTO`), never as a file that is being written.
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { Buffer } from "node:buffer";

export const RUNTIME_ARCHIVE_MANIFEST = ".bop-runtime-manifest.json";
/** One file larger than this is refused (the runtime holds small files; logs are left out). */
export const RUNTIME_ARCHIVE_MAX_FILE_BYTES = 256 * 1024 ** 2;
/** The whole archive (S3 accepts 5 GiB in one upload; the runtime is normally tens of MB). */
export const RUNTIME_ARCHIVE_MAX_BYTES = 4 * 1024 ** 3;
const BLOCK = 512;
const LEFT_OUT = [
  /\.log$/u,
  /\.pid$/u,
  /\.lock$/u,
  /\.health\.json$/u,
  /\.liveness\.json$/u,
  /\.tmp$/u,
  /\.partial$/u,
  /\.sqlite-(?:wal|shm|journal)$/u,
  /(?:^|\/)\.DS_Store$/u,
  /^ops\/backup-request$/u,
];
/** Relative paths (with `/`) never archived: photos travel in the dump's photo archive. */
const LEFT_OUT_DIRECTORIES = ["media/product-images"];
const SEGMENT = /^(?!\.{1,2}$)[^/\\\0]{1,255}$/u;

const fail = (code) => {
  throw Error(code);
};
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Whether a runtime-relative path is archived (files) or descended into (directories). */
export function isArchivedRuntimePath(relative) {
  if (LEFT_OUT_DIRECTORIES.some((dir) => relative === dir || relative.startsWith(dir + "/")))
    return false;
  return !LEFT_OUT.some((pattern) => pattern.test(relative));
}

// --- ustar ---
function octal(value, width) {
  const text = value.toString(8);
  if (text.length > width - 1) fail("PILOT_RUNTIME_ARCHIVE_ENTRY_INVALID");
  return text.padStart(width - 1, "0") + "\0";
}
function splitName(name) {
  const bytes = Buffer.byteLength(name);
  if (bytes <= 100) return { prefix: "", name };
  for (let i = name.length - 1; i > 0; i -= 1) {
    if (name[i] !== "/") continue;
    const prefix = name.slice(0, i);
    const rest = name.slice(i + 1);
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(rest) <= 100 && rest !== "")
      return { prefix, name: rest };
  }
  return fail("PILOT_RUNTIME_ARCHIVE_NAME_TOO_LONG");
}
export function tarHeader({ name, mode, size, mtime, type }) {
  const header = Buffer.alloc(BLOCK);
  const split = splitName(name);
  header.write(split.name, 0, 100, "utf8");
  header.write(octal(mode & 0o7777, 8), 100, 8, "ascii");
  header.write(octal(0, 8), 108, 8, "ascii");
  header.write(octal(0, 8), 116, 8, "ascii");
  header.write(octal(size, 12), 124, 12, "ascii");
  header.write(octal(Math.max(0, Math.floor(mtime)), 12), 136, 12, "ascii");
  header.write("        ", 148, 8, "ascii");
  header.write(type, 156, 1, "ascii");
  header.write("ustar\0", 257, 6, "ascii");
  header.write("00", 263, 2, "ascii");
  header.write(split.prefix, 345, 155, "utf8");
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return header;
}
const padding = (size) => Buffer.alloc((BLOCK - (size % BLOCK)) % BLOCK);
function field(header, start, length) {
  const raw = header.subarray(start, start + length);
  const end = raw.indexOf(0);
  return raw.subarray(0, end === -1 ? length : end).toString("utf8");
}
function octalField(header, start, length) {
  const text = field(header, start, length).trim();
  if (!/^[0-7]{1,12}$/u.test(text)) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
  return Number.parseInt(text, 8);
}
export function parseTarHeader(header) {
  if (header.every((byte) => byte === 0)) return null;
  let sum = 0;
  for (let i = 0; i < BLOCK; i += 1) sum += i >= 148 && i < 156 ? 32 : header[i];
  if (octalField(header, 148, 8) !== sum) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
  if (field(header, 257, 6) !== "ustar") fail("PILOT_RUNTIME_ARCHIVE_INVALID");
  const prefix = field(header, 345, 155);
  const name = (prefix ? prefix + "/" : "") + field(header, 0, 100);
  const type = String.fromCharCode(header[156] || 48);
  return {
    name: name.replace(/\/$/u, ""),
    mode: octalField(header, 100, 8) & 0o777,
    size: octalField(header, 124, 12),
    type,
  };
}
/** A runtime-relative archive path: plain segments only, never absolute or `..`. */
export function safeArchivePath(name) {
  if (typeof name !== "string" || name === "" || name.startsWith("/")) return false;
  return name.split("/").every((segment) => SEGMENT.test(segment));
}

async function readRegularFile(file) {
  const handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) fail("PILOT_RUNTIME_ARCHIVE_FILE_CHANGED");
    if (stat.size > RUNTIME_ARCHIVE_MAX_FILE_BYTES) fail("PILOT_RUNTIME_ARCHIVE_FILE_TOO_LARGE");
    const bytes = await handle.readFile();
    if (bytes.length > RUNTIME_ARCHIVE_MAX_FILE_BYTES) fail("PILOT_RUNTIME_ARCHIVE_FILE_TOO_LARGE");
    return { bytes, stat };
  } finally {
    await handle.close();
  }
}
/** A consistent copy of a SQLite database that may be open for writing (VACUUM INTO). */
async function sqliteSnapshot(file, staging) {
  const { DatabaseSync } = await import("node:sqlite");
  const snapshot = path.join(staging, `.runtime-sqlite-${process.pid}-${Date.now()}.sqlite`);
  await fs.rm(snapshot, { force: true });
  try {
    const database = new DatabaseSync(file, { readOnly: true });
    try {
      database.exec(`VACUUM INTO '${snapshot.replaceAll("'", "''")}'`);
    } finally {
      database.close();
    }
    return (await readRegularFile(snapshot)).bytes;
  } catch (error) {
    if (/^PILOT_/u.test(error?.message ?? "")) throw error;
    return fail("PILOT_RUNTIME_ARCHIVE_SQLITE_UNAVAILABLE");
  } finally {
    await fs.rm(snapshot, { force: true });
  }
}

/**
 * The archive as a stream of buffers (ustar), with the manifest last. `exclude` names absolute
 * directories inside the runtime that are never archived (a backup or off-site folder placed there).
 * `summary` is filled in as the archive is produced.
 */
export async function* runtimeArchiveChunks({ runtimeDirectory, staging, exclude = [], summary }) {
  const root = await fs.realpath(runtimeDirectory);
  const rootStat = await fs.lstat(root);
  if (!rootStat.isDirectory()) fail("PILOT_RUNTIME_ARCHIVE_SOURCE_INVALID");
  const excluded = new Set(
    await Promise.all(exclude.filter(Boolean).map((p) => fs.realpath(p).catch(() => null))),
  );
  const manifest = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    files: [],
    directories: [],
    skipped: { links: 0, other: 0 },
    sqliteSnapshots: 0,
  };
  let total = 0;
  const count = (bytes) => {
    total += bytes;
    if (total > RUNTIME_ARCHIVE_MAX_BYTES) fail("PILOT_RUNTIME_ARCHIVE_TOO_LARGE");
  };
  async function* walk(directory, relative) {
    const entries = (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
    for (const entry of entries) {
      const child = relative === "" ? entry.name : `${relative}/${entry.name}`;
      const absolute = path.join(directory, entry.name);
      if (!safeArchivePath(child) || !isArchivedRuntimePath(child)) continue;
      if (entry.isSymbolicLink()) {
        manifest.skipped.links += 1;
        continue;
      }
      if (entry.isDirectory()) {
        if (excluded.has(absolute)) continue;
        const stat = await fs.lstat(absolute);
        manifest.directories.push({ path: child, mode: stat.mode & 0o777 });
        const header = tarHeader({
          name: child + "/",
          mode: stat.mode,
          size: 0,
          mtime: stat.mtimeMs / 1000,
          type: "5",
        });
        count(header.length);
        yield header;
        yield* walk(absolute, child);
        continue;
      }
      if (!entry.isFile()) {
        manifest.skipped.other += 1;
        continue;
      }
      let { bytes, stat } = await readRegularFile(absolute);
      if (entry.name.endsWith(".sqlite")) {
        bytes = await sqliteSnapshot(absolute, staging);
        manifest.sqliteSnapshots += 1;
      }
      manifest.files.push({
        path: child,
        size: bytes.length,
        mode: stat.mode & 0o777,
        sha256: sha256(bytes),
      });
      const header = tarHeader({
        name: child,
        mode: stat.mode,
        size: bytes.length,
        mtime: stat.mtimeMs / 1000,
        type: "0",
      });
      count(header.length + bytes.length);
      yield header;
      yield bytes;
      yield padding(bytes.length);
    }
  }
  yield* walk(root, "");
  if (manifest.files.length === 0) fail("PILOT_RUNTIME_ARCHIVE_EMPTY");
  const text = Buffer.from(JSON.stringify(manifest) + "\n");
  yield tarHeader({
    name: RUNTIME_ARCHIVE_MANIFEST,
    mode: 0o600,
    size: text.length,
    mtime: Date.now() / 1000,
    type: "0",
  });
  yield text;
  yield padding(text.length);
  yield Buffer.alloc(BLOCK * 2);
  if (summary)
    Object.assign(summary, {
      files: manifest.files.length,
      directories: manifest.directories.length,
      bytes: manifest.files.reduce((sum, file) => sum + file.size, 0),
      sqliteSnapshots: manifest.sqliteSnapshots,
      skippedLinks: manifest.skipped.links,
    });
}

/**
 * Extracts a (decrypted) runtime archive into `target`, which must not exist yet. Everything is
 * written into `<target>.partial-<pid>` first and renamed only when every file matched the
 * archive's own manifest (SHA-256, size) and no file is missing or unlisted.
 */
export async function extractRuntimeArchive({ archive, target }) {
  const absolute = path.resolve(target);
  if (await fs.lstat(absolute).catch(() => null)) fail("PILOT_RUNTIME_RESTORE_TARGET_EXISTS");
  const partial = `${absolute}.partial-${process.pid}`;
  await fs.mkdir(partial, { mode: 0o700 });
  const handle = await fs.open(archive, "r");
  try {
    const seen = new Map();
    const directories = [];
    let manifest = null;
    let position = 0;
    const header = Buffer.alloc(BLOCK);
    for (;;) {
      const { bytesRead } = await handle.read(header, 0, BLOCK, position);
      if (bytesRead !== BLOCK) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
      position += BLOCK;
      const entry = parseTarHeader(header);
      if (entry === null) break;
      if (manifest !== null) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
      if (!safeArchivePath(entry.name)) fail("PILOT_RUNTIME_ARCHIVE_PATH_INVALID");
      if (entry.type === "5") {
        if (entry.size !== 0) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
        await fs.mkdir(path.join(partial, entry.name), { recursive: true, mode: 0o700 });
        directories.push(entry);
        continue;
      }
      if (entry.type !== "0") fail("PILOT_RUNTIME_ARCHIVE_ENTRY_INVALID");
      if (entry.size > RUNTIME_ARCHIVE_MAX_FILE_BYTES) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
      const bytes = Buffer.alloc(entry.size);
      const read =
        entry.size === 0 ? 0 : (await handle.read(bytes, 0, entry.size, position)).bytesRead;
      if (read !== entry.size) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
      position += entry.size + ((BLOCK - (entry.size % BLOCK)) % BLOCK);
      if (entry.name === RUNTIME_ARCHIVE_MANIFEST) {
        try {
          manifest = JSON.parse(bytes.toString("utf8"));
        } catch {
          fail("PILOT_RUNTIME_ARCHIVE_INVALID");
        }
        continue;
      }
      if (seen.has(entry.name)) fail("PILOT_RUNTIME_ARCHIVE_INVALID");
      seen.set(entry.name, { size: bytes.length, sha256: sha256(bytes), mode: entry.mode });
      const file = path.join(partial, entry.name);
      await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
      await fs.writeFile(file, bytes, { flag: "wx", mode: 0o600 });
      await fs.chmod(file, entry.mode);
    }
    if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.files))
      fail("PILOT_RUNTIME_ARCHIVE_MANIFEST_MISSING");
    if (manifest.files.length !== seen.size) fail("PILOT_RUNTIME_ARCHIVE_DIFFERS");
    for (const file of manifest.files) {
      const found = seen.get(file.path);
      if (!found || found.sha256 !== file.sha256 || found.size !== file.size)
        fail("PILOT_RUNTIME_ARCHIVE_DIFFERS");
    }
    // Deepest first, so a directory's own mode never blocks writing below it.
    for (const entry of directories.reverse())
      await fs.chmod(path.join(partial, entry.name), entry.mode);
    await fs.chmod(partial, 0o700);
    await fs.rename(partial, absolute);
    return {
      files: seen.size,
      directories: directories.length,
      bytes: [...seen.values()].reduce((sum, file) => sum + file.size, 0),
      sqliteSnapshots: manifest.sqliteSnapshots ?? 0,
    };
  } catch (error) {
    await fs.rm(partial, { recursive: true, force: true });
    throw /^PILOT_/u.test(error?.message ?? "") ? error : Error("PILOT_RUNTIME_ARCHIVE_INVALID");
  } finally {
    await handle.close();
  }
}
