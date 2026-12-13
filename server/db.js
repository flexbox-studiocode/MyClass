import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
export const dataDir = path.resolve(process.env.DATA_DIR || "./data");
mkdirSync(path.join(dataDir, "private"), { recursive: true });
export const db = new DatabaseSync(path.join(dataDir, "myclass.sqlite"));
db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','sekretaris','bendahara','ketua','siswa')), number INTEGER UNIQUE, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), CHECK((role='admin' AND number IS NULL) OR (role!='admin' AND number>0)));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_attempts(key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), kind TEXT NOT NULL CHECK(kind IN ('medical','receipt')), mime TEXT NOT NULL, size INTEGER NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), date TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Hadir','Sakit','Izin','Alpa')), note TEXT NOT NULL DEFAULT '', file_id TEXT REFERENCES files(id), UNIQUE(user_id,date));
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('masuk','keluar')), amount INTEGER NOT NULL CHECK(amount>0), description TEXT NOT NULL, file_id TEXT REFERENCES files(id), created_by INTEGER NOT NULL REFERENCES users(id));
CREATE TABLE IF NOT EXISTS periods(id INTEGER PRIMARY KEY, label TEXT UNIQUE NOT NULL, amount INTEGER NOT NULL CHECK(amount>0));
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), period_id INTEGER NOT NULL REFERENCES periods(id), amount INTEGER NOT NULL CHECK(amount>0), ledger_id INTEGER NOT NULL UNIQUE REFERENCES ledger(id));
CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 5), start TEXT NOT NULL, end TEXT NOT NULL, subject TEXT NOT NULL, teacher TEXT NOT NULL, supplies TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS duties(id INTEGER PRIMARY KEY, day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 5), user_id INTEGER NOT NULL REFERENCES users(id), UNIQUE(day,user_id));
CREATE TABLE IF NOT EXISTS duty_checks(date TEXT NOT NULL, duty_id INTEGER NOT NULL REFERENCES duties(id) ON DELETE CASCADE, task TEXT NOT NULL, done INTEGER NOT NULL, PRIMARY KEY(date,duty_id,task));
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, title TEXT NOT NULL, subject TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('Individu','Kelompok')), deadline TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS task_checks(task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id), done INTEGER NOT NULL, PRIMARY KEY(task_id,user_id));
CREATE TABLE IF NOT EXISTS announcements(id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, author INTEGER NOT NULL REFERENCES users(id));
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor INTEGER REFERENCES users(id), action TEXT NOT NULL, entity TEXT NOT NULL, detail TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Audit tidak dapat diubah'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Audit tidak dapat dihapus'); END;
CREATE TABLE IF NOT EXISTS approvals(id INTEGER PRIMARY KEY, start TEXT NOT NULL, end TEXT NOT NULL, type TEXT NOT NULL, actor INTEGER NOT NULL REFERENCES users(id), created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS import_jobs(id TEXT PRIMARY KEY, actor INTEGER NOT NULL REFERENCES users(id), session_token TEXT NOT NULL, kind TEXT NOT NULL, rows TEXT NOT NULL, digest TEXT NOT NULL, expires INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS imported_rows(kind TEXT NOT NULL, fingerprint TEXT NOT NULL, job_id TEXT NOT NULL REFERENCES import_jobs(id), PRIMARY KEY(kind,fingerprint));
`);
// Rebuild only the users table: old databases have a four-role CHECK constraint.
// IDs and related records remain intact. Foreign keys are checked before commit.
if (
  !db
    .prepare("PRAGMA table_info(users)")
    .all()
    .some((c) => c.name === "active")
) {
  const backup = path.join(dataDir, "before-admin-" + Date.now() + ".sqlite");
  db.prepare("VACUUM INTO ?").run(backup);
  db.exec("PRAGMA foreign_keys=OFF; BEGIN IMMEDIATE;");
  try {
    db.exec(`CREATE TABLE users_v2(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','sekretaris','bendahara','ketua','siswa')), number INTEGER UNIQUE, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), CHECK((role='admin' AND number IS NULL) OR (role!='admin' AND number>0)));
      INSERT INTO users_v2(id,name,email,password,role,number) SELECT id,name,email,password,role,number FROM users;
      DROP TABLE users;
      ALTER TABLE users_v2 RENAME TO users;`);
    if (db.prepare("PRAGMA foreign_key_check").all().length)
      throw new Error("Migrasi dibatalkan: relasi data tidak valid.");
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  } finally {
    db.exec("PRAGMA foreign_keys=ON");
  }
}
export const all = (sql, ...args) => db.prepare(sql).all(...args);
export const get = (sql, ...args) => db.prepare(sql).get(...args);
export const run = (sql, ...args) => db.prepare(sql).run(...args);
export const hash = (text) => createHash("sha256").update(text).digest("hex");
export function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function passwordMatch(password, stored) {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(
    scryptSync(password, salt, 64),
    Buffer.from(key, "hex"),
  );
}
export function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function audit(user, action, entity, detail = {}) {
  run(
    "INSERT INTO audit(actor,action,entity,detail) VALUES(?,?,?,?)",
    user,
    action,
    entity,
    JSON.stringify(detail),
  );
}
