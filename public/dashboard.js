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
  const day = schoolDay ? currentDay : 1;
  const schedule = lessons.filter((x) => x.day === day);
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
  const dateText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  $("#main").innerHTML =
    heading(
      `Halo, ${me.name.split(" ")[0]}!`,
      "Yuk, lihat apa yang perlu disiapkan untuk kelas hari ini.",
      `<span class="welcome-role">${icon(me.role === "admin" ? "shield" : "user")}${roleLabel[me.role]}</span>`,
    ) +
    `<section class="hero dashboard-hero"><div class="hero-content"><span class="hero-tag"><span></span>${esc(classData.class_name)} · ${esc(classData.school_year)}</span><h2>Kelas lebih teratur.<br>Belajar lebih fokus.</h2><p>Semua kebutuhan kelas, dalam satu tempat.<br>Mulai dari hal kecil yang berarti hari ini.</p><button class="btn hero-button" data-go="${primary[0]}">${primary[1]} ${icon("arrow")}</button></div>${art()}</section>
  <div class="stats">${stat("Kehadiran hari ini", recorded ? `${present}<small> / ${d.total} siswa</small>` : "Belum diisi", recorded ? `${recorded} siswa sudah dicatat` : "Menunggu catatan sekretaris", "attendance")}${stat("Saldo kas kelas", rupiah(d.balance), "Dana bersama yang tersedia", "wallet")}${stat("Tugas mendatang", `${d.tasks}<small> tugas</small>`, me.role === "admin" ? "Pantau agenda belajar kelas" : `${pending.length} tugas pribadi belum selesai`, "tasks")}${stat("Anggota kelas", `${d.total}<small> anggota</small>`, "Belajar dan tumbuh bersama", "user")}</div>
  <div class="section-heading"><h2>Akses cepat</h2><span>Untuk ${roleLabel[me.role].toLowerCase()}</span></div><div class="quick-actions">${shortcuts.map(([go, i, title, desc, section]) => `<button class="quick-action" data-go="${go}" ${section ? `data-admin-section="${section}"` : ""}><span class="quick-icon">${icon(i)}</span><span><strong>${title}</strong><small>${desc}</small></span><span class="quick-arrow">${icon("arrow")}</span></button>`).join("")}</div>
  <div class="grid-main dashboard-grid"><div class="stack">${card("Agenda pelajaran", schoolDay ? `${days[day]} · ${dateText}` : "Akhir pekan · Persiapan untuk Senin", schedule.length ? schedule.map((x, i) => `<div class="lesson-row"><span class="lesson-number">${String(i + 1).padStart(2, "0")}</span><div class="lesson-detail"><div class="lesson-title">${esc(x.subject)}</div><div class="lesson-meta">${esc(x.teacher)}<span>·</span>${esc(x.supplies)}</div></div><div class="schedule-time">${icon("calendar")}<span>${esc(x.start)} – ${esc(x.end)}</span></div></div>`).join("") : empty("Jadwal belum ditambahkan oleh sekretaris."), '<button class="text-link" data-go="lessons">Lihat jadwal ' + icon("arrow") + "</button>")}
  ${card(
    "Tugas terdekat",
    "Jangan lewatkan tenggatnya.",
    pending
      .slice(0, 3)
      .map((x) => taskRow(x))
      .join("") || empty("Semua tugas pribadi sudah selesai."),
    '<button class="text-link" data-go="tasks">Semua tugas ' +
      icon("arrow") +
      "</button>",
  )}</div>
  <div class="stack">${card(
    "Pengumuman kelas",
    "Kabar penting dari pengurus.",
    announcements
      .slice(0, 2)
      .map(
        (x) =>
          `<article class="announcement-preview"><div class="announcement-tag">${badge(x.pinned ? "Penting" : "Informasi", x.pinned ? "amber" : "")}<span>${pretty(x.created.slice(0, 10))}</span></div><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p><div class="announcement-author"><span class="avatar">${esc(initials(x.author_name))}</span><span>${esc(x.author_name)}<small>Pengurus kelas</small></span></div></article>`,
      )
      .join("") || empty("Belum ada pengumuman baru."),
    '<button class="text-link" data-go="announcements" aria-label="Semua pengumuman">' +
      icon("arrow") +
      "</button>",
  )}
  ${card("Piket hari ini", schoolDay ? days[currentDay] : "Tidak ada jadwal di akhir pekan", `<div class="duty-avatars">${dutyTeam.map((x) => `<div class="duty-person"><span class="avatar">${esc(initials(x.name))}</span><span>${esc(x.name.split(" ")[0])}</span></div>`).join("") || '<p class="hint">Nikmati waktu istirahatmu. Jadwal mingguan tetap bisa dilihat di bawah.</p>'}</div><button class="btn duty-link" data-go="duties">Lihat jadwal piket ${icon("arrow")}</button>`)}</div></div>${footer()}`;
  bindTaskChecks();
}
