import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";

test("migrasi database lama mempertahankan identitas, catatan absensi, relasi, dan membuat backup", () => {
  mkdirSync("test-results", { recursive: true });
  const dir = mkdtempSync(path.resolve("test-results/migration-"));
  const env = { ...process.env, DATA_DIR: dir };
  const exec = (source) => {
    const p = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", source],
      { env, encoding: "utf8" },
    );
    assert.equal(p.status, 0, p.stderr);
    return p.stdout;
  };
  exec(`import {DatabaseSync} from 'node:sqlite';import path from 'node:path';const db=new DatabaseSync(path.join(process.env.DATA_DIR,'myclass.sqlite'));
  db.exec(\`PRAGMA foreign_keys=ON;
  CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('sekretaris','bendahara','ketua','siswa')),number INTEGER UNIQUE NOT NULL);
  CREATE TABLE attendance(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),date TEXT NOT NULL,status TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',file_id TEXT,UNIQUE(user_id,date));
  INSERT INTO users VALUES(41,'Sekretaris Lama','lama@kelas.demo','hash','sekretaris',1);
  INSERT INTO attendance VALUES(72,41,'2026-12-01','Izin','Catatan lama tetap utuh',NULL);\`);db.close();`);
  const state = JSON.parse(
    exec(
      `import {db,get,run} from './server/db.js';run("INSERT INTO users(name,email,password,role,number) VALUES('Admin BPH','admin@kelas.demo','hash','admin',NULL)");console.log(JSON.stringify({user:get('SELECT * FROM users WHERE id=41'),attendance:get('SELECT * FROM attendance WHERE id=72'),fk:db.prepare('PRAGMA foreign_key_check').all(),target:db.prepare('PRAGMA foreign_key_list(attendance)').all()[0].table,integrity:db.prepare('PRAGMA integrity_check').get()}));db.close();`,
    ),
  );
  assert.equal(state.user.name, "Sekretaris Lama");
  assert.equal(state.user.active, 1);
  assert.equal(state.user.number, 1);
  assert.equal(state.attendance.user_id, 41);
  assert.equal(state.attendance.note, "Catatan lama tetap utuh");
  assert.equal(state.target, "users");
  assert.deepEqual(state.fk, []);
  assert.equal(state.integrity.integrity_check, "ok");
  assert.equal(
    readdirSync(dir).filter((f) => f.startsWith("before-admin-")).length,
    1,
  );
  const count = exec(
    `import {db,get} from './server/db.js';console.log(get('SELECT count(*) n FROM users').n);db.close();`,
  );
  assert.equal(Number(count.trim()), 2);
  assert.equal(
    readdirSync(dir).filter((f) => f.startsWith("before-admin-")).length,
    1,
  );
});
