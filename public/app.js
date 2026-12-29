const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const rupiah = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
const pretty = (d) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(d + "T12:00:00"));
const days = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
const icons = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  attendance: "M8 3h8v4H8z M8 5H5v16h14V5h-3 M8 14l3 3 5-6",
  wallet: "M3 6h17v14H3z M3 6l14-3v3 M16 11h5v5h-5z",
  calendar: "M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2",
  broom: "M15 3l-6 10 M7 12l7 5-4 5-8-6z M5 16l4 3",
  tasks: "M9 5h12 M9 12h12 M9 19h12 M2 5l2 2 3-4 M2 12l2 2 3-4 M2 19l2 2 3-4",
  bell: "M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  report: "M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0 M4 21v-2a8 8 0 0116 0v2",
  logout: "M9 4H3v16h6 M9 12h12 M17 8l4 4-4 4",
  arrow: "M4 12h16 M15 7l5 5-5 5",
  plus: "M12 5v14 M5 12h14",
  check: "M5 12l4 4L19 6",
  download: "M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4",
  upload: "M12 16V3 M7 8l5-5 5 5 M4 17v4h16v-4",
  search: "M20 20l-5-5 M17 10a7 7 0 11-14 0 7 7 0 0114 0",
  edit: "m15 4 5 5 M4 20l4-1L21 6l-5-5L3 14l-1 7z",
  clock: "M12 7v5l3 2 M22 12a10 10 0 11-20 0 10 10 0 0120 0",
  users:
    "M16 21v-3a5 5 0 00-10 0v3 M14 7a4 4 0 11-8 0 4 4 0 018 0 M17 3a4 4 0 010 8 M22 21v-3a5 5 0 00-4-5",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  book: "M12 5v16 M3 3l9 2 9-2v16l-9 2-9-2z",
  pin: "m15 3 6 6-3 1-3 5-2 1-4-4 1-2 5-3z M9 15l-6 6",
  megaphone: "M3 10v6h5l12 5V3L8 8v8 M7 16l2 5h4l-2-4",
  camera: "M3 7h4l2-3h6l2 3h4v14H3z M16 13a4 4 0 11-8 0 4 4 0 018 0",
  image: "M3 3h18v18H3z M3 17l5-6 4 4 4-7 5 7 M9 7h.01",
  school: "M3 21h18 M5 21V9l7-6 7 6v12 M9 21v-6h6v6 M9 10h.01 M15 10h.01",
  exchange: "M3 7h16m-4-4 4 4-4 4 M21 17H5m4-4-4 4 4 4",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  close: "M6 6l12 12 M6 18L18 6",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  shield: "M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6",
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k] || icons.calendar}"/></svg>`;
const initials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
const badge = (text, color = "") =>
  `<span class="pill ${color}">${esc(text)}</span>`;
const empty = (text) =>
  `<div class="empty">${esc(text || "Belum ada data. Mulai tambahkan aktivitas kelas.")}</div>`;
let demo = false;
let classData = {
  class_name: "XII Merdeka",
  school_name: "Ruang kelas kita",
  school_year: "2026 / 2027",
};
const roleLabel = {
  admin: "Admin BPH",
  ketua: "Ketua kelas",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  siswa: "Siswa",
};
let me,
  csrf,
  page = "dashboard",
  dayFilter = new Date().getDay(),
  attendanceDate = sessionStorage.getItem("mc-attendance-date") || today(),
  attendanceDraft = [],
  students = [],
  dutyDate = sessionStorage.getItem("mc-duty-date") || today();
if (dayFilter < 1 || dayFilter > 5) dayFilter = 1;
let toastTimer;
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").style.display = "none"), 4500);
}
async function api(url, options = {}) {
  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : { "Content-Type": "application/json" }),
    "X-CSRF-Token": csrf || "",
    ...options.headers,
  };
  const r = await fetch("/api" + url, { ...options, headers });
  const b = await r.json();
  if (b.demo !== undefined) demo = b.demo;
  if (!r.ok) {
    if (r.status === 401 && page !== "login") {
      login();
    }
    throw new Error(b.error || "Permintaan gagal.");
  }
  return b;
}
const post = (url, body) =>
  api(url, { method: "POST", body: JSON.stringify(body) });
