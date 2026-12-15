function classAvatar(extra = "") {
  return classData.avatar_url
    ? `<img class="class-avatar ${extra}" src="${esc(classData.avatar_url)}" alt="Foto profil ${esc(classData.class_name)}">`
    : `<span class="class-avatar class-avatar-placeholder ${extra}" aria-label="Inisial ${esc(classData.class_name)}">${esc(initials(classData.class_name))}</span>`;
}
function classHero(primary) {
  return `<section class="class-home-card"><div class="class-home-cover ${classData.cover_url ? "has-photo" : ""}">${classData.cover_url ? `<img src="${esc(classData.cover_url)}" alt="Foto sampul ${esc(classData.class_name)}" class="class-cover-image">` : '<div class="class-cover-pattern" aria-hidden="true"><span></span><span></span><span></span></div>'}<div class="class-cover-shade"></div><div class="class-cover-copy"><span><i></i>RUANG KELAS KITA</span><h2>Tempat kita belajar,<br>bertumbuh, dan berbagi.</h2></div>${me.role === "admin" ? `<button class="class-edit-cover" data-go="admin" data-admin-section="settings">${icon("camera")}<span>Ubah tampilan kelas</span></button>` : ""}${!classData.cover_url ? '<img class="class-cover-art" src="/classroom.svg" alt="">' : ""}</div><div class="class-home-details"><div class="class-home-avatar">${classAvatar()}</div><div class="class-home-name"><div class="class-home-eyebrow">KELAS KITA <span>· ${esc(classData.school_year)}</span></div><h2>${esc(classData.class_name)}</h2><p>${icon("school")}${esc(classData.school_name)}</p></div><button class="btn primary class-primary" data-go="${primary[0]}">${primary[1]} ${icon("arrow")}</button></div></section>`;
}
function classMediaCard(kind) {
  const avatar = kind === "avatar",
    url = avatar ? classData.avatar_url : classData.cover_url;
  return `<article class="class-media-card ${avatar ? "avatar-card" : "cover-card"}"><div class="media-card-title"><span>${icon(avatar ? "user" : "image")}</span><div><h3>${avatar ? "Foto profil kelas" : "Foto sampul"}</h3><p>${avatar ? "Identitas kecil yang bikin kelas mudah dikenali." : "Satu foto, banyak cerita kebersamaan."}</p></div></div><div class="media-example ${url ? "has-photo" : ""}">${url ? `<img src="${esc(url)}" alt="${avatar ? "Foto profil" : "Foto sampul"} kelas saat ini">` : avatar ? `<span class="media-avatar-initials">${esc(initials(classData.class_name))}</span>` : '<span class="media-cover-empty">' + icon("image") + "<span>Ruang untuk cerita kelasmu</span></span>"}</div><div class="media-card-actions"><button class="btn ${!url ? "primary" : ""}" data-upload-class="${kind}">${icon("upload")}${url ? "Ganti foto" : "Unggah foto"}</button>${url ? `<button class="btn media-remove" data-remove-class="${kind}" aria-label="Hapus ${avatar ? "foto profil" : "foto sampul"}">${icon("trash")}</button>` : ""}</div><p class="media-size-hint">${avatar ? "Dipotong persegi · disimpan 512 × 512 px" : "Dipotong melebar · disimpan 1600 × 600 px"}</p></article>`;
}
function renderClassSettings() {
  $("#admin-panel").innerHTML =
    `<section class="class-settings"><div class="class-settings-intro"><span class="class-settings-symbol">${icon("image")}</span><div><h2>Buat kelasmu terasa lebih dekat.</h2><p>Tambahkan foto profil dan sampul yang mewakili kelas. Semua anggota dapat melihatnya setelah masuk.</p></div></div><div class="class-settings-preview"><div class="settings-cover-preview">${classData.cover_url ? `<img src="${esc(classData.cover_url)}" alt="Pratinjau sampul kelas">` : '<span class="settings-cover-lines" aria-hidden="true"></span>'}<span class="preview-label">PRATINJAU KELAS</span></div><div class="settings-profile-preview">${classAvatar()}<div><h3 id="identity-preview-name">${esc(classData.class_name)}</h3><p id="identity-preview-school"><span id="identity-school-name">${esc(classData.school_name)}</span> <span id="identity-school-year">· ${esc(classData.school_year)}</span></p></div>${badge("Kelas kita")}</div></div><div class="class-settings-columns"><section class="card class-info-form"><div class="class-section-heading"><span>01</span><div><h3>Informasi kelas</h3><p>Identitas yang tampil di ruang kelas bersama.</p></div></div><form id="class-form"><div class="form-fields">${field("class_name", "Nama kelas", "text", classData.class_name)}${field("school_name", "Nama sekolah", "text", classData.school_name)}${field("school_year", "Tahun ajaran", "text", classData.school_year)}</div><div id="class-error" role="alert"></div><div class="form-actions"><button class="btn primary" type="submit">${icon("check")}Simpan identitas</button></div></form><div class="class-brand-downloads"><img src="/logo.svg" alt="Logo MyClass"><div><b>Logo resmi MyClass</b><p>Identitas aplikasi, siap dipakai.</p><a href="/logo.svg" download="MyClass-logo.svg">Ikon SVG ↗</a><a href="/logo-wordmark.svg" download="MyClass-wordmark.svg">Logo lengkap ↗</a></div></div></section><section class="class-media-settings"><div class="class-section-heading"><span>02</span><div><h3>Foto & tampilan</h3><p>Tunjukkan karakter dan kebersamaan kelasmu.</p></div></div><div class="class-media-grid">${classMediaCard("avatar")}${classMediaCard("cover")}</div><div class="class-photo-note">${icon("shield")}<p>JPG, PNG, atau WebP · maksimal 5 MB. Foto tampil hanya untuk pengguna yang sudah masuk. Pilih foto yang boleh dibagikan kepada seluruh anggota kelas.</p></div></section></div></section>`;
  $("#class-form").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    btn.disabled = true;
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
      btn.disabled = false;
    }
  };
  for (const [fieldName, target] of [
    ["class_name", "#identity-preview-name"],
    ["school_name", "#identity-school-name"],
  ])
    $("#class-form [name=" + fieldName + "]").oninput = (e) => {
      $(target).textContent = e.target.value || "Belum diisi";
    };
  $("#class-form [name=school_year]").oninput = (e) => {
    $("#identity-school-year").textContent =
      "· " + (e.target.value || "Belum diisi");
  };
  $$("[data-upload-class]").forEach(
    (b) => (b.onclick = () => openClassPhoto(b.dataset.uploadClass)),
  );
  $$("[data-remove-class]").forEach(
    (b) =>
      (b.onclick = () =>
        formModal(
          "Hapus " +
            (b.dataset.removeClass === "avatar"
              ? "foto profil"
              : "foto sampul") +
            " kelas?",
          '<p class="hint">Tampilan akan kembali memakai identitas bawaan. Kamu bisa mengunggah foto baru kapan saja.</p>',
          async () => {
            await api("/class-media/" + b.dataset.removeClass, {
              method: "DELETE",
            });
            classData = await api("/class");
            shell();
          },
        )),
  );
}
function openClassPhoto(kind) {
  const avatar = kind === "avatar";
  let previewUrl = null;
  formModal(
    "Unggah " + (avatar ? "foto profil kelas" : "foto sampul"),
    `<p class="hint">${avatar ? "Pilih foto atau lambang kelas. Bagian tengah gambar akan dipotong persegi." : "Pilih foto kebersamaan atau suasana kelas. Bagian tengah gambar akan dipotong melebar."}</p><div class="photo-upload-preview ${avatar ? "square" : "wide"}" id="class-photo-preview"><span>${icon(avatar ? "user" : "image")}<small>Pratinjau foto</small></span></div><label class="class-file-label">Pilih gambar<input name="class_photo" type="file" accept="image/jpeg,image/png,image/webp" required></label><p class="hint">JPG, PNG, atau WebP · maks. 5 MB · minimal 64 × 64 piksel. Foto baru tersimpan setelah kamu menekan Unggah foto.</p>`,
    async (b, form) => {
      const file = form.querySelector("[name=class_photo]").files[0];
      if (!file) throw new Error("Pilih foto terlebih dahulu.");
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Ukuran foto maksimal 5 MB.");
      const fd = new FormData();
      fd.append("file", file);
      await api("/class-media/" + kind, { method: "POST", body: fd });
      classData = await api("/class");
      shell();
    },
  );
  const btn = $("#modal-form [type=submit]");
  btn.textContent = "Unggah foto";
  btn.disabled = true;
  $("#modal [name=class_photo]").onchange = (e) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    btn.disabled = true;
    $("#modal-error").innerHTML = "";
    const file = e.target.files[0];
    if (!file) {
      $("#class-photo-preview").innerHTML =
        "<span>" + icon("image") + "<small>Pratinjau foto</small></span>";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      $("#modal-error").innerHTML =
        '<div class="error">Ukuran foto maksimal 5 MB.</div>';
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      $("#modal-error").innerHTML =
        '<div class="error">Pilih gambar JPG, PNG, atau WebP.</div>';
      return;
    }
    previewUrl = URL.createObjectURL(file);
    const img = document.createElement("img");
    img.alt = "Pratinjau foto kelas yang dipilih";
    img.onload = () => {
      btn.disabled = false;
    };
    img.onerror = () => {
      $("#modal-error").innerHTML =
        '<div class="error">Gambar tidak dapat dibaca. Pilih foto lain.</div>';
    };
    img.src = previewUrl;
    $("#class-photo-preview").replaceChildren(img);
  };
  $("#modal").addEventListener(
    "close",
    () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    { once: true },
  );
}
