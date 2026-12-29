import { test, expect } from "@playwright/test";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
  "base64",
);
async function login(page, role) {
  await page.goto("/");
  await page.locator("[data-demo=" + role + "]").click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo,");
}
async function navigateMobile(page, key) {
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=" + key + "]").click();
}
test("sekretaris di HP memfilter siswa tanpa kehilangan catatan/surat, membatalkan ganti tanggal dan menyimpan", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "sekretaris");
  await navigateMobile(page, "attendance");
  await page.locator("#attendance-date").fill("2026-12-09");
  const row = page.locator('[data-attendance-card="3"]');
  const name = await row.locator("h3").textContent();
  await page.locator("#attendance-search").fill(name);
  await row.locator('[data-status="Sakit"]').click();
  await row.locator("[data-note]").fill("Istirahat fiktif untuk pengujian HP");
  await row.locator("[data-medical]").setInputFiles({
    name: "surat-demo.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.locator("#attendance-search").fill("Tidak ada nama ini");
  await expect(page.locator("#attendance-no-match")).toBeVisible();
  await page.locator("#attendance-search").fill(name);
  await expect(row.locator("[data-note]")).toHaveValue(
    "Istirahat fiktif untuk pengujian HP",
  );
  await row.locator('[data-status="Izin"]').click();
  await expect(row.locator("[data-file-hint]")).toContainText("surat-demo.png");
  await expect(row.locator('[data-status="Izin"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#attendance-status-filter").selectOption("Izin");
  await expect(row).toBeVisible();
  await expect(page.locator('[data-count-status="Izin"]')).not.toHaveText("0");
  await page.locator("#attendance-date").fill("2026-12-08");
  await expect(page.locator("#modal-title")).toHaveText(
    "Ganti tanggal absensi?",
  );
  await page.getByRole("button", { name: "Batal", exact: true }).click();
  await expect(page.locator("#attendance-date")).toHaveValue("2026-12-09");
  await expect(row.locator("[data-note]")).toHaveValue(
    "Istirahat fiktif untuk pengujian HP",
  );
  await page
    .getByRole("button", { name: "Simpan absensi", exact: true })
    .click();
  await expect(page.locator("#toast")).toContainText("Absensi berhasil");
  await page.reload();
  await expect(row.locator("[data-note]")).toHaveValue(
    "Istirahat fiktif untuk pengujian HP",
  );
  await expect(
    row.getByRole("link", { name: "Lihat surat tersimpan" }),
  ).toBeVisible();
  await page.locator("#attendance-search").fill(name);
  await page.screenshot({
    path: "test-results/attendance-operations-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await page.locator(".attendance-recap > summary").click();
  await expect(page.locator(".attendance-recap")).toHaveAttribute("open", "");
  await expect(page.locator(".ops-recap-table")).toContainText(name);
  await row.locator('[data-status="Sakit"]').click();
  await page.locator("#attendance-date").fill("2026-12-08");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#attendance-date")).toHaveValue("2026-12-08");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});

test("bendahara di HP membuat periode dan mencatat pembayaran parsial dari kartu siswa", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "bendahara");
  await navigateMobile(page, "finance");
  await page.locator('[data-cash-jump="cash-payments"]').click();
  await expect(page.locator(".cash-payments")).toBeFocused();
  await page.getByRole("button", { name: "Periode baru", exact: true }).click();
  await page.locator("#modal [name=label]").fill("Iuran UI HP fiktif");
  await page.locator("#modal [name=amount]").fill("25000");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).toBeHidden();
  await expect(page.locator("#period-filter")).toHaveValue(
    await page.locator("#period-filter option").first().getAttribute("value"),
  );
  await page.locator("#payment-search").fill("Dimas");
  const row = page.locator(".payment-member");
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Catat bayar Dimas Saputra" }).click();
  await expect(page.locator("#modal [name=amount]")).toHaveValue("25000");
  await expect(page.locator("#payment-due-hint")).toContainText("25.000");
  await page.locator("#modal [name=amount]").fill("5000");
  await page.locator("#modal-form [type=submit]").click();
  await expect(page.locator("#modal")).toBeHidden();
  await page.locator("#payment-search").fill("Dimas");
  await expect(row).toContainText("Rp 5.000");
  await expect(row).toContainText("Rp 20.000");
  await page.locator("#payment-status").selectOption("paid");
  await expect(page.locator(".payment-member")).toHaveCount(0);
  await page.locator("#payment-status").selectOption("pending");
  await expect(row).toHaveCount(1);
  await page.reload();
  await page.locator("#payment-search").fill("Dimas");
  await expect(row).toContainText("Rp 5.000");
  await page.screenshot({
    path: "test-results/cash-operations-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await page.locator("#calc-total").fill("100001");
  await page.locator("#calc-count").fill("3");
  await expect(page.locator("#calc-result")).toHaveText("Rp 33.334");
  await page.locator("#calc-count").fill("1.5");
  await expect(page.locator("#calc-result")).toHaveText("Isi nilai yang valid");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("transaksi bisa dicari dan difilter; siswa hanya melihat iuran dan absensinya sendiri", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "siswa");
  await navigateMobile(page, "finance");
  await page.locator("#ledger-search").fill("Spidol papan kelas");
  await expect(page.locator("#ledger-rows tr")).toHaveCount(1);
  await page.locator("#ledger-filter").selectOption("masuk");
  await expect(page.locator("#ledger-rows")).toContainText(
    "Belum ada transaksi yang cocok",
  );
  await page.locator("#ledger-filter").selectOption("keluar");
  await expect(page.locator("#ledger-rows tr")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Lihat nota" })).toBeVisible();
  await expect(page.locator("#payment-list")).toContainText("Dimas Saputra");
  await expect(page.locator("#payment-list")).not.toContainText("Gita Permata");
  await expect(page.locator("#payment-search")).toHaveCount(0);
  await expect(page.locator("[data-pay-user]")).toHaveCount(0);
  await expect(page.locator("#new-transaction")).toHaveCount(0);
  await navigateMobile(page, "attendance");
  await page.locator("#attendance-date").fill("2026-12-09");
  await expect(page.locator(".attendance-history")).toBeVisible();
  await expect(
    page.locator("[data-medical], [data-note], #attendance-search"),
  ).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(
    "Istirahat fiktif untuk pengujian HP",
  );
  await expect(page.locator("main")).not.toContainText("Nadia Putri");
  await page.screenshot({
    path: "test-results/attendance-personal-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("absensi dan kas tidak melebar pada 320, 390, 768, dan 1440 piksel", async ({
  page,
}) => {
  await login(page, "sekretaris");
  for (const key of ["attendance", "finance"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator("nav [data-nav=" + key + "]").click();
    await expect(
      page.locator(
        "." + (key === "attendance" ? "attendance-page" : "finance-page"),
      ),
    ).toBeVisible();
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      if (width === 1440)
        await page.screenshot({
          path: "test-results/" + key + "-operations-desktop.png",
          fullPage: true,
          animations: "disabled",
        });
      if (key === "attendance" && width === 390) {
        const box = await page
          .locator('[data-entry="0"][data-status="Hadir"]')
          .boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }
  }
});
