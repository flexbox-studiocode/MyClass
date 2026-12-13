import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import writeXlsxFile from "write-excel-file/node";
const csv = (columns, rows) =>
  "\uFEFF" +
  [columns, ...rows]
    .map((row) =>
      row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
async function login(page, role) {
  await page.goto("/");
  await page.locator(`[data-demo=${role}]`).click();
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/login") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  if ((await response).status() === 401 && role === "admin") {
    await page
      .locator("#login-form [name=email]")
      .fill("admin-bph@myclass.demo");
    await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  }
  await expect(page.locator("main h1")).toContainText("Halo,");
}
async function openData(page) {
  if (await page.locator(".menu-toggle").isVisible())
    await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=data]").click();
  await expect(page.locator("main h1")).toHaveText("Impor & ekspor");
}
async function uploadCsv(page, columns, rows) {
  await page.locator("#import-form [name=file]").setInputFiles({
    name: "data.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv(columns, rows)),
  });
  await page.getByRole("button", { name: "Periksa file", exact: true }).click();
}

test("admin impor anggota dengan pratinjau dan mengunduh akun baru sekali", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "admin");
  await openData(page);
  const template = page.waitForEvent("download");
  await page.locator("[data-template=xlsx]").click();
  expect((await template).suggestedFilename()).toContain(
    "template-anggota.xlsx",
  );
  await uploadCsv(
    page,
    ["nomor_absen", "nama", "email", "peran", "aktif"],
    [
      [300, "Rani Fiktif", "rani300@kelas.demo", "siswa", "Ya"],
      [301, "Rafi Fiktif", "rafi301@kelas.demo", "siswa", "Ya"],
    ],
  );
  await expect(page.locator(".preview-counts .ready")).toContainText("2");
  await expect(page.locator("#member-rows")).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/import-preview-desktop.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await page
    .getByRole("button", { name: "Simpan 2 data baru", exact: true })
    .click();
  await expect(page.locator(".import-success")).toContainText(
    "2 data berhasil diimpor",
  );
  const credentials = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh akun & sandi awal" }).click();
  const accountDownload = await credentials;
  const contents = await readFile(await accountDownload.path(), "utf8");
  const accounts = parse(contents, { columns: true, bom: true });
  expect(accounts).toHaveLength(2);
  expect(accounts[0].email).toBe("rani300@kelas.demo");
  expect(accounts[0].sandi_awal.length).toBeGreaterThan(12);
  await page.locator("nav [data-nav=admin]").click();
  await expect(page.locator("#member-rows")).toContainText("Rani Fiktif");
  expect(errors).toEqual([]);
});
test("sekretaris memperbaiki file salah dan mengimpor tugas Excel", async ({
  page,
}) => {
  await login(page, "sekretaris");
  await openData(page);
  await page.locator("[data-transfer-kind=tugas]").click();
  const columns = ["judul", "mata_pelajaran", "tipe", "tenggat"];
  await uploadCsv(page, columns, [
    ["Tanggal perlu dibetulkan", "Fisika", "Individu", "2026-02-30"],
  ]);
  await expect(page.locator(".preview-counts .has-errors")).toContainText("1");
  await expect(page.locator("#commit-import")).toBeDisabled();
  await expect(page.locator(".preview-error")).toContainText("Tenggat");
  const matrix = [
    columns,
    ["Tugas dari Excel E2E", "Fisika", "Individu", "2026-12-28"],
  ];
  const buffer = await writeXlsxFile(
    matrix.map((row) => row.map((value) => ({ value }))),
  ).toBuffer();
  await page.locator("#import-form [name=file]").setInputFiles({
    name: "tugas.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer,
  });
  await page.getByRole("button", { name: "Periksa file", exact: true }).click();
  await expect(page.locator(".preview-counts .ready")).toContainText("1");
  await page
    .getByRole("button", { name: "Simpan 1 data baru", exact: true })
    .click();
  await expect(page.locator(".import-success")).toContainText(
    "1 data berhasil diimpor",
  );
  await page.locator("nav [data-nav=tasks]").click();
  await expect(page.locator("#task-list")).toContainText(
    "Tugas dari Excel E2E",
  );
  await page
    .getByRole("button", { name: "Impor / ekspor", exact: true })
    .click();
  await expect(page.locator("[data-transfer-kind=tugas]")).toHaveClass(
    "active",
  );
});
test("bendahara mengimpor pengeluaran beserta nota wajib melalui browser", async ({
  page,
}) => {
  await login(page, "bendahara");
  await openData(page);
  await page.locator("[data-transfer-kind=kas]").click();
  const columns = ["tanggal", "jenis", "nominal", "keterangan", "nota"],
    rows = [
      [
        "2026-12-19",
        "keluar",
        14500,
        "Alat kebersihan impor E2E",
        "nota-kas.png",
      ],
    ];
  await uploadCsv(page, columns, rows);
  await expect(page.locator(".preview-counts .has-errors")).toContainText("1");
  await page.locator("#import-form [name=receipts]").setInputFiles({
    name: "nota-kas.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await page.getByRole("button", { name: "Periksa file", exact: true }).click();
  await expect(page.locator(".preview-counts .ready")).toContainText("1");
  await page
    .getByRole("button", { name: "Simpan 1 data baru", exact: true })
    .click();
  await expect(page.locator(".import-success")).toBeVisible();
  await page.locator("nav [data-nav=finance]").click();
  const row = page
    .locator("#ledger-rows tr")
    .filter({ hasText: "Alat kebersihan impor E2E" });
  await expect(row.getByRole("link", { name: "Lihat nota" })).toBeVisible();
});
test("siswa pada ponsel melihat logo dan mengekspor data sendiri tanpa akses impor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "siswa");
  await expect(
    page.getByRole("button", { name: "Buka beranda MyClass" }),
  ).toBeVisible();
  await openData(page);
  await expect(page.locator("[data-transfer-mode=import]")).toHaveCount(0);
  await page.locator("[data-transfer-kind=absensi]").click();
  await expect(page.locator("#export-form")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/export-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.locator("[name=format][value=csv]").check();
  const data = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Unduh absensi", exact: true })
    .click();
  const download = await data;
  const rows = parse(await readFile(await download.path(), "utf8"), {
    columns: true,
    bom: true,
  });
  expect(rows.every((r) => r.nomor_absen === "4")).toBeTruthy();
  expect(rows.every((r) => r.catatan === "")).toBeTruthy();
  await page.locator("[data-transfer-kind=pelajaran]").click();
  await page.locator("[name=format][value=pdf]").check();
  const pdf = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Unduh jadwal pelajaran", exact: true })
    .click();
  expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole("button", { name: "Buka beranda MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo, Dimas!");
});
