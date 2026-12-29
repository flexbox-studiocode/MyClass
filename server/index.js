import express from "express";
import helmet from "helmet";
import multer from "multer";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import writeXlsxFile from "write-excel-file/node";
import PDFDocument from "pdfkit";
import { adminRouter, classInfo } from "./admin.js";
import { transferRouter } from "./transfers.js";
import { classMediaRouter } from "./class-media.js";
import { classroomRouter, withRevision } from "./classroom.js";
import {
  db,
  all,
  get,
  run,
  hash,
  passwordHash,
  passwordMatch,
  transaction,
  audit,
  dataDir,
} from "./db.js";
const app = express();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = process.env.APP_ORIGIN || "http://localhost:3000";
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.APP_ORIGIN?.startsWith("https://") ||
    process.env.COOKIE_SECURE !== "true")
)
  throw new Error(
    "Production memerlukan APP_ORIGIN HTTPS dan COOKIE_SECURE=true",
  );
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { imgSrc: ["'self'", "data:", "blob:"] },
    },
  }),
);
app.use(express.json({ limit: "256kb" }));
const fail = (status, message) => Object.assign(new Error(message), { status });
const text = z.string().trim().min(1).max(200);
const note = z.string().trim().max(1500).default("");
const date = z.iso.date();
const id = z.number().int().positive();
const money = z.number().int().positive().max(1_000_000_000);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  number: u.number,
});
const isDemo = () => !!get("SELECT * FROM settings WHERE key='demo'");
app.get("/api/config", (req, res) =>
  res.json({ demo: isDemo(), classInfo: classInfo() }),
);
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const token = req.headers.cookie
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("mc_session="))
    ?.slice(11);
  if (token) {
    const s = get(
      "SELECT * FROM sessions WHERE token=? AND expires>?",
      hash(token),
      Date.now(),
    );
    if (s) {
      req.session = s;
      req.user = get("SELECT * FROM users WHERE id=? AND active=1", s.user_id);
    }
  }
  if (
    req.path.startsWith("/api/") &&
    req.method !== "GET" &&
    req.method !== "HEAD"
  ) {
    if (req.headers.origin !== origin)
      return next(fail(403, "Asal permintaan tidak diizinkan."));
    if (
      req.path !== "/api/login" &&
      (!req.session || req.headers["x-csrf-token"] !== req.session.csrf)
    )
      return next(
        fail(403, "Sesi atau token keamanan tidak valid. Muat ulang halaman."),
      );
  }
  next();
});
app.post("/api/login", (req, res) => {
  const b = z
    .object({ email: z.email().max(200), password: z.string().min(1).max(200) })
    .parse(req.body);
  const key = hash(req.socket.remoteAddress + ":" + b.email.toLowerCase()),
    now = Date.now();
  const attempt = get("SELECT * FROM login_attempts WHERE key=?", key);
  if (attempt && attempt.until > now && attempt.count >= 8)
    throw fail(429, "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");
  const u = get("SELECT * FROM users WHERE email=?", b.email.toLowerCase());
  if (!u || !u.active || !passwordMatch(b.password, u.password)) {
    run(
      "INSERT INTO login_attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END",
      key,
      now + 900000,
      now,
      now,
    );
    throw fail(401, "Email atau kata sandi salah.");
  }
  run("DELETE FROM login_attempts WHERE key=?", key);
  run("DELETE FROM sessions WHERE expires<?", now);
  if (req.session) run("DELETE FROM sessions WHERE token=?", req.session.token);
  const token = randomBytes(32).toString("hex"),
    csrf = randomBytes(24).toString("hex");
  run(
    "INSERT INTO sessions VALUES(?,?,?,?)",
    hash(token),
    u.id,
    csrf,
    now + 8 * 3600000,
  );
  res.cookie("mc_session", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 8 * 3600000,
    path: "/",
  });
  audit(u.id, "login", "session");
  res.json({ user: publicUser(u), csrf, demo: isDemo() });
});
app.use("/api", (req, res, next) =>
  req.user ? next() : next(fail(401, "Silakan masuk terlebih dahulu.")),
);
const roles =
  (...allowed) =>
  (req, res, next) =>
    allowed.includes(req.user.role)
      ? next()
      : next(fail(403, "Peran Anda tidak memiliki akses ini."));
