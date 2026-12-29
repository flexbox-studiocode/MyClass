import { test, expect } from "@playwright/test";

test("login nyaman di HP: bantuan akun, lihat sandi, kesalahan masuk dan coba kembali", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("img", { name: "Logo MyClass" })).toBeVisible();
  await expect(page.locator("#login-email")).toHaveCSS("font-size", "16px");
  await page.getByRole("button", { name: "Butuh bantuan?" }).click();
  await expect(page.locator("#login-help")).toContainText("Hubungi admin BPH");
  await page.getByRole("button", { name: "Butuh bantuan?" }).click();
  await expect(page.locator("#login-help")).toBeHidden();
  await page.locator("[data-demo=siswa]").click();
  await expect(page.locator("[data-demo=siswa]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Tampilkan kata sandi" }).click();
  await expect(page.locator("#login-password")).toHaveAttribute("type", "text");
  await expect(page.locator("#login-password")).toHaveValue("MyClassDemo!2026");
  await page.getByRole("button", { name: "Sembunyikan kata sandi" }).click();
  await expect(page.locator("#login-password")).toHaveAttribute(
    "type",
    "password",
  );
  await page.locator("#login-password").fill("SandiSalah!2026");
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("#login-error")).toContainText("salah");
  await expect(page.locator("#login-error")).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Masuk ke MyClass" }),
  ).toBeEnabled();
  await page.locator("[data-demo=siswa]").click();
  await page.locator("#login-email").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "test-results/login-home-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo,");
  expect(errors).toEqual([]);
});

test("dashboard memilih agenda besok, membuka jadwal yang sesuai dan membaca pengumuman lengkap", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[data-demo=sekretaris]").click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo,");
  await expect(page.locator("#home-full-schedule")).toHaveText("Jadwal");
  const date = new Date(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
      new Date(),
    ) + "T12:00:00Z",
  );
  date.setUTCDate(date.getUTCDate() + 1);
  const formatted = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Jakarta",
  }).format(date);
  await page.getByRole("button", { name: "Besok", exact: true }).click();
  await expect(page.locator("#home-agenda-date")).toHaveText(formatted);
  await expect(page.locator('[data-home-day="1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#home-full-schedule").click();
  const day = date.getUTCDay();
  await expect(
    page.locator(
      '[data-lesson-day="' + (day >= 1 && day <= 5 ? day : 1) + '"]',
    ),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator("nav [data-nav=dashboard]").click();
  const notice = page.locator("[data-home-notice]").first();
  const id = await notice.getAttribute("data-home-notice");
  await notice.click();
  await expect(
    page.locator('[data-item="announcements/' + id + '"]'),
  ).toHaveClass(/search-highlight/);
  await page.locator("nav [data-nav=dashboard]").click();
  await page.locator(".home-metric[data-go=finance]").click();
  await expect(page.locator("main h1")).toContainText("kas");
});

test("login dan dashboard tetap terbaca pada 320, 390, 768 dan 1440 piksel", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await expect(page.locator("#login-email")).toBeVisible();
    await expect(page.locator("#login-form [type=submit]")).toBeVisible();
    if (width === 1440)
      await page.screenshot({
        path: "test-results/login-home-desktop.png",
        fullPage: true,
        animations: "disabled",
      });
  }
  await page.locator("[data-demo=siswa]").click();
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo,");
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator(".home-metrics")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (width === 390 || width === 320) {
      const box = await page.locator(".class-primary").boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expect(
        page.locator(".home-shortcuts .quick-action").first(),
      ).toBeVisible();
    }
    if (width === 1440 || width === 390)
      await page.screenshot({
        path: "test-results/dashboard-home-" + width + ".png",
        fullPage: true,
        animations: "disabled",
      });
  }
});
