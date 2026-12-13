import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
const base = "http://localhost:3103",
  sessions = {},
  env = {
    ...process.env,
    PORT: "3103",
    APP_ORIGIN: base,
    HOST: "127.0.0.1",
    DATA_DIR: path.resolve("test-results/transfers-" + randomUUID()),
  };
let server, db;
before(async () => {
  const seed = spawnSync(process.execPath, ["server/seed.js"], {
    env,
    encoding: "utf8",
  });
  assert.equal(seed.status, 0, seed.stderr);
  server = spawn(process.execPath, ["server/index.js"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stderr.on("data", (x) => (log += x));
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(base);
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  assert.ok(ready, log);
  db = new DatabaseSync(path.join(env.DATA_DIR, "myclass.sqlite"));
  for (const role of ["admin", "sekretaris", "bendahara", "ketua", "siswa"]) {
    const r = await login(role + "@myclass.demo", "MyClassDemo!2026");
    assert.equal(r.status, 200);
    const b = await r.json();
    sessions[role] = {
      cookie: r.headers.get("set-cookie").split(";")[0],
      csrf: b.csrf,
    };
  }
});
after(() => {
  db?.close();
  server?.kill();
});
function login(email, password) {
  return fetch(base + "/api/login", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}
function req(role, url, body, method = "POST", session = sessions[role]) {
  return fetch(base + "/api" + url, {
    method,
    headers: {
      Origin: base,
      Cookie: session?.cookie || "",
      "X-CSRF-Token": session?.csrf || "",
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    ...(method === "GET"
      ? {}
      : { body: body instanceof FormData ? body : JSON.stringify(body || {}) }),
  });
}
const csv = (columns, rows, separator = ",") =>
  "\uFEFF" +
  [columns, ...rows]
    .map((row) =>
      row
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(separator),
    )
    .join("\r\n");
async function catalog(role) {
  return (await req(role, "/transfers/catalog", null, "GET")).json();
}
async function preview(role, kind, columns, rows, notes = [], separator = ",") {
  const fd = new FormData();
  fd.append(
    "file",
    new Blob([csv(columns, rows, separator)], { type: "text/csv" }),
    "data.csv",
  );
  for (const [name, b] of notes)
    fd.append("receipts", new Blob([b], { type: "image/png" }), name);
  const r = await req(role, "/transfers/preview/" + kind, fd);
  assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
  return r.json();
}
async function commit(role, kind, job) {
  const r = await req(role, "/transfers/commit/" + kind, { job });
  assert.equal(r.status, 200, JSON.stringify(await r.clone().json()));
  return r.json();
}
const count = (table) => db.prepare("SELECT count(*) n FROM " + table).get().n;
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
  "base64",
);
test("katalog sembilan modul dan RBAC impor/ekspor langsung di API", async () => {
  const kinds = new Set();
  for (const role of ["admin", "sekretaris", "bendahara", "ketua", "siswa"])
    for (const c of await catalog(role)) {
      if (c.canImport) kinds.add(c.kind);
      else
        assert.equal(
          (await req(role, "/transfers/preview/" + c.kind, new FormData()))
            .status,
          403,
        );
    }
  assert.equal(kinds.size, 9);
  assert.equal(
    (await req("siswa", "/transfers/export/anggota?format=csv", null, "GET"))
      .status,
    403,
  );
  assert.equal(
    (await req("admin", "/transfers/export/absensi?format=csv", null, "GET"))
      .status,
    403,
  );
  assert.equal(
    (
      await req(
        "admin",
        "/transfers/template/__proto__?format=csv",
        null,
        "GET",
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await req("admin", "/transfers/preview/anggota", new FormData(), "POST", {
        ...sessions.admin,
        csrf: "palsu",
      })
    ).status,
    403,
  );
});
test("impor anggota CSV BOM/titik koma, pratinjau tidak menulis, sesi terikat, sandi acak dan replay ditolak", async () => {
  const cols = ["nomor_absen", "nama", "email", "peran", "aktif"],
    rows = [
      [201, "Anggota Impor", "impor201@kelas.demo", "siswa", "Ya"],
      [
        202,
        '=HYPERLINK("https://example.com")',
        "impor202@kelas.demo",
        "siswa",
        "Ya",
      ],
    ];
  const before = count("users"),
    p = await preview("admin", "anggota", cols, rows, [], ";");
  assert.equal(p.ready, 2);
  assert.equal(p.errors, 0);
  assert.ok(p.job);
  assert.equal(count("users"), before);
  const other = await login("admin@myclass.demo", "MyClassDemo!2026"),
    otherData = await other.json(),
    otherSession = {
      cookie: other.headers.get("set-cookie").split(";")[0],
      csrf: otherData.csrf,
    };
  assert.equal(
    (
      await req(
        "admin",
        "/transfers/commit/anggota",
        { job: p.job },
        "POST",
        otherSession,
      )
    ).status,
    404,
  );
  const saved = await commit("admin", "anggota", p.job);
  assert.equal(saved.imported, 2);
  assert.equal(saved.credentials.length, 2);
  assert.notEqual(
    saved.credentials[0].sandi_awal,
    saved.credentials[1].sandi_awal,
  );
  assert.equal(
    (await login("impor201@kelas.demo", saved.credentials[0].sandi_awal))
      .status,
    200,
  );
  assert.equal(
    (await req("admin", "/transfers/commit/anggota", { job: p.job })).status,
    409,
  );
  assert.equal(count("users"), before + 2);
  assert.equal(
    db.prepare("SELECT rows FROM import_jobs WHERE id=?").get(p.job).rows,
    "[]",
  );
  const duplicate = await preview("admin", "anggota", cols, rows);
  assert.equal(duplicate.skipped, 2);
  assert.equal(duplicate.job, null);
  const bad = await preview("admin", "anggota", cols, [
    [203, "Akun baru", "a203@kelas.demo", "siswa", "Ya"],
    [203, "Akun lain", "b203@kelas.demo", "siswa", "Ya"],
  ]);
  assert.equal(bad.errors, 1);
  assert.equal(bad.job, null);
  const escalation = await preview("admin", "anggota", cols, [
    [204, "Admin palsu", "a204@kelas.demo", "admin", "Ya"],
  ]);
  assert.equal(escalation.errors, 1);
});
test("impor semua modul kelas dan pembayaran otomatis tercatat di kas", async () => {
  const plans = [
    [
      "bendahara",
      "periode",
      ["periode", "iuran"],
      [["Impor Januari 2027", 30000]],
    ],
    [
      "sekretaris",
      "absensi",
      ["tanggal", "nomor_absen", "status", "catatan"],
      [["2026-12-18", 201, "Sakit", "Catatan kesehatan rahasia"]],
    ],
    [
      "bendahara",
      "kas",
      ["tanggal", "jenis", "nominal", "keterangan", "nota"],
      [["2026-12-18", "masuk", 13500, "Donasi dari impor", ""]],
    ],
    [
      "bendahara",
      "pembayaran",
      ["tanggal", "nomor_absen", "periode", "nominal"],
      [["2026-12-18", 201, "Impor Januari 2027", 7000]],
    ],
    [
      "sekretaris",
      "pelajaran",
      [
        "hari",
        "jam_mulai",
        "jam_selesai",
        "mata_pelajaran",
        "guru",
        "perlengkapan",
      ],
      [
        [
          "Jumat",
          "14:00",
          "15:00",
          "Kimia Impor",
          "Bu Fiktif",
          "Buku eksperimen",
        ],
      ],
    ],
    ["sekretaris", "piket", ["hari", "nomor_absen"], [["Rabu", 201]]],
    [
      "ketua",
      "tugas",
      ["judul", "mata_pelajaran", "tipe", "tenggat"],
      [["Tugas impor CSV", "Informatika", "Individu", "2026-12-22"]],
    ],
    [
      "ketua",
      "pengumuman",
      ["judul", "isi", "disematkan"],
      [["Info impor", "Pengumuman fiktif dari CSV.", "Ya"]],
    ],
  ];
  for (const [role, kind, cols, rows] of plans) {
    const p = await preview(role, kind, cols, rows);
    assert.equal(p.errors, 0, JSON.stringify(p.rows));
    assert.equal(p.ready, 1);
    assert.equal((await commit(role, kind, p.job)).imported, 1);
    const repeat = await preview(role, kind, cols, rows);
    assert.equal(repeat.skipped, 1, kind);
  }
  assert.ok(
    db
      .prepare(
        "SELECT id FROM ledger WHERE amount=7000 AND description='Iuran kelas • Impor Januari 2027'",
      )
      .get(),
  );
});
test("Excel template dapat diunduh/dibaca dan diimpor kembali", async () => {
  const r = await req(
    "ketua",
    "/transfers/template/tugas?format=xlsx",
    null,
    "GET",
  );
  assert.equal(r.status, 200);
  const buffer = Buffer.from(await r.arrayBuffer());
  const matrix = await readSheet(buffer);
  assert.deepEqual(matrix[0], ["judul", "mata_pelajaran", "tipe", "tenggat"]);
  matrix[1][0] = "Tugas impor Excel";
  matrix[1][3] = "2026-12-23";
  const book = await writeXlsxFile(
      matrix.map((row) => row.map((value) => ({ value }))),
    ).toBuffer(),
    fd = new FormData();
  fd.append("file", new Blob([book]), "data.xlsx");
  const result = await req("ketua", "/transfers/preview/tugas", fd);
  assert.equal(result.status, 200);
  const p = await result.json();
  assert.equal(p.ready, 1);
  assert.equal(p.errors, 0);
  await commit("ketua", "tugas", p.job);
});
test("seluruh batch diblokir jika ada baris salah atau pembayaran berlebih", async () => {
  const before = count("tasks"),
    bad = await preview(
      "ketua",
      "tugas",
      ["judul", "mata_pelajaran", "tipe", "tenggat"],
      [
        ["Belum boleh tersimpan", "Kimia", "Individu", "2026-12-24"],
        ["Tanggal salah", "Kimia", "Individu", "2026-02-30"],
      ],
    );
  assert.equal(bad.errors, 1);
  assert.equal(bad.job, null);
  assert.equal(count("tasks"), before);
  const ledger = count("ledger"),
    over = await preview(
      "bendahara",
      "pembayaran",
      ["tanggal", "nomor_absen", "periode", "nominal"],
      [
        ["2026-12-19", 201, "Impor Januari 2027", 20000],
        ["2026-12-20", 201, "Impor Januari 2027", 15000],
      ],
    );
  assert.equal(over.errors, 1);
  assert.equal(over.job, null);
  assert.equal(count("ledger"), ledger);
  const unknown = await preview(
    "sekretaris",
    "absensi",
    ["tanggal", "nomor_absen", "status", "catatan"],
    [["2026-12-19", 9999, "Hadir", ""]],
  );
  assert.equal(unknown.errors, 1);
});
test("nota pengeluaran wajib, privat selama pratinjau dan terbuka sesudah transaksi disimpan", async () => {
  const cols = ["tanggal", "jenis", "nominal", "keterangan", "nota"],
    rows = [
      ["2026-12-19", "keluar", 9000, "Spidol dari impor", "nota-impor.png"],
    ];
  const missing = await preview("bendahara", "kas", cols, rows);
  assert.equal(missing.errors, 1);
  assert.equal(missing.job, null);
  const p = await preview("bendahara", "kas", cols, rows, [
    ["nota-impor.png", png],
  ]);
  assert.equal(p.errors, 0);
  const stored = JSON.parse(
      db.prepare("SELECT rows FROM import_jobs WHERE id=?").get(p.job).rows,
    ),
    file = stored[0].nota;
  assert.equal((await req("siswa", "/files/" + file, null, "GET")).status, 403);
  await commit("bendahara", "kas", p.job);
  assert.equal((await req("siswa", "/files/" + file, null, "GET")).status, 200);
  const badFile = await req(
    "bendahara",
    "/transfers/preview/kas",
    (() => {
      const fd = new FormData();
      fd.append("file", new Blob([csv(cols, rows)]), "data.csv");
      fd.append("receipts", new Blob(["<svg>bad</svg>"]), "nota-impor.png");
      return fd;
    })(),
  );
  assert.equal(badFile.status, 400);
});
test("konflik data setelah pratinjau, kedaluwarsa, dan kegagalan tulis tidak menghasilkan impor sebagian", async () => {
  const cols = ["judul", "mata_pelajaran", "tipe", "tenggat"],
    rows = [["Konflik pratinjau", "Kimia", "Individu", "2026-12-25"]];
  const p = await preview("ketua", "tugas", cols, rows);
  await req("ketua", "/tasks", {
    title: rows[0][0],
    subject: "Kimia",
    type: "Individu",
    deadline: "2026-12-25",
  });
  assert.equal(
    (await req("ketua", "/transfers/commit/tugas", { job: p.job })).status,
    409,
  );
  const expired = await preview("ketua", "tugas", cols, [
    ["Pratinjau lama", "Kimia", "Individu", "2026-12-26"],
  ]);
  db.prepare("UPDATE import_jobs SET expires=1 WHERE id=?").run(expired.job);
  assert.equal(
    (await req("ketua", "/transfers/commit/tugas", { job: expired.job }))
      .status,
    409,
  );
  const batch = await preview("ketua", "tugas", cols, [
    ["Rollback pertama", "Kimia", "Individu", "2026-12-26"],
    ["Rollback kedua", "Kimia", "Individu", "2026-12-26"],
  ]);
  db.exec(
    "CREATE TRIGGER test_reject_import BEFORE INSERT ON tasks WHEN NEW.title='Rollback kedua' BEGIN SELECT RAISE(ABORT,'test reject'); END;",
  );
  assert.equal(
    (await req("ketua", "/transfers/commit/tugas", { job: batch.job })).status,
    409,
  );
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM tasks WHERE title LIKE 'Rollback %'")
      .get().n,
    0,
  );
  assert.equal(
    db.prepare("SELECT consumed FROM import_jobs WHERE id=?").get(batch.job)
      .consumed,
    0,
  );
  db.exec("DROP TRIGGER test_reject_import");
});
test("file salah format, rumus Excel, isi ZIP terlalu besar, dan lebih dari 500 baris ditolak", async () => {
  const upload = async (name, buffer) => {
    const fd = new FormData();
    fd.append("file", new Blob([buffer]), name);
    return req("ketua", "/transfers/preview/tugas", fd);
  };
  assert.equal((await upload("data.txt", "judul")).status, 400);
  const oversized = await upload(
    "terlalu-besar.csv",
    Buffer.alloc(2 * 1024 * 1024 + 1, 65),
  );
  assert.equal(oversized.status, 400);
  assert.match((await oversized.json()).error, /2 MB/);
  assert.equal((await upload("data.csv", "kolom_salah\nisi")).status, 400);
  assert.equal((await upload("data.xlsx", "bukan-excel")).status, 400);
  const template = Buffer.from(
    await (
      await req("ketua", "/transfers/template/tugas?format=xlsx", null, "GET")
    ).arrayBuffer(),
  );
  const files = unzipSync(template);
  files["xl/worksheets/sheet1.xml"] = strToU8(
    strFromU8(files["xl/worksheets/sheet1.xml"]).replace(
      "<sheetData>",
      "<sheetData><f>1+1</f>",
    ),
  );
  assert.equal((await upload("formula.xlsx", zipSync(files))).status, 400);
  const large = zipSync({
    "xl/workbook.xml": new Uint8Array(21 * 1024 * 1024),
  });
  assert.equal((await upload("besar.xlsx", large)).status, 400);
  const rows = Array.from({ length: 501 }, (_, i) => [
    "Tugas " + i,
    "Kimia",
    "Individu",
    "2026-12-29",
  ]);
  assert.equal(
    (
      await upload(
        "besar.csv",
        csv(["judul", "mata_pelajaran", "tipe", "tenggat"], rows),
      )
    ).status,
    400,
  );
});
test("pemasukan iuran hasil ekspor kas tidak dapat diimpor sebagai pemasukan kedua", async () => {
  const before = count("ledger");
  const p = await preview(
    "bendahara",
    "kas",
    ["tanggal", "jenis", "nominal", "keterangan", "nota"],
    [["2027-01-09", "masuk", 12000, "Iuran kelas • Januari contoh", ""]],
  );
  assert.equal(p.ready, 0);
  assert.equal(p.skipped, 1);
  assert.equal(p.job, null);
  assert.match(p.rows[0].message, /Pembayaran iuran/);
  assert.equal(count("ledger"), before);
  assert.equal(
    (
      await req("bendahara", "/ledger", {
        date: "2027-01-09",
        kind: "masuk",
        amount: 12000,
        description: "Iuran kelas • Januari contoh",
      })
    ).status,
    400,
  );
});
test("ekspor CSV/Excel/PDF semua modul, privasi dan perlindungan formula", async () => {
  for (const [kind, role] of [
    ["anggota", "admin"],
    ["absensi", "sekretaris"],
    ["kas", "bendahara"],
    ["periode", "bendahara"],
    ["pembayaran", "bendahara"],
    ["pelajaran", "sekretaris"],
    ["piket", "sekretaris"],
    ["tugas", "ketua"],
    ["pengumuman", "ketua"],
  ])
    for (const format of ["csv", "xlsx", "pdf"]) {
      const r = await req(
        role,
        "/transfers/export/" + kind + "?format=" + format,
        null,
        "GET",
      );
      assert.equal(r.status, 200, kind + " " + format);
      const b = Buffer.from(await r.arrayBuffer());
      assert.ok(b.length > 50);
      if (format === "pdf") {
        assert.equal(b.subarray(0, 5).toString(), "%PDF-");
        if (kind === "pelajaran") {
          mkdirSync("tmp/pdfs", { recursive: true });
          writeFileSync("tmp/pdfs/export-pelajaran.pdf", b);
        }
      }
      if (format === "xlsx")
        assert.ok(unzipSync(b)["xl/worksheets/sheet1.xml"]);
      if (format === "csv") {
        assert.ok(!b.toString().includes("Catatan kesehatan rahasia"));
        assert.ok(!b.toString().includes("sandi_awal"));
        if (kind === "anggota") assert.ok(b.toString().includes("'=HYPERLINK"));
      }
    }
  for (const kind of ["absensi", "pembayaran"]) {
    const r = await req(
      "siswa",
      "/transfers/export/" + kind + "?format=csv",
      null,
      "GET",
    );
    const rows = parse(await r.text(), { bom: true, columns: true });
    assert.ok(rows.every((row) => row.nomor_absen === "4"));
  }
  const audit = await (await req("admin", "/audit", null, "GET")).json();
  assert.ok(audit.some((r) => r.action === "import"));
  assert.ok(audit.every((r) => !("detail" in r)));
});