app.use("/api/admin", adminRouter);
app.use("/api", classroomRouter);
app.use("/api/class-media", classMediaRouter);
app.use("/api/transfers", transferRouter);
app.get("/api/class", (req, res) => res.json(classInfo()));
app.get("/api/me", (req, res) =>
  res.json({
    user: publicUser(req.user),
    csrf: req.session.csrf,
    demo: !!get("SELECT * FROM settings WHERE key='demo'"),
  }),
);
app.post("/api/logout", (req, res) => {
  run("DELETE FROM sessions WHERE token=?", req.session.token);
  res.clearCookie("mc_session");
  res.json({ ok: true });
});
app.post("/api/password", (req, res) => {
  const b = z
    .object({
      current: z.string().max(200),
      password: z.string().min(12).max(200),
    })
    .parse(req.body);
  if (!passwordMatch(b.current, req.user.password))
    throw fail(400, "Kata sandi saat ini salah.");
  transaction(() => {
    run(
      "UPDATE users SET password=? WHERE id=?",
      passwordHash(b.password),
      req.user.id,
    );
    run("DELETE FROM sessions WHERE user_id=?", req.user.id);
    audit(req.user.id, "change_password", "user");
  });
  res.clearCookie("mc_session");
  res.json({ ok: true });
});
app.get("/api/students", (req, res) =>
  res.json(
    all(
      "SELECT id,name,number FROM users WHERE role!='admin' AND active=1 ORDER BY number",
    ),
  ),
);
app.get("/api/dashboard", (req, res) => {
  const total = get(
    "SELECT count(*) n FROM users WHERE role!='admin' AND active=1",
  ).n;
  const balance = get(
    "SELECT COALESCE(sum(CASE WHEN kind='masuk' THEN amount ELSE -amount END),0) n FROM ledger",
  ).n;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const attendance = all(
    "SELECT status,count(*) total FROM attendance WHERE date=? GROUP BY status",
    today,
  );
  res.json({
    total,
    balance,
    today,
    attendance,
    tasks: get("SELECT count(*) n FROM tasks WHERE deadline>=?", today).n,
  });
});
app.get("/api/attendance", (req, res) => {
  const start = date.parse(req.query.start || "2000-01-01"),
    end = date.parse(req.query.end || "2100-01-01");
  const official = req.user.role === "sekretaris";
  const rows = all(
    `SELECT a.*,u.name,u.number FROM attendance a JOIN users u ON u.id=a.user_id WHERE date BETWEEN ? AND ? ${official ? "" : "AND user_id=?"} ORDER BY date DESC,u.number`,
    ...[start, end, ...(official ? [] : [req.user.id])],
  );
  res.json(rows.map((r) => (official ? r : { ...r, note: "", file_id: null })));
});
function ownedFile(fileId, kind, user) {
  if (!fileId) return;
  const f = get("SELECT * FROM files WHERE id=?", fileId);
  if (!f || f.kind !== kind || f.owner !== user)
    throw fail(400, "Bukti tidak valid atau bukan milik Anda.");
}
app.post("/api/attendance", roles("sekretaris"), (req, res) => {
  const b = z
    .object({
      date,
      entries: z
        .array(
          z.object({
            user_id: id,
            status: z.enum(["Hadir", "Sakit", "Izin", "Alpa"]),
            note,
            file_id: z.string().nullable().optional(),
          }),
        )
        .min(1)
        .max(200),
    })
    .parse(req.body);
  if (new Set(b.entries.map((x) => x.user_id)).size !== b.entries.length)
    throw fail(400, "Siswa duplikat.");
  transaction(() => {
    for (const e of b.entries) {
      if (
        !get(
          "SELECT id FROM users WHERE id=? AND role!='admin' AND active=1",
          e.user_id,
        )
      )
        throw fail(400, "Siswa tidak ditemukan.");
      const prev = get(
        "SELECT * FROM attendance WHERE user_id=? AND date=?",
        e.user_id,
        b.date,
      );
      if (e.file_id && e.file_id !== prev?.file_id)
        ownedFile(e.file_id, "medical", req.user.id);
      const sensitive = ["Sakit", "Izin"].includes(e.status);
      run(
        "INSERT INTO attendance(user_id,date,status,note,file_id) VALUES(?,?,?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET status=excluded.status,note=excluded.note,file_id=excluded.file_id",
        e.user_id,
        b.date,
        e.status,
        sensitive ? e.note : "",
        sensitive ? e.file_id || null : null,
      );
    }
    audit(req.user.id, "save", "attendance", {
      date: b.date,
      count: b.entries.length,
    });
  });
  res.json({ ok: true });
});
app.post(
  "/api/files",
  roles("sekretaris", "bendahara"),
  upload.single("file"),
  (req, res) => {
    const kind = z.enum(["medical", "receipt"]).parse(req.body.kind);
    if (
      (kind === "medical" && req.user.role !== "sekretaris") ||
      (kind === "receipt" && req.user.role !== "bendahara")
    )
      throw fail(403, "Jenis bukti tidak sesuai peran.");
    const f = req.file;
    if (!f) throw fail(400, "Pilih berkas gambar.");
    const b = f.buffer;
    const mime = b
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ? "image/png"
      : b[0] === 255 && b[1] === 216 && b[2] === 255
        ? "image/jpeg"
        : null;
    if (!mime)
      throw fail(
        400,
        "Hanya gambar PNG atau JPEG dengan isi valid yang diterima.",
      );
    const fileId = randomBytes(24).toString("hex");
    writeFileSync(path.join(dataDir, "private", fileId), b, { flag: "wx" });
    run(
      "INSERT INTO files(id,owner,kind,mime,size) VALUES(?,?,?,?,?)",
      fileId,
      req.user.id,
      kind,
      mime,
      b.length,
    );
    audit(req.user.id, "upload", "file", { id: fileId, kind });
    res.status(201).json({ id: fileId });
  },
);
app.get("/api/files/:id", (req, res) => {
  const f = get("SELECT * FROM files WHERE id=?", req.params.id);
  if (!f) throw fail(404, "Berkas tidak ditemukan.");
  if (f.kind === "medical" && req.user.role !== "sekretaris")
    throw fail(403, "Surat hanya dapat diakses sekretaris.");
  if (
    f.kind === "receipt" &&
    !get("SELECT id FROM ledger WHERE file_id=?", f.id) &&
    !(f.owner === req.user.id && req.user.role === "bendahara")
  )
    throw fail(403, "Bukti belum dipublikasikan.");
  audit(req.user.id, "read", "file", { id: f.id, kind: f.kind });
  res
    .type(f.mime)
    .set(
      "Content-Disposition",
      `inline; filename="bukti.${f.mime === "image/png" ? "png" : "jpg"}"`,
    )
    .send(readFileSync(path.join(dataDir, "private", f.id)));
});
app.get("/api/ledger", (req, res) =>
  res.json(
    all(
      "SELECT id,date,kind,amount,description,file_id FROM ledger ORDER BY date DESC,id DESC",
    ),
  ),
);
app.post("/api/ledger", roles("bendahara"), (req, res) => {
  const b = z
    .object({
      date,
      kind: z.enum(["masuk", "keluar"]),
      amount: money,
      description: text,
      file_id: z.string().nullable().optional(),
    })
    .parse(req.body);
  if (b.kind === "keluar" && !b.file_id)
    throw fail(400, "Nota wajib untuk pengeluaran.");
  if (b.kind === "masuk" && b.description.startsWith("Iuran kelas • "))
    throw fail(400, "Gunakan Catat bayar untuk iuran siswa.");
  ownedFile(b.file_id, "receipt", req.user.id);
  transaction(() => {
    run(
      "INSERT INTO ledger(date,kind,amount,description,file_id,created_by) VALUES(?,?,?,?,?,?)",
      b.date,
      b.kind,
      b.amount,
      b.description,
      b.file_id || null,
      req.user.id,
    );
    audit(req.user.id, "create", "ledger", { kind: b.kind, amount: b.amount });
  });
  res.status(201).json({ ok: true });
});
app.get("/api/payments", (req, res) => {
  const staff = req.user.role === "bendahara";
  res.json({
    periods: all("SELECT * FROM periods ORDER BY id DESC"),
    payments: all(
      `SELECT p.*,u.name,u.number FROM payments p JOIN users u ON u.id=p.user_id ${staff ? "" : "WHERE user_id=?"}`,
      ...(staff ? [] : [req.user.id]),
    ),
  });
});
app.post("/api/periods", roles("bendahara"), (req, res) => {
  const b = z.object({ label: text, amount: money }).parse(req.body);
  transaction(() => {
    run("INSERT INTO periods(label,amount) VALUES(?,?)", b.label, b.amount);
    audit(req.user.id, "create", "period", {
      label: b.label,
      amount: b.amount,
    });
  });
  res.status(201).json({ ok: true });
});
app.post("/api/payments", roles("bendahara"), (req, res) => {
  const b = z
    .object({ user_id: id, period_id: id, amount: money, date })
    .parse(req.body);
  transaction(() => {
    const p = get("SELECT * FROM periods WHERE id=?", b.period_id);
    if (
      !p ||
      !get(
        "SELECT id FROM users WHERE id=? AND role!='admin' AND active=1",
        b.user_id,
      )
    )
      throw fail(400, "Siswa atau periode tidak valid.");
    const paid = get(
      "SELECT COALESCE(sum(amount),0) n FROM payments WHERE user_id=? AND period_id=?",
      b.user_id,
      b.period_id,
    ).n;
    if (paid + b.amount > p.amount)
      throw fail(400, "Pembayaran melebihi tagihan periode.");
    const l = run(
      "INSERT INTO ledger(date,kind,amount,description,created_by) VALUES(?,'masuk',?,?,?)",
      b.date,
      b.amount,
      "Iuran kelas • " + p.label,
      req.user.id,
    ).lastInsertRowid;
    run(
      "INSERT INTO payments(user_id,period_id,amount,ledger_id) VALUES(?,?,?,?)",
      b.user_id,
      b.period_id,
      b.amount,
      l,
    );
    audit(req.user.id, "pay", "payment", b);
  });
  res.status(201).json({ ok: true });
});
app.get("/api/lessons", (req, res) =>
  res.json(
    all("SELECT * FROM lessons ORDER BY day,start").map((r) =>
      withRevision("lessons", r),
    ),
  ),
);
const lesson = z
  .object({
    day: z.number().int().min(1).max(5),
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    subject: text,
    teacher: text,
    supplies: note,
  })
  .refine((b) => b.end > b.start, "Jam selesai harus setelah jam mulai.");
