import { Router } from "express";
import { z } from "zod";
import { all, get, run, transaction, passwordHash, audit } from "./db.js";

export const roleNames = ["admin", "ketua", "sekretaris", "bendahara", "siswa"];
export function classInfo() {
  const s = Object.fromEntries(
    all(
      "SELECT key,value FROM settings WHERE key IN ('class_name','school_name','school_year','class_avatar','class_cover')",
    ).map((x) => [x.key, x.value]),
  );
  return {
    class_name: s.class_name || "XII Merdeka",
    school_name: s.school_name || "Ruang kelas kita",
    school_year: s.school_year || "2026 / 2027",
    avatar_url: s.class_avatar
      ? "/api/class-media/avatar?v=" + s.class_avatar
      : null,
    cover_url: s.class_cover
      ? "/api/class-media/cover?v=" + s.class_cover
      : null,
  };
}
const accountSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z
      .email()
      .max(200)
      .transform((x) => x.toLowerCase()),
    role: z.enum(roleNames),
    number: z.number().int().min(1).max(9999).nullable(),
    active: z.boolean().default(true),
  })
  .refine((x) => (x.role === "admin" ? x.number === null : x.number !== null), {
    message: "Nomor absen wajib untuk anggota, dan kosong untuk admin.",
  });
const err = (status, message) => Object.assign(new Error(message), { status });
const select = "SELECT id,name,email,role,number,active FROM users";
export const adminRouter = Router();
adminRouter.use((req, res, next) =>
  req.user.role === "admin"
    ? next()
    : next(err(403, "Halaman ini khusus admin BPH.")),
);
adminRouter.get("/users", (req, res) =>
  res.json(all(select + " ORDER BY role='admin' DESC,number,name")),
);
adminRouter.post("/users", (req, res) => {
  const b = accountSchema.parse(req.body);
  const password = z.string().min(12).max(200).parse(req.body.password);
  const userId = transaction(() => {
    const u = run(
      "INSERT INTO users(name,email,password,role,number,active) VALUES(?,?,?,?,?,?)",
      b.name,
      b.email,
      passwordHash(password),
      b.role,
      b.number,
      +b.active,
    );
    audit(req.user.id, "create_account", "user", {
      id: Number(u.lastInsertRowid),
      role: b.role,
    });
    return Number(u.lastInsertRowid);
  });
  res.status(201).json(get(select + " WHERE id=?", userId));
});
adminRouter.put("/users/:id", (req, res) => {
  const target = z.coerce.number().int().positive().parse(req.params.id),
    b = accountSchema.parse(req.body);
  transaction(() => {
    const old = get("SELECT * FROM users WHERE id=?", target);
    if (!old) throw err(404, "Akun tidak ditemukan.");
    if (
      target === req.user.id &&
      (b.role !== old.role || +b.active !== old.active)
    )
      throw err(
        400,
        "Anda tidak dapat mengubah peran atau menonaktifkan akun sendiri.",
      );
    if (
      old.role === "admin" &&
      old.active &&
      (b.role !== "admin" || !b.active) &&
      get("SELECT count(*) n FROM users WHERE role='admin' AND active=1").n <= 1
    )
      throw err(400, "Harus ada minimal satu admin BPH aktif.");
    run(
      "UPDATE users SET name=?,email=?,role=?,number=?,active=? WHERE id=?",
      b.name,
      b.email,
      b.role,
      b.number,
      +b.active,
      target,
    );
    if (
      b.role !== old.role ||
      +b.active !== old.active ||
      b.email !== old.email
    )
      run("DELETE FROM sessions WHERE user_id=?", target);
    audit(req.user.id, "update_account", "user", {
      id: target,
      role: b.role,
      active: b.active,
    });
  });
  res.json(get(select + " WHERE id=?", target));
});
adminRouter.post("/users/:id/password", (req, res) => {
  const target = z.coerce.number().int().positive().parse(req.params.id),
    password = z.string().min(12).max(200).parse(req.body.password);
  if (target === req.user.id)
    throw err(400, "Ubah sandi sendiri melalui Profil saya.");
  if (!get("SELECT id FROM users WHERE id=?", target))
    throw err(404, "Akun tidak ditemukan.");
  transaction(() => {
    run(
      "UPDATE users SET password=? WHERE id=?",
      passwordHash(password),
      target,
    );
    run("DELETE FROM sessions WHERE user_id=?", target);
    audit(req.user.id, "reset_password", "user", { id: target });
  });
  res.json({ ok: true });
});
adminRouter.put("/class", (req, res) => {
  const b = z
    .object({
      class_name: z.string().trim().min(2).max(80),
      school_name: z.string().trim().min(2).max(100),
      school_year: z.string().trim().min(4).max(30),
    })
    .parse(req.body);
  transaction(() => {
    for (const [k, v] of Object.entries(b))
      run(
        "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        k,
        v,
      );
    audit(req.user.id, "update_class", "settings");
  });
  res.json(classInfo());
});
