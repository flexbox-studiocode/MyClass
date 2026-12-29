async function dashboard() {
  const [d, lessons, tasks, announcements, duties] = await Promise.all([
    api("/dashboard"),
    api("/lessons"),
    api("/tasks"),
    api("/announcements"),
    api("/duties?date=" + today()),
  ]);
  const currentDay = new Date(today() + "T12:00:00").getDay();
  const schoolDay = currentDay >= 1 && currentDay <= 5;
  const pending = tasks.filter((x) => !x.done);
  const present = d.attendance.find((x) => x.status === "Hadir")?.total || 0;
  const recorded = d.attendance.reduce((sum, x) => sum + x.total, 0);
  const dutyTeam = duties.duties.filter((x) => x.day === currentDay);
  const primary = {
    admin: ["admin", "Kelola anggota"],
    sekretaris: ["attendance", "Isi absensi hari ini"],
    bendahara: ["finance", "Kelola uang kas"],
    ketua: ["announcements", "Buka pengumuman"],
    siswa: ["tasks", "Lihat tugas saya"],
  }[me.role];
  const shortcuts = {
    admin: [
      ["admin", "user", "Anggota & peran", "Tambah akun dan atur pengurus."],
      [
        "admin",
        "calendar",
        "Identitas kelas",
        "Nama kelas dan tahun ajaran.",
        "settings",
      ],
      [
        "admin",
        "report",
        "Aktivitas pengurus",
        "Lihat riwayat perubahan.",
        "audit",
      ],
    ],
    sekretaris: [
      ["attendance", "attendance", "Isi absensi", "Catat kehadiran hari ini."],
      ["lessons", "calendar", "Atur pelajaran", "Susun jadwal mingguan."],
      ["reports", "report", "Unduh rekap", "Siapkan laporan absensi."],
    ],
    bendahara: [
      ["finance", "wallet", "Catat uang kas", "Pemasukan dan pengeluaran."],
      ["finance", "user", "Cek iuran", "Pembayaran dan sisa iuran."],
      ["reports", "report", "Unduh laporan", "Bagikan rekap arus kas."],
    ],
    ketua: [
      [
        "announcements",
        "bell",
        "Tulis pengumuman",
        "Sampaikan informasi kelas.",
      ],
      ["tasks", "tasks", "Kelola tugas", "Catat tugas dan tenggat."],
      ["reports", "report", "Tinjau laporan", "Persetujuan dan aktivitas."],
    ],
    siswa: [
      ["attendance", "attendance", "Absensi saya", "Lihat riwayat kehadiran."],
      ["finance", "wallet", "Uang kas", "Cek kas dan iuran pribadi."],
      ["duties", "broom", "Jadwal piket", "Cek giliran dan tugasmu."],
    ],
  }[me.role];
  const done = tasks.filter((x) => x.done).length;
  const metric = (label, value, note, symbol, go, tone = "blue") =>
    `<${go ? "button" : "div"} class="home-metric ${tone}" ${go ? 'data-go="' + go + '"' : ""}><span class="home-metric-label">${icon(symbol)}${label}${go ? icon("arrow") : ""}</span><strong>${value}</strong><span class="home-metric-note">${note}</span></${go ? "button" : "div"}>`;
  const dateText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  $("#main").innerHTML = `<div class="dashboard-page">${heading(
    "Halo, " + esc(me.name.split(" ")[0]) + "!",
    "Satu ruang untuk hari kelas yang lebih tertata.",
    '<span class="home-date">' + icon("calendar") + dateText + "</span>",
  )}<div class="home-identity">${classHero(primary)}</div><section class="home-metrics" aria-label="Ringkasan kelas">${metric("Kehadiran hari ini", recorded ? present + "<small> / " + d.total + "</small>" : "Belum diisi", recorded ? recorded + " kehadiran tercatat" : "Menunggu catatan sekretaris", "attendance", me.role === "admin" ? "admin" : "attendance")}${metric("Saldo kas kelas", rupiah(d.balance), "Lihat arus kas bersama", "wallet", "finance", "green")}${metric(me.role === "admin" ? "Tugas terdaftar" : "Tugas belum selesai", (me.role === "admin" ? tasks.length : pending.length) + "<small> tugas</small>", me.role === "admin" ? "Lihat agenda belajar" : taskSummary(tasks).today + " tenggat hari ini", "tasks", "tasks", "amber")}${metric("Anggota kelas", d.total + "<small> anggota</small>", "Belajar dan tumbuh bersama", "users", me.role === "admin" ? "admin" : null)}</section>
    <section class="home-shortcuts" aria-label="Akses cepat"><div class="section-heading"><h2>Mulai dari sini</h2><span>Untuk ${roleLabel[me.role].toLowerCase()}</span></div><div class="quick-actions">${shortcuts.map(([go, i, title, desc, section]) => `<button class="quick-action" data-go="${go}" ${section ? 'data-admin-section="' + section + '"' : ""}><span class="quick-icon">${icon(i)}</span><span><strong>${title}</strong><small>${desc}</small></span><span class="quick-arrow">${icon("arrow")}</span></button>`).join("")}</div></section>
    ${focusBanner(tasks)}
    <div class="home-content"><div class="home-primary-stack">
    ${card(
      "Tugas yang perlu disiapkan",
      me.role === "admin"
        ? "Agenda belajar seluruh kelas"
        : "Mulai dari tenggat yang paling dekat.",
      (me.role === "admin"
        ? ""
        : `<div class="home-progress"><div><span>Progres pribadimu</span><b>${done} / ${tasks.length} selesai</b></div><progress value="${done}" max="${Math.max(1, tasks.length)}" aria-label="Progres tugas pribadi"></progress></div>`) +
        (pending.slice(0, 3).map(taskRow).join("") ||
          '<div class="home-all-done">' +
            icon("check") +
            "<h3>Semua sudah beres!</h3><p>Tugas yang sudah kamu selesaikan tetap ada di daftar tugas.</p></div>"),
      '<button class="text-link home-more" data-go="tasks">Semua tugas ' +
        icon("arrow") +
        "</button>",
    )}
    <section class="card home-agenda"><div class="card-head"><div><h2>Agenda pelajaran</h2><p id="home-agenda-date"></p></div><button class="text-link home-more" id="home-full-schedule">Jadwal ${icon("arrow")}</button></div><div class="home-day-switch" role="group" aria-label="Pilih hari agenda"><button data-home-day="0" class="active" aria-pressed="true">Hari ini</button><button data-home-day="1" aria-pressed="false">Besok</button></div><div class="card-body" id="home-agenda-list"></div></section></div>
    <div class="home-secondary-stack">${card(
      "Kabar kelas",
      "Informasi terbaru dari pengurus.",
      announcements
        .slice(0, 2)
        .map(
          (x) =>
            `<article class="announcement-preview"><div class="announcement-tag">${badge(x.pinned ? "Disematkan" : "Informasi", x.pinned ? "amber" : "")}<time datetime="${x.created.slice(0, 10)}">${pretty(x.created.slice(0, 10))}</time></div><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p><button class="home-notice-link" data-home-notice="${x.id}" aria-label="Baca ${esc(x.title)}">Baca pengumuman ${icon("arrow")}</button></article>`,
        )
        .join("") || empty("Belum ada pengumuman baru."),
      '<button class="text-link home-more" data-go="announcements" aria-label="Semua pengumuman">' +
        icon("arrow") +
        "</button>",
    )}
    ${card("Piket hari ini", schoolDay ? days[currentDay] : "Tidak ada piket di akhir pekan", `<div class="home-duty-heading">${icon("broom")}<span>Kelas nyaman, belajar pun tenang.</span></div><div class="duty-avatars">${dutyTeam.map((x) => `<div class="duty-person"><span class="avatar">${esc(initials(x.name))}</span><span>${esc(x.name.split(" ")[0])}</span></div>`).join("") || '<p class="hint">' + (schoolDay ? "Petugas belum dijadwalkan untuk hari ini." : "Selamat beristirahat. Cek giliranmu untuk minggu depan.") + "</p>"}</div><button class="btn duty-link" data-go="duties">Lihat jadwal piket ${icon("arrow")}</button>`)}
    <div class="home-help-note">${icon("shield")}<p>Butuh bantuan akun atau perubahan peran?<br><b>Hubungi admin BPH kelasmu.</b></p></div></div></div>${footer()}</div>`;
  let agendaDay = currentDay;
  const drawAgenda = (offset) => {
    const date = new Date(today() + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    agendaDay = date.getUTCDay();
    const rows = lessons.filter((x) => x.day === agendaDay);
    $("#home-agenda-date").textContent = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Asia/Jakarta",
    }).format(date);
    $("#home-agenda-list").innerHTML =
      rows
        .map(
          (x, i) =>
            `<div class="lesson-row"><span class="lesson-number">${String(i + 1).padStart(2, "0")}</span><div class="lesson-detail"><div class="lesson-title">${esc(x.subject)}</div><div class="lesson-meta">${esc(x.teacher)}</div>${x.supplies ? '<p class="home-supplies">' + icon("book") + esc(x.supplies) + "</p>" : ""}</div><div class="schedule-time">${esc(x.start)}<small>${esc(x.end)}</small></div></div>`,
        )
        .join("") ||
      '<div class="home-agenda-empty">' +
        icon("calendar") +
        "<h3>" +
        (agendaDay === 0 || agendaDay === 6
          ? "Waktunya beristirahat"
          : "Jadwal belum ditambahkan") +
        "</h3><p>" +
        (agendaDay === 0 || agendaDay === 6
          ? "Tidak ada pelajaran di akhir pekan."
          : "Sekretaris dapat menambahkan pelajaran di menu Jadwal.") +
        "</p></div>";
    $$("[data-home-day]").forEach((b) => {
      const selected = Number(b.dataset.homeDay) === offset;
      b.classList.toggle("active", selected);
      b.setAttribute("aria-pressed", String(selected));
    });
  };
  drawAgenda(0);
  $$("[data-home-day]").forEach(
    (b) => (b.onclick = () => drawAgenda(Number(b.dataset.homeDay))),
  );
  $("#home-full-schedule").onclick = () => {
    dayFilter = agendaDay >= 1 && agendaDay <= 5 ? agendaDay : 1;
    lessonView = "day";
    navigate("lessons");
  };
  $$("[data-home-notice]").forEach(
    (b) =>
      (b.onclick = () => {
        searchFocus = {
          kind: "announcements",
          id: Number(b.dataset.homeNotice),
        };
        navigate("announcements");
      }),
  );
  bindTaskChecks();
}