app.post("/api/lessons", roles("sekretaris"), (req, res) => {
  const b = lesson.parse(req.body);
  transaction(() => {
    run(
      "INSERT INTO lessons(day,start,end,subject,teacher,supplies) VALUES(?,?,?,?,?,?)",
      b.day,
      b.start,
      b.end,
      b.subject,
      b.teacher,
      b.supplies,
    );
    audit(req.user.id, "create", "lesson", { subject: b.subject });
  });
  res.status(201).json({ ok: true });
});
app.get("/api/duties", (req, res) => {
  const d = date.parse(req.query.date);
  res.json({
    duties: all(
      "SELECT d.*,u.name FROM duties d JOIN users u ON u.id=d.user_id ORDER BY day,u.number",
    ),
    checks: all("SELECT * FROM duty_checks WHERE date=?", d),
  });
});
app.post("/api/duties", roles("sekretaris"), (req, res) => {
  const b = z
    .object({ day: z.number().int().min(1).max(5), user_id: id })
    .parse(req.body);
  transaction(() => {
    if (
      !get(
        "SELECT id FROM users WHERE id=? AND role!='admin' AND active=1",
        b.user_id,
      )
    )
      throw fail(400, "Pilih anggota kelas yang aktif.");
    run("INSERT INTO duties(day,user_id) VALUES(?,?)", b.day, b.user_id);
    audit(req.user.id, "assign", "duty", b);
  });
  res.status(201).json({ ok: true });
});
app.post("/api/duty-check", (req, res) => {
  const b = z
    .object({
      date,
      duty_id: id,
      task: z.enum([
        "Menyapu",
        "Mengepel",
        "Menghapus papan",
        "Membuang sampah",
      ]),
      done: z.boolean(),
    })
    .parse(req.body);
  const d = get("SELECT * FROM duties WHERE id=?", b.duty_id);
  if (!d) throw fail(404, "Petugas tidak ditemukan.");
  if (req.user.role !== "sekretaris" && d.user_id !== req.user.id)
    throw fail(403, "Hanya ceklis piket sendiri yang dapat diubah.");
  const day = new Date(b.date + "T12:00:00+07:00").getUTCDay();
  if (day !== d.day) throw fail(400, "Tanggal tidak sesuai jadwal piket.");
  transaction(() => {
    run(
      "INSERT INTO duty_checks VALUES(?,?,?,?) ON CONFLICT(date,duty_id,task) DO UPDATE SET done=excluded.done",
      b.date,
      b.duty_id,
      b.task,
      +b.done,
    );
    audit(req.user.id, "check", "duty", b);
  });
  res.json({ ok: true });
});
app.get("/api/tasks", (req, res) =>
  res.json(
    all(
      "SELECT t.*,COALESCE(c.done,0) done FROM tasks t LEFT JOIN task_checks c ON t.id=c.task_id AND c.user_id=? ORDER BY deadline",
      req.user.id,
    ).map((r) => withRevision("tasks", r)),
  ),
);
app.post("/api/tasks", roles("ketua", "sekretaris"), (req, res) => {
  const b = z
    .object({
      title: text,
      subject: text,
      type: z.enum(["Individu", "Kelompok"]),
      deadline: date,
    })
    .parse(req.body);
  transaction(() => {
    run(
      "INSERT INTO tasks(title,subject,type,deadline) VALUES(?,?,?,?)",
      b.title,
      b.subject,
      b.type,
      b.deadline,
    );
    audit(req.user.id, "create", "task", { title: b.title });
  });
  res.status(201).json({ ok: true });
});
app.post("/api/tasks/:id/check", (req, res) => {
  if (req.user.role === "admin")
    throw fail(403, "Admin BPH hanya memantau tugas kelas.");
  const b = z.object({ done: z.boolean() }).parse(req.body);
  const task = id.parse(Number(req.params.id));
  if (!get("SELECT id FROM tasks WHERE id=?", task))
    throw fail(404, "Tugas tidak ditemukan.");
  transaction(() => {
    run(
      "INSERT INTO task_checks VALUES(?,?,?) ON CONFLICT(task_id,user_id) DO UPDATE SET done=excluded.done",
      task,
      req.user.id,
      +b.done,
    );
    audit(req.user.id, "check", "task", { task, done: b.done });
  });
  res.json({ ok: true });
});
app.get("/api/announcements", (req, res) =>
  res.json(
    all(
      "SELECT a.*,u.name author_name FROM announcements a JOIN users u ON u.id=a.author ORDER BY pinned DESC,a.id DESC",
    ).map((r) => withRevision("announcements", r)),
  ),
);
app.post("/api/announcements", roles("ketua"), (req, res) => {
  const b = z
    .object({
      title: text,
      body: z.string().trim().min(1).max(5000),
      pinned: z.boolean(),
    })
    .parse(req.body);
  transaction(() => {
    run(
      "INSERT INTO announcements(title,body,pinned,author) VALUES(?,?,?,?)",
      b.title,
      b.body,
      +b.pinned,
      req.user.id,
    );
    audit(req.user.id, "publish", "announcement", { title: b.title });
  });
  res.status(201).json({ ok: true });
});
for (const [resource, table, allowed] of [
  ["lessons", "lessons", ["sekretaris"]],
  ["duties", "duties", ["sekretaris"]],
  ["tasks", "tasks", ["sekretaris", "ketua"]],
  ["announcements", "announcements", ["ketua"]],
]) {
  app.delete("/api/" + resource + "/:id", roles(...allowed), (req, res) => {
    const n = id.parse(Number(req.params.id));
    transaction(() => {
      if (!get(`SELECT id FROM ${table} WHERE id=?`, n))
        throw fail(404, "Data tidak ditemukan.");
      run(`DELETE FROM ${table} WHERE id=?`, n);
      audit(req.user.id, "delete", resource, { id: n });
    });
    res.json({ ok: true });
  });
}
app.get("/api/audit", roles("ketua", "admin"), (req, res) =>
  res.json(
    all(
      "SELECT a.id,a.action,a.entity,a.created,u.name FROM audit a LEFT JOIN users u ON u.id=a.actor ORDER BY a.id DESC LIMIT 200",
    ),
  ),
);
app.get(
  "/api/approvals",
  roles("ketua", "sekretaris", "bendahara"),
  (req, res) =>
    res.json(
      all(
        "SELECT a.*,u.name FROM approvals a JOIN users u ON u.id=a.actor ORDER BY a.id DESC",
      ),
    ),
);
app.post("/api/approvals", roles("ketua"), (req, res) => {
  const b = z
    .object({ start: date, end: date, type: z.enum(["absensi", "kas"]) })
    .parse(req.body);
  if (b.start > b.end) throw fail(400, "Rentang tanggal tidak valid.");
  transaction(() => {
    run(
      "INSERT INTO approvals(start,end,type,actor) VALUES(?,?,?,?)",
      b.start,
      b.end,
      b.type,
      req.user.id,
    );
    audit(req.user.id, "approve", "report", b);
  });
  res.json({ ok: true });
});
app.get("/api/reports", (req, res) => {
  const b = z
    .object({
      type: z.enum(["absensi", "kas"]),
      format: z.enum(["csv", "xlsx", "pdf"]),
      start: date,
      end: date,
    })
    .parse(req.query);
  if (b.start > b.end) throw fail(400, "Rentang tanggal tidak valid.");
  if (
    (b.type === "absensi" && req.user.role !== "sekretaris") ||
    (b.type === "kas" && req.user.role !== "bendahara")
  )
    throw fail(403, "Ekspor laporan hanya untuk petugas modul.");
  const rows =
    b.type === "absensi"
      ? all(
          `SELECT u.number Nomor,u.name Nama,SUM(a.status='Hadir') Hadir,SUM(a.status='Sakit') Sakit,SUM(a.status='Izin') Izin,SUM(a.status='Alpa') Alpa,ROUND(100.0*SUM(a.status='Hadir')/COUNT(*),1) Persen FROM attendance a JOIN users u ON u.id=a.user_id WHERE a.date BETWEEN ? AND ? GROUP BY u.id ORDER BY u.number`,
          b.start,
          b.end,
        )
      : all(
          "SELECT date Tanggal,kind Jenis,description Keterangan,amount Nominal FROM ledger WHERE date BETWEEN ? AND ? ORDER BY date,id",
          b.start,
          b.end,
        );
  const columns =
    b.type === "absensi"
      ? ["Nomor", "Nama", "Hadir", "Sakit", "Izin", "Alpa", "Persen"]
      : ["Tanggal", "Jenis", "Keterangan", "Nominal"];
  audit(req.user.id, "export", b.type, {
    start: b.start,
    end: b.end,
    format: b.format,
  });
  res.attachment(`MyClass-${b.type}-${b.start}.${b.format}`);
  const safe = (v) =>
    typeof v === "string" && /^[=+@\-\t\r\n]/.test(v) ? "'" + v : v;
  if (b.format === "csv") {
    const line = (a) =>
      a
        .map((v) => '"' + String(safe(v ?? "")).replaceAll('"', '""') + '"')
        .join(",");
    res
      .type("text/csv")
      .send(
        "\uFEFF" +
          [
            line(columns),
            ...rows.map((r) => line(columns.map((k) => r[k]))),
          ].join("\r\n"),
      );
  } else if (b.format === "xlsx") {
    const data = [
      columns.map((value) => ({
        value,
        fontWeight: "bold",
        color: "#FFFFFF",
        backgroundColor: "#2563EB",
      })),
      ...rows.map((r) => columns.map((k) => ({ value: r[k] }))),
    ];
    res.type(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    writeXlsxFile(data, {
      sheet: "Laporan",
      columns: columns.map((k) => ({ width: k === "Keterangan" ? 45 : 25 })),
    })
      .toBuffer()
      .then((buffer) => res.send(buffer))
      .catch((e) => res.destroy(e));
  } else {
    res.type("application/pdf");
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    doc.pipe(res);
    const header = () => {
      doc
        .fontSize(18)
        .fillColor("#2563EB")
        .text("MyClass / Laporan " + b.type);
      doc
        .fontSize(10)
        .fillColor("#475569")
        .text(
          `${b.start} - ${b.end} | ${isDemo() ? "DATA DEMO FIKTIF" : "Laporan resmi kelas"}`,
        );
      doc.moveDown();
      doc.fontSize(10).fillColor("#0F172A").text(columns.join("  |  "));
      doc.moveDown(0.5);
    };
    header();
    for (const r of rows) {
      if (doc.y > 730) {
        doc.addPage();
        header();
      }
      doc
        .fontSize(9)
        .text(columns.map((k) => r[k]).join("  |  "), { width: 510 });
      doc.moveDown(0.4);
    }
    if (!rows.length) doc.text("Belum ada data pada rentang ini.");
    doc.end();
  }
});
app.use(express.static(path.join(root, "public"), { index: "index.html" }));
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Endpoint tidak ditemukan." }),
);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const uploadError = err instanceof multer.MulterError;
  const status =
    err instanceof z.ZodError
      ? 400
      : uploadError
        ? 400
        : err.code?.startsWith("SQLITE_CONSTRAINT") ||
            (err.errcode & 255) === 19
          ? 409
          : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error:
      err instanceof z.ZodError
        ? "Data tidak valid. Periksa seluruh kolom."
        : uploadError
          ? err.code === "LIMIT_FILE_SIZE"
            ? req.originalUrl.startsWith("/api/transfers/")
              ? "Setiap file impor atau nota maksimal 2 MB."
              : req.originalUrl.startsWith("/api/class-media/")
                ? "Ukuran foto kelas maksimal 5 MB."
                : "Ukuran bukti maksimal 5 MB."
            : req.originalUrl.startsWith("/api/class-media/")
              ? "Pilih satu foto JPG, PNG, atau WebP untuk diunggah."
              : "Unggahan tidak sesuai formulir. Impor menerima satu file data dan maksimal 20 nota."
          : status === 409 && !err.status
            ? "Data duplikat atau relasi tidak valid."
            : status === 500
              ? "Terjadi kesalahan server."
              : err.message,
  });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log(`MyClass siap di ${origin} (port ${port})`),
);
