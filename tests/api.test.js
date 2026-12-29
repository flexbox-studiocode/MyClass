import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";
import sharp from "sharp";
import { existsSync, readdirSync } from "node:fs";
const base = "http://localhost:3101";
let server;
const sessions = {};
let logs = "";
const env = {
  ...process.env,
  DATA_DIR: path.resolve("test-results/api-" + randomUUID()),
  PORT: "3101",
  APP_ORIGIN: base,
  HOST: "127.0.0.1",
};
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
  server.stdout.on("data", (x) => (logs += x));
  server.stderr.on("data", (x) => (logs += x));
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
  assert.ok(ready, logs);
  for (const role of ["admin", "sekretaris", "bendahara", "ketua", "siswa"]) {
    const r = await fetch(base + "/api/login", {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: role + "@myclass.demo",
        password: "MyClassDemo!2026",
      }),
    });
    assert.equal(r.status, 200);
    const b = await r.json();
    sessions[role] = {
      cookie: r.headers.get("set-cookie").split(";")[0],
      csrf: b.csrf,
      id: b.user.id,
    };
  }
});
after(() => server?.kill());
async function classPhoto(role, kind, buffer, headers = {}) {
  const fd = new FormData();
  if (buffer)
    fd.append("file", new Blob([buffer], { type: "image/png" }), "foto.png");
  return fetch(base + "/api/class-media/" + kind, {
    method: "POST",
    headers: {
      Origin: base,
      Cookie: sessions[role]?.cookie || "",
      "X-CSRF-Token": sessions[role]?.csrf || "",
      ...headers,
    },
    body: fd,
  });
}
async function req(role, url, body, method = "POST", extra = {}) {
  const s = sessions[role] || {};
  return fetch(base + "/api" + url, {
    method,
    headers: {
      Origin: base,
      "Content-Type": "application/json",
      Cookie: s.cookie || "",
      "X-CSRF-Token": s.csrf || "",
      ...extra,
    },
    ...(method === "GET" ? {} : { body: JSON.stringify(body || {}) }),
  });
}
const json = async (role, url) => (await req(role, url, null, "GET")).json();
test("autentikasi, sesi HttpOnly, CSRF, asal permintaan dan brute force", async () => {
  assert.equal((await fetch(base + "/api/students")).status, 401);
  assert.equal(
    (
      await req("siswa", "/tasks/1/check", { done: true }, "POST", {
        "X-CSRF-Token": "palsu",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("siswa", "/tasks/1/check", { done: true }, "POST", {
        Origin: "https://asing.example",
      })
    ).status,
    403,
  );
  const login = await fetch(base + "/api/login", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "siswa@myclass.demo",
      password: "MyClassDemo!2026",
    }),
  });
  assert.match(login.headers.get("set-cookie"), /HttpOnly/);
  assert.match(login.headers.get("set-cookie"), /SameSite=Strict/);
  for (let i = 0; i < 8; i++)
    assert.equal(
      (
        await req(null, "/login", {
          email: "asing@myclass.demo",
          password: "salah",
        })
      ).status,
      401,
    );
  assert.equal(
    (
      await req(null, "/login", {
        email: "asing@myclass.demo",
        password: "salah",
      })
    ).status,
    429,
  );
});
test("RBAC melarang lintas modul meskipun memanggil API langsung", async () => {
  for (const role of ["bendahara", "ketua", "siswa"])
    assert.equal(
      (
        await req(role, "/attendance", {
          date: "2026-12-10",
          entries: [{ user_id: 1, status: "Hadir" }],
        })
      ).status,
      403,
    );
  for (const role of ["sekretaris", "ketua", "siswa"])
    assert.equal(
      (
        await req(role, "/ledger", {
          date: "2026-12-10",
          kind: "masuk",
          amount: 100,
          description: "x",
        })
      ).status,
      403,
    );
  for (const role of ["sekretaris", "bendahara", "siswa"])
    assert.equal(
      (
        await req(role, "/announcements", {
          title: "x",
          body: "x",
          pinned: false,
        })
      ).status,
      403,
    );
  assert.equal((await req("siswa", "/audit", null, "GET")).status, 403);
});
let medical, receipt;
async function upload(role, kind, buffer) {
  const fd = new FormData();
  fd.append("kind", kind);
  fd.append("file", new Blob([buffer], { type: "image/png" }), "bukti.png");
  return fetch(base + "/api/files", {
    method: "POST",
    headers: {
      Origin: base,
      Cookie: sessions[role].cookie,
      "X-CSRF-Token": sessions[role].csrf,
    },
    body: fd,
  });
}
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
  "base64",
);
test("unggah bukti privat, jenis file, pembatasan kesehatan dan nota", async () => {
  assert.equal((await upload("bendahara", "medical", png)).status, 403);
  assert.equal(
    (await upload("sekretaris", "medical", Buffer.from("<svg>script</svg>")))
      .status,
    400,
  );
  let r = await upload("sekretaris", "medical", png);
  assert.equal(r.status, 201);
  medical = (await r.json()).id;
  r = await upload("bendahara", "receipt", png);
  receipt = (await r.json()).id;
  assert.equal(
    (await req("sekretaris", "/files/" + medical, null, "GET")).status,
    200,
  );
  for (const role of ["bendahara", "ketua", "siswa"])
    assert.equal(
      (await req(role, "/files/" + medical, null, "GET")).status,
      403,
    );
  assert.equal(
    (await req("siswa", "/files/" + receipt, null, "GET")).status,
    403,
  );
  assert.equal((await fetch(base + "/data/private/" + medical)).status, 404);
});
test("absensi tersimpan, privasi respons, validasi dan transaksi atomik", async () => {
  assert.equal(
    (
      await req("sekretaris", "/attendance", {
        date: "2026-12-10",
        entries: [
          {
            user_id: 4,
            status: "Sakit",
            note: "Catatan rahasia",
            file_id: medical,
          },
          { user_id: 1, status: "Hadir" },
        ],
      })
    ).status,
    200,
  );
  let rows = await json(
    "sekretaris",
    "/attendance?start=2026-12-10&end=2026-12-10",
  );
  assert.equal(rows.length, 2);
  assert.equal(rows.find((x) => x.user_id === 4).file_id, medical);
  rows = await json("siswa", "/attendance?start=2026-12-10&end=2026-12-10");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, 4);
  assert.equal(rows[0].note, "");
  assert.equal(rows[0].file_id, null);
  assert.equal(
    (
      await req("sekretaris", "/attendance", {
        date: "2026-02-30",
        entries: [],
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("sekretaris", "/attendance", {
        date: "2026-12-10",
        entries: [
          { user_id: 1, status: "Alpa" },
          { user_id: 99999, status: "Hadir" },
        ],
      })
    ).status,
    400,
  );
  rows = await json(
    "sekretaris",
    "/attendance?start=2026-12-10&end=2026-12-10",
  );
  assert.equal(rows.find((x) => x.user_id === 1).status, "Hadir");
});
test("kas publik, nota wajib, pembayaran privat dan pencegahan bayar berlebih", async () => {
  assert.equal(
    (
      await req("bendahara", "/ledger", {
        date: "2026-12-10",
        kind: "keluar",
        amount: 30000,
        description: "Alat kebersihan",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("bendahara", "/ledger", {
        date: "2026-12-10",
        kind: "keluar",
        amount: -1,
        description: "Alat",
        file_id: receipt,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("bendahara", "/ledger", {
        date: "2026-12-10",
        kind: "keluar",
        amount: 30000,
        description: "Alat kebersihan",
        file_id: receipt,
      })
    ).status,
    201,
  );
  assert.equal(
    (await req("siswa", "/files/" + receipt, null, "GET")).status,
    200,
  );
  const ledger = await json("siswa", "/ledger");
  assert.ok(ledger.length);
  assert.ok(ledger.every((x) => !("user_id" in x) && !("created_by" in x)));
  const p = await json("siswa", "/payments");
  assert.ok(p.payments.every((x) => x.user_id === 4));
  const chair = await json("ketua", "/payments");
  assert.ok(chair.payments.every((x) => x.user_id === 3));
  assert.equal(
    (
      await req("bendahara", "/payments", {
        user_id: 9,
        period_id: 1,
        amount: 10000,
        date: "2026-12-10",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await req("bendahara", "/payments", {
        user_id: 9,
        period_id: 1,
        amount: 15000,
        date: "2026-12-10",
      })
    ).status,
    400,
  );
  assert.equal((await json("siswa", "/dashboard")).balance, 140000);
});
test("jadwal, piket, tugas pribadi, pengumuman dan audit", async () => {
  assert.equal(
    (
      await req("sekretaris", "/lessons", {
        day: 1,
        start: "09:00",
        end: "08:00",
        subject: "Uji",
        teacher: "Guru",
        supplies: "",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("sekretaris", "/lessons", {
        day: 1,
        start: "13:00",
        end: "14:00",
        subject: "Uji",
        teacher: "Guru",
        supplies: "Buku",
      })
    ).status,
    201,
  );
  assert.equal(
    (await req("siswa", "/tasks/1/check", { done: true })).status,
    200,
  );
  assert.equal((await json("siswa", "/tasks"))[0].done, 1);
  assert.equal((await json("ketua", "/tasks"))[0].done, 0);
  const duties = await json("siswa", "/duties?date=2026-12-10");
  const own = duties.duties.find((d) => d.user_id === 4),
    other = duties.duties.find((d) => d.user_id !== 4);
  assert.equal(
    (
      await req("siswa", "/duty-check", {
        date: "2026-12-10",
        duty_id: own.id,
        task: "Menyapu",
        done: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req("siswa", "/duty-check", {
        date: "2026-12-11",
        duty_id: own.id,
        task: "Menyapu",
        done: true,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("siswa", "/duty-check", {
        date: "2026-12-10",
        duty_id: other.id,
        task: "Menyapu",
        done: true,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("ketua", "/announcements", {
        title: "Rapat kelas",
        body: "Besok pagi.",
        pinned: true,
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await req("ketua", "/approvals", {
        type: "kas",
        start: "2026-12-01",
        end: "2026-12-10",
      })
    ).status,
    200,
  );
  const audit = await json("ketua", "/audit");
  assert.ok(audit.some((x) => x.action === "approve"));
  assert.ok(audit.every((x) => !("detail" in x)));
});
test("PDF, CSV dan Excel valid, tidak membocorkan surat atau identitas pembayaran", async () => {
  for (const [role, type] of [
    ["sekretaris", "absensi"],
    ["bendahara", "kas"],
  ])
    for (const format of ["csv", "xlsx", "pdf"]) {
      const r = await req(
        role,
        `/reports?type=${type}&format=${format}&start=2026-12-01&end=2026-12-31`,
        null,
        "GET",
      );
      assert.equal(r.status, 200);
      const buffer = Buffer.from(await r.arrayBuffer());
      assert.ok(buffer.length > 50);
      if (format === "pdf")
        assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
      if (format === "csv") {
        assert.ok(!buffer.toString().includes("Catatan rahasia"));
        assert.ok(!buffer.toString().includes(medical));
      }
      if (format === "xlsx") {
        const files = unzipSync(buffer);
        assert.ok(files["xl/worksheets/sheet1.xml"]);
        assert.match(strFromU8(files["xl/workbook.xml"]), /Laporan/);
      }
    }
  assert.equal(
    (
      await req(
        "siswa",
        "/reports?type=absensi&format=csv&start=2026-12-01&end=2026-12-31",
        null,
        "GET",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await req(
        "ketua",
        "/reports?type=kas&format=csv&start=2026-12-01&end=2026-12-31",
        null,
        "GET",
      )
    ).status,
    403,
  );
});
test("admin BPH mengelola akun dan identitas tanpa akses surat medis atau mutasi kas", async () => {
  for (const role of ["sekretaris", "bendahara", "ketua", "siswa"]) {
    assert.equal((await req(role, "/admin/users", null, "GET")).status, 403);
    assert.equal(
      (
        await req(
          role,
          "/admin/class",
          { class_name: "Uji", school_name: "Uji", school_year: "2026" },
          "PUT",
        )
      ).status,
      403,
    );
  }
  assert.equal(
    (await req("admin", "/files/" + medical, null, "GET")).status,
    403,
  );
  assert.equal(
    (
      await req("admin", "/ledger", {
        date: "2026-12-12",
        kind: "masuk",
        amount: 100,
        description: "Dilarang",
      })
    ).status,
    403,
  );
  assert.equal(
    (await req("admin", "/attendance", { date: "2026-12-12", entries: [] }))
      .status,
    403,
  );
  assert.equal((await req("admin", "/audit", null, "GET")).status, 200);
  assert.ok((await json("admin", "/payments")).payments.length === 0);
  const roster = await json("admin", "/students");
  assert.equal(roster.length, 12);
  assert.ok(roster.every((x) => x.id !== sessions.admin.id));
  const payload = {
    name: "Anggota Uji",
    email: "anggota-uji@myclass.demo",
    role: "siswa",
    number: 14,
    active: true,
    password: "SandiAwalUji!2026",
  };
  assert.equal(
    (await req("admin", "/admin/users", { ...payload, number: null })).status,
    400,
  );
  assert.equal(
    (await req("admin", "/admin/users", { ...payload, password: "pendek" }))
      .status,
    400,
  );
  let r = await req("admin", "/admin/users", payload);
  assert.equal(r.status, 201);
  let user = await r.json();
  assert.ok(!("password" in user));
  assert.equal((await req("admin", "/admin/users", payload)).status, 409);
  r = await req(null, "/login", {
    email: payload.email,
    password: payload.password,
  });
  assert.equal(r.status, 200);
  const oldCookie = r.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (
      await req(
        "admin",
        "/admin/users/" + user.id,
        { ...user, role: "bendahara", active: true },
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal(
    (await fetch(base + "/api/me", { headers: { Cookie: oldCookie } })).status,
    401,
  );
  assert.equal(
    (
      await req("admin", "/admin/users/" + user.id + "/password", {
        password: "SandiBaruUji!2026",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req(null, "/login", {
        email: payload.email,
        password: payload.password,
      })
    ).status,
    401,
  );
  r = await req(null, "/login", {
    email: payload.email,
    password: "SandiBaruUji!2026",
  });
  assert.equal(r.status, 200);
  const activeCookie = r.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (
      await req(
        "admin",
        "/admin/users/" + user.id,
        { ...user, active: false },
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal(
    (await fetch(base + "/api/me", { headers: { Cookie: activeCookie } }))
      .status,
    401,
  );
  assert.equal(
    (
      await req(null, "/login", {
        email: payload.email,
        password: "SandiBaruUji!2026",
      })
    ).status,
    401,
  );
  const admin = (await json("admin", "/admin/users")).find(
    (u) => u.id === sessions.admin.id,
  );
  assert.equal(
    (
      await req(
        "admin",
        "/admin/users/" + admin.id,
        { ...admin, active: false },
        "PUT",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await req(
        "admin",
        "/admin/users/" + admin.id,
        { ...admin, role: "siswa", number: 99, active: true },
        "PUT",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await req(
        "admin",
        "/admin/class",
        {
          class_name: "XI Kreatif",
          school_name: "SMA Fiktif",
          school_year: "2026 / 2027",
        },
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal((await json("siswa", "/class")).class_name, "XI Kreatif");
  const log = await json("admin", "/audit");
  assert.ok(log.some((x) => x.action === "reset_password"));
  assert.ok(log.every((x) => !("detail" in x)));
});
test("edit tugas mempertahankan progres pribadi dan menolak revisi lama serta peran yang tidak berwenang", async () => {
  await req("ketua", "/tasks", {
    title: "Tugas edit API",
    subject: "Kimia",
    type: "Individu",
    deadline: "2027-01-20",
  });
  const t = (await json("ketua", "/tasks")).find(
    (x) => x.title === "Tugas edit API",
  );
  assert.match(t.revision, /^[a-f0-9]{64}$/);
  const body = {
    title: "Tugas diperbarui",
    subject: "Kimia",
    type: "Kelompok",
    deadline: "2027-01-22",
    revision: t.revision,
  };
  for (const role of ["admin", "siswa", "bendahara"])
    assert.equal(
      (await req(role, "/tasks/" + t.id, body, "PATCH")).status,
      403,
    );
  assert.equal(
    (await req("siswa", "/tasks/" + t.id + "/check", { done: true })).status,
    200,
  );
  assert.equal(
    (await req("sekretaris", "/tasks/" + t.id, body, "PATCH")).status,
    200,
  );
  const personal = (await json("siswa", "/tasks")).find((x) => x.id === t.id);
  assert.equal(personal.done, 1);
  assert.equal(personal.title, body.title);
  assert.equal(personal.deadline, body.deadline);
  const staff = (await json("ketua", "/tasks")).find((x) => x.id === t.id);
  assert.equal(staff.done, 0);
  assert.notEqual(staff.revision, t.revision);
  assert.equal(staff.revision, personal.revision);
  const conflict = await req(
    "ketua",
    "/tasks/" + t.id,
    { ...body, title: "Tidak boleh menimpa" },
    "PATCH",
  );
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json()).error, /pengurus lain/);
  assert.equal(
    (
      await req(
        "ketua",
        "/tasks/" + t.id,
        { ...body, revision: staff.revision, deadline: "2027-02-30" },
        "PATCH",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await req(
        "ketua",
        "/tasks/999999",
        { ...body, revision: staff.revision },
        "PATCH",
      )
    ).status,
    404,
  );
  const concurrent = await Promise.all(
    ["Suntingan satu", "Suntingan dua"].map((title) =>
      req(
        "ketua",
        "/tasks/" + t.id,
        { ...body, title, revision: staff.revision },
        "PATCH",
      ),
    ),
  );
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
});
test("edit pelajaran dan pengumuman memvalidasi jam, bentrok, izin, sematan, dan audit", async () => {
  const lesson = (await json("sekretaris", "/lessons")).find(
    (x) => x.day === 2 && x.start === "07:00",
  );
  const data = {
    day: lesson.day,
    start: lesson.start,
    end: lesson.end,
    subject: "Matematika revisi",
    teacher: lesson.teacher,
    supplies: "Penggaris dan buku",
    revision: lesson.revision,
  };
  assert.equal(
    (await req("ketua", "/lessons/" + lesson.id, data, "PATCH")).status,
    403,
  );
  assert.equal(
    (
      await req(
        "sekretaris",
        "/lessons/" + lesson.id,
        { ...data, start: "10:00", end: "09:00" },
        "PATCH",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await req(
        "sekretaris",
        "/lessons/" + lesson.id,
        { ...data, start: "08:00", end: "10:00" },
        "PATCH",
      )
    ).status,
    400,
  );
  assert.equal(
    (await req("sekretaris", "/lessons/" + lesson.id, data, "PATCH")).status,
    200,
  );
  assert.equal(
    (await json("siswa", "/lessons")).find((x) => x.id === lesson.id).supplies,
    data.supplies,
  );
  assert.equal(
    (await req("sekretaris", "/lessons/" + lesson.id, data, "PATCH")).status,
    409,
  );
  const notice = (await json("ketua", "/announcements"))[0],
    body = {
      title: "Informasi kelas direvisi",
      body: "Isi pengumuman baru yang jelas.",
      pinned: !notice.pinned,
      revision: notice.revision,
    };
  for (const role of ["admin", "sekretaris", "bendahara", "siswa"])
    assert.equal(
      (await req(role, "/announcements/" + notice.id, body, "PATCH")).status,
      403,
    );
  assert.equal(
    (await req("ketua", "/announcements/" + notice.id, body, "PATCH")).status,
    200,
  );
  const changed = (await json("siswa", "/announcements")).find(
    (x) => x.id === notice.id,
  );
  assert.equal(changed.title, body.title);
  assert.equal(changed.body, body.body);
  assert.equal(changed.pinned, +body.pinned);
  assert.equal(changed.author, notice.author);
  const audit = await json("ketua", "/audit");
  assert.ok(audit.some((x) => x.action === "update" && x.entity === "task"));
  assert.ok(audit.some((x) => x.action === "update" && x.entity === "lesson"));
  assert.ok(
    audit.some((x) => x.action === "update" && x.entity === "announcement"),
  );
});
test("pencarian hanya mencakup isi kelas bersama dan menangani karakter SQL sebagai teks", async () => {
  assert.equal((await fetch(base + "/api/search?q=kelas")).status, 401);
  const data = await json("siswa", "/search?q=Matematika");
  assert.ok(data.results, JSON.stringify(data) + "\n" + logs);
  assert.ok(data.results.some((x) => x.kind === "lessons"));
  assert.ok(
    data.results.every((x) =>
      ["tasks", "lessons", "announcements"].includes(x.kind),
    ),
  );
  assert.ok(
    data.results.every(
      (x) => !("email" in x) && !("body" in x) && !("note" in x),
    ),
  );
  for (const q of [
    "Catatan rahasia",
    "sekretaris@myclass.demo",
    "%",
    "_",
    "%%",
    "__",
    "!!",
    "%' OR 1=1 --",
  ]) {
    const r = await req(
      "siswa",
      "/search?q=" + encodeURIComponent(q),
      null,
      "GET",
    );
    assert.equal(r.status, q.length < 2 ? 400 : 200);
    if (q.length >= 2) assert.deepEqual((await r.json()).results, []);
  }
  assert.equal(
    (await req("ketua", "/search?q=" + "a".repeat(81), null, "GET")).status,
    400,
  );
});
test("ubah sandi mencabut seluruh sesi pengguna dan login lama ditolak", async () => {
  assert.equal(
    (
      await req("siswa", "/password", {
        current: "salah",
        password: "MyClassBaru!2026",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("siswa", "/password", {
        current: "MyClassDemo!2026",
        password: "MyClassBaru!2026",
      })
    ).status,
    200,
  );
  assert.equal((await req("siswa", "/me", null, "GET")).status, 401);
  assert.equal(
    (
      await req(null, "/login", {
        email: "siswa@myclass.demo",
        password: "MyClassDemo!2026",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await req(null, "/login", {
        email: "siswa@myclass.demo",
        password: "MyClassBaru!2026",
      })
    ).status,
    200,
  );
});

test("foto profil dan sampul kelas: RBAC, dekode gambar, privasi, penggantian dan penghapusan", async () => {
  const image = await sharp({
    create: { width: 800, height: 600, channels: 3, background: "#2563eb" },
  })
    .jpeg()
    .withMetadata()
    .toBuffer();
  assert.equal((await fetch(base + "/api/class-media/avatar")).status, 401);
  assert.equal(
    (await req("admin", "/class-media/avatar", null, "GET")).status,
    404,
  );
  for (const role of ["ketua", "sekretaris", "bendahara"])
    assert.equal((await classPhoto(role, "avatar", image)).status, 403);
  assert.equal(
    (await classPhoto("admin", "avatar", image, { "X-CSRF-Token": "invalid" }))
      .status,
    403,
  );
  assert.equal(
    (
      await classPhoto("admin", "avatar", image, {
        Origin: "https://asing.example",
      })
    ).status,
    403,
  );
  assert.equal((await classPhoto("admin", "other", image)).status, 404);
  assert.equal((await classPhoto("admin", "avatar")).status, 400);
  assert.equal(
    (
      await classPhoto(
        "admin",
        "avatar",
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="blue"/></svg>',
        ),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await classPhoto(
        "admin",
        "avatar",
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      )
    ).status,
    400,
  );
  const tiny = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  assert.equal((await classPhoto("admin", "avatar", tiny)).status, 400);
  assert.equal(
    (await classPhoto("admin", "avatar", Buffer.alloc(5 * 1024 * 1024 + 1)))
      .status,
    400,
  );
  const huge = await sharp({
    create: { width: 5000, height: 5000, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  assert.equal((await classPhoto("admin", "avatar", huge)).status, 400);
  let r = await classPhoto("admin", "avatar", image);
  assert.equal(r.status, 201);
  const first = await r.json();
  assert.ok(first.url.startsWith("/api/class-media/avatar"));
  let info = await json("ketua", "/class");
  assert.equal(info.avatar_url, first.url);
  r = await req("ketua", first.url.replace("/api", ""), null, "GET");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const meta = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, 512);
  assert.equal(meta.height, 512);
  assert.equal(meta.exif, undefined);
  assert.equal(meta.icc, undefined);
  const firstId = new URL(first.url, base).searchParams.get("v");
  assert.ok(
    existsSync(path.join(env.DATA_DIR, "class-media", firstId + ".webp")),
  );
  r = await classPhoto("admin", "cover", image);
  assert.equal(r.status, 201);
  const cover = await r.json();
  const coverMeta = await sharp(
    Buffer.from(
      await (
        await req("ketua", cover.url.replace("/api", ""), null, "GET")
      ).arrayBuffer(),
    ),
  ).metadata();
  assert.equal(coverMeta.width, 1600);
  assert.equal(coverMeta.height, 600);
  await new Promise((resolve) => {
    server.once("exit", resolve);
    server.kill();
  });
  server = spawn(process.execPath, ["server/index.js"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stderr.on("data", (x) => (logs += x));
  let resumed = false;
  for (let i = 0; i < 100; i++) {
    try {
      const response = await req("ketua", "/class", null, "GET");
      if (response.status === 200) {
        resumed = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(resumed, logs);
  assert.equal((await json("ketua", "/class")).cover_url, cover.url);
  assert.equal(
    (await req("ketua", cover.url.replace("/api", ""), null, "GET")).status,
    200,
  );
  r = await classPhoto("admin", "avatar", image);
  assert.equal(r.status, 201);
  const replacement = await r.json();
  assert.notEqual(first.url, replacement.url);
  assert.equal(
    existsSync(path.join(env.DATA_DIR, "class-media", firstId + ".webp")),
    false,
  );
  assert.equal(
    (await req("ketua", "/class-media/avatar", {}, "DELETE")).status,
    403,
  );
  assert.equal(
    (await req("admin", "/class-media/avatar", {}, "DELETE")).status,
    200,
  );
  assert.equal((await json("admin", "/class")).avatar_url, null);
  assert.equal(
    (await req("ketua", "/class-media/avatar", null, "GET")).status,
    404,
  );
  assert.equal(
    (await req("admin", "/class-media/cover", {}, "DELETE")).status,
    200,
  );
  assert.equal(readdirSync(path.join(env.DATA_DIR, "class-media")).length, 0);
  const audit = await json("admin", "/audit");
  assert.ok(audit.some((x) => x.action === "update_class_photo"));
  assert.ok(audit.some((x) => x.action === "remove_class_photo"));
});
