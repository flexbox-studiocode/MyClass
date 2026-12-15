import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { dataDir, get, run, transaction, audit } from "./db.js";
const directory = path.join(dataDir, "class-media");
mkdirSync(directory, { recursive: true });
const fail = (status, message) => Object.assign(new Error(message), { status });
const validKind = (k) => ["avatar", "cover"].includes(k);
const key = (k) => "class_" + k;
const tokenValid = (v) => /^[a-f0-9]{48}$/.test(v || "");
const filePath = (id) => path.join(directory, id + ".webp");
const remove = (id) => {
  if (tokenValid(id)) {
    try {
      unlinkSync(filePath(id));
    } catch (e) {
      if (e.code !== "ENOENT")
        console.error("Gagal membersihkan media kelas:", e.code);
    }
  }
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
});
export const classMediaRouter = Router();
classMediaRouter.param("kind", (req, res, next, kind) =>
  validKind(kind)
    ? next()
    : next(fail(404, "Jenis foto kelas tidak ditemukan.")),
);
// Mounted after authentication; the files are never served from a static directory.
classMediaRouter.get("/:kind", (req, res) => {
  const id = get(
    "SELECT value FROM settings WHERE key=?",
    key(req.params.kind),
  )?.value;
  if (!tokenValid(id)) throw fail(404, "Foto kelas belum diunggah.");
  let content;
  try {
    content = readFileSync(filePath(id));
  } catch (e) {
    if (e.code === "ENOENT") throw fail(404, "Foto kelas tidak ditemukan.");
    throw e;
  }
  res
    .set("Cache-Control", "private, no-store")
    .set(
      "Content-Disposition",
      'inline; filename="MyClass-' + req.params.kind + '.webp"',
    )
    .type("image/webp")
    .send(content);
});
classMediaRouter.use((req, res, next) =>
  req.user.role === "admin"
    ? next()
    : next(fail(403, "Hanya admin BPH yang dapat mengubah foto kelas.")),
);
classMediaRouter.post("/:kind", upload.single("file"), async (req, res) => {
  if (!req.file) throw fail(400, "Pilih foto kelas terlebih dahulu.");
  let output;
  try {
    const image = sharp(req.file.buffer, {
        limitInputPixels: 24_000_000,
        failOn: "warning",
      }),
      meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages || 1) > 1)
      throw fail(400, "Pilih gambar JPG, PNG, atau WebP tanpa animasi.");
    if (!meta.width || !meta.height || meta.width < 64 || meta.height < 64)
      throw fail(400, "Ukuran gambar minimal 64 × 64 piksel.");
    const avatar = req.params.kind === "avatar";
    output = await image
      .rotate()
      .resize(avatar ? 512 : 1600, avatar ? 512 : 600, {
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch (e) {
    if (e.status) throw e;
    throw fail(
      400,
      "Gambar tidak dapat dibaca atau terlalu besar. Pilih JPG, PNG, atau WebP maksimal 5 MB dan 24 megapiksel.",
    );
  }
  const id = randomBytes(24).toString("hex"),
    old = get(
      "SELECT value FROM settings WHERE key=?",
      key(req.params.kind),
    )?.value;
  writeFileSync(filePath(id), output, { flag: "wx" });
  try {
    transaction(() => {
      if (
        !get(
          "SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE u.id=? AND u.role='admin' AND u.active=1 AND s.token=? AND s.expires>?",
          req.user.id,
          req.session.token,
          Date.now(),
        )
      )
        throw fail(
          403,
          "Sesi admin berubah. Masuk kembali sebelum mengunggah foto.",
        );
      run(
        "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        key(req.params.kind),
        id,
      );
      audit(req.user.id, "update_class_photo", "settings", {
        kind: req.params.kind,
      });
    });
  } catch (e) {
    remove(id);
    throw e;
  }
  remove(old);
  res.status(201).json({
    kind: req.params.kind,
    url: "/api/class-media/" + req.params.kind + "?v=" + id,
  });
});
classMediaRouter.delete("/:kind", (req, res) => {
  const old = get(
    "SELECT value FROM settings WHERE key=?",
    key(req.params.kind),
  )?.value;
  transaction(() => {
    run("DELETE FROM settings WHERE key=?", key(req.params.kind));
    if (old)
      audit(req.user.id, "remove_class_photo", "settings", {
        kind: req.params.kind,
      });
  });
  remove(old);
  res.json({ ok: true });
});
