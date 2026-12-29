function loginView() {
  return `<div class="login new-login"><section class="login-story">${brand()}<div class="login-story-content"><span class="login-story-tag"><i></i>RUANG KELAS KITA</span><h1>Kelas kompak. <br>Hari lebih <em>tertata.</em></h1><p>Dari absen pagi sampai tugas terakhir. <br>Semua kebutuhan kelas, dekat di genggaman.</p><div class="login-art-frame">${art()}<span class="login-art-note">${icon("check")}Siap belajar, siap bertumbuh.</span></div><div class="login-benefits"><span>${icon("attendance")}Absensi rapi</span><span>${icon("wallet")}Kas transparan</span><span>${icon("calendar")}Agenda teratur</span></div></div><footer>Belajar. Terhubung. Tumbuh bersama.</footer></section><section class="login-form"><div class="login-box"><span class="login-welcome-icon">${icon("book")}</span><div class="eyebrow">SELAMAT DATANG KEMBALI</div><h2>Masuk ke MyClass</h2><p class="subtitle">Kabar kelas dan agenda harianmu menunggu.<br>Gunakan akun dari admin BPH untuk masuk.</p><form id="login-form"><label for="login-email">Email</label><div class="login-input-wrap">${icon("user")}<input id="login-email" type="email" name="email" placeholder="nama@kelas.sch.id" autocomplete="username" autocapitalize="none" spellcheck="false" required></div><div class="login-password-label"><label for="login-password">Kata sandi</label><button type="button" id="login-help-toggle" aria-expanded="false" aria-controls="login-help">Butuh bantuan?</button></div><div class="login-input-wrap">${icon("shield")}<input id="login-password" type="password" name="password" placeholder="Masukkan kata sandi" autocomplete="current-password" required><button type="button" id="toggle-password" aria-label="Tampilkan kata sandi" aria-pressed="false">Lihat</button></div><p id="caps-lock-hint" class="login-caps" hidden>Caps Lock aktif. Periksa huruf besar pada sandimu.</p><div id="login-help" class="login-help" hidden>Belum punya akun atau lupa kata sandi? Hubungi admin BPH kelasmu untuk membuat akun atau mengatur ulang sandi.</div><div id="login-error" role="alert" tabindex="-1"></div><button class="btn primary login-submit" type="submit">Masuk ke MyClass ${icon("arrow")}</button></form><p class="login-account-note">${icon("users")}Satu akun pribadi untuk setiap anggota kelas.</p><div class="demo-logins"><div class="login-demo-heading"><span>COBA DULU</span><b>Kenali MyClass lewat akun demo</b></div><p>Pilih peran, lalu tekan tombol masuk. Semua data demo fiktif.</p><div class="demo-buttons">${["admin", "sekretaris", "bendahara", "ketua", "siswa"].map((x) => `<button type="button" data-demo="${x}" aria-pressed="false">${roleLabel[x]}</button>`).join("")}</div><p class="hint">Sandi demo: <code>MyClassDemo!2026</code></p></div><p class="login-footer">MyClass <span>·</span> Ruang kelas kita.</p></div></section></div>`;
}
function bindLoginExtras() {
  const password = $("#login-password"),
    toggle = $("#toggle-password");
  toggle.onclick = () => {
    const visible = password.type === "password";
    password.type = visible ? "text" : "password";
    toggle.textContent = visible ? "Tutup" : "Lihat";
    toggle.setAttribute("aria-pressed", String(visible));
    toggle.setAttribute(
      "aria-label",
      visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi",
    );
  };
  const hint = $("#caps-lock-hint");
  password.addEventListener("keyup", (e) => {
    hint.hidden = !e.getModifierState("CapsLock");
  });
  password.addEventListener("blur", () => {
    hint.hidden = true;
  });
  $("#login-help-toggle").onclick = (e) => {
    const help = $("#login-help");
    help.hidden = !help.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!help.hidden));
  };
}
