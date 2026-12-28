const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const failures = [];
  const consoleErrors = [];
  fs.mkdirSync("test-results", { recursive: true });
  page.on("pageerror", error => consoleErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  try {
    const home = await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    if (!home || home.status() !== 200) failures.push("GPT Chat route did not return HTTP 200");
    await page.locator("main.app").waitFor({ state: "visible", timeout: 15000 });
    await page.screenshot({ path: "test-results/gpt-chat.png", fullPage: true });

    const themeControl = page.locator('button[title="Đổi giao diện"]');
    if (await themeControl.count()) {
      failures.push("GPT Chat still exposes the old light/dark theme toggle; fixed dark theme is not enforced across the whole app");
    }

    await page.getByRole("button", { name: "Mở menu ứng dụng" }).click();
    await page.getByRole("complementary", { name: "Menu GPT-6.2 Video AI Studio" }).waitFor({ state: "visible" });
    await page.screenshot({ path: "test-results/gpt-chat-menu.png", fullPage: true });

    await page.getByRole("button", { name: /Đăng nhập/ }).click();
    await page.waitForURL(url => url.pathname === "/portal" || url.pathname.startsWith("/portal/"), { timeout: 10000 });
    const portal = await page.locator("main.sol-portal.dark").count();
    if (!portal) failures.push("Portal did not render with the locked dark theme");
    await page.screenshot({ path: "test-results/portal-login.png", fullPage: true });

    const studioResponse = await page.goto("http://127.0.0.1:3000/video-studio/", { waitUntil: "domcontentloaded" });
    if (studioResponse && studioResponse.status() >= 500) failures.push("Video Studio returned a server error");
    try {
      await page.waitForURL(url => url.pathname === "/portal" || url.pathname.startsWith("/portal/"), { timeout: 10000 });
    } catch {
      failures.push("Unauthenticated Video Studio did not redirect to the login portal within 10 seconds (current URL: " + page.url() + ")");
    }

    if (consoleErrors.length) failures.push("Browser console errors: " + consoleErrors.join(" | "));
  } catch (error) {
    failures.push(error.stack || String(error));
  } finally {
    await browser.close();
  }

  if (failures.length) {
    console.error("BROWSER SMOKE TEST FAILED");
    failures.forEach((failure, index) => console.error((index + 1) + ". " + failure));
    process.exit(1);
  }
  console.log("BROWSER SMOKE TEST PASSED");
})().catch(error => {
  console.error(error);
  process.exit(1);
});
