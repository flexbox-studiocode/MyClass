const attendanceStatuses = ["Hadir", "Sakit", "Izin", "Alpa"];
const statusTone = (status) =>
  ({ Hadir: "green", Sakit: "amber", Izin: "blue", Alpa: "red" })[status];
function opsNotice(text) {
  return `<div class="ops-privacy">${icon("shield")}<p>${text}</p></div>`;
}
function opsEmpty(title, text, symbol = "attendance") {
  return `<div class="ops-empty">${icon(symbol)}<h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
}
function attendanceNote(s, i) {
  return ["Sakit", "Izin"].includes(s.status)
    ? `<label>Keterangan opsional<input aria-label="Catatan ${esc(s.name)}" data-note="${i}" maxlength="1500" placeholder="Contoh: istirahat di rumah" value="${esc(s.note)}"></label><label class="ops-file-label">Surat izin / dokter<input type="file" accept="image/png,image/jpeg" aria-label="Surat ${esc(s.name)}" data-medical="${i}"></label><p class="ops-file-hint" data-file-hint="${i}">PNG/JPEG · maksimal 5 MB · opsional</p>${s.file_id ? `<a class="ops-proof-link" href="/api/files/${s.file_id}" target="_blank" rel="noopener">Lihat surat tersimpan ↗</a>` : ""}`
    : "";
}
function captureNotes() {
  $$("[data-note]").forEach((n) => {
    attendanceDraft[Number(n.dataset.note)].note = n.value;
  });
}
async function attendance() {
  const official = me.role === "sekretaris",
    start = attendanceDate.slice(0, 7) + "-01";
  const rows = await api(
    "/attendance?start=" + start + "&end=" + attendanceDate,
  );
  attendanceDraft = students.map((s) => {
    const r = rows.find((x) => x.user_id === s.id && x.date === attendanceDate);
    return {
      ...s,
      user_id: s.id,
      status: r?.status || "Hadir",
      note: r?.note || "",
      file_id: r?.file_id || null,
    };
  });
  const visible = official ? students : students.filter((s) => s.id === me.id);
  const recap = visible.map((s) => {
    const list = rows.filter((r) => r.user_id === s.id);
    const counts = Object.fromEntries(
      attendanceStatuses.map((k) => [
        k,
        list.filter((r) => r.status === k).length,
      ]),
    );
    return {
      ...s,
      ...counts,
      total: list.length,
      percent: list.length ? Math.round((counts.Hadir / list.length) * 100) : 0,
    };
  });
  let dirty = false;
  const selectedRows = rows.filter((r) => r.date === attendanceDate),
    uploads = new Map();
  const personal = recap[0];
  $("#main").innerHTML =
    `<div class="operations-page attendance-page">${heading("Absensi kelas", official ? "Catat kehadiran dengan tenang, satu siswa dalam satu kartu." : "Pantau kehadiran dan catatan harianmu dalam satu tempat.")}
    <section class="ops-banner attendance-banner"><span class="ops-banner-icon">${icon("attendance")}</span><div><span class="ops-kicker">${official ? "KEHADIRAN KELAS" : "KEHADIRAN PRIBADI"}</span><h2>${official ? "Mulai dari hadir, <br>ubah yang berhalangan." : "Setiap hari hadir, <br>satu langkah lebih maju."}</h2><p>${official ? "Semua siswa dimulai dengan status Hadir. Periksa daftar sebelum menyimpan." : "Rekap dihitung dari hari yang sudah dicatat oleh sekretaris."}</p></div><span class="ops-banner-tag">${icon("calendar")}${pretty(attendanceDate)}</span></section>
    <section class="ops-datebar"><label for="attendance-date">Tanggal absensi / akhir rekap<input id="attendance-date" type="date" value="${attendanceDate}" required></label><div class="ops-date-actions"><button class="btn" id="attendance-today">${icon("calendar")}Hari ini</button>${official ? '<button class="btn" id="all-present">' + icon("check") + "Semua hadir</button>" : ""}</div></section>
    ${opsNotice(official ? "Catatan izin dan surat kesehatan hanya dapat dibuka sekretaris. Bukti tetap privat dan tidak ikut dalam ekspor rekap." : "Halaman ini hanya memuat kehadiranmu. Catatan kesehatan dan surat ditangani oleh sekretaris.")}
    <div class="attendance-counts" aria-label="Ringkasan status">${attendanceStatuses.map((k) => `<div class="attendance-count ${statusTone(k)}"><span><i></i>${k}</span><strong data-count-status="${k}">0</strong><small>${official ? "siswa pada tanggal ini" : "hari tercatat"}</small></div>`).join("")}</div>
    ${
      official
        ? `<section class="card attendance-workbench"><div class="ops-card-heading"><div><h2>Daftar siswa</h2><p id="attendance-visible-count"></p></div><span class="ops-badge">${selectedRows.length ? "Sudah pernah disimpan" : "Belum tersimpan"}</span></div><div class="ops-filterbar"><label class="ops-search">${icon("search")}<span class="sr-only">Cari siswa</span><input id="attendance-search" type="search" placeholder="Cari nama atau nomor absen…" maxlength="200"></label><label class="ops-select"><span class="sr-only">Filter status absensi</span><select id="attendance-status-filter"><option value="all">Semua status</option>${attendanceStatuses.map((k) => `<option>${k}</option>`).join("")}</select></label></div><div id="attendance-cards">${attendanceDraft.map((s, i) => `<article class="attendance-student" data-attendance-card="${i}"><div class="attendance-student-top"><span class="attendance-number">${String(s.number).padStart(2, "0")}</span><span class="avatar">${esc(initials(s.name))}</span><div><h3>${esc(s.name)}</h3><span>Nomor absen ${s.number}</span></div></div><div class="status-select" role="group" aria-label="Status ${esc(s.name)}">${attendanceStatuses.map((k) => `<button data-entry="${i}" data-status="${k}" class="${s.status === k ? "selected" : ""}" aria-pressed="${s.status === k}">${s.status === k ? icon("check") : ""}<span>${k}</span></button>`).join("")}</div><div class="attendance-note" id="note-${i}">${attendanceNote(s, i)}</div></article>`).join("")}</div><div id="attendance-no-match" hidden>${opsEmpty("Siswa belum ditemukan", "Coba nama lain atau tampilkan semua status.", "search")}</div></section><div class="attendance-savebar"><div><span id="attendance-save-state">${selectedRows.length ? "Data tersimpan" : "Siap dicatat"}</span><p>Periksa ${attendanceDraft.length} siswa sebelum menyimpan.</p></div><button class="btn primary" id="save-attendance">${icon("check")}Simpan absensi</button></div><div id="attendance-save-error" role="alert"></div>`
        : `<section class="card personal-attendance"><div class="ops-card-heading"><div><h2>Riwayat kehadiran saya</h2><p>${pretty(start)} — ${pretty(attendanceDate)}</p></div>${personal?.total ? badge(personal.percent + "% hadir", "green") : ""}</div><div class="attendance-history">${rows.map((r) => `<div><span>${icon("calendar")}${pretty(r.date)}</span>${badge(r.status, statusTone(r.status))}</div>`).join("") || opsEmpty("Belum ada catatan", "Kehadiranmu akan muncul setelah sekretaris menyimpannya.")}</div></section>`
    }
    <details class="card attendance-recap" ${official ? "" : "open"}><summary class="ops-card-heading"><div><h2>Rekap bulan berjalan</h2><p>${pretty(start)} — ${pretty(attendanceDate)}</p></div><span class="ops-recap-warning">Peringatan mulai 3 sakit / alpa</span><span class="ops-recap-trigger">${icon("arrow")}</span></summary><div class="ops-table-wrap"><table class="ops-recap-table"><thead><tr><th>Nama</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>Kehadiran</th></tr></thead><tbody>${recap.map((r) => `<tr><td data-label="Nama"><b>${esc(r.name)}</b></td>${attendanceStatuses.map((k) => `<td data-label="${k}">${["Sakit", "Alpa"].includes(k) && r[k] >= 3 ? badge(r[k] + " · peringatan", k === "Alpa" ? "red" : "amber") : r[k]}</td>`).join("")}<td data-label="Kehadiran"><span class="ops-percentage">${r.total ? r.percent + "%" : "Belum dicatat"}</span></td></tr>`).join("") || '<tr><td colspan="6">Akun admin BPH tidak termasuk daftar absensi.</td></tr>'}</tbody></table></div></details>${footer()}</div>`;
  const markDirty = () => {
    dirty = true;
    $("#attendance-save-state").textContent = "Ada perubahan belum disimpan";
    $("#attendance-save-state").classList.add("unsaved");
  };
  const counts = () =>
    attendanceStatuses.forEach((k) => {
      $('[data-count-status="' + k + '"]').textContent = official
        ? attendanceDraft.filter((s) => s.status === k).length
        : rows.filter((r) => r.status === k).length;
    });
  const filterCards = () => {
    const q = $("#attendance-search").value.trim().toLowerCase(),
      status = $("#attendance-status-filter").value;
    let count = 0;
    $$("[data-attendance-card]").forEach((card) => {
      const s = attendanceDraft[Number(card.dataset.attendanceCard)];
      const show =
        (s.name + " " + s.number).toLowerCase().includes(q) &&
        (status === "all" || s.status === status);
      card.hidden = !show;
      if (show) count++;
    });
    $("#attendance-visible-count").textContent =
      count + " dari " + attendanceDraft.length + " siswa ditampilkan";
    $("#attendance-no-match").hidden = count !== 0;
  };
  const bindNotes = (i) => {
    const input = $('[data-medical="' + i + '"]'),
      note = $('[data-note="' + i + '"]');
    if (note)
      note.oninput = () => {
        attendanceDraft[i].note = note.value;
        markDirty();
      };
    if (input) {
      if (uploads.has(i))
        $('[data-file-hint="' + i + '"]').textContent =
          "Dipilih: " + uploads.get(i).name;
      input.onchange = () => {
        const file = input.files[0];
        if (file) {
          uploads.set(i, file);
        } else {
          uploads.delete(i);
        }
        $('[data-file-hint="' + i + '"]').textContent = file
          ? "Dipilih: " + file.name
          : "PNG/JPEG · maksimal 5 MB · opsional";
        markDirty();
      };
    }
  };
  const changeDate = (value) => {
    if (!value || value === attendanceDate) return;
    const apply = () => {
      attendanceDate = value;
      sessionStorage.setItem("mc-attendance-date", value);
    };
    if (official && dirty) {
      $("#attendance-date").value = attendanceDate;
      formModal(
        "Ganti tanggal absensi?",
        '<p class="hint">Ada perubahan yang belum disimpan. Jika lanjut, perubahan pada tanggal ini akan dibuang.</p>',
        apply,
      );
      $("#modal-form [type=submit]").textContent = "Ganti tanggal";
    } else {
      apply();
      navigate("attendance");
    }
  };
  $("#attendance-date").onchange = (e) => changeDate(e.target.value);
  $("#attendance-today").onclick = () => changeDate(today());
  counts();
  if (!official) return;
  $(".attendance-workbench").before($(".attendance-savebar"));
  $("#save-attendance").disabled = !attendanceDraft.length;
  $("#all-present").disabled = !attendanceDraft.length;
  filterCards();
  $("#attendance-search").oninput = filterCards;
  $("#attendance-status-filter").onchange = filterCards;
  attendanceDraft.forEach((s, i) => bindNotes(i));
  const selectStatus = (i, status) => {
    captureNotes();
    attendanceDraft[i].status = status;
    $$('[data-entry="' + i + '"]').forEach((b) => {
      const selected = b.dataset.status === status;
      b.classList.toggle("selected", selected);
      b.setAttribute("aria-pressed", String(selected));
      b.innerHTML =
        (selected ? icon("check") : "") +
        "<span>" +
        b.dataset.status +
        "</span>";
    });
    $("#note-" + i).innerHTML = attendanceNote(attendanceDraft[i], i);
    bindNotes(i);
  };
  $$("[data-status]").forEach(
    (b) =>
      (b.onclick = () => {
        selectStatus(Number(b.dataset.entry), b.dataset.status);
        markDirty();
        counts();
        filterCards();
      }),
  );
  $("#all-present").onclick = () => {
    attendanceDraft.forEach((s, i) => selectStatus(i, "Hadir"));
    markDirty();
    counts();
    filterCards();
  };
  $("#save-attendance").onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.innerHTML = "Menyimpan…";
    $("#attendance-save-error").textContent = "";
    try {
      captureNotes();
      for (const [i, file] of uploads) {
        if (["Sakit", "Izin"].includes(attendanceDraft[i].status)) {
          attendanceDraft[i].file_id = await uploadFile(file, "medical");
          uploads.delete(i);
        }
      }
      await post("/attendance", {
        date: attendanceDate,
        entries: attendanceDraft.map(({ user_id, status, note, file_id }) => ({
          user_id,
          status,
          note,
          file_id,
        })),
      });
      dirty = false;
      await navigate("attendance");
      toast("Absensi berhasil disimpan.");
    } catch (err) {
      $("#attendance-save-error").innerHTML =
        '<div class="error">' + esc(err.message) + "</div>";
      toast(err.message);
    } finally {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
      btn.innerHTML = icon("check") + "Simpan absensi";
    }
  };
}
let financePeriodId = "";
async function finance() {
  const [ledger, p] = await Promise.all([api("/ledger"), api("/payments")]);
  const can = me.role === "bendahara",
    admin = me.role === "admin";
  const income = ledger
    .filter((x) => x.kind === "masuk")
    .reduce((n, x) => n + x.amount, 0);
  const outcome = ledger
    .filter((x) => x.kind === "keluar")
    .reduce((n, x) => n + x.amount, 0);
  $("#main").innerHTML =
    `<div class="operations-page finance-page">${heading("Uang kas", "Dana bersama, tercatat rapi dan mudah dipantau.", can ? '<button class="btn primary" id="new-transaction">' + icon("plus") + "Catat transaksi</button>" : "")}
    <div class="ops-section-links" role="group" aria-label="Bagian uang kas"><button data-cash-jump="cash-ledger">${icon("wallet")}Buku kas</button><button data-cash-jump="cash-payments">${icon("users")}Iuran</button><button data-cash-jump="ops-calculator">${icon("grid")}Patungan</button></div><section class="cash-overview"><div class="cash-balance"><span class="ops-kicker">SALDO KAS KELAS</span><strong>${rupiah(income - outcome)}</strong><p>Dana bersama yang tersedia saat ini.</p><span class="cash-balance-icon">${icon("wallet")}</span></div><div class="cash-flow"><div><span class="cash-flow-icon green">${icon("arrow")}</span><span>Total pemasukan<strong>${rupiah(income)}</strong><small>Seluruh transaksi tercatat</small></span></div><div><span class="cash-flow-icon amber">${icon("arrow")}</span><span>Total pengeluaran<strong>${rupiah(outcome)}</strong><small>Seluruh transaksi tercatat</small></span></div></div></section>
    ${opsNotice("Saldo, buku kas, dan nota terbuka untuk seluruh kelas. Rincian pembayaran serta tunggakan hanya untuk bendahara dan pemiliknya.")}
    <section class="card cash-ledger"><div class="ops-card-heading"><div><h2>Buku kas kelas</h2><p>Pemasukan dan pengeluaran dalam satu catatan.</p></div><span class="ops-badge">${ledger.length} transaksi</span></div><div class="ops-filterbar"><label class="ops-search">${icon("search")}<span class="sr-only">Cari transaksi</span><input id="ledger-search" type="search" placeholder="Cari keterangan transaksi…" maxlength="200"></label><label class="ops-select"><span class="sr-only">Filter jenis transaksi</span><select id="ledger-filter" aria-label="Filter jenis transaksi"><option value="all">Semua transaksi</option><option value="masuk">Pemasukan</option><option value="keluar">Pengeluaran</option></select></label></div><div class="ledger-results" id="ledger-results" aria-live="polite"></div><div class="ops-table-wrap"><table class="ledger-table"><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jenis</th><th>Nominal</th><th>Bukti nota</th></tr></thead><tbody id="ledger-rows"></tbody></table></div></section>
    <div class="cash-detail-grid"><section class="card cash-payments"><div class="ops-card-heading"><div><h2>${can ? "Status iuran siswa" : admin ? "Pengelolaan iuran" : "Iuran pribadi"}</h2><p>${can ? "Catat pembayaran tanpa membuka data pribadi ke kelas." : admin ? "Pembayaran anggota dikelola oleh bendahara." : "Hanya pembayaran dan sisa iuranmu yang tampil di sini."}</p></div></div>${admin ? '<div class="ops-admin-note">' + icon("shield") + "<p>Admin BPH dapat memantau saldo dan nota. Hubungi bendahara untuk pengelolaan iuran anggota.</p></div>" : `<div class="payment-period-bar"><label for="period-filter">Periode iuran<select id="period-filter">${p.periods.map((x) => `<option value="${x.id}" ${String(x.id) === financePeriodId ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select></label>${can ? '<div class="payment-actions"><button class="btn" id="new-period">' + icon("plus") + 'Periode baru</button><button class="btn primary" id="new-payment" ' + (!p.periods.length || !students.length ? "disabled" : "") + ">" + icon("check") + "Catat bayar</button></div>" : ""}</div><div id="payment-period-info"></div>${can ? '<div class="ops-filterbar payment-filters"><label class="ops-search">' + icon("search") + '<span class="sr-only">Cari pembayaran siswa</span><input type="search" id="payment-search" placeholder="Cari nama atau nomor absen…" maxlength="200"></label><label class="ops-select"><span class="sr-only">Filter status iuran</span><select id="payment-status"><option value="all">Semua status</option><option value="pending">Belum lunas</option><option value="paid">Lunas</option></select></label></div>' : ""}<div id="payment-list"></div>`}</section>
    <section class="card calculator ops-calculator"><div class="calculator-heading"><span>${icon("users")}</span><div><h2>Kalkulator patungan</h2><p>Rencanakan kebutuhan bersama.</p></div></div><label for="calc-total">Target kebutuhan (Rp)<input id="calc-total" type="number" min="1" max="1000000000" step="1" inputmode="numeric" value="300000"></label><label for="calc-count">Jumlah peserta<input id="calc-count" type="number" min="1" max="10000" step="1" inputmode="numeric" value="${students.length || 1}"></label><div class="calc-result"><span>Iuran per orang</span><strong id="calc-result" role="status"></strong><small>Dibulatkan ke atas ke rupiah terdekat.</small></div><p class="calculator-note">Perhitungan ini hanya simulasi dan tidak mencatat transaksi.</p></section></div>${footer()}</div>`;
  $$("[data-cash-jump]").forEach(
    (button) =>
      (button.onclick = () => {
        const target = $("." + button.dataset.cashJump);
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
        target.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      }),
  );
  const drawLedger = () => {
    const kind = $("#ledger-filter").value,
      q = $("#ledger-search").value.trim().toLowerCase();
    const list = ledger.filter(
      (x) =>
        (kind === "all" || kind === x.kind) &&
        x.description.toLowerCase().includes(q),
    );
    $("#ledger-results").textContent =
      list.length +
      " transaksi ditampilkan · " +
      (kind === "all"
        ? "Total nominal"
        : kind === "masuk"
          ? "Total pemasukan"
          : "Total pengeluaran") +
      " " +
      rupiah(list.reduce((n, x) => n + x.amount, 0));
    $("#ledger-rows").innerHTML =
      list
        .map(
          (x) =>
            `<tr><td data-label="Tanggal"><time datetime="${x.date}">${pretty(x.date)}</time></td><td data-label="Keterangan"><b>${esc(x.description)}</b></td><td data-label="Jenis">${badge(x.kind === "masuk" ? "Masuk" : "Keluar", x.kind === "masuk" ? "green" : "amber")}</td><td data-label="Nominal" class="ledger-amount ${x.kind}"><b>${x.kind === "masuk" ? "+" : "−"} ${rupiah(x.amount)}</b></td><td data-label="Bukti nota">${x.file_id ? `<a class="ops-proof-link" href="/api/files/${x.file_id}" target="_blank" rel="noopener">${icon("image")}Lihat nota ↗</a>` : '<span class="ops-no-proof">Tanpa nota</span>'}</td></tr>`,
        )
        .join("") ||
      '<tr class="ledger-empty"><td colspan="5">' +
        opsEmpty(
          "Belum ada transaksi yang cocok",
          "Coba kata kunci lain atau tampilkan semua transaksi.",
          "wallet",
        ) +
        "</td></tr>";
  };
  drawLedger();
  $("#ledger-filter").onchange = drawLedger;
  $("#ledger-search").oninput = drawLedger;
  const amountPaid = (u, period) =>
    p.payments
      .filter((x) => x.period_id === period.id && x.user_id === u.id)
      .reduce((n, x) => n + x.amount, 0);
  const openPayment = (userId) => {
    formModal(
      "Catat pembayaran iuran",
      selectField(
        "user_id",
        "Siswa",
        students.map((x) => [x.id, x.name]),
      ) +
        selectField(
          "period_id",
          "Periode",
          p.periods.map((x) => [x.id, x.label]),
        ) +
        '<div id="payment-due-hint" class="payment-due-hint"></div>' +
        field("amount", "Nominal pembayaran (Rp)", "number", "", true) +
        field("date", "Tanggal", "date", today(), true),
      (b) =>
        post("/payments", {
          ...b,
          user_id: Number(b.user_id),
          period_id: Number(b.period_id),
          amount: Number(b.amount),
        }),
    );
    $("#modal").classList.add("operations-modal");
    if (userId) $("#modal [name=user_id]").value = userId;
    $("#modal [name=period_id]").value = $("#period-filter").value;
    const update = () => {
      const period = p.periods.find(
          (x) => x.id === Number($("#modal [name=period_id]").value),
        ),
        u = students.find(
          (x) => x.id === Number($("#modal [name=user_id]").value),
        );
      const due = Math.max(0, period.amount - amountPaid(u, period));
      $("#payment-due-hint").textContent = due
        ? "Sisa iuran periode ini: " + rupiah(due)
        : "Iuran periode ini sudah lunas.";
      $("#modal [name=amount]").value = due || "";
      $("#modal [name=amount]").max = due;
      $("#modal-form [type=submit]").disabled = due === 0;
    };
    $("#modal [name=user_id]").onchange = update;
    $("#modal [name=period_id]").onchange = update;
    update();
  };
  const drawPayments = () => {
    const period = p.periods.find(
      (x) => x.id === Number($("#period-filter").value),
    );
    if (!period) {
      $("#payment-list").innerHTML = opsEmpty(
        "Belum ada periode iuran",
        can
          ? "Buat periode baru untuk mulai mencatat pembayaran."
          : "Periode iuran akan ditambahkan oleh bendahara.",
        "wallet",
      );
      $("#payment-period-info").textContent = "";
      return;
    }
    financePeriodId = String(period.id);
    const users = can ? students : students.filter((u) => u.id === me.id),
      q = can ? $("#payment-search").value.trim().toLowerCase() : "",
      status = can ? $("#payment-status").value : "all";
    $("#payment-period-info").innerHTML =
      '<div class="payment-period-summary"><span>Iuran per anggota</span><strong>' +
      rupiah(period.amount) +
      "</strong></div>";
    const list = users
      .map((u) => {
        const paid = amountPaid(u, period);
        const due = Math.max(0, period.amount - paid),
          totalDue = p.periods.reduce(
            (sum, pr) => sum + Math.max(0, pr.amount - amountPaid(u, pr)),
            0,
          );
        return { ...u, paid, due, totalDue };
      })
      .filter(
        (u) =>
          (u.name + " " + u.number).toLowerCase().includes(q) &&
          (status === "all" ||
            (status === "paid" && u.due === 0) ||
            (status === "pending" && u.due > 0)),
      );
    $("#payment-list").innerHTML =
      list
        .map(
          (u) =>
            `<article class="payment-member" data-payment-user="${u.id}"><div class="payment-member-heading"><span class="avatar">${esc(initials(u.name))}</span><div><h3>${esc(u.name)}</h3><span>Nomor absen ${u.number}</span></div>${badge(u.due ? "Belum lunas" : "Lunas", u.due ? "amber" : "green")}</div><div class="payment-member-amounts"><div><span>Sudah dibayar</span><strong>${rupiah(u.paid)}</strong></div><div><span>Sisa periode ini</span><strong class="${u.due ? "has-due" : ""}">${rupiah(u.due)}</strong></div></div><div class="payment-member-bottom"><span>Total sisa semua periode <b>${rupiah(u.totalDue)}</b></span>${can && u.due ? `<button class="btn small" data-pay-user="${u.id}">${icon("plus")}Catat bayar<span class="sr-only"> ${esc(u.name)}</span></button>` : ""}</div></article>`,
        )
        .join("") ||
      opsEmpty(
        "Tidak ada pembayaran yang cocok",
        "Coba ubah nama atau filter status.",
        "search",
      );
    $$("[data-pay-user]").forEach(
      (b) => (b.onclick = () => openPayment(Number(b.dataset.payUser))),
    );
  };
  if (!admin) {
    drawPayments();
    $("#period-filter").onchange = drawPayments;
  }
  if (can) {
    $("#payment-search").oninput = drawPayments;
    $("#payment-status").onchange = drawPayments;
    $("#new-transaction").onclick = () => {
      openTransaction();
      $("#modal").classList.add("operations-modal");
    };
    $("#new-payment").onclick = () => openPayment();
    $("#new-period").onclick = () => {
      formModal(
        "Periode iuran baru",
        field("label", "Nama periode", "text", "", true) +
          field("amount", "Iuran per siswa (Rp)", "number", "20000", true),
        async (b) => {
          await post("/periods", { ...b, amount: Number(b.amount) });
          financePeriodId = "";
        },
      );
      $("#modal").classList.add("operations-modal");
    };
  }
  const calc = () => {
    const a = Number($("#calc-total").value),
      n = Number($("#calc-count").value);
    $("#calc-result").textContent =
      Number.isInteger(a) &&
      a > 0 &&
      a <= 1e9 &&
      Number.isInteger(n) &&
      n >= 1 &&
      n <= 10000
        ? rupiah(Math.ceil(a / n))
        : "Isi nilai yang valid";
  };
  calc();
  $("#calc-total").oninput = calc;
  $("#calc-count").oninput = calc;
}
