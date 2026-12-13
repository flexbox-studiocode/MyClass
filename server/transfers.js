import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";
import { unzipSync, strFromU8 } from "fflate";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { all, get, run, transaction, audit, dataDir } from "./db.js";
import {
  datasets,
  fields,
  fail,
  validateRows,
  insertRow,
  exportRows,
} from "./transfer-model.js";
import { sendTable } from "./transfer-files.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 21, fields: 2, parts: 24 },
});
const imageType = (b) =>
  b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "image/png"
    : b[0] === 255 && b[1] === 216 && b[2] === 255
      ? "image/jpeg"
      : null;
async function parseFile(file, config) {
  if (!file)
    throw fail(400, "Pilih file CSV atau Excel (.xlsx) terlebih dahulu.");
  const ext = path.extname(file.originalname).toLowerCase();
  let matrix;
  try {
    if (ext === ".csv") {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
          file.buffer,
        ),
        header = text.split(/\r?\n/)[0];
      matrix = parse(text, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        max_record_size: 15000,
        delimiter: header.includes(";") ? ";" : ",",
        on_record: (r, info) => {
          if (info.records > 501)
            throw fail(400, "Maksimal 500 baris data per impor.");
          return r;
        },
      });
    } else if (ext === ".xlsx") {
      if (file.buffer.length < 4 || file.buffer.readUInt16LE(0) !== 0x4b50)
        throw fail(400, "Isi file bukan Excel .xlsx yang valid.");
      let total = 0,
        count = 0;
      const archive = unzipSync(file.buffer, {
        filter: (f) => {
          total += f.originalSize;
          count++;
          if (total > 20 * 1024 * 1024 || count > 200)
            throw fail(
              400,
              "Isi Excel terlalu besar. Maksimal 20 MB setelah dibuka.",
            );
          return true;
        },
      });
      if (!archive["xl/workbook.xml"])
        throw fail(400, "Workbook Excel tidak ditemukan.");
      for (const [name, content] of Object.entries(archive)) {
        if (/vbaProject|externalLinks/i.test(name))
          throw fail(400, "Gunakan Excel tanpa makro atau tautan eksternal.");
        if (
          name.endsWith(".xml") &&
          /<!DOCTYPE|<!ENTITY|<(?:\w+:)?f(?:\s|>)/i.test(strFromU8(content))
        )
          throw fail(
            400,
            "Rumus Excel tidak didukung. Salin dan tempel sebagai nilai terlebih dahulu.",
          );
      }
      matrix = await readSheet(file.buffer, { sheet: 1 });
    } else throw fail(400, "Gunakan CSV UTF-8 atau Excel .xlsx.");
  } catch (e) {
    if (e.status) throw e;
    throw fail(
      400,
      "File tidak dapat dibaca. Gunakan template CSV/Excel dan periksa formatnya.",
    );
  }
  if (!matrix?.length) throw fail(400, "File masih kosong.");
  const columns = matrix[0].map((x) =>
    String(x ?? "")
      .trim()
      .toLowerCase(),
  );
  if (
    new Set(columns).size !== columns.length ||
    columns.length !== config.columns.length ||
    columns.some((k) => !config.columns.includes(k))
  )
    throw fail(
      400,
      "Kolom harus sesuai template: " + config.columns.join(", ") + ".",
    );
  const records = matrix
    .slice(1)
    .filter((row) => row.some((x) => x !== null && x !== ""));
  if (!records.length || records.length > 500)
    throw fail(400, "Isi 1–500 baris data per impor.");
  return records.map((row) =>
    Object.fromEntries(
      columns.map((key, i) => {
        let value = row[i] ?? "";
        if (value instanceof Date)
          value = key.startsWith("jam_")
            ? value.toISOString().slice(11, 16)
            : value.toISOString().slice(0, 10);
        if (!["string", "number", "boolean"].includes(typeof value))
          throw fail(
            400,
            "Ada sel yang tidak dapat dibaca. Tempelkan sebagai nilai teks.",
          );
        return [key, String(value).trim()];
      }),
    ),
  );
}
const authorized = (req, res, next) => {
  const c = Object.hasOwn(datasets, req.params.kind)
    ? datasets[req.params.kind]
    : null;
  if (!c) return next(fail(404, "Jenis data tidak ditemukan."));
  const roles = req.method === "GET" ? c.exportRoles : c.importRoles;
  return roles.includes(req.user.role)
    ? next()
    : next(fail(403, "Peran Anda tidak dapat mengelola jenis data ini."));
};
const cleanup = setInterval(
  () =>
    run(
      "UPDATE import_jobs SET rows='[]' WHERE expires<? AND consumed=0 AND rows!='[]'",
      Date.now(),
    ),
  60000,
);
cleanup.unref();
export const transferRouter = Router();
transferRouter.get("/catalog", (req, res) =>
  res.json(
    Object.entries(datasets)
      .filter(
        ([, c]) =>
          c.exportRoles.includes(req.user.role) ||
          c.importRoles.includes(req.user.role),
      )
      .map(([kind, c]) => ({
        kind,
        label: c.label,
        icon: c.icon,
        description: c.description,
        canImport: c.importRoles.includes(req.user.role),
        canExport: c.exportRoles.includes(req.user.role),
        columns: c.columns.map((key) => ({
          key,
          label: fields[key][0],
          help: fields[key][1],
        })),
        example: c.example,
        private: ["anggota", "absensi", "pembayaran"].includes(kind),
        dateFilter: ["absensi", "kas", "pembayaran", "tugas"].includes(kind),
      })),
  ),
);
transferRouter.post(
  "/preview/:kind",
  authorized,
  upload.fields([
    { name: "file", maxCount: 1 },
    { name: "receipts", maxCount: 20 },
  ]),
  async (req, res) => {
    const kind = req.params.kind,
      c = datasets[kind],
      rows = await parseFile(req.files?.file?.[0], c),
      notes = req.files?.receipts || [];
    if (notes.length && kind !== "kas")
      throw fail(400, "Lampiran nota hanya untuk impor buku kas.");
    const receiptMap = Object.create(null);
    for (const f of notes) {
      if (!imageType(f.buffer))
        throw fail(400, "Lampiran nota harus PNG/JPEG yang valid.");
      if (receiptMap[f.originalname])
        throw fail(400, "Nama lampiran nota tidak boleh sama.");
      receiptMap[f.originalname] = randomBytes(24).toString("hex");
    }
    const checked = validateRows(kind, rows, req.user, receiptMap),
      errors = checked.preview.filter((x) => x.status === "error").length;
    let job = null;
    if (!errors && checked.ready.length) {
      job = randomBytes(24).toString("hex");
      transaction(() => {
        run(
          "DELETE FROM import_jobs WHERE consumed=0 AND (expires<? OR actor=?)",
          Date.now(),
          req.user.id,
        );
        const used = new Set(
          checked.ready.map((x) => x.record.file_id).filter(Boolean),
        );
        for (const f of notes) {
          const id = receiptMap[f.originalname];
          if (!used.has(id)) continue;
          writeFileSync(path.join(dataDir, "private", id), f.buffer, {
            flag: "wx",
          });
          run(
            "INSERT INTO files(id,owner,kind,mime,size) VALUES(?,?,'receipt',?,?)",
            id,
            req.user.id,
            imageType(f.buffer),
            f.buffer.length,
          );
          audit(req.user.id, "upload", "file", {
            id,
            kind: "receipt",
            source: "import",
          });
        }
        const stored = rows.map((r) =>
            kind === "kas" ? { ...r, nota: receiptMap[r.nota] || r.nota } : r,
          ),
          confirmed = validateRows(kind, stored, req.user);
        if (confirmed.preview.some((x) => x.status === "error"))
          throw fail(409, "Data berubah saat pemeriksaan. Periksa file lagi.");
        run(
          "INSERT INTO import_jobs(id,actor,session_token,kind,rows,digest,expires) VALUES(?,?,?,?,?,?,?)",
          job,
          req.user.id,
          req.session.token,
          kind,
          JSON.stringify(stored),
          confirmed.digest,
          Date.now() + 15 * 60 * 1000,
        );
      });
    }
    res.json({
      job,
      kind,
      total: rows.length,
      ready: checked.ready.length,
      skipped: checked.preview.filter((x) => x.status === "skip").length,
      errors,
      rows: checked.preview,
    });
  },
);
transferRouter.post("/commit/:kind", authorized, (req, res) => {
  const id = z
      .string()
      .regex(/^[a-f0-9]{48}$/)
      .parse(req.body.job),
    kind = req.params.kind;
  const result = transaction(() => {
    const job = get("SELECT * FROM import_jobs WHERE id=?", id);
    if (
      !job ||
      job.actor !== req.user.id ||
      job.session_token !== req.session.token ||
      job.kind !== kind
    )
      throw fail(404, "Pratinjau tidak ditemukan untuk sesi ini.");
    if (job.consumed)
      throw fail(409, "Impor sudah disimpan. Data tidak ditambahkan dua kali.");
    if (job.expires < Date.now())
      throw fail(409, "Pratinjau kedaluwarsa. Periksa file lagi.");
    const checked = validateRows(kind, JSON.parse(job.rows), req.user);
    if (
      checked.digest !== job.digest ||
      checked.preview.some((x) => x.status === "error")
    )
      throw fail(
        409,
        "Data kelas berubah sejak pratinjau. Periksa file lagi sebelum menyimpan.",
      );
    const credentials = [];
    for (const { record, fingerprint } of checked.ready) {
      insertRow(kind, record, req.user.id, credentials);
      run(
        "INSERT INTO imported_rows VALUES(?,?,?) ON CONFLICT(kind,fingerprint) DO UPDATE SET job_id=excluded.job_id",
        kind,
        fingerprint,
        id,
      );
    }
    run("UPDATE import_jobs SET consumed=1,rows='[]' WHERE id=?", id);
    audit(req.user.id, "import", kind, {
      count: checked.ready.length,
      job: id,
    });
    return { imported: checked.ready.length, credentials };
  });
  res.json(result);
});
transferRouter.get("/template/:kind", authorized, async (req, res) => {
  const c = datasets[req.params.kind];
  if (!c.importRoles.includes(req.user.role))
    throw fail(403, "Template hanya tersedia untuk petugas impor.");
  const format = z.enum(["csv", "xlsx"]).parse(req.query.format || "xlsx");
  return sendTable(res, {
    columns: c.columns,
    rows: [Object.fromEntries(c.columns.map((k, i) => [k, c.example[i]]))],
    format,
    filename: "MyClass-template-" + req.params.kind,
    title: "Template " + c.label,
  });
});
transferRouter.get("/export/:kind", authorized, async (req, res) => {
  const kind = req.params.kind,
    c = datasets[kind],
    format = z.enum(["csv", "xlsx", "pdf"]).parse(req.query.format || "xlsx"),
    start = z.iso.date().parse(req.query.start || "2000-01-01"),
    end = z.iso.date().parse(req.query.end || "2100-01-01");
  if (start > end)
    throw fail(400, "Tanggal mulai harus sebelum tanggal akhir.");
  const rows = exportRows(kind, req.user, start, end);
  if (rows.length > 5000)
    throw fail(400, "Maksimal 5000 baris. Persempit rentang tanggal.");
  audit(req.user.id, "export", kind, {
    format,
    count: rows.length,
    start,
    end,
  });
  return sendTable(res, {
    columns: c.columns,
    rows,
    format,
    filename: "MyClass-" + kind,
    title: c.label,
    subtitle:
      (get("SELECT value FROM settings WHERE key='demo'")
        ? "DATA DEMO FIKTIF | "
        : "") +
      rows.length +
      " baris" +
      (["anggota", "absensi", "pembayaran"].includes(kind)
        ? " | Data terbatas"
        : "") +
      " | Teks panjang PDF diringkas; CSV/Excel menyimpan isi lengkap.",
  });
});
