let taskFilters = { query: "", subject: "all", status: "all" },
  announcementFilters = { query: "", pinned: false },
  lessonView = "day";
let searchGeneration = 0,
  searchAbort = null,
  searchTimer = null,
  searchFocus = null;
const dayDistance = (date) =>
  Math.round(
    (Date.parse(date + "T12:00:00Z") - Date.parse(today() + "T12:00:00Z")) /
      86400000,
  );
function deadlineInfo(task) {
  const distance = dayDistance(task.deadline);
  return task.done
    ? { label: "Selesai", color: "green" }
    : distance < 0
      ? { label: Math.abs(distance) + " hari lewat", color: "red" }
      : distance === 0
        ? { label: "Hari ini", color: "amber" }
        : distance === 1
          ? { label: "Besok", color: "amber" }
          : {
              label: pretty(task.deadline),
              color: distance <= 3 ? "amber" : "",
            };
}
function editButton(kind, item) {
  return `<button class="btn small edit-item" data-edit-item="${kind}/${item.id}" aria-label="Edit ${esc(item.title || item.subject)}">${icon("edit")}<span>Edit</span></button>`;
}
function updateItem(kind, item, body) {
  return api("/" + kind + "/" + item.id, {
    method: "PATCH",
    body: JSON.stringify({ ...body, revision: item.revision }),
  });
}
function lessonModal(item) {
  formModal(
    item ? "Edit jadwal pelajaran" : "Tambah jadwal pelajaran",
    selectField(
      "day",
      "Hari",
      days.slice(1).map((d, i) => [i + 1, d]),
    ) +
      field("subject", "Mata pelajaran", "text", item?.subject || "") +
      field("teacher", "Guru", "text", item?.teacher || "") +
      '<div class="form-grid">' +
      field("start", "Mulai", "time", item?.start || "07:00") +
      field("end", "Selesai", "time", item?.end || "08:30") +
      "</div>" +
      field("supplies", "Perlengkapan", "text", item?.supplies || "", false),
    (body) => {
      const data = { ...body, day: Number(body.day) };
      if (data.end <= data.start)
        throw new Error("Jam selesai harus setelah jam mulai.");
      return item ? updateItem("lessons", item, data) : post("/lessons", data);
    },
  );
  $("#modal [name=day]").value = item?.day || dayFilter;
}
function taskModal(item) {
  formModal(
    item ? "Edit tugas kelas" : "Tugas kelas baru",
    field("title", "Judul tugas", "text", item?.title || "") +
      field("subject", "Mata pelajaran", "text", item?.subject || "") +
      selectField("type", "Jenis tugas", [
        ["Individu", "Individu"],
        ["Kelompok", "Kelompok"],
      ]) +
      field("deadline", "Tenggat", "date", item?.deadline || today()) +
      '<p class="hint">Setiap anggota menyimpan progresnya sendiri. Mengedit tugas tetap mempertahankan progres yang sudah dicatat.</p>',
    (body) => (item ? updateItem("tasks", item, body) : post("/tasks", body)),
  );
  $("#modal [name=type]").value = item?.type || "Individu";
}
function announcementModal(item) {
  formModal(
    item ? "Edit pengumuman" : "Tulis pengumuman",
    field("title", "Judul", "text", item?.title || "") +
      `<label>Isi pengumuman<textarea name="body" maxlength="5000" required>${esc(item?.body || "")}</textarea></label><label class="notice-pin-label"><input name="pinned" type="checkbox" ${item?.pinned ? "checked" : ""}> Sematkan pengumuman penting</label>`,
    (body) => {
      const data = { ...body, pinned: body.pinned === "on" };
      return item
        ? updateItem("announcements", item, data)
        : post("/announcements", data);
    },
  );
}
function bindEditors(kind, list) {
  $$("[data-edit-item]").forEach(
    (button) =>
      (button.onclick = () => {
        const id = Number(button.dataset.editItem.split("/")[1]),
          item = list.find((r) => r.id === id);
        ({
          lessons: lessonModal,
          tasks: taskModal,
          announcements: announcementModal,
        })[kind](item);
      }),
  );
}
function classroomEmpty(title, description, i = "tasks") {
  return `<div class="workspace-empty"><span>${icon(i)}</span><h3>${esc(title)}</h3><p>${esc(description)}</p></div>`;
}
function taskSummary(list) {
  const open = list.filter((t) => !t.done);
  return {
    total: list.length,
    open: open.length,
    overdue: open.filter((t) => dayDistance(t.deadline) < 0).length,
    today: open.filter((t) => dayDistance(t.deadline) === 0).length,
    done: list.filter((t) => t.done).length,
  };
}
async function tasks() {
  const list = await api("/tasks"),
    can = ["ketua", "sekretaris"].includes(me.role),
    summary = taskSummary(list);
  if (searchFocus?.kind === "tasks") {
    taskFilters = { query: "", subject: "all", status: "all" };
  }
  $("#main").innerHTML =
    heading(
      "Tugas kelas",
      "Lebih mudah melihat prioritas, menjaga tenggat, dan menandai progresmu.",
      can
        ? `<button class="btn primary" id="new-task">${icon("plus")}Tambah tugas</button>`
        : "",
    ) +
    `<section class="task-overview"><div class="task-overview-copy"><span class="workspace-kicker">SELANGKAH LEBIH DEKAT</span><h2>${me.role === "admin" ? "Semua agenda belajar,<br>dalam satu tempat." : summary.open ? "Sedikit demi sedikit,<br>semuanya jadi selesai." : "Kerja bagus, tugasmu sudah beres."}</h2><p>${me.role === "admin" ? "Pantau agenda tugas kelas dalam satu tempat." : `Kamu sudah menyelesaikan <b>${summary.done}</b> dari <b>${summary.total}</b> tugas kelas.`}</p></div><div class="task-overview-progress">${me.role === "admin" ? `<div class="calendar-admin-overview">${icon("calendar")}<span>${summary.total}</span></div>` : `<div class="progress-ring" role="img" aria-label="${summary.total ? Math.round((summary.done / summary.total) * 100) : 0}% tugas selesai"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring-track" cx="50" cy="50" r="41"/><circle class="ring-value" cx="50" cy="50" r="41" pathLength="100" stroke-dasharray="${summary.total ? (summary.done / summary.total) * 100 : 0} 100"/></svg><strong>${summary.total ? Math.round((summary.done / summary.total) * 100) : 0}<small>%</small></strong></div>`}<span>${me.role === "admin" ? "Tugas terdaftar" : "Progres pribadimu"}</span></div><div class="task-overview-stats"><button data-status-quick="pending"><b>${summary.open}</b><span>${me.role === "admin" ? "Tugas terdaftar" : "Belum selesai"}</span>${icon("tasks")}</button><button data-status-quick="overdue"><b>${summary.overdue}</b><span>Lewat tenggat</span>${icon("clock")}</button><button data-status-quick="today"><b>${summary.today}</b><span>Tenggat hari ini</span>${icon("calendar")}</button></div></section>
 <section class="task-workbench"><div class="workbench-heading"><div><h2>Daftar tugas</h2><p>Tenggat terdekat tampil lebih dulu.</p></div><span class="workbench-count" id="task-count"></span></div><div class="task-filter-tabs" role="group" aria-label="Filter status tugas">${[
   ["all", "Semua", summary.total],
   ["pending", "Belum selesai", summary.open],
   ["overdue", "Lewat tenggat", summary.overdue],
   ["today", "Hari ini", summary.today],
   ["done", "Selesai", summary.done],
 ]
   .map(
     ([v, label, n]) =>
       `<button data-status-tab="${v}" class="${taskFilters.status === v ? "active" : ""}" aria-pressed="${taskFilters.status === v}">${label}<span>${n}</span></button>`,
   )
   .join(
     "",
   )}</div><div class="workspace-filterbar"><label class="workspace-search">${icon("search")}<span class="sr-only">Cari tugas</span><input type="search" id="task-search" placeholder="Cari judul atau mata pelajaran…" maxlength="200" value="${esc(taskFilters.query)}"></label><label class="subject-filter"><span class="sr-only">Mata pelajaran</span><select id="task-subject"><option value="all">Semua pelajaran</option>${[
   ...new Set(list.map((t) => t.subject)),
 ]
   .sort()
   .map(
     (s) =>
       `<option value="${esc(s)}" ${s === taskFilters.subject ? "selected" : ""}>${esc(s)}</option>`,
   )
   .join(
     "",
   )}</select></label></div><div id="task-list" class="workspace-task-list"></div></section>${footer()}`;
  if (!list.some((t) => t.subject === taskFilters.subject))
    taskFilters.subject = "all";
  const draw = () => {
    const q = taskFilters.query.toLowerCase(),
      status = taskFilters.status;
    const visible = list.filter(
      (t) =>
        (t.title + " " + t.subject).toLowerCase().includes(q) &&
        (taskFilters.subject === "all" || t.subject === taskFilters.subject) &&
        (status === "all" ||
          (status === "pending" && !t.done) ||
          (status === "done" && !!t.done) ||
          (status === "overdue" && !t.done && dayDistance(t.deadline) < 0) ||
          (status === "today" && !t.done && dayDistance(t.deadline) === 0)),
    );
    $("#task-count").textContent = visible.length + " tugas";
    $("#task-list").innerHTML =
      visible
        .map((t) => {
          const due = deadlineInfo(t);
          return `<article class="workspace-task ${t.done ? "is-complete" : ""}" data-item="tasks/${t.id}"><label class="task-checkbox"><span class="sr-only">Selesaikan ${esc(t.title)}</span><input type="checkbox" data-task="${t.id}" ${t.done ? "checked" : ""} ${me.role === "admin" ? "disabled" : ""}></label><div class="workspace-task-body"><div class="task-labels">${badge(t.subject)}<span class="task-type">${icon(t.type === "Kelompok" ? "users" : "user")}${esc(t.type)}</span></div><h3>${esc(t.title)}</h3><div class="task-deadline">${icon("clock")}<time datetime="${t.deadline}">${pretty(t.deadline)}</time>${badge(due.label, due.color)}</div></div>${can ? `<div class="workspace-item-actions">${editButton("tasks", t)}${deleteButton("tasks", t.id)}</div>` : ""}</article>`;
        })
        .join("") ||
      classroomEmpty(
        "Tidak ada tugas di sini",
        q || taskFilters.status !== "all" || taskFilters.subject !== "all"
          ? "Coba ubah pencarian atau filter untuk melihat tugas lainnya."
          : "Tugas dari pengurus akan muncul di sini.",
      );
    $$("[data-status-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.statusTab === status);
      b.setAttribute("aria-pressed", String(b.dataset.statusTab === status));
    });
    bindTaskChecks();
    bindDelete();
    bindEditors("tasks", list);
  };
  draw();
  $("#task-search").oninput = (e) => {
    taskFilters.query = e.target.value;
    draw();
  };
  $("#task-subject").onchange = (e) => {
    taskFilters.subject = e.target.value;
    draw();
  };
  $$("[data-status-tab],[data-status-quick]").forEach(
    (b) =>
      (b.onclick = () => {
        taskFilters.status = b.dataset.statusTab || b.dataset.statusQuick;
        draw();
      }),
  );
  if (can) $("#new-task").onclick = () => taskModal();
}
async function lessons() {
  const list = await api("/lessons"),
    can = me.role === "sekretaris";
  const row = (t) =>
    `<article class="workspace-lesson" data-item="lessons/${t.id}"><div class="lesson-time-block"><b>${esc(t.start)}</b><small>${esc(t.end)}</small></div><div class="lesson-time-line"></div><div class="workspace-lesson-body"><h3>${esc(t.subject)}</h3><span class="lesson-teacher">${icon("user")}${esc(t.teacher)}</span>${t.supplies ? `<p class="lesson-supplies">${icon("book")}${esc(t.supplies)}</p>` : ""}</div>${can ? `<div class="workspace-item-actions">${editButton("lessons", t)}${deleteButton("lessons", t.id)}</div>` : ""}</article>`;
  const dayContent = (day) =>
    list
      .filter((t) => t.day === day)
      .map(row)
      .join("") ||
    classroomEmpty(
      "Belum ada pelajaran",
      "Sekretaris bisa menambahkan jadwal untuk hari ini.",
      "calendar",
    );
  $("#main").innerHTML =
    heading(
      "Jadwal pelajaran",
      "Siapkan pelajaran dan perlengkapanmu sebelum hari dimulai.",
      can
        ? `<button class="btn primary" id="new-lesson">${icon("plus")}Tambah pelajaran</button>`
        : "",
    ) +
    `<div class="schedule-toolbar"><div class="week-day-tabs" role="group" aria-label="Hari pelajaran">${days
      .slice(1)
      .map(
        (d, i) =>
          `<button data-lesson-day="${i + 1}" class="${dayFilter === i + 1 ? "active" : ""}" aria-pressed="${dayFilter === i + 1}"><span>${d}</span><small>${list.filter((t) => t.day === i + 1).length} pelajaran</small></button>`,
      )
      .join(
        "",
      )}</div><button class="btn schedule-view" id="lesson-view" aria-pressed="${lessonView === "week"}">${icon(lessonView === "week" ? "calendar" : "grid")}<span>${lessonView === "week" ? "Tampilan harian" : "Lihat seminggu"}</span></button></div>
 ${
   lessonView === "week"
     ? `<div class="weekly-lessons">${days
         .slice(1)
         .map(
           (d, i) =>
             `<section class="card"><div class="workspace-schedule-heading"><h2>${d}</h2><span>${list.filter((t) => t.day === i + 1).length} pelajaran</span></div>${dayContent(i + 1)}</section>`,
         )
         .join("")}</div>`
     : `<section class="card day-lessons"><div class="workspace-schedule-heading"><div><span class="workspace-kicker">AGENDA BELAJAR</span><h2>Pelajaran hari ${days[dayFilter]}</h2></div><span>${list.filter((t) => t.day === dayFilter).length} pelajaran</span></div>${dayContent(dayFilter)}</section>`
 }${footer()}`;
  $$("[data-lesson-day]").forEach(
    (b) =>
      (b.onclick = () => {
        dayFilter = Number(b.dataset.lessonDay);
        lessonView = "day";
        navigate("lessons");
      }),
  );
  $("#lesson-view").onclick = () => {
    lessonView = lessonView === "day" ? "week" : "day";
    navigate("lessons");
  };
  if (can) $("#new-lesson").onclick = () => lessonModal();
  bindEditors("lessons", list);
  bindDelete();
}
async function announcements() {
  const list = await api("/announcements"),
    can = me.role === "ketua";
  if (searchFocus?.kind === "announcements")
    announcementFilters = { query: "", pinned: false };
  $("#main").innerHTML =
    heading(
      "Pengumuman kelas",
      "Informasi penting tetap mudah ditemukan, meski hari terus berganti.",
      can
        ? `<button class="btn primary" id="new-announcement">${icon("plus")}Tulis pengumuman</button>`
        : "",
    ) +
    `<div class="announcement-overview"><span>${icon("megaphone")}</span><div><span class="workspace-kicker">PAPAN INFORMASI KELAS</span><h2>Kabar yang perlu kita tahu.</h2><p>${list.filter((t) => t.pinned).length} pengumuman disematkan untuk memudahkanmu menemukan hal penting.</p></div><span class="notice-total">${list.length}<small>pengumuman</small></span></div><div class="notice-toolbar"><label class="workspace-search">${icon("search")}<span class="sr-only">Cari pengumuman</span><input id="announcement-search" type="search" maxlength="200" placeholder="Cari judul atau isi pengumuman…" value="${esc(announcementFilters.query)}"></label><button class="btn pinned-toggle ${announcementFilters.pinned ? "active" : ""}" id="pinned-only" aria-pressed="${announcementFilters.pinned}">${icon("pin")}Disematkan</button></div><div id="announcement-list" class="workspace-announcements"></div>${footer()}`;
  const draw = () => {
    const q = announcementFilters.query.toLowerCase(),
      visible = list.filter(
        (t) =>
          (!announcementFilters.pinned || t.pinned) &&
          (t.title + " " + t.body).toLowerCase().includes(q),
      );
    $("#announcement-list").innerHTML =
      visible
        .map(
          (t) =>
            `<article class="workspace-notice ${t.pinned ? "is-pinned" : ""}" data-item="announcements/${t.id}"><div class="notice-label-row">${t.pinned ? `<span class="notice-pinned-label">${icon("pin")}Disematkan</span>` : badge("Informasi kelas")}<time datetime="${t.created.slice(0, 10)}">${pretty(t.created.slice(0, 10))}</time></div><h2>${esc(t.title)}</h2><p class="notice-body">${esc(t.body)}</p><div class="notice-bottom"><div class="notice-author"><span class="avatar">${esc(initials(t.author_name))}</span><span><b>${esc(t.author_name)}</b><small>Pengurus kelas</small></span></div>${can ? `<div class="workspace-item-actions"><button class="btn small pin-action ${t.pinned ? "selected" : ""}" data-pin="${t.id}" aria-label="${t.pinned ? "Lepas sematan" : "Sematkan"} ${esc(t.title)}">${icon("pin")}<span>${t.pinned ? "Lepas" : "Sematkan"}</span></button>${editButton("announcements", t)}${deleteButton("announcements", t.id)}</div>` : ""}</div></article>`,
        )
        .join("") ||
      classroomEmpty(
        "Belum ada kabar yang cocok",
        "Coba kata kunci lain atau tampilkan seluruh pengumuman.",
        "bell",
      );
    bindEditors("announcements", list);
    bindDelete();
    $$("[data-pin]").forEach(
      (b) =>
        (b.onclick = async () => {
          b.disabled = true;
          try {
            const t = list.find((x) => x.id === Number(b.dataset.pin));
            await updateItem("announcements", t, {
              title: t.title,
              body: t.body,
              pinned: !t.pinned,
            });
            toast(t.pinned ? "Sematan dilepas." : "Pengumuman disematkan.");
            await navigate("announcements");
          } catch (e) {
            toast(e.message);
            b.disabled = false;
          }
        }),
    );
  };
  draw();
  $("#announcement-search").oninput = (e) => {
    announcementFilters.query = e.target.value;
    draw();
  };
  $("#pinned-only").onclick = (e) => {
    announcementFilters.pinned = !announcementFilters.pinned;
    e.currentTarget.classList.toggle("active", announcementFilters.pinned);
    e.currentTarget.setAttribute(
      "aria-pressed",
      String(announcementFilters.pinned),
    );
    draw();
  };
  if (can) $("#new-announcement").onclick = () => announcementModal();
}
function focusBanner(list) {
  if (me.role === "admin") return "";
  const summary = taskSummary(list),
    urgent = summary.overdue + summary.today;
  return `<section class="focus-banner ${urgent ? "needs-attention" : ""}"><span class="focus-icon">${icon(urgent ? "clock" : "check")}</span><div><strong>${urgent ? "Ada " + urgent + " tugas yang perlu diperhatikan." : "Satu langkah baik untuk hari ini."}</strong><p>${urgent ? `${summary.today} tenggat hari ini · ${summary.overdue} sudah lewat tenggat` : "Lihat tugas, siapkan perlengkapan, dan nikmati proses belajarmu."}</p></div><button data-focus-status="${summary.overdue ? "overdue" : summary.today ? "today" : "pending"}">Lihat tugas ${icon("arrow")}</button></section>`;
}
function installWorkspaceTools() {
  $("#quick-search").onclick = () => openQuickSearch();
  $$("[data-focus-status]").forEach(
    (b) =>
      (b.onclick = () => {
        taskFilters.status = b.dataset.focusStatus;
        taskFilters.query = "";
        taskFilters.subject = "all";
        navigate("tasks");
      }),
  );
}
function closeQuickSearch() {
  searchGeneration++;
  clearTimeout(searchTimer);
  searchAbort?.abort();
  $("#command-palette").close();
}
function openQuickSearch() {
  if (!me || page === "login" || $("#modal").open) return;
  const dialog = $("#command-palette");
  dialog.innerHTML = `<div class="command-input-row">${icon("search")}<label class="sr-only" for="command-query">Cari di MyClass</label><input id="command-query" type="search" maxlength="80" placeholder="Cari menu, tugas, pelajaran…" autocomplete="off"><button id="close-command" aria-label="Tutup pencarian">Esc</button></div><div id="command-results" class="command-results" aria-live="polite"></div><div class="command-footer"><span>↑ ↓ pilih <span>↵ buka</span></span><small>Hanya informasi kelas yang dapat diakses</small></div>`;
  dialog.showModal();
  $("#command-query").focus();
  $("#close-command").onclick = closeQuickSearch;
  let options = [],
    activeIndex = 0;
  const draw = (query, results = [], loading = false, error = "") => {
    const q = query.toLowerCase(),
      menus = visibleNav()
        .filter(
          ([key, , label]) =>
            !q ||
            (label + " " + (key === "data" ? "import export" : ""))
              .toLowerCase()
              .includes(q),
        )
        .slice(0, q ? 8 : 6);
    options = [
      ...menus.map(([kind, i, title]) => ({
        kind,
        title,
        icon: i,
        subtitle: "Buka halaman",
        menu: true,
      })),
      ...results,
    ];
    activeIndex = 0;
    const button = (item, i) =>
      `<button class="command-result ${i === 0 ? "is-active" : ""}" data-result="${i}"><span class="command-result-icon">${icon(item.icon)}</span><span><b>${esc(item.title)}</b><small>${esc(item.subtitle)}</small></span>${icon("arrow")}</button>`;
    $("#command-results").innerHTML =
      (menus.length
        ? '<div class="command-group-label">' +
          (q ? "MENU" : "AKSES CEPAT") +
          "</div>" +
          options.slice(0, menus.length).map(button).join("")
        : "") +
      (results.length
        ? '<div class="command-group-label">HASIL DI KELAS</div>' +
          results.map((r, i) => button(r, i + menus.length)).join("")
        : "") +
      (loading
        ? '<p class="command-status">Mencari di kelas…</p>'
        : error
          ? `<p class="command-status">${esc(error)}</p>`
          : q.length >= 2 && !options.length
            ? '<div class="command-no-results">' +
              icon("search") +
              "<b>Belum ketemu.</b><p>Coba judul tugas, mata pelajaran, atau kata lain.</p></div>"
            : q.length === 1
              ? '<p class="command-status">Ketik minimal 2 karakter untuk mencari data kelas.</p>'
              : "");
    $$("[data-result]").forEach(
      (b) => (b.onclick = () => choose(Number(b.dataset.result))),
    );
  };
  const choose = async (index) => {
    const target = options[index];
    if (!target) return;
    closeQuickSearch();
    if (target.kind === "tasks")
      taskFilters = { query: "", subject: "all", status: "all" };
    if (target.kind === "lessons") {
      dayFilter = target.day || dayFilter;
      lessonView = "day";
    }
    if (target.kind === "announcements")
      announcementFilters = { query: "", pinned: false };
    if (!target.menu) searchFocus = target;
    await navigate(target.kind);
  };
  draw("");
  $("#command-query").oninput = (e) => {
    const q = e.target.value.trim(),
      generation = ++searchGeneration;
    searchAbort?.abort();
    clearTimeout(searchTimer);
    draw(q, [], q.length >= 2);
    if (q.length < 2) return;
    searchTimer = setTimeout(async () => {
      searchAbort = new AbortController();
      try {
        const b = await api("/search?q=" + encodeURIComponent(q), {
          signal: searchAbort.signal,
        });
        if (generation !== searchGeneration || !dialog.open) return;
        draw(q, b.results);
      } catch (err) {
        if (
          err.name === "AbortError" ||
          generation !== searchGeneration ||
          !dialog.open
        )
          return;
        draw(q, [], false, err.message);
      }
    }, 220);
  };
  dialog.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeQuickSearch();
      return;
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (!options.length) return;
      activeIndex =
        (activeIndex + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
        options.length;
      $$("[data-result]").forEach((b) =>
        b.classList.toggle(
          "is-active",
          Number(b.dataset.result) === activeIndex,
        ),
      );
      $('[data-result="' + activeIndex + '"]').scrollIntoView({
        block: "nearest",
      });
    }
    if (e.key === "Enter" && e.target.id === "command-query") {
      e.preventDefault();
      choose(activeIndex);
    }
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    closeQuickSearch();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        closeQuickSearch();
    }
  };
}
function revealSearchResult() {
  if (!searchFocus) return;
  const target = searchFocus;
  searchFocus = null;
  const row = $('[data-item="' + target.kind + "/" + target.id + '"]');
  if (!row) {
    toast("Data berubah. Coba cari kembali.");
    return;
  }
  row.classList.add("search-highlight");
  row.setAttribute("tabindex", "-1");
  row.focus({ preventScroll: true });
  row.scrollIntoView({
    block: "center",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
  setTimeout(() => row.classList.remove("search-highlight"), 2200);
}
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k" &&
    me &&
    page !== "login"
  ) {
    e.preventDefault();
    openQuickSearch();
  }
});