function brand() {
  return '<a href="#dashboard" class="brand" aria-label="Beranda MyClass"><img src="/logo.svg" alt="Logo MyClass"><div>MyClass<small>RUANG KELAS KITA</small></div></a>';
}
const nav = [
  ["dashboard", "dashboard", "Beranda"],
  ["attendance", "attendance", "Absensi"],
  ["finance", "wallet", "Uang kas"],
  ["lessons", "calendar", "Jadwal pelajaran"],
  ["duties", "broom", "Jadwal piket"],
  ["tasks", "tasks", "Tugas kelas"],
  ["announcements", "bell", "Pengumuman"],
  ["reports", "report", "Laporan"],
  ["data", "exchange", "Impor & ekspor"],
  ["admin", "shield", "Admin BPH"],
  ["profile", "user", "Profil saya"],
];
function visibleNav() {
  return nav.filter(([key]) =>
    key === "admin"
      ? me.role === "admin"
      : key === "reports"
        ? ["sekretaris", "bendahara", "ketua"].includes(me.role)
        : key === "attendance"
          ? me.role !== "admin"
          : true,
  );
}
function navButton([key, i, label]) {
  return `<button data-nav="${key}" ${key === page ? 'aria-current="page"' : ""}>${icon(i)}<span>${key === "attendance" && me.role === "siswa" ? "Absensi saya" : label}</span></button>`;
}
function shell() {
  $("#app").innerHTML =
    `<div class="mobile-overlay"></div><aside class="sidebar">${brand()}<div class="workspace-label">WORKSPACE KELAS</div><div class="class-chip"><span class="class-icon class-chip-avatar">${classAvatar()}</span><div><b>${esc(classData.class_name)}</b><small>${esc(classData.school_year)}</small></div></div><nav aria-label="Navigasi utama"><div class="nav-caption">Aktivitas kelas</div>${visibleNav()
      .filter(([key]) => !["reports", "data", "admin", "profile"].includes(key))
      .map(navButton)
      .join(
        "",
      )}<div class="nav-caption nav-secondary">Pengelolaan</div>${visibleNav()
      .filter(([key]) => ["reports", "data", "admin", "profile"].includes(key))
      .map(navButton)
      .join(
        "",
      )}</nav><div class="sidebar-bottom"><div class="sidebar-note"><span class="note-spark">${icon("shield")}</span><strong>Ruang kelas kita.</strong><p>Satu tempat untuk belajar<br>dan tumbuh bersama.</p>${demo ? '<span class="demo-label">DATA DEMO FIKTIF</span>' : `<span>${esc(classData.school_name)}</span>`}</div><button class="logout" id="logout">${icon("logout")}Keluar akun</button></div></aside><div class="workspace"><header class="topbar"><button class="menu-toggle" aria-label="Buka navigasi" aria-expanded="false">${icon("menu")}</button><button class="topbar-home" id="home-logo" aria-label="Buka beranda MyClass"><img src="/logo.svg" alt=""><span>MyClass</span></button><div class="breadcrumb"><span class="breadcrumb-home">${icon("dashboard")}</span><span>/</span><strong id="crumb">Beranda</strong></div><div class="top-right"><button class="quick-search-trigger" id="quick-search" aria-label="Cari di MyClass">${icon("search")}<span>Cari di kelas…</span><kbd>Ctrl K</kbd></button><span class="date-top">${icon("calendar")}${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date())}</span><button class="account" id="account-button" aria-label="Buka profil saya"><div class="avatar">${esc(initials(me.name))}</div><div><strong>${esc(me.name)}</strong><small>${roleLabel[me.role]}</small></div><span class="account-chevron">⌄</span></button></div></header><main id="main"></main></div>`;
  $$("[data-nav]").forEach((b) => (b.onclick = () => navigate(b.dataset.nav)));
  $("#logout").onclick = async () => {
    try {
      await post("/logout", {});
      login();
    } catch (e) {
      toast(e.message);
    }
  };
  installWorkspaceTools();
  $("#account-button").onclick = () => navigate("profile");
  $("#home-logo").onclick = () => navigate("dashboard");
  $(".menu-toggle").onclick = () => {
    $(".sidebar").classList.toggle("open");
    $(".mobile-overlay").classList.toggle("visible");
    $(".menu-toggle").setAttribute(
      "aria-expanded",
      String($(".sidebar").classList.contains("open")),
    );
  };
  $(".mobile-overlay").onclick = () => {
    $(".sidebar").classList.remove("open");
    $(".mobile-overlay").classList.remove("visible");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
  };
}
async function navigate(next) {
  if (!visibleNav().some(([key]) => key === next)) {
    next = "dashboard";
  }
  page = next;
  location.hash = next;
  $$("[data-nav]").forEach((b) => {
    b.classList.toggle("active", b.dataset.nav === page);
    if (b.dataset.nav === page) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $("#crumb").textContent = nav.find((x) => x[0] === page)?.[2] || "Ringkasan";
  $(".sidebar").classList.remove("open");
  $(".mobile-overlay").classList.remove("visible");
  $(".menu-toggle").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "instant" });
  $("#main").innerHTML = '<div class="loading">Menyiapkan ruang kelas…</div>';
  try {
    await (
      {
        dashboard,
        attendance,
        finance,
        lessons,
        duties,
        tasks,
        announcements,
        reports,
        profile,
        admin,
        data: dataCenter,
      }[page] || dashboard
    )();
    bindNavigation();
    installWorkspaceTools();
    revealSearchResult();
  } catch (e) {
    if ($("#main"))
      $("#main").innerHTML = `<div class="error">${esc(e.message)}</div>`;
  }
}
function bindNavigation() {
  $$("[data-open-transfer]").forEach(
    (b) =>
      (b.onclick = () => {
        transferKind = b.dataset.openTransfer;
        transferMode = b.dataset.transferMode;
        navigate("data");
      }),
  );
  $$("[data-go]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.go === "admin")
          adminSection = b.dataset.adminSection || "members";
        navigate(b.dataset.go);
      }),
  );
}
function heading(title, description, actions = "") {
  const dataset = {
    attendance: "absensi",
    finance: "kas",
    lessons: "pelajaran",
    duties: "piket",
    tasks: "tugas",
    announcements: "pengumuman",
    admin: "anggota",
  }[page];
  const importRoles = {
    absensi: ["sekretaris"],
    kas: ["bendahara"],
    pelajaran: ["sekretaris"],
    piket: ["sekretaris"],
    tugas: ["ketua", "sekretaris"],
    pengumuman: ["ketua"],
    anggota: ["admin"],
  };
  const canImport = dataset && importRoles[dataset].includes(me.role);
  const transferButton = dataset
    ? `<button class="btn transfer-context-button" data-open-transfer="${dataset}" data-transfer-mode="${canImport ? "import" : "export"}">${icon(canImport ? "exchange" : "download")}${canImport ? "Impor / ekspor" : "Ekspor"}</button>`
    : "";
  return `<div class="page-heading"><div><div class="eyebrow">MyClass / ${esc(nav.find((x) => x[0] === page)?.[2] || "Ruang kelas")}</div><h1>${esc(title)}</h1><p class="subtitle">${esc(description)}</p></div><div class="heading-actions">${transferButton}${actions}</div></div>`;
}
function card(title, sub, body, more = "") {
  return `<section class="card"><div class="card-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${more}</div><div class="card-body">${body}</div></section>`;
}
function footer() {
  return `<footer class="footer"><span><img src="/logo.svg" alt="" width="18" height="18">MyClass <span class="footer-dot">·</span> Ruang kelas kita.</span><span>${demo ? "Data demo fiktif" : esc(classData.school_name)}</span></footer>`;
}
function stat(label, value, note, i) {
  return `<article class="stat"><div class="stat-top">${label}<span class="stat-icon">${icon(i)}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
}
function art() {
  return '<img class="hero-illustration" src="/classroom.svg" alt="Ilustrasi buku pelajaran dan kalender kelas">';
}
function taskRow(x) {
  const due = deadlineInfo(x);
  return `<div class="task-row ${x.done ? "done" : ""}"><input type="checkbox" data-task="${x.id}" aria-label="Selesaikan ${esc(x.title)}" ${x.done ? "checked" : ""}><div class="task-info"><div class="lesson-title">${esc(x.title)}</div><div class="lesson-meta">${esc(x.subject)} · ${esc(x.type)}</div></div>${badge(due.label, due.color)}</div>`;
}
function bindTaskChecks() {
  if (me.role === "admin") {
    $$("[data-task]").forEach((c) => (c.disabled = true));
    return;
  }
  $$("[data-task]").forEach(
    (c) =>
      (c.onchange = async () => {
        try {
          await post("/tasks/" + c.dataset.task + "/check", {
            done: c.checked,
          });
          toast("Progres pribadi disimpan.");
          await navigate(page);
        } catch (e) {
          c.checked = !c.checked;
          toast(e.message);
        }
      }),
  );
}
async function login() {
  page = "login";
  taskFilters = { query: "", subject: "all", status: "all" };
  announcementFilters = { query: "", pinned: false };
  searchFocus = null;
  if ($("#command-palette").open) closeQuickSearch();
  fetch("/api/config")
    .then((r) => r.json())
    .then((c) => {
      if (!c.demo && page === "login") $(".demo-logins")?.remove();
    })
    .catch(() => {});
  $("#app").innerHTML = loginView();
  bindLoginExtras();
  $$("[data-demo]").forEach(
    (b) =>
      (b.onclick = () => {
        $("[name=email]").value = b.dataset.demo + "@myclass.demo";
        $("[name=password]").value = "MyClassDemo!2026";
        $$("[data-demo]").forEach((x) =>
          x.setAttribute("aria-pressed", String(x === b)),
        );
        $("#login-error").textContent = "";
      }),
  );
  $("#login-form").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.innerHTML =
      '<span class="login-spinner" aria-hidden="true"></span> Sedang masuk…';
    $("#login-error").textContent = "";
    try {
      const credentials = Object.fromEntries(new FormData(e.target));
      credentials.email = credentials.email.trim();
      const b = await post("/login", credentials);
      me = b.user;
      csrf = b.csrf;
      [students, classData] = await Promise.all([
        api("/students"),
        api("/class"),
      ]);
      shell();
      await navigate("dashboard");
    } catch (err) {
      $("#login-error").innerHTML =
        `<div class="error">${esc(err.message)}</div>`;
      $("#login-error").focus();
    } finally {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
      btn.innerHTML = "Masuk ke MyClass " + icon("arrow");
    }
  };
}
async function uploadFile(file, kind) {
  const fd = new FormData();
  fd.append("kind", kind);
  fd.append("file", file);
  return (await api("/files", { method: "POST", body: fd })).id;
}
function openTransaction() {
  formModal(
    "Catat transaksi kelas",
    selectField("kind", "Jenis transaksi", [
      ["masuk", "Pemasukan lain"],
      ["keluar", "Pengeluaran (nota wajib)"],
    ]) +
      field("date", "Tanggal", "date", today(), true) +
      field("description", "Keterangan publik", "text", "", true) +
      field("amount", "Nominal (Rp)", "number", "", true) +
      '<label>Nota PNG/JPEG (maks. 5 MB)<input name="receipt" type="file" accept="image/png,image/jpeg"></label><p class="hint">Gunakan “Catat bayar” untuk iuran siswa. Jangan tulis identitas penunggak pada keterangan publik.</p>',
    async (b, form) => {
      const file = form.querySelector("[name=receipt]").files[0];
      if (b.kind === "keluar" && !file)
        throw new Error("Nota wajib untuk pengeluaran.");
      const file_id = file ? await uploadFile(file, "receipt") : null;
      await post("/ledger", {
        kind: b.kind,
        date: b.date,
        description: b.description,
        amount: Number(b.amount),
        file_id,
      });
    },
  );
}
function field(name, label, type = "text", value = "", required = true) {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${required ? "required" : ""} ${type === "number" ? 'min="1" max="1000000000" step="1"' : ""} ${type === "text" ? 'maxlength="200"' : ""} ${type === "password" && name === "password" ? 'minlength="12" maxlength="200" autocomplete="new-password"' : ""}></label>`;
}
function selectField(name, label, options) {
  return `<label>${label}<select name="${name}" required>${options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>`;
}
function formModal(title, fields, submit) {
  $("#modal").classList.remove("operations-modal");
  $("#modal-content").innerHTML =
    `<div class="modal-title"><h2 id="modal-title">${esc(title)}</h2><button class="close-modal" aria-label="Tutup">${icon("close")}</button></div><form id="modal-form"><div class="form-fields">${fields}</div><div id="modal-error" role="alert"></div><div class="form-actions"><button type="button" class="btn" id="cancel-modal">Batal</button><button type="submit" class="btn primary">Simpan</button></div></form>`;
  $("#modal").showModal();
  $(".close-modal").onclick = () => $("#modal").close();
  $("#cancel-modal").onclick = () => $("#modal").close();
  $("#modal-form").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    btn.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(e.target)), e.target);
      if (page !== "login") {
        await navigate(page);
        toast("Perubahan berhasil disimpan.");
      }
      $("#modal").close();
    } catch (err) {
      $("#modal-error").innerHTML =
        `<div class="error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  };
}
function dayTabs() {
  return `<div class="section-tabs">${days
    .slice(1)
    .map(
      (d, i) =>
        `<button data-day="${i + 1}" class="${dayFilter === i + 1 ? "active" : ""}">${d}</button>`,
    )
    .join("")}</div>`;
}
function bindDay() {
  $$("[data-day]").forEach(
    (b) =>
      (b.onclick = () => {
        dayFilter = Number(b.dataset.day);
        navigate(page);
      }),
  );
}
function deleteButton(resource, id) {
  return `<button class="delete-icon" data-delete="${resource}/${id}" aria-label="Hapus data">${icon("trash")}</button>`;
}
function bindDelete() {
  $$("[data-delete]").forEach(
    (b) =>
      (b.onclick = () => {
        formModal(
          "Hapus data ini?",
          '<p class="hint">Data ini akan dihapus. Perubahan dicatat di audit trail.</p>',
          () => api("/" + b.dataset.delete, { method: "DELETE" }),
        );
        const button = $("#modal-form [type=submit]");
        button.textContent = "Hapus data";
        button.classList.add("delete-confirm");
      }),
  );
}
async function duties() {
  const p = await api("/duties?date=" + dutyDate),
    day = new Date(dutyDate + "T12:00:00").getDay(),
    list = p.duties.filter((x) => x.day === day),
    can = me.role === "sekretaris";
  $("#main").innerHTML =
    heading(
      "Jadwal piket",
      "Pembagian piket bergilir dan ceklis kebersihan harian.",
      can
        ? '<button class="btn primary" id="new-duty">' +
            icon("plus") +
            "Atur petugas</button>"
        : "",
    ) +
    `<div class="toolbar"><label><span>Tanggal piket</span><input id="duty-date" type="date" value="${dutyDate}" required></label></div><div class="info-strip">Sekretaris mengelola pembagian dan ceklis kelas. Siswa dapat mengubah ceklis piket miliknya sendiri pada tanggal yang sesuai.</div><div class="two-col">${list.map((d) => `<section class="card duty-card"><h3><span>${esc(d.name)}</span>${can ? deleteButton("duties", d.id) : badge(days[d.day])}</h3><div class="checklist">${["Menyapu", "Mengepel", "Menghapus papan", "Membuang sampah"].map((task) => `<label><input type="checkbox" data-duty="${d.id}" data-clean="${task}" ${p.checks.find((c) => c.duty_id === d.id && c.task === task)?.done ? "checked" : ""} ${can || d.user_id === me.id ? "" : "disabled"}>${task}</label>`).join("")}</div></section>`).join("") || empty("Tidak ada petugas untuk hari ini.")}</div>${card(
      "Pembagian mingguan",
      "Rotasi tanggung jawab kelas",
      `<div class="table-wrap"><table><thead><tr><th>Hari</th><th>Petugas</th></tr></thead><tbody>${days
        .slice(1)
        .map(
          (d, i) =>
            `<tr><td>${d}</td><td>${
              p.duties
                .filter((x) => x.day === i + 1)
                .map((x) => esc(x.name))
                .join(", ") || "Belum diatur"
            }</td></tr>`,
        )
        .join("")}</tbody></table></div>`,
    )}${footer()}`;
  $("#duty-date").onchange = (e) => {
    if (e.target.value) {
      dutyDate = e.target.value;
      sessionStorage.setItem("mc-duty-date", dutyDate);
      navigate("duties");
    }
  };
  $$("[data-duty]").forEach(
    (c) =>
      (c.onchange = async () => {
        try {
          await post("/duty-check", {
            date: dutyDate,
            duty_id: Number(c.dataset.duty),
            task: c.dataset.clean,
            done: c.checked,
          });
          toast("Ceklis piket disimpan.");
        } catch (e) {
          c.checked = !c.checked;
          toast(e.message);
        }
      }),
  );
  bindDelete();
  if (can)
    $("#new-duty").onclick = () =>
      formModal(
        "Atur petugas piket",
        selectField(
          "day",
          "Hari",
          days.slice(1).map((x, i) => [i + 1, x]),
        ) +
          selectField(
            "user_id",
            "Petugas",
            students.map((x) => [x.id, x.name]),
          ),
        (b) =>
          post("/duties", { day: Number(b.day), user_id: Number(b.user_id) }),
      );
}
async function reports() {
  const canAttendance = me.role === "sekretaris",
    canFinance = me.role === "bendahara",
    chair = me.role === "ketua";
  const start = today().slice(0, 7) + "-01";
  $("#main").innerHTML =
    heading(
      "Laporan kelas",
      "Pilih rentang waktu mingguan, bulanan, atau semester sesuai kebutuhan.",
    ) +
    `<div class="info-strip">Laporan absensi tidak menyertakan catatan atau surat kesehatan. Laporan kas tidak menyertakan identitas pembayar dan tunggakan pribadi.</div>${
      canAttendance || canFinance
        ? card(
            "Ekspor laporan resmi",
            "Unduh dokumen dari data yang tersimpan.",
            `<form id="report-form" class="form-fields"><div class="form-grid">${selectField("type", "Modul", [[canAttendance ? "absensi" : "kas", canAttendance ? "Rekap absensi" : "Arus kas"]])}${selectField(
              "format",
              "Format",
              [
                ["pdf", "PDF (.pdf)"],
                ["csv", "CSV (.csv)"],
                ["xlsx", "Excel (.xlsx)"],
              ],
            )}${field("start", "Mulai", "date", start)}${field("end", "Sampai", "date", today())}</div><div class="section-tabs"><button type="button" data-range="week">Minggu ini</button><button type="button" data-range="month">Bulan ini</button><button type="button" data-range="semester">Semester ini</button></div><button class="btn primary" type="submit">${icon("download")}Unduh laporan</button><div id="report-error" role="alert"></div></form>`,
          )
        : !chair
          ? empty(
              "Laporan resmi hanya dapat diekspor sekretaris (absensi) atau bendahara (kas). Anda dapat memantau informasi pribadi pada halaman Absensi dan Uang kas.",
            )
          : ""
    }${
      chair
        ? card(
            "Persetujuan rekap",
            "Persetujuan mencatat peninjauan ketua; data tetap dapat diperbarui petugas.",
            `<form id="approval-form" class="form-fields">${selectField(
              "type",
              "Modul",
              [
                ["absensi", "Absensi"],
                ["kas", "Kas"],
              ],
            )}<div class="form-grid">${field("start", "Mulai", "date", start)}${field("end", "Sampai", "date", today())}</div><button class="btn primary">Setujui rentang rekap</button><div id="approval-error" role="alert"></div></form>`,
          )
        : ""
    }<div id="approvals-list"></div>${chair ? '<div id="audit-list"></div>' : ""}${footer()}`;
  if (canAttendance || canFinance) {
    $$("[data-range]").forEach(
      (b) =>
        (b.onclick = () => {
          let d = new Date(today() + "T12:00:00");
          if (b.dataset.range === "week")
            d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
          else if (b.dataset.range === "month") d.setDate(1);
          else {
            d.setMonth(d.getMonth() < 6 ? 0 : 6, 1);
          }
          $("#report-form [name=start]").value =
            d.getFullYear() +
            "-" +
            String(d.getMonth() + 1).padStart(2, "0") +
            "-" +
            String(d.getDate()).padStart(2, "0");
          $("#report-form [name=end]").value = today();
        }),
    );
    $("#report-form").onsubmit = async (e) => {
      e.preventDefault();
      const b = Object.fromEntries(new FormData(e.target));
      try {
        const r = await fetch("/api/reports?" + new URLSearchParams(b));
        if (!r.ok) throw new Error((await r.json()).error);
        const blob = await r.blob(),
          u = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = u;
        a.download = `MyClass-${b.type}-${b.start}.${b.format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
        toast("Laporan berhasil diunduh.");
      } catch (err) {
        $("#report-error").innerHTML =
          `<div class="error">${esc(err.message)}</div>`;
      }
    };
  }
  if (["sekretaris", "bendahara", "ketua"].includes(me.role)) {
    const list = await api("/approvals");
    $("#approvals-list").innerHTML =
      '<div style="margin-top:22px">' +
      card(
        "Riwayat persetujuan",
        "Peninjauan rekap oleh ketua kelas.",
        list
          .map(
            (a) =>
              `<div class="lesson-row"><div><div class="lesson-title">${esc(a.type)} · ${a.start} — ${a.end}</div><div class="lesson-meta">${esc(a.name)} · ${esc(a.created)}</div></div>${badge("Ditinjau", "green")}</div>`,
          )
          .join("") || empty("Belum ada persetujuan."),
      ) +
      "</div>";
  }
  if (chair) {
    $("#approval-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await post("/approvals", Object.fromEntries(new FormData(e.target)));
        toast("Persetujuan rekap dicatat.");
        navigate("reports");
      } catch (err) {
        $("#approval-error").innerHTML =
          `<div class="error">${esc(err.message)}</div>`;
      }
    };
    const rows = await api("/audit");
    $("#audit-list").innerHTML =
      '<div style="margin-top:22px">' +
      card(
        "Jejak aktivitas",
        "200 aktivitas terbaru. Detail sensitif tidak ditampilkan.",
        `<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Petugas</th><th>Aksi</th><th>Modul</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.created)}</td><td>${esc(x.name)}</td><td>${esc(x.action)}</td><td>${esc(x.entity)}</td></tr>`).join("")}</tbody></table></div>`,
      ) +
      "</div>";
  }
}
async function profile() {
  const descriptions = {
    admin:
      "Kelola akun anggota, pembagian peran, identitas kelas, dan pantau aktivitas pengurus melalui menu Admin BPH.",
    sekretaris:
      "Kelola absensi, surat izin, jadwal pelajaran, dan piket. Ekspor laporan absensi.",
    bendahara:
      "Kelola buku kas, nota, periode iuran, dan pembayaran. Ekspor laporan kas.",
    ketua:
      "Pantau ringkasan kelas, kelola pengumuman dan tugas, tinjau rekap serta audit.",
    siswa:
      "Lihat absensi dan pembayaran sendiri, buku kas publik, jadwal, serta progres tugas pribadi.",
  };
  $("#main").innerHTML =
    heading(
      "Profil saya",
      "Hak akses menjaga informasi kelas tetap pada tempatnya.",
    ) +
    `<section class="card profile"><div class="avatar">${esc(initials(me.name))}</div><dl><div><dt>Nama lengkap</dt><dd>${esc(me.name)}</dd></div><div><dt>Email</dt><dd>${esc(me.email)}</dd></div><div><dt>Peran</dt><dd>${badge(roleLabel[me.role])}</dd></div><div><dt>Hak akses</dt><dd><p class="hint">${descriptions[me.role]}</p></dd></div></dl><button class="btn" id="change-password">${icon("shield")}Ubah kata sandi</button></section>${footer()}`;
  $("#change-password").onclick = () =>
    formModal(
      "Ubah kata sandi",
      field("current", "Kata sandi saat ini", "password") +
        field("password", "Kata sandi baru (minimal 12 karakter)", "password"),
      async (b) => {
        await post("/password", b);
        $("#modal").close();
        toast("Kata sandi diubah. Silakan masuk kembali.");
        await login();
      },
    );
}
async function init() {
  try {
    const b = await api("/me");
    me = b.user;
    csrf = b.csrf;
    [students, classData] = await Promise.all([
      api("/students"),
      api("/class"),
    ]);
    shell();
    await navigate(
      nav.some((x) => x[0] === location.hash.slice(1))
        ? location.hash.slice(1)
        : "dashboard",
    );
  } catch {
    login();
  }
}
window.addEventListener("hashchange", () => {
  const next = location.hash.slice(1);
  if (me && page !== "login" && next !== page && nav.some((x) => x[0] === next))
    navigate(next);
});
init();
