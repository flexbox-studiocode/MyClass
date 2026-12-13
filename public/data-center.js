let transferKind = "",
  transferMode = "import",
  transferCatalog = [],
  transferPreview = null,
  accountCredentials = [];
async function dataCenter() {
  transferCatalog = await api("/transfers/catalog");
  if (!transferCatalog.some((c) => c.canImport)) transferMode = "export";
  const visible = transferCatalog.filter((c) =>
    transferMode === "import" ? c.canImport : c.canExport,
  );
  if (!visible.some((c) => c.kind === transferKind))
    transferKind = visible[0]?.kind || "";
  const selected = visible.find((c) => c.kind === transferKind);
  transferPreview = null;
  accountCredentials = [];
  $("#main").innerHTML =
    heading(
      "Impor & ekspor",
      "Pindahkan data kelas dengan mudah. Periksa dahulu, baru simpan.",
    ) +
    `<section class="data-banner"><img src="/logo.svg" alt=""><div><span class="eyebrow">MYCLASS / PUSAT DATA</span><h2>Data rapi, kerja lebih ringan.</h2><p>Gunakan template siap isi untuk impor, atau unduh data kelas dalam format yang kamu butuhkan.</p></div><span class="data-banner-icon">${icon("exchange")}</span></section>
 <div class="data-mode-switch" aria-label="Pilih impor atau ekspor">${transferCatalog.some((c) => c.canImport) ? `<button data-transfer-mode="import" class="${transferMode === "import" ? "active" : ""}">${icon("upload")}<span>Impor data<small>Dari file ke MyClass</small></span></button>` : ""}<button data-transfer-mode="export" class="${transferMode === "export" ? "active" : ""}">${icon("download")}<span>Ekspor data<small>Dari MyClass ke file</small></span></button></div>
 <div class="transfer-layout"><aside class="transfer-menu"><div class="transfer-menu-title">JENIS DATA</div>${visible.map((c) => `<button data-transfer-kind="${c.kind}" class="${transferKind === c.kind ? "active" : ""}">${icon(c.icon)}<span>${c.label}</span>${transferKind === c.kind ? icon("arrow") : ""}</button>`).join("")}<div class="transfer-role-note">${icon("shield")}<span>Menu disesuaikan dengan akses ${roleLabel[me.role].toLowerCase()}.</span></div></aside><section id="transfer-panel" class="transfer-panel"></section></div>${footer()}`;
  $$("[data-transfer-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        transferMode = b.dataset.transferMode;
        transferKind = "";
        navigate("data");
      }),
  );
  $$("[data-transfer-kind]").forEach(
    (b) =>
      (b.onclick = () => {
        transferKind = b.dataset.transferKind;
        navigate("data");
      }),
  );
  if (!selected) {
    $("#transfer-panel").innerHTML = empty(
      "Tidak ada jenis data yang tersedia.",
    );
    return;
  }
  if (transferMode === "import") renderImport(selected);
  else renderExport(selected);
}
function renderImport(c) {
  $("#transfer-panel").innerHTML =
    `<div class="transfer-panel-heading"><span class="transfer-type-icon">${icon(c.icon)}</span><div><h2>Impor ${c.label.toLowerCase()}</h2><p>${c.description}</p></div></div>
 <div class="import-steps"><span class="active"><b>1</b>Siapkan file</span><i></i><span id="step-preview"><b>2</b>Periksa data</span><i></i><span id="step-saved"><b>3</b>Simpan</span></div>
 <div class="template-box"><span class="template-icon">${icon("report")}</span><div><strong>Mulai dengan template</strong><p>Unduh, ganti baris contoh dengan data kelasmu, lalu unggah kembali.</p></div><div class="template-actions"><button class="btn small" data-template="xlsx">${icon("download")}Excel</button><button class="btn small" data-template="csv">CSV</button></div></div>
 <form id="import-form"><label class="file-drop"><span class="file-drop-icon">${icon("upload")}</span><strong>Pilih file untuk diimpor</strong><span>CSV atau Excel (.xlsx) · maks. 2 MB · 500 baris · sheet pertama</span><input name="file" type="file" accept=".csv,.xlsx" required aria-label="File data impor"></label>
 ${c.kind === "kas" ? '<div class="receipt-attachments"><label>Lampiran nota pengeluaran<input name="receipts" type="file" multiple accept="image/png,image/jpeg"></label><p class="hint">Isi kolom <b>nota</b> dengan nama gambar, lalu lampirkan gambar yang sama di sini. Maksimal 20 nota PNG/JPEG, masing-masing 2 MB. Pemasukan tidak memerlukan nota.</p></div>' : ""}
 <div class="import-policy">${icon("shield")}<span>Data lama tidak ditimpa. Baris duplikat akan dilewati. Semua baris baru harus valid sebelum dapat disimpan.</span></div>
 <div class="transfer-submit-row"><span>File belum disimpan ke data kelas.</span><button class="btn primary" type="submit">Periksa file ${icon("arrow")}</button></div><div id="import-error" role="alert"></div></form>
 <div id="import-preview" aria-live="polite"></div>
 <details class="column-guide"><summary>${icon("report")}Panduan kolom ${c.label.toLowerCase()}<span>⌄</span></summary><div>${c.columns.map((col, i) => `<div class="column-guide-row"><code>${esc(col.key)}</code><div><strong>${col.label}</strong><p>${esc(col.help)}</p><small>Contoh: ${esc(c.example[i]) || "(boleh kosong)"}</small></div></div>`).join("")}</div></details>
 ${c.kind === "anggota" ? '<div class="info-strip transfer-footnote">Sandi awal dibuat otomatis untuk akun baru. Setelah impor berhasil, unduh daftar akun dan berikan sandi kepada masing-masing pemilik akun secara pribadi.</div>' : c.kind === "pembayaran" ? '<div class="info-strip transfer-footnote">Impor anggota dan periode terlebih dahulu. Pembayaran otomatis dicatat sebagai pemasukan; jangan impor pembayaran yang sama lagi sebagai transaksi buku kas.</div>' : c.kind === "absensi" ? '<div class="info-strip transfer-footnote">Catatan izin/sakit hanya diproses sekretaris. Surat kesehatan tetap diunggah melalui halaman Absensi, dan tidak ikut ekspor data.</div>' : ""}`;
  $$("[data-template]").forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          await downloadData(
            "/transfers/template/" + c.kind + "?format=" + b.dataset.template,
            `MyClass-template-${c.kind}.${b.dataset.template}`,
          );
        } catch (err) {
          toast(err.message);
        }
      }),
  );
  const clear = () => {
    transferPreview = null;
    $("#import-preview").innerHTML = "";
    $("#step-preview").classList.remove("active");
  };
  $("#import-form [name=file]").onchange = clear;
  const receipts = $("#import-form [name=receipts]");
  if (receipts) receipts.onchange = clear;
  $("#import-form").onsubmit = async (e) => {
    e.preventDefault();
    const button = e.submitter;
    button.disabled = true;
    $("#import-error").innerHTML = "";
    clear();
    try {
      const files = e.target.querySelector("[name=file]").files,
        fd = new FormData();
      if (!files.length) throw new Error("Pilih file data terlebih dahulu.");
      if (files[0].size > 2 * 1024 * 1024)
        throw new Error("Ukuran file maksimal 2 MB.");
      if (receipts?.files.length > 20)
        throw new Error("Maksimal 20 nota per impor.");
      fd.append("file", files[0]);
      for (const f of receipts?.files || []) {
        if (f.size > 2 * 1024 * 1024)
          throw new Error("Setiap nota maksimal 2 MB.");
        fd.append("receipts", f);
      }
      transferPreview = await api("/transfers/preview/" + c.kind, {
        method: "POST",
        body: fd,
      });
      showImportPreview(c, transferPreview);
      $("#step-preview").classList.add("active");
    } catch (err) {
      $("#import-error").innerHTML =
        `<div class="error">${esc(err.message)}</div>`;
    } finally {
      button.disabled = false;
    }
  };
}
function showImportPreview(c, p) {
  $("#import-preview").innerHTML =
    `<div class="preview-heading"><h3>Hasil pemeriksaan</h3><span>${p.total} baris diperiksa</span></div><div class="preview-counts"><span class="ready"><b>${p.ready}</b> siap ditambahkan</span><span class="skip"><b>${p.skipped}</b> dilewati</span><span class="${p.errors ? "has-errors" : "zero-errors"}"><b>${p.errors}</b> perlu diperbaiki</span></div>
 ${p.errors ? '<div class="error">Impor belum dapat disimpan. Perbaiki baris yang ditandai di file, lalu periksa kembali.</div>' : !p.ready ? '<div class="info-strip">Tidak ada baris baru yang dapat diimpor. Periksa keterangan pada hasil pemeriksaan.</div>' : ""}
 <div class="table-wrap preview-table-wrap"><table><thead><tr><th>Baris</th><th>Hasil</th>${c.columns.map((col) => `<th>${esc(col.label)}</th>`).join("")}</tr></thead><tbody>${p.rows.map((r) => `<tr class="preview-${r.status}"><td>${r.row}</td><td>${badge(r.status === "ready" ? "Siap" : r.status === "skip" ? "Dilewati" : "Perbaiki", r.status === "ready" ? "green" : r.status === "skip" ? "amber" : "red")}<small>${esc(r.message)}</small></td>${c.columns.map((col) => `<td>${esc(r.values[col.key]) || "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
 <div class="import-confirm"><p>${p.job ? "Pratinjau berlaku 15 menit. Pastikan data sudah sesuai." : "Data kelas belum berubah."}</p><button class="btn primary" id="commit-import" ${!p.job || p.errors ? "disabled" : ""}>${icon("check")}Simpan ${p.ready} data baru</button></div>`;
  $("#commit-import").onclick = async (e) => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      const result = await post("/transfers/commit/" + c.kind, { job: p.job });
      accountCredentials = result.credentials || [];
      students = await api("/students");
      transferPreview = null;
      $("#step-saved").classList.add("active");
      $("#import-preview").innerHTML =
        `<section class="import-success"><span>${icon("check")}</span><h3>${result.imported} data berhasil diimpor!</h3><p>${c.label} sudah tersimpan dan dapat dilihat di halaman terkait.</p>${accountCredentials.length ? '<div class="credential-notice"><strong>Unduh akun baru sebelum meninggalkan halaman.</strong><p>Daftar sandi awal hanya ditampilkan pada hasil impor ini. Bila terlewat, admin bisa mengatur ulang sandi melalui menu anggota.</p><button class="btn primary" id="download-credentials">' + icon("download") + "Unduh akun & sandi awal</button></div>" : ""}<button class="btn" id="another-import">Impor file lainnya</button></section>`;
      if (accountCredentials.length)
        $("#download-credentials").onclick = () => downloadCredentials();
      $("#another-import").onclick = () => navigate("data");
      toast("Impor selesai. Data berhasil disimpan.");
    } catch (err) {
      $("#import-preview").insertAdjacentHTML(
        "beforeend",
        `<div class="error">${esc(err.message)}</div>`,
      );
    }
  };
}
function renderExport(c) {
  $("#transfer-panel").innerHTML =
    `<div class="transfer-panel-heading"><span class="transfer-type-icon">${icon(c.icon)}</span><div><h2>Ekspor ${c.label.toLowerCase()}</h2><p>${c.description}</p></div></div><div class="export-intro">${icon("download")}<div><strong>Siap dibuka dan dibagikan</strong><p>Pilih format file yang sesuai. Excel dan CSV juga dapat dipakai sebagai acuan impor.</p></div></div><form id="export-form"><fieldset class="export-formats"><legend>Format file</legend>${[
      ["xlsx", "Excel", "Untuk mengolah data", "XLS"],
      ["csv", "CSV", "Ringan dan mudah diimpor", "CSV"],
      ["pdf", "PDF", "Rapi untuk dibaca atau dicetak", "PDF"],
    ]
      .map(
        ([v, n, d, ext], i) =>
          `<label class="format-choice"><input type="radio" name="format" value="${v}" ${i === 0 ? "checked" : ""}><span class="format-file ${v}">${ext}</span><span><strong>${n}</strong><small>${d}</small></span><i></i></label>`,
      )
      .join("")}</fieldset>
 ${c.dateFilter ? `<div class="export-date-heading"><h3>Rentang tanggal</h3><span>Kosongkan untuk semua data</span></div><div class="form-grid">${field("start", "Tanggal mulai", "date", "", false)}${field("end", "Tanggal akhir", "date", "", false)}</div>` : ""}
 <div class="import-policy">${icon("shield")}<span>${c.kind === "anggota" ? "Data anggota terbatas untuk admin. Sandi tidak disertakan dalam ekspor." : c.kind === "absensi" ? "Catatan dan surat kesehatan tidak ikut diekspor. Selain sekretaris, pengguna hanya menerima absensi miliknya sendiri." : c.kind === "pembayaran" ? "Bendahara menerima seluruh pembayaran. Peran lain hanya menerima pembayaran miliknya sendiri." : c.kind === "kas" ? "Buku kas terbuka untuk kelas. Ekspor tidak memuat identitas pembayar atau tunggakan siswa." : "File berisi data kelas yang dapat diakses oleh akun ini."}</span></div><div class="transfer-submit-row"><span>CSV / Excel / PDF · maksimal 5000 baris</span><button class="btn primary" type="submit">${icon("download")}Unduh ${c.label.toLowerCase()}</button></div><div id="export-error" role="alert"></div></form>`;
  $("#export-form").onsubmit = async (e) => {
    e.preventDefault();
    const button = e.submitter;
    button.disabled = true;
    $("#export-error").innerHTML = "";
    try {
      const b = Object.fromEntries(new FormData(e.target));
      if (!b.start) delete b.start;
      if (!b.end) delete b.end;
      await downloadData(
        "/transfers/export/" + c.kind + "?" + new URLSearchParams(b),
        `MyClass-${c.kind}.${b.format}`,
      );
    } catch (err) {
      $("#export-error").innerHTML =
        `<div class="error">${esc(err.message)}</div>`;
    } finally {
      button.disabled = false;
    }
  };
}
async function downloadData(url, filename) {
  const r = await fetch("/api" + url);
  if (!r.ok) {
    let message = "Unduhan gagal.";
    try {
      message = (await r.json()).error || message;
    } catch {}
    throw new Error(message);
  }
  const blob = await r.blob();
  downloadBlob(blob, filename);
  toast("File berhasil diunduh.");
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadCredentials() {
  const cols = ["nama", "email", "sandi_awal"],
    safe = (v) => (/^[\s]*[=+@\-\t\r\n]/.test(String(v)) ? "'" + v : v);
  const line = (values) =>
    values
      .map((v) => '"' + String(safe(v ?? "")).replaceAll('"', '""') + '"')
      .join(",");
  const csv =
    "\uFEFF" +
    [
      line(cols),
      ...accountCredentials.map((row) => line(cols.map((k) => row[k]))),
    ].join("\r\n");
  downloadBlob(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
    "MyClass-akun-baru-PRIVAT.csv",
  );
  toast("Daftar akun diunduh. Bagikan sandi secara pribadi.");
}
