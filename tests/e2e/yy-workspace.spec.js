import { test, expect } from "@playwright/test";
async function login(page, role) {
  await page.goto("/");
  await page.locator(`[data-demo=${role}]`).click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo,");
}
function dateOffset(days) {
  const date = new Date(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
      new Date(),
    ) + "T12:00:00Z",
  );
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("pengurus mengedit tugas, memfilter tenggat, dan progres pribadi bertahan setelah reload", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "ketua");
  await page.locator("nav [data-nav=tasks]").click();
  await page.getByRole("button", { name: "Tambah tugas", exact: true }).click();
  await page.locator("#modal [name=title]").fill("Proyek sains workspace");
  await page.locator("#modal [name=subject]").fill("Sains");
  await page.locator("#modal [name=type]").selectOption("Kelompok");
  await page.locator("#modal [name=deadline]").fill(dateOffset(3));
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await expect(page.locator("#task-list")).toContainText(
    "Proyek sains workspace",
  );
  await page.locator("#task-search").fill("Proyek sains workspace");
  const row = page
    .locator(".workspace-task")
    .filter({ hasText: "Proyek sains workspace" });
  await row
    .getByRole("button", { name: "Edit Proyek sains workspace" })
    .click();
  await expect(page.locator("#modal [name=title]")).toHaveValue(
    "Proyek sains workspace",
  );
  await page.locator("#modal [name=title]").fill("Proyek sains diperbarui");
  await page.locator("#modal [name=deadline]").fill(dateOffset(0));
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await page.locator("#task-search").fill("");
  await page.locator("#task-subject").selectOption("Sains");
  await page.locator("[data-status-tab=today]").click();
  const updated = page
    .locator(".workspace-task")
    .filter({ hasText: "Proyek sains diperbarui" });
  await expect(updated).toBeVisible();
  await expect(updated.locator(".task-deadline")).toContainText("Hari ini");
  await updated.locator("[data-task]").check();
  await expect(page.locator(".workspace-task")).toHaveCount(0);
  await page.locator("[data-status-tab=done]").click();
  await expect(page.locator(".workspace-task")).toContainText(
    "Proyek sains diperbarui",
  );
  await page.reload();
  await page.locator("#task-search").fill("Proyek sains diperbarui");
  await expect(page.locator(".workspace-task input")).toBeChecked();
  await page.locator("#task-search").fill("");
  await page.locator("[data-status-tab=all]").click();
  await page.screenshot({
    path: "test-results/workspace-tasks-desktop.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  expect(errors).toEqual([]);
});

test("sekretaris mengedit pelajaran, menolak jam salah, dan melihat jadwal mingguan", async ({
  page,
}) => {
  await login(page, "sekretaris");
  await page.locator("nav [data-nav=lessons]").click();
  await page.locator('[data-lesson-day="2"]').click();
  const first = page.locator(".workspace-lesson").first();
  const id = await first.getAttribute("data-item");
  await first.locator("[data-edit-item]").click();
  await page.locator("#modal [name=subject]").fill("Matematika workspace");
  await page
    .locator("#modal [name=supplies]")
    .fill("Buku latihan dan penggaris");
  await page.locator("#modal [name=end]").fill("06:00");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal-error")).toContainText(
    "Jam selesai harus setelah jam mulai",
  );
  await page.locator("#modal [name=end]").fill("08:30");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  const changed = page.locator('[data-item="' + id + '"]');
  await expect(changed).toContainText("Matematika workspace");
  await expect(changed).toContainText("Buku latihan dan penggaris");
  await page.getByRole("button", { name: "Lihat seminggu" }).click();
  await expect(page.locator(".weekly-lessons>.card")).toHaveCount(5);
  await expect(changed).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Lihat seminggu" }).click();
  await expect(page.locator('[data-item="' + id + '"]')).toContainText(
    "Matematika workspace",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/workspace-lessons-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
});

test("ketua mengedit pengumuman dan mengatur sematan langsung", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "ketua");
  await page.locator("nav [data-nav=announcements]").click();
  await page
    .getByRole("button", { name: "Tulis pengumuman", exact: true })
    .click();
  await page.locator("#modal [name=title]").fill("Kegiatan Jumat workspace");
  await page
    .locator("#modal [name=body]")
    .fill("Bawa alat kebersihan untuk kegiatan kelas.");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await page.locator("#announcement-search").fill("Kegiatan Jumat workspace");
  const row = page
    .locator(".workspace-notice")
    .filter({ hasText: "Kegiatan Jumat workspace" });
  await row.locator("[data-edit-item]").click();
  await page
    .locator("#modal [name=body]")
    .fill("Kegiatan dimulai pukul 07.00. Bawa alat kebersihan dan tumbler.");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await expect(row).toContainText("Kegiatan dimulai pukul 07.00");
  await row
    .getByRole("button", { name: "Sematkan Kegiatan Jumat workspace" })
    .click();
  await expect(row).toHaveClass(/is-pinned/);
  await page.getByRole("button", { name: "Disematkan", exact: true }).click();
  await expect(row).toBeVisible();
  await page.screenshot({
    path: "test-results/workspace-announcements.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await row
    .getByRole("button", { name: "Lepas sematan Kegiatan Jumat workspace" })
    .click();
  await expect(page.locator(".workspace-notice")).toHaveCount(0);
  await page.getByRole("button", { name: "Disematkan", exact: true }).click();
  await expect(row).toBeVisible();
});

test("pencarian cepat dengan keyboard dan HP membuka hasil serta menyembunyikan akses admin bagi siswa", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "siswa");
  await page.keyboard.press("Control+k");
  await expect(page.locator("#command-palette")).toBeVisible();
  await page.locator("#command-query").fill("Matematika workspace");
  await expect(page.locator(".command-result")).toContainText([
    "Matematika workspace",
  ]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#command-palette")).not.toBeVisible();
  await expect(
    page.locator(".workspace-lesson.search-highlight"),
  ).toContainText("Matematika workspace");
  await page.keyboard.press("Control+k");
  await page.locator("#command-query").fill("Admin BPH");
  await expect(page.locator(".command-no-results")).toContainText(
    "Belum ketemu",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("#command-palette")).not.toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Cari di MyClass" }).click();
  await page.locator("#command-query").fill("Matematika");
  await expect(page.locator(".command-result").first()).toBeVisible();
  await page.screenshot({
    path: "test-results/workspace-search-mobile.png",
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=tasks]").click();
  await page.locator("#task-search").fill("Proyek sains diperbarui");
  await expect(page.locator(".workspace-task")).toHaveCount(1);
  await expect(page.locator(".workspace-task [data-task]")).not.toBeChecked();
  await expect(page.locator(".workspace-task [data-edit-item]")).toHaveCount(0);
  await page.locator("#task-search").fill("");
  await page.screenshot({
    path: "test-results/workspace-tasks-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  expect(errors).toEqual([]);
});
