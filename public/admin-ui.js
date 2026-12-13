let adminSection = "members";
const accountRoles = [
  ["admin", "Admin BPH"],
  ["ketua", "Ketua kelas"],
  ["sekretaris", "Sekretaris"],
  ["bendahara", "Bendahara"],
  ["siswa", "Siswa"],
];
const auditLabels = {
  login: "Masuk akun",
  create_account: "Menambah akun",
  update_account: "Memperbarui akun",
  reset_password: "Mengatur ulang sandi",
  update_class: "Memperbarui identitas kelas",
  change_password: "Mengubah sandi",
  create: "Menambahkan data",
  assign: "Mengatur petugas",
  save: "Menyimpan data",
  delete: "Menghapus data",
  upload: "Mengunggah bukti",
  read: "Membuka bukti",
  pay: "Mencatat pembayaran",
  publish: "Menerbitkan pengumuman",
  check: "Memperbarui ceklis",
  approve: "Menyetujui rekap",
  export: "Mengunduh laporan",
  import: "Mengimpor data",
};
const entityLabels = {
  anggota: "Anggota kelas",
  pembayaran: "Pembayaran",
  pelajaran: "Pelajaran",
  piket: "Piket",
  tugas: "Tugas",
  pengumuman: "Pengumuman",
  periode: "Periode iuran",
  user: "Akun anggota",
  session: "Sesi",
  settings: "Identitas kelas",
  file: "Bukti",
  attendance: "Absensi",
  ledger: "Kas kelas",
  period: "Periode iuran",
  payment: "Pembayaran",
  lesson: "Pelajaran",
  lessons: "Pelajaran",
  duty: "Piket",
  duties: "Piket",
  task: "Tugas",
  tasks: "Tugas",
  announcement: "Pengumuman",
  announcements: "Pengumuman",
  report: "Laporan",
  absensi: "Absensi",
  kas: "Kas",
};
async function admin() {
  if (me.role !== "admin") return navigate("dashboard");
  const users = await api("/admin/users");
  $("#main").innerHTML =
    heading(
      "Admin BPH",
      "Kelola anggota dan pembagian peran kelas dari satu tempat.",
      adminSection === "members"
        ? '<button class="btn primary" id="add-member">' +
            icon("plus") +
            "Tambah akun</button>"
        : "",
    ) +
    `<div class="admin-intro"><span class="admin-intro-icon">${icon("shield")}</span><div><strong>Ruang pengelolaan BPH</strong><p>Atur siapa yang bergabung dan siapa yang bertanggung jawab di kelas.</p></div>${badge("Admin BPH")}</div><div class="section-tabs admin-tabs" aria-label="Bagian admin"><button data-admin-tab="members" class="${adminSection === "members" ? "active" : ""}">${icon("user")}Anggota & peran</button><button data-admin-tab="settings" class="${adminSection === "settings" ? "active" : ""}">${icon("calendar")}Identitas kelas</button><button data-admin-tab="audit" class="${adminSection === "audit" ? "active" : ""}">${icon("report")}Riwayat aktivitas</button></div><div id="admin-panel"></div>${footer()}`;
  $$("[data-admin-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        adminSection = b.dataset.adminTab;
        navigate("admin");
      }),
  );
  if (adminSection === "settings") {
    $("#admin-panel").innerHTML =
      `<section class="card settings-card"><div class="settings-summary"><img src="/logo.svg" alt="Logo MyClass"><h2>Identitas kelas</h2><p>Informasi ini akan tampil di ruang kelas semua anggota.</p><div class="logo-downloads"><span>Logo resmi MyClass</span><a href="/logo.svg" download="MyClass-logo.svg">Unduh ikon SVG ↗</a><a href="/logo-wordmark.svg" download="MyClass-wordmark.svg">Unduh logo lengkap ↗</a></div></div><form id="class-form"><div class="form-fields">${field("class_name", "Nama kelas", "text", classData.class_name)}${field("school_name", "Nama sekolah", "text", classData.school_name)}${field("school_year", "Tahun ajaran", "text", classData.school_year)}</div><div id="class-error" role="alert"></div><div class="form-actions"><button class="btn primary" type="submit">${icon("check")}Simpan identitas</button></div></form></section>`;
    $("#class-form").onsubmit = async (e) => {
      e.preventDefault();
      e.submitter.disabled = true;
      try {
        classData = await api("/admin/class", {
          method: "PUT",
          body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
        });
        shell();
        await navigate("admin");
        toast("Identitas kelas berhasil diperbarui.");
      } catch (err) {
        $("#class-error").innerHTML =
          `<div class="error">${esc(err.message)}</div>`;
      } finally {
        e.submitter.disabled = false;
      }
    };
    return;
  }
  if (adminSection === "audit") {
    const rows = await api("/audit");
    $("#admin-panel").innerHTML = card(
      "Riwayat aktivitas",
      "200 aktivitas terbaru dari seluruh pengurus.",
      `<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Bagian</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.created)}</td><td>${esc(r.name)}</td><td>${esc(auditLabels[r.action] || r.action)}</td><td>${esc(entityLabels[r.entity] || r.entity)}</td></tr>`).join("")}</tbody></table></div>`,
    );
    return;
  }
  $("#admin-panel").innerHTML =
    `<div class="member-summary"><span><b>${users.filter((u) => u.role !== "admin" && u.active).length}</b> anggota aktif</span><span><b>${users.filter((u) => ["ketua", "sekretaris", "bendahara"].includes(u.role) && u.active).length}</b> pengurus kelas</span><span><b>${users.filter((u) => u.role === "admin" && u.active).length}</b> admin BPH</span></div><section class="card"><div class="member-toolbar"><label class="search-field">${icon("user")}<span class="sr-only">Cari anggota</span><input id="member-search" placeholder="Cari nama atau email…" type="search"></label><label><span class="sr-only">Filter peran</span><select id="member-role"><option value="all">Semua peran</option>${accountRoles.map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select></label></div><div class="table-wrap"><table class="member-table"><thead><tr><th>Anggota</th><th>No. absen</th><th>Peran</th><th>Status akun</th><th>Kelola</th></tr></thead><tbody id="member-rows"></tbody></table></div><div class="table-caption">Akun yang dinonaktifkan tidak dapat masuk. Riwayat kelasnya tetap tersimpan.</div></section><div class="role-explainer"><h3>Pembagian peran yang jelas</h3><div>${[
      ["shield", "Admin BPH", "Akun & identitas kelas"],
      ["attendance", "Sekretaris", "Absensi & jadwal"],
      ["wallet", "Bendahara", "Kas & pembayaran"],
      ["bell", "Ketua kelas", "Pengumuman & rekap"],
      ["user", "Siswa", "Aktivitas pribadi"],
    ]
      .map(
        ([i, n, d]) =>
          `<span>${icon(i)}<strong>${n}</strong><small>${d}</small></span>`,
      )
      .join("")}</div></div>`;
  const draw = () => {
    const q = $("#member-search").value.toLowerCase(),
      role = $("#member-role").value;
    const list = users.filter(
      (u) =>
        (u.name + " " + u.email).toLowerCase().includes(q) &&
        (role === "all" || u.role === role),
    );
    $("#member-rows").innerHTML =
      list
        .map(
          (u) =>
            `<tr data-account-row="${u.id}"><td><div class="student-name"><span class="avatar">${esc(initials(u.name))}</span><span>${esc(u.name)}${u.id === me.id ? '<span class="you-label">Anda</span>' : ""}<small>${esc(u.email)}</small></span></div></td><td>${u.number === null ? "—" : String(u.number).padStart(2, "0")}</td><td>${badge(roleLabel[u.role], u.role === "admin" ? "violet" : "")}</td><td><span class="account-status ${u.active ? "is-active" : ""}"><i></i>${u.active ? "Aktif" : "Nonaktif"}</span></td><td><div class="row-actions"><button class="btn small" data-edit-user="${u.id}">Edit</button>${u.id !== me.id ? `<button class="btn small" data-reset-user="${u.id}">Atur sandi</button>` : ""}</div></td></tr>`,
        )
        .join("") ||
      '<tr><td colspan="5"><div class="empty">Tidak ada anggota yang cocok dengan pencarian.</div></td></tr>';
    $$("[data-edit-user]").forEach(
      (b) =>
        (b.onclick = () =>
          accountModal(users.find((u) => u.id === Number(b.dataset.editUser)))),
    );
    $$("[data-reset-user]").forEach(
      (b) =>
        (b.onclick = () => {
          const u = users.find((x) => x.id === Number(b.dataset.resetUser));
          formModal(
            "Atur ulang sandi",
            `<div class="modal-context">${icon("shield")}<span><b>${esc(u.name)}</b><small>${esc(u.email)}</small></span></div><p class="hint">Sesi akun ini akan dikeluarkan setelah sandi diubah. Berikan sandi baru kepada pemilik akun secara pribadi.</p>` +
              field("password", "Sandi baru (minimal 12 karakter)", "password"),
            (data) => post("/admin/users/" + u.id + "/password", data),
          );
        }),
    );
  };
  draw();
  $("#member-search").oninput = draw;
  $("#member-role").onchange = draw;
  $("#add-member").onclick = () => accountModal();
}
function accountModal(user) {
  const mine = user?.id === me.id;
  formModal(
    user ? "Edit akun anggota" : "Tambah akun anggota",
    `<p class="hint">${user ? "Perubahan peran dan status berlaku langsung." : "Siapkan akun agar anggota dapat masuk ke MyClass."}</p>` +
      field("name", "Nama lengkap", "text", user?.name || "") +
      field("email", "Email", "email", user?.email || "") +
      selectField("role", "Peran di kelas", accountRoles) +
      field("number", "Nomor absen", "number", user?.number || "", false) +
      (user
        ? ""
        : field("password", "Sandi awal (minimal 12 karakter)", "password")) +
      (user
        ? `<label class="toggle-label"><input name="active" type="checkbox" ${user.active ? "checked" : ""} ${mine ? "disabled" : ""}> Akun aktif</label>`
        : "") +
      '<p class="hint" id="role-help"></p>',
    async (b) => {
      const role = mine ? user.role : b.role;
      const payload = {
        name: b.name,
        email: b.email,
        role,
        number: role === "admin" ? null : Number(b.number),
        active: user ? (mine ? !!user.active : b.active === "on") : true,
        ...(!user ? { password: b.password } : {}),
      };
      await api("/admin/users" + (user ? "/" + user.id : ""), {
        method: user ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      if (mine && b.email.toLowerCase() !== me.email) {
        $("#modal").close();
        await login();
        toast("Email diperbarui. Silakan masuk kembali.");
        return;
      }
      if (user?.id === me.id) {
        const result = await api("/me");
        me = result.user;
        shell();
      }
      students = await api("/students");
    },
  );
  const role = $("#modal [name=role]");
  role.value = user?.role || "siswa";
  role.disabled = mine;
  const updateRole = () => {
    const isAdmin = role.value === "admin",
      number = $("#modal [name=number]");
    number.disabled = isAdmin;
    number.required = !isAdmin;
    $("#role-help").textContent = isAdmin
      ? "Admin BPH mengelola akun dan identitas kelas, serta tidak masuk daftar absensi atau iuran."
      : `${roleLabel[role.value]} merupakan anggota kelas dan memerlukan nomor absen unik.`;
  };
  updateRole();
  role.onchange = updateRole;
}
