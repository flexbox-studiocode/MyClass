import { test, expect } from "@playwright/test";
async function login(page, role) {
  await page.goto("/");
  await page.locator(`[data-demo="${role}"]`).click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.getByRole("heading", { name: /Halo,/ })).toBeVisible();
}

test("admin BPH membuat akun, mengatur peran dan sandi, menonaktifkan akun, dan menyimpan identitas kelas", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByRole("img", { name: "Logo MyClass" })).toBeVisible();
  await page.screenshot({
    path: "test-results/login-redesign.png",
    fullPage: true,
  });
  await login(page, "admin");
  await expect(page.locator("nav [data-nav=admin]")).toBeVisible();
  await expect(page.locator("nav [data-nav=attendance]")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/dashboard-admin.png",
    fullPage: true,
  });
  await page.locator("nav [data-nav=admin]").click();
  await page.getByRole("button", { name: "Tambah akun" }).click();
  await page.locator("#modal [name=name]").fill("Naufal Fiktif");
  await page.locator("#modal [name=email]").fill("naufal@myclass.demo");
  await page.locator("#modal [name=number]").fill("25");
  await page.locator("#modal [name=password]").fill("SandiFiktif!2026");
  await page.locator("#modal-form button[type=submit]").click();
  const row = page
    .locator("#member-rows tr")
    .filter({ hasText: "naufal@myclass.demo" });
  await expect(row).toContainText("Siswa");
  await row.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#modal [name=role]").selectOption("sekretaris");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(row).toContainText("Sekretaris");
  await row.getByRole("button", { name: "Atur sandi" }).click();
  await page.locator("#modal [name=password]").fill("SandiFiktifBaru!2026");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await row.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Akun aktif", { exact: true }).uncheck();
  await page.locator("#modal-form button[type=submit]").click();
  await expect(row).toContainText("Nonaktif");
  await page.locator("#member-search").fill("Naufal");
  await expect(page.locator("#member-rows tr")).toHaveCount(1);
  await page.locator("#member-search").fill("");
  await page.screenshot({
    path: "test-results/admin-members-desktop.png",
    fullPage: true,
    style: "#toast{visibility:hidden}",
  });
  await page.locator("[data-admin-tab=settings]").click();
  await page.locator("[name=class_name]").fill("XII Merdeka Bersama");
  await page.locator("[name=school_name]").fill("SMA Nusantara Fiktif");
  await page.getByRole("button", { name: "Simpan identitas" }).click();
  await expect(page.locator(".class-chip")).toContainText(
    "XII Merdeka Bersama",
  );
  await page.locator("[data-admin-tab=audit]").click();
  await expect(page.locator("#admin-panel")).toContainText(
    "Mengatur ulang sandi",
  );
  await expect(page.locator("#admin-panel")).toContainText(
    "Memperbarui identitas kelas",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("[data-admin-tab=members]").click();
  await expect(page.locator("#member-rows")).toContainText("Naufal Fiktif");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/admin-members-mobile.png",
    fullPage: true,
    style: "#toast{visibility:hidden}",
  });
  await page
    .locator("#member-rows tr")
    .filter({ hasText: "naufal@myclass.demo" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await expect(page.locator("#modal [name=name]")).toHaveValue("Naufal Fiktif");
  await page.getByRole("button", { name: "Batal", exact: true }).click();
  const ownRow = page
    .locator("#member-rows tr")
    .filter({ hasText: "admin@myclass.demo" });
  await ownRow.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#modal [name=email]").fill("admin-bph@myclass.demo");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await expect(page.locator("#login-form")).toBeVisible();
  await page.locator("#login-form [name=email]").fill("admin-bph@myclass.demo");
  await page.locator("#login-form [name=password]").fill("MyClassDemo!2026");
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo, Admin!");
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.getByRole("button", { name: "Keluar akun" }).click();
  await page.locator("[data-demo=siswa]").click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("nav [data-nav=admin]")).toHaveCount(0);
  await expect(page.locator(".class-chip")).toContainText(
    "XII Merdeka Bersama",
  );
  expect(errors).toEqual([]);
});
test("sekretaris mengisi absensi, memuat ulang data, mengunduh laporan dan membuka semua halaman", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "sekretaris");
  await page.screenshot({
    path: "test-results/dashboard-desktop.png",
    fullPage: true,
  });
  await page.locator("nav [data-nav=attendance]").click();
  await page.locator("#attendance-date").fill("2026-12-10");
  await page.locator('[data-entry="3"][data-status="Izin"]').click();
  await page.locator('[data-note="3"]').fill("Acara keluarga fiktif");
  await page.getByRole("button", { name: "Simpan absensi" }).click();
  await expect(page.getByRole("status")).toContainText("Absensi berhasil");
  await page.reload();
  await expect(page.locator('[data-note="3"]')).toHaveValue(
    "Acara keluarga fiktif",
  );
  await page.locator("nav [data-nav=reports]").click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Unduh laporan", exact: true })
    .click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  for (const key of [
    "finance",
    "lessons",
    "duties",
    "tasks",
    "announcements",
    "profile",
    "dashboard",
  ]) {
    await page.locator(`nav [data-nav=${key}]`).click();
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("main .error")).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
test("bendahara mencatat nota dan pembayaran, siswa melihat transparansi tanpa data siswa lain", async ({
  page,
}) => {
  await login(page, "bendahara");
  await page.locator("nav [data-nav=finance]").click();
  await page.getByRole("button", { name: "Catat transaksi" }).click();
  await page.locator("[name=kind]").selectOption("keluar");
  await page
    .getByRole("textbox", { name: "Keterangan publik" })
    .fill("Spidol papan kelas");
  await page.locator("[name=amount]").fill("15000");
  await page.locator("[name=receipt]").setInputFiles({
    name: "nota.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("#ledger-rows")).toContainText(
    "Spidol papan kelas",
  );
  await expect(page.getByRole("link", { name: "Lihat nota" })).toBeVisible();
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Lihat nota" }).click();
  const proof = await popup;
  await expect(proof.locator("img")).toBeVisible();
  expect(await proof.locator("img").evaluate((i) => i.naturalWidth)).toBe(1);
  await proof.close();
  await page.getByRole("button", { name: "Catat bayar", exact: true }).click();
  await page.locator("[name=user_id]").selectOption("9");
  await page.locator("[name=amount]").fill("20000");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("#modal")).not.toBeVisible();
  await page.getByRole("button", { name: "Keluar akun" }).click();
  await page.locator("[data-demo=siswa]").click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo");
  await page.locator("nav [data-nav=finance]").click();
  await expect(page.locator("#payment-list")).toContainText("Dimas Saputra");
  await expect(page.locator("#payment-list")).not.toContainText("Gita Permata");
  await expect(
    page.getByRole("button", { name: "Catat transaksi" }),
  ).toHaveCount(0);
  await expect(page.locator("#ledger-rows")).toContainText(
    "Spidol papan kelas",
  );
});
test("ketua menerbitkan pengumuman, membuat tugas, meninjau rekap dan audit", async ({
  page,
}) => {
  await login(page, "ketua");
  await page.locator("nav [data-nav=announcements]").click();
  await page.getByRole("button", { name: "Tulis pengumuman" }).click();
  await page.locator("[name=title]").fill("Rapat proyek kelas");
  await page
    .locator("[name=body]")
    .fill("Kita berdiskusi setelah pelajaran terakhir.");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("main")).toContainText("Rapat proyek kelas");
  await page.locator("nav [data-nav=tasks]").click();
  await page.getByRole("button", { name: "Tambah tugas" }).click();
  await page.locator("[name=title]").fill("Diskusi kelompok");
  await page.locator("[name=subject]").fill("Informatika");
  await page.locator("#modal-form button[type=submit]").click();
  await expect(page.locator("#task-list")).toContainText("Diskusi kelompok");
  await page.locator("nav [data-nav=reports]").click();
  await page.getByRole("button", { name: "Setujui rentang rekap" }).click();
  await expect(page.locator("#approvals-list")).toContainText("Ditinjau");
  await expect(page.locator("#audit-list")).toContainText("approve");
});
test("siswa pada ponsel menggunakan navigasi dan progres tugas tanpa overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "siswa");
  await expect(page.locator(".menu-toggle")).toBeVisible();
  await page.screenshot({
    path: "test-results/dashboard-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=tasks]").click();
  const check = page.locator('[data-task="1"]');
  await check.check();
  await expect(page.locator('[data-task="1"]')).toBeChecked();
  await page.reload();
  await expect(page.locator('[data-task="1"]')).toBeChecked();
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=attendance]").click();
  await expect(
    page.getByRole("heading", { name: "Riwayat kehadiran saya" }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Nadia Putri");
});
