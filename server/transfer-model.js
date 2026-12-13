import { z } from "zod";
import { randomBytes } from "node:crypto";
import { all, get, run, hash, passwordHash } from "./db.js";
const text = (max = 200) => z.string().trim().min(1).max(max),
  optional = (max = 1500) => z.string().trim().max(max);
const integer = (max = 1e9) =>
  z.preprocess(
    (v) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v),
    z.number().int().min(1).max(max),
  );
const choice = (values) =>
  z.preprocess(
    (v) =>
      typeof v === "string"
        ? values.find((x) => x.toLowerCase() === v.toLowerCase()) || v
        : v,
    z.enum(values),
  );
const date = z.iso.date(),
  time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  yesNo = choice(["Ya", "Tidak"]);
const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"],
  everyone = ["admin", "sekretaris", "bendahara", "ketua", "siswa"],
  personal = everyone.filter((r) => r !== "admin");
export const fail = (status, message) =>
  Object.assign(new Error(message), { status });
export const fields = {
  nomor_absen: ["No. absen", "Bilangan bulat 1–9999."],
  nama: ["Nama lengkap", "Nama wajib diisi, maksimal 100 karakter."],
  email: ["Email", "Alamat email harus valid."],
  peran: ["Peran", "Pilih siswa, ketua, sekretaris, atau bendahara."],
  aktif: ["Akun aktif", "Isi Ya atau Tidak."],
  tanggal: ["Tanggal", "Gunakan YYYY-MM-DD."],
  status: ["Status", "Pilih Hadir, Sakit, Izin, atau Alpa."],
  catatan: [
    "Catatan",
    "Opsional, maksimal 1500 karakter; hanya untuk sekretaris.",
  ],
  jenis: ["Jenis", "Pilih masuk atau keluar."],
  nominal: ["Nominal", "Rupiah bulat positif tanpa Rp atau pemisah ribuan."],
  keterangan: [
    "Keterangan",
    "Wajib diisi, maksimal 200 karakter; hindari informasi pribadi.",
  ],
  nota: [
    "Nota",
    "Untuk pengeluaran: nama gambar PNG/JPEG yang dilampirkan, atau ID nota milik Anda.",
  ],
  periode: ["Periode", "Nama periode, maksimal 200 karakter."],
  iuran: ["Iuran per siswa", "Rupiah bulat positif tanpa pemisah ribuan."],
  hari: ["Hari", "Pilih Senin sampai Jumat."],
  jam_mulai: ["Jam mulai", "Gunakan HH:mm, misalnya 07:00."],
  jam_selesai: ["Jam selesai", "Harus setelah jam mulai, dengan format HH:mm."],
  mata_pelajaran: ["Mata pelajaran", "Wajib diisi, maksimal 200 karakter."],
  guru: ["Guru", "Wajib diisi, maksimal 200 karakter."],
  perlengkapan: ["Perlengkapan", "Opsional, maksimal 1500 karakter."],
  judul: ["Judul", "Wajib diisi, maksimal 200 karakter."],
  tipe: ["Jenis tugas", "Pilih Individu atau Kelompok."],
  tenggat: ["Tenggat", "Gunakan YYYY-MM-DD."],
  isi: ["Isi pengumuman", "Wajib diisi, maksimal 5000 karakter."],
  disematkan: ["Disematkan", "Isi Ya atau Tidak."],
};
const def = (
  label,
  icon,
  description,
  importRoles,
  exportRoles,
  shape,
  example,
) => ({
  label,
  icon,
  description,
  importRoles,
  exportRoles,
  schema: z.object(shape),
  columns: Object.keys(shape),
  example,
});
export const datasets = {
  anggota: def(
    "Anggota kelas",
    "user",
    "Akun anggota, nomor absen, email, dan peran.",
    ["admin"],
    ["admin"],
    {
      nomor_absen: integer(9999),
      nama: text(100),
      email: z
        .email()
        .max(200)
        .transform((v) => v.toLowerCase()),
      peran: choice(["siswa", "ketua", "sekretaris", "bendahara"]),
      aktif: yesNo,
    },
    [21, "Siswa Contoh", "contoh@kelas.demo", "siswa", "Ya"],
  ),
  absensi: def(
    "Absensi",
    "attendance",
    "Catatan kehadiran per siswa dan tanggal.",
    ["sekretaris"],
    personal,
    {
      tanggal: date,
      nomor_absen: integer(9999),
      status: choice(["Hadir", "Sakit", "Izin", "Alpa"]),
      catatan: optional(),
    },
    ["2026-12-14", 4, "Hadir", ""],
  ),
  kas: def(
    "Buku kas",
    "wallet",
    "Arus kas masuk/keluar dan nota pengeluaran.",
    ["bendahara"],
    everyone,
    {
      tanggal: date,
      jenis: choice(["masuk", "keluar"]),
      nominal: integer(),
      keterangan: text(),
      nota: optional(200),
    },
    ["2026-12-14", "masuk", 50000, "Donasi kegiatan kelas", ""],
  ),
  periode: def(
    "Periode iuran",
    "calendar",
    "Nama periode dan tagihan per siswa.",
    ["bendahara"],
    ["bendahara"],
    { periode: text(), iuran: integer() },
    ["Januari 2027", 20000],
  ),
  pembayaran: def(
    "Pembayaran iuran",
    "wallet",
    "Pembayaran yang otomatis masuk buku kas.",
    ["bendahara"],
    personal,
    {
      tanggal: date,
      nomor_absen: integer(9999),
      periode: text(),
      nominal: integer(),
    },
    ["2026-12-14", 4, "Desember 2026", 10000],
  ),
  pelajaran: def(
    "Jadwal pelajaran",
    "calendar",
    "Mata pelajaran, guru, jam, dan perlengkapan.",
    ["sekretaris"],
    everyone,
    {
      hari: choice(days),
      jam_mulai: time,
      jam_selesai: time,
      mata_pelajaran: text(),
      guru: text(),
      perlengkapan: optional(),
    },
    ["Senin", "13:00", "14:00", "Fisika", "Bu Nisa", "Buku praktik"],
  ),
  piket: def(
    "Jadwal piket",
    "broom",
    "Pembagian petugas piket mingguan.",
    ["sekretaris"],
    everyone,
    { hari: choice(days), nomor_absen: integer(9999) },
    ["Jumat", 4],
  ),
  tugas: def(
    "Tugas kelas",
    "tasks",
    "Tugas individu/kelompok dan tenggat.",
    ["sekretaris", "ketua"],
    everyone,
    {
      judul: text(),
      mata_pelajaran: text(),
      tipe: choice(["Individu", "Kelompok"]),
      tenggat: date,
    },
    ["Laporan percobaan", "Fisika", "Kelompok", "2026-12-20"],
  ),
  pengumuman: def(
    "Pengumuman",
    "bell",
    "Informasi kelas dan pengumuman yang disematkan.",
    ["ketua"],
    everyone,
    { judul: text(), isi: text(5000), disematkan: yesNo },
    [
      "Persiapan kegiatan kelas",
      "Bawa perlengkapan sesuai pembagian tugas.",
      "Tidak",
    ],
  ),
};
const student = (number) => {
  const u = get(
    "SELECT id FROM users WHERE number=? AND active=1 AND role!='admin'",
    number,
  );
  if (!u)
    throw fail(
      400,
      `Nomor absen ${number} tidak ditemukan atau nonaktif. Impor anggota terlebih dahulu.`,
    );
  return u.id;
};
function normalize(kind, r) {
  const n = { ...r };
  if (["absensi", "pembayaran", "piket"].includes(kind))
    n.user_id = student(r.nomor_absen);
  if (r.hari) n.day = days.indexOf(r.hari) + 1;
  if (kind === "anggota") n.active = r.aktif === "Ya" ? 1 : 0;
  if (kind === "absensi" && !["Sakit", "Izin"].includes(r.status))
    n.catatan = "";
  if (kind === "pelajaran" && r.jam_selesai <= r.jam_mulai)
    throw fail(400, "Jam selesai harus setelah jam mulai.");
  if (kind === "pembayaran") {
    const p = get("SELECT id,amount FROM periods WHERE label=?", r.periode);
    if (!p)
      throw fail(
        400,
        "Periode belum ditemukan. Impor periode iuran terlebih dahulu.",
      );
    n.period_id = p.id;
    n.due = p.amount;
  }
  return n;
}
function existing(kind, r) {
  switch (kind) {
    case "anggota": {
      const u = get(
        "SELECT * FROM users WHERE email=? OR number=?",
        r.email,
        r.nomor_absen,
      );
      if (!u) return false;
      if (
        u.email === r.email &&
        u.number === r.nomor_absen &&
        u.name === r.nama &&
        u.role === r.peran &&
        u.active === r.active
      )
        return true;
      throw fail(
        400,
        "Email atau nomor absen sudah digunakan. Ubah akun lama melalui Admin BPH.",
      );
    }
    case "absensi":
      return !!get(
        "SELECT id FROM attendance WHERE user_id=? AND date=?",
        r.user_id,
        r.tanggal,
      );
    case "kas":
      return !!get(
        "SELECT id FROM ledger WHERE date=? AND kind=? AND amount=? AND description=?",
        r.tanggal,
        r.jenis,
        r.nominal,
        r.keterangan,
      );
    case "periode": {
      const p = get("SELECT amount FROM periods WHERE label=?", r.periode);
      if (p && p.amount !== r.iuran)
        throw fail(400, "Periode ini sudah memiliki nominal iuran berbeda.");
      return !!p;
    }
    case "pembayaran":
      return !!get(
        "SELECT p.id FROM payments p JOIN ledger l ON l.id=p.ledger_id WHERE p.user_id=? AND p.period_id=? AND p.amount=? AND l.date=?",
        r.user_id,
        r.period_id,
        r.nominal,
        r.tanggal,
      );
    case "pelajaran":
      return !!get(
        "SELECT id FROM lessons WHERE day=? AND start=? AND subject=?",
        r.day,
        r.jam_mulai,
        r.mata_pelajaran,
      );
    case "piket":
      return !!get(
        "SELECT id FROM duties WHERE day=? AND user_id=?",
        r.day,
        r.user_id,
      );
    case "tugas":
      return !!get(
        "SELECT id FROM tasks WHERE title=? AND subject=? AND type=? AND deadline=?",
        r.judul,
        r.mata_pelajaran,
        r.tipe,
        r.tenggat,
      );
    case "pengumuman":
      return !!get(
        "SELECT id FROM announcements WHERE title=? AND body=? AND pinned=?",
        r.judul,
        r.isi,
        +(r.disematkan === "Ya"),
      );
  }
}
const keys = {
  anggota: (r) => r.email,
  absensi: (r) => [r.user_id, r.tanggal],
  kas: (r) => [r.tanggal, r.jenis, r.nominal, r.keterangan],
  periode: (r) => r.periode,
  pembayaran: (r) => [r.user_id, r.period_id, r.nominal, r.tanggal],
  pelajaran: (r) => [r.day, r.jam_mulai, r.mata_pelajaran],
  piket: (r) => [r.day, r.user_id],
  tugas: (r) => [r.judul, r.mata_pelajaran, r.tipe, r.tenggat],
  pengumuman: (r) => [r.judul, r.isi, r.disematkan],
};
export function validateRows(
  kind,
  rows,
  user,
  receiptMap = Object.create(null),
) {
  const seen = new Set(),
    memberNumbers = new Set(),
    planned = new Map(),
    ready = [],
    preview = [];
  rows.forEach((raw, index) => {
    const parsed = datasets[kind].schema.safeParse(raw);
    try {
      if (!parsed.success)
        throw fail(
          400,
          [...new Set(parsed.error.issues.map((i) => i.path[0]))]
            .map(
              (k) =>
                `${fields[k]?.[0] || "Data"}: ${fields[k]?.[1] || "Periksa nilainya."}`,
            )
            .join(" "),
        );
      const row = normalize(kind, parsed.data),
        key = JSON.stringify(keys[kind](row)),
        fingerprint = hash(kind + ":" + key);
      if (
        kind === "kas" &&
        row.jenis === "masuk" &&
        row.keterangan.startsWith("Iuran kelas • ")
      ) {
        preview.push({
          row: index + 2,
          status: "skip",
          message:
            "Iuran siswa: impor melalui Pembayaran iuran agar tidak tercatat dua kali.",
          values: parsed.data,
        });
        return;
      }
      if (
        seen.has(key) ||
        existing(kind, row) ||
        (["kas", "pembayaran"].includes(kind) &&
          get(
            "SELECT kind FROM imported_rows WHERE kind=? AND fingerprint=?",
            kind,
            fingerprint,
          ))
      ) {
        preview.push({
          row: index + 2,
          status: "skip",
          message: "Duplikat / sudah ada. Data lama tetap dipakai.",
          values: parsed.data,
        });
        return;
      }
      if (kind === "anggota" && memberNumbers.has(row.nomor_absen))
        throw fail(
          400,
          "Nomor absen dipakai lebih dari satu akun di file ini.",
        );
      if (kind === "kas") {
        const fileId = receiptMap[row.nota] || row.nota,
          file = fileId ? get("SELECT * FROM files WHERE id=?", fileId) : null,
          pending = Object.values(receiptMap).includes(fileId);
        if (row.jenis === "keluar" && !fileId)
          throw fail(
            400,
            "Nota wajib untuk pengeluaran. Isi kolom nota dengan nama gambar yang dilampirkan.",
          );
        if (
          fileId &&
          !pending &&
          (!file || file.owner !== user.id || file.kind !== "receipt")
        )
          throw fail(
            400,
            "Nota tidak ditemukan atau bukan milik Anda. Lampirkan gambar yang sesuai.",
          );
        row.file_id = fileId || null;
      }
      if (kind === "pembayaran") {
        const pair = row.user_id + ":" + row.period_id,
          paid = get(
            "SELECT COALESCE(sum(amount),0) n FROM payments WHERE user_id=? AND period_id=?",
            row.user_id,
            row.period_id,
          ).n;
        const amount = (planned.get(pair) || 0) + row.nominal;
        if (paid + amount > row.due)
          throw fail(400, "Total pembayaran melebihi sisa tagihan periode.");
        planned.set(pair, amount);
      }
      seen.add(key);
      if (kind === "anggota") memberNumbers.add(row.nomor_absen);
      ready.push({ record: row, fingerprint });
      preview.push({
        row: index + 2,
        status: "ready",
        message: "Siap ditambahkan.",
        values: parsed.data,
      });
    } catch (e) {
      preview.push({
        row: index + 2,
        status: "error",
        message: e.status
          ? e.message
          : "Data tidak valid. Periksa format dan referensinya.",
        values: raw,
      });
    }
  });
  return {
    ready,
    preview,
    digest: hash(
      JSON.stringify({ ready, states: preview.map((r) => [r.row, r.status]) }),
    ),
  };
}
export function insertRow(kind, r, actor, credentials) {
  switch (kind) {
    case "anggota": {
      const password = "MC!" + randomBytes(12).toString("base64url");
      run(
        "INSERT INTO users(name,email,password,role,number,active) VALUES(?,?,?,?,?,?)",
        r.nama,
        r.email,
        passwordHash(password),
        r.peran,
        r.nomor_absen,
        r.active,
      );
      credentials.push({ nama: r.nama, email: r.email, sandi_awal: password });
      break;
    }
    case "absensi":
      run(
        "INSERT INTO attendance(user_id,date,status,note) VALUES(?,?,?,?)",
        r.user_id,
        r.tanggal,
        r.status,
        r.catatan,
      );
      break;
    case "kas":
      run(
        "INSERT INTO ledger(date,kind,amount,description,file_id,created_by) VALUES(?,?,?,?,?,?)",
        r.tanggal,
        r.jenis,
        r.nominal,
        r.keterangan,
        r.file_id || null,
        actor,
      );
      break;
    case "periode":
      run("INSERT INTO periods(label,amount) VALUES(?,?)", r.periode, r.iuran);
      break;
    case "pembayaran": {
      const l = run(
        "INSERT INTO ledger(date,kind,amount,description,created_by) VALUES(?,'masuk',?,?,?)",
        r.tanggal,
        r.nominal,
        "Iuran kelas • " + r.periode,
        actor,
      ).lastInsertRowid;
      run(
        "INSERT INTO payments(user_id,period_id,amount,ledger_id) VALUES(?,?,?,?)",
        r.user_id,
        r.period_id,
        r.nominal,
        l,
      );
      break;
    }
    case "pelajaran":
      run(
        "INSERT INTO lessons(day,start,end,subject,teacher,supplies) VALUES(?,?,?,?,?,?)",
        r.day,
        r.jam_mulai,
        r.jam_selesai,
        r.mata_pelajaran,
        r.guru,
        r.perlengkapan,
      );
      break;
    case "piket":
      run("INSERT INTO duties(day,user_id) VALUES(?,?)", r.day, r.user_id);
      break;
    case "tugas":
      run(
        "INSERT INTO tasks(title,subject,type,deadline) VALUES(?,?,?,?)",
        r.judul,
        r.mata_pelajaran,
        r.tipe,
        r.tenggat,
      );
      break;
    case "pengumuman":
      run(
        "INSERT INTO announcements(title,body,pinned,author) VALUES(?,?,?,?)",
        r.judul,
        r.isi,
        +(r.disematkan === "Ya"),
        actor,
      );
      break;
  }
}
export function exportRows(kind, user, start, end) {
  switch (kind) {
    case "anggota":
      return all(
        "SELECT number nomor_absen,name nama,email,role peran,CASE WHEN active=1 THEN 'Ya' ELSE 'Tidak' END aktif FROM users WHERE role!='admin' ORDER BY number",
      );
    case "absensi":
      return all(
        `SELECT a.date tanggal,u.number nomor_absen,a.status,'' catatan FROM attendance a JOIN users u ON u.id=a.user_id WHERE a.date BETWEEN ? AND ? ${user.role === "sekretaris" ? "" : "AND a.user_id=?"} ORDER BY a.date,u.number`,
        start,
        end,
        ...(user.role === "sekretaris" ? [] : [user.id]),
      );
    case "kas":
      return all(
        "SELECT date tanggal,kind jenis,amount nominal,description keterangan,COALESCE(file_id,'') nota FROM ledger WHERE date BETWEEN ? AND ? ORDER BY date,id",
        start,
        end,
      );
    case "periode":
      return all("SELECT label periode,amount iuran FROM periods ORDER BY id");
    case "pembayaran":
      return all(
        `SELECT l.date tanggal,u.number nomor_absen,pr.label periode,p.amount nominal FROM payments p JOIN ledger l ON l.id=p.ledger_id JOIN users u ON u.id=p.user_id JOIN periods pr ON pr.id=p.period_id WHERE l.date BETWEEN ? AND ? ${user.role === "bendahara" ? "" : "AND p.user_id=?"} ORDER BY l.date,u.number`,
        start,
        end,
        ...(user.role === "bendahara" ? [] : [user.id]),
      );
    case "pelajaran":
      return all(
        "SELECT day,start jam_mulai,end jam_selesai,subject mata_pelajaran,teacher guru,supplies perlengkapan FROM lessons ORDER BY day,start",
      ).map(({ day, ...r }) => ({ hari: days[day - 1], ...r }));
    case "piket":
      return all(
        "SELECT d.day,u.number nomor_absen FROM duties d JOIN users u ON u.id=d.user_id ORDER BY d.day,u.number",
      ).map(({ day, ...r }) => ({ hari: days[day - 1], ...r }));
    case "tugas":
      return all(
        "SELECT title judul,subject mata_pelajaran,type tipe,deadline tenggat FROM tasks WHERE deadline BETWEEN ? AND ? ORDER BY deadline,id",
        start,
        end,
      );
    case "pengumuman":
      return all(
        "SELECT title judul,body isi,CASE WHEN pinned=1 THEN 'Ya' ELSE 'Tidak' END disematkan FROM announcements ORDER BY id",
      );
  }
}
