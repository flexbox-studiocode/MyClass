import { test, expect } from "@playwright/test";
import sharp from "sharp";
async function adminLogin(page) {
  await page.goto("/");
  await page.locator("[data-demo=admin]").click();
  await page.locator("#login-form [name=email]").fill("admin-bph@myclass.demo");
  await page.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(page.locator("main h1")).toContainText("Halo, Admin!");
}
const sampleCover = () =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="600" viewBox="0 0 1600 600"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b9d9f0"/><stop offset="1" stop-color="#e4eff4"/></linearGradient></defs><path fill="url(#sky)" d="M0 0h1600v600H0z"/><circle cx="1390" cy="110" r="54" fill="#f9e5b0"/><path d="M0 400Q300 290 610 400T1250 380T1600 400V600H0Z" fill="#aac9b9"/><path d="M580 290h780v235H580z" fill="#f4eedf"/><path d="M555 290h830v24H555z" fill="#b8a394"/><path d="M895 225h170v300H895z" fill="#e6d9c4"/><path d="m865 228 115-75 115 75z" fill="#7296a3"/><path d="M945 416h70v109h-70z" fill="#668f9d"/><g fill="#87afbe">${[620, 710, 800, 1100, 1190, 1280].map((x) => `<path d="M${x} 342h48v58h-48z M${x} 431h48v58h-48z"/>`).join("")}</g><path d="M928 260h104v110H928z" fill="#f6f1e5"/><circle cx="980" cy="306" r="27" fill="#a5becc"/><path d="M980 288v19l13 10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M0 525h1600v75H0z" fill="#8bb9a2"/><path d="m945 525-150 75h370l-150-75" fill="#d9d6c7"/><g fill="#6d9c84"><circle cx="480" cy="340" r="60"/><circle cx="430" cy="370" r="58"/><circle cx="520" cy="381" r="63"/><circle cx="1455" cy="363" r="64"/></g><g stroke="#9b8e79" stroke-width="14"><path d="M477 390v135M1455 400v125"/></g></svg>`,
    ),
  )
    .jpeg({ quality: 85 })
    .toBuffer();
const sampleAvatar = () =>
  sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" rx="80" fill="#124d56"/><circle cx="300" cy="270" r="160" fill="none" stroke="#b7d8cc" stroke-width="3"/><path d="m170 325 65-150 65 105 65-105 65 150" fill="none" stroke="#f0e3b8" stroke-width="28" stroke-linejoin="round"/><circle cx="300" cy="140" r="13" fill="#f0e3b8"/><path d="M230 395h140M250 420h100" stroke="#b7d8cc" stroke-width="10" stroke-linecap="round"/></svg>',
    ),
  )
    .png()
    .toBuffer();
test("admin mengunggah foto profil/sampul, melihat pratinjau, dan anggota melihatnya setelah reload", async ({
  page,
  browser,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await adminLogin(page);
  await page.locator("nav [data-nav=admin]").click();
  await page.locator("[data-admin-tab=settings]").click();
  for (const [kind, name, mime, buffer] of [
    ["avatar", "profil.png", "image/png", await sampleAvatar()],
    ["cover", "sampul.jpg", "image/jpeg", await sampleCover()],
  ]) {
    await page.locator("[data-upload-class=" + kind + "]").click();
    await expect(
      page
        .locator("#modal-form")
        .getByRole("button", { name: "Unggah foto", exact: true }),
    ).toBeDisabled();
    await page
      .locator("[name=class_photo]")
      .setInputFiles({ name, mimeType: mime, buffer });
    await expect(page.locator("#class-photo-preview img")).toBeVisible();
    await expect(
      page
        .locator("#modal-form")
        .getByRole("button", { name: "Unggah foto", exact: true }),
    ).toBeEnabled();
    await page
      .locator("#modal-form")
      .getByRole("button", { name: "Unggah foto", exact: true })
      .click();
    await expect(page.locator("#modal")).not.toBeVisible();
  }
  await expect(
    page.locator(".settings-profile-preview img.class-avatar"),
  ).toBeVisible();
  await expect(page.locator(".settings-cover-preview>img")).toBeVisible();
  await page.screenshot({
    path: "test-results/class-profile-settings.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await page.locator("nav [data-nav=dashboard]").click();
  await expect(page.locator(".class-home-avatar img")).toBeVisible();
  await expect(page.locator(".class-cover-image")).toBeVisible();
  await page.screenshot({
    path: "test-results/class-profile-desktop.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  await page.reload();
  await expect(page.locator(".class-home-avatar img")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/class-profile-mobile.png",
    fullPage: true,
    animations: "disabled",
    style: "#toast{visibility:hidden}",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  const member = await browser.newPage();
  await member.goto("/");
  await member.locator("[data-demo=siswa]").click();
  await member.getByRole("button", { name: "Masuk ke MyClass" }).click();
  await expect(member.locator(".class-home-avatar img")).toBeVisible();
  await expect(member.locator(".class-cover-image")).toBeVisible();
  await expect(member.locator(".class-edit-cover")).toHaveCount(0);
  await member.close();
  const anonymous = await browser.newPage();
  const response = await anonymous.goto("/api/class-media/avatar");
  expect(response.status()).toBe(401);
  await anonymous.close();
  expect(errors).toEqual([]);
});
test("admin dapat membatalkan pratinjau, mengganti, dan menghapus foto kelas pada ponsel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await adminLogin(page);
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.locator("nav [data-nav=admin]").click();
  await page.locator("[data-admin-tab=settings]").click();
  const before = await page
    .locator(".settings-profile-preview img")
    .getAttribute("src");
  await page.locator("[data-upload-class=avatar]").click();
  await page.locator("[name=class_photo]").setInputFiles({
    name: "baru.png",
    mimeType: "image/png",
    buffer: await sampleAvatar(),
  });
  await expect(page.locator("#class-photo-preview img")).toBeVisible();
  await page.getByRole("button", { name: "Batal", exact: true }).click();
  expect(
    await page.locator(".settings-profile-preview img").getAttribute("src"),
  ).toBe(before);
  await page.locator("[data-upload-class=avatar]").click();
  await page.locator("[name=class_photo]").setInputFiles({
    name: "baru.png",
    mimeType: "image/png",
    buffer: await sampleAvatar(),
  });
  await page
    .locator("#modal-form")
    .getByRole("button", { name: "Unggah foto", exact: true })
    .click();
  await expect(page.locator("#modal")).not.toBeVisible();
  expect(
    await page.locator(".settings-profile-preview img").getAttribute("src"),
  ).not.toBe(before);
  for (const kind of ["avatar", "cover"]) {
    await page.locator("[data-remove-class=" + kind + "]").click();
    await page.locator("#modal-form [type=submit]").click();
    await expect(page.locator("#modal")).not.toBeVisible();
    await expect(page.locator("[data-remove-class=" + kind + "]")).toHaveCount(
      0,
    );
  }
  await expect(
    page.locator(".settings-profile-preview .class-avatar-placeholder"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
