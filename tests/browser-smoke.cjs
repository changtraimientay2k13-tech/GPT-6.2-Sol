const { chromium } = require("playwright");
const fs = require("node:fs");

const USER_A = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "account-a@example.test",
  user_metadata: { display_name: "Account A" },
  app_metadata: { provider: "email", providers: ["email"] },
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00.000Z"
};
const USER_B = {
  ...USER_A,
  id: "22222222-2222-4222-8222-222222222222",
  email: "account-b@example.test",
  user_metadata: { display_name: "Account B" }
};
const STORAGE_KEY = "sb-build-placeholder-auth-token";

function sessionFor(user) {
  return {
    access_token: "e2e-access-token",
    refresh_token: "e2e-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user
  };
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const failures = [];
  const pageErrors = [];
  fs.mkdirSync("test-results", { recursive: true });
  page.on("pageerror", error => pageErrors.push(error.message));

  async function mockAuthenticatedBackend(user) {
    await page.route("**/auth/v1/user**", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) })
    );
    await page.route("**/rest/v1/profiles**", route => {
      const profile = {
        id: user.id,
        display_name: user.user_metadata.display_name,
        avatar_url: null,
        preferences: { language: "vi", email_notifications: true }
      };
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) });
    });
    await page.route("**/rest/v1/wallets**", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user_id: user.id, balance_vnd: 25000, token_balance: 100 }) })
    );
    await page.route("**/api/member/device", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) })
    );
    await page.route("**/api/wallet/summary", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ balanceVnd: 25000, tokenBalance: 100, transactions: [] }) })
    );
    await page.route("**/api/video/history", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ jobs: [] }) })
    );
    await page.route("**/api/video/models", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ models: [] }) })
    );
    await page.route("**/api/admin/devices**", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ devices: [] }) })
    );
  }

  async function seedSession(user) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
      key: STORAGE_KEY,
      value: sessionFor(user)
    });
  }

  async function waitPortalHeading(name) {
    await page.locator(".sol-wrap h1, .sol-wrap h3").filter({ hasText: name }).first().waitFor({ state: "visible", timeout: 10000 });
  }

  async function openAccountMenu() {
    await page.getByRole("button", { name: "Mở menu" }).click();
    await page.locator(".sol-side.open").waitFor({ state: "visible" });
  }

  try {
    // Guest GPT Chat and guest navigation.
    const home = await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    if (!home || home.status() !== 200) failures.push("GPT Chat route did not return HTTP 200");
    await page.locator("main.app").waitFor({ state: "visible", timeout: 15000 });
    await page.screenshot({ path: "test-results/gpt-chat.png", fullPage: true });
    if (await page.locator('button[title="Đổi giao diện"]').count()) failures.push("Old light/dark theme toggle is still visible");
    await page.getByRole("button", { name: "Mở menu ứng dụng" }).click();
    await page.getByRole("complementary", { name: "Menu GPT-6.2 Video AI Studio" }).waitFor({ state: "visible" });
    await page.screenshot({ path: "test-results/gpt-chat-menu.png", fullPage: true });
    await page.getByRole("link", { name: /Đăng nhập/ }).click();
    await page.waitForURL(url => url.pathname === "/portal" || url.pathname.startsWith("/portal/"), { timeout: 10000 });
    if (!(await page.locator("main.sol-portal.dark").count())) failures.push("Portal did not render with the locked dark theme");
    await page.locator('input[type="email"]').waitFor({ state: "visible", timeout: 10000 });
    await page.locator('input[type="password"]').waitFor({ state: "visible", timeout: 10000 });
    if (!(await page.getByRole("button", { name: /Tiếp tục với Google/ }).isVisible())) failures.push("Portal login form did not expose the Google sign-in action");
    await page.screenshot({ path: "test-results/portal-login.png", fullPage: true });

    // Authenticated account A: verify every account-menu route and wallet's special drawer.
    await mockAuthenticatedBackend(USER_A);
    await seedSession(USER_A);
    await page.goto("http://127.0.0.1:3000/portal/?tab=profile", { waitUntil: "domcontentloaded" });
    await waitPortalHeading("Chỉnh sửa thông tin");
    await page.waitForFunction(() => document.querySelector('input[placeholder="Nhập tên hiển thị"]')?.value === "Account A", { timeout: 10000 }).catch(() => {});
    if ((await page.locator('input[placeholder="Nhập tên hiển thị"]').inputValue()) !== "Account A") failures.push("Account A profile did not load correctly");
    await page.screenshot({ path: "test-results/portal-profile-account-a.png", fullPage: true });
    const themeA = await page.locator("main.sol-portal").evaluate(el => ({
      background: getComputedStyle(el).backgroundColor,
      accent: getComputedStyle(el).getPropertyValue("--accent").trim(),
      card: getComputedStyle(el).getPropertyValue("--card").trim(),
      line: getComputedStyle(el).getPropertyValue("--line").trim()
    }));
    if (await page.getByText("Đang kiểm tra tài khoản", { exact: false }).count()) failures.push("Account A remained blocked by the account-check screen");

    await openAccountMenu();
    await page.locator(".sol-side.open").getByRole("button", { name: /Đổi mật khẩu/ }).click();
    await waitPortalHeading("Đổi mật khẩu");
    await openAccountMenu();
    await page.locator(".sol-side.open").getByRole("button", { name: /Lịch sử giao dịch/ }).click();
    await waitPortalHeading("Lịch sử");
    await openAccountMenu();
    await page.locator(".sol-side.open").getByRole("button", { name: /Nạp tiền/ }).click();
    await waitPortalHeading("Ví & Nạp tiền");
    await openAccountMenu();
    if (!(await page.locator(".sol-side.open").getByText("Danh mục").count())) failures.push("Wallet page did not show its dedicated menu");
    await page.locator(".sol-side.open").getByRole("button", { name: /Cài đặt/ }).click();
    await waitPortalHeading("Cài đặt");
    await openAccountMenu();
    if (!(await page.locator(".sol-side.open").getByText("Tài khoản").count())) failures.push("Non-wallet page did not return to the account menu");
    await page.screenshot({ path: "test-results/portal-settings-menu.png", fullPage: true });

    // Account switch: rehydrate a second identity and ensure the first account's profile is not shown.
    await mockAuthenticatedBackend(USER_B);
    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
      key: STORAGE_KEY,
      value: sessionFor(USER_B)
    });
    await page.goto("http://127.0.0.1:3000/portal/?tab=profile", { waitUntil: "domcontentloaded" });
    await waitPortalHeading("Chỉnh sửa thông tin");
    await page.waitForFunction(() => document.querySelector('input[placeholder="Nhập tên hiển thị"]')?.value === "Account B", { timeout: 10000 }).catch(() => {});
    if ((await page.locator('input[placeholder="Nhập tên hiển thị"]').inputValue()) !== "Account B") failures.push("Account switch retained the previous account profile");
    await page.screenshot({ path: "test-results/portal-profile-account-b.png", fullPage: true });
    const themeB = await page.locator("main.sol-portal").evaluate(el => ({
      background: getComputedStyle(el).backgroundColor,
      accent: getComputedStyle(el).getPropertyValue("--accent").trim(),
      card: getComputedStyle(el).getPropertyValue("--card").trim(),
      line: getComputedStyle(el).getPropertyValue("--line").trim()
    }));
    if (JSON.stringify(themeA) !== JSON.stringify(themeB)) failures.push("App theme changed after switching from account A to account B");
    if (await page.getByText("Đang kiểm tra tài khoản", { exact: false }).count()) failures.push("Account B remained blocked by the account-check screen");
    const blockedButtons = await page.locator("main.sol-portal button:visible").evaluateAll(nodes => nodes.filter(node => node.disabled || getComputedStyle(node).pointerEvents === "none").map(node => node.textContent?.trim() || node.getAttribute("aria-label") || "unnamed"));
    if (blockedButtons.length) failures.push("Visible portal buttons were disabled after account switch: " + blockedButtons.join(", "));
    await openAccountMenu();
    const accountMenuButtons = page.locator(".sol-side.open button:visible");
    const disabledMenuButtons = await accountMenuButtons.evaluateAll(nodes => nodes.filter(node => node.disabled).map(node => node.textContent?.trim() || "unnamed"));
    if (disabledMenuButtons.length) failures.push("Account menu buttons disabled after account switch: " + disabledMenuButtons.join(", "));
    await page.screenshot({ path: "test-results/account-b-menu-after-switch.png", fullPage: true });

    // Authenticated Video Studio menu routes back into the correct portal page.
    await page.goto("http://127.0.0.1:3000/video-studio/", { waitUntil: "domcontentloaded" });
    await page.locator("main.studio-page").waitFor({ state: "visible", timeout: 15000 });
    if (await page.getByText("Đang kiểm tra tài khoản", { exact: false }).count()) failures.push("Video Studio still displays the blocking account-check screen");
    await page.getByRole("button", { name: "Mở menu tài khoản" }).click();
    await page.getByRole("complementary", { name: "Menu tài khoản" }).waitFor({ state: "visible" });
    await page.getByRole("link", { name: /Chỉnh sửa thông tin/ }).click();
    await page.waitForURL(url => (url.pathname === "/portal" || url.pathname === "/portal/") && url.search.includes("tab=profile"), { timeout: 10000 });
    await waitPortalHeading("Chỉnh sửa thông tin");
    await page.screenshot({ path: "test-results/video-studio-account-menu.png", fullPage: true });

    // Unauthenticated Video Studio must fail closed to the login portal.
    await page.evaluate(key => localStorage.removeItem(key), STORAGE_KEY);
    await page.goto("http://127.0.0.1:3000/video-studio/", { waitUntil: "domcontentloaded" });
    await page.waitForURL(url => url.pathname === "/portal" || url.pathname.startsWith("/portal/"), { timeout: 10000 });
    if (pageErrors.length) failures.push("Browser page errors: " + pageErrors.join(" | "));
  } catch (error) {
    failures.push(error.stack || String(error));
  } finally {
    await browser.close();
  }

  if (failures.length) {
    console.error("BROWSER REGRESSION TEST FAILED");
    failures.forEach((failure, index) => console.error((index + 1) + ". " + failure));
    process.exit(1);
  }
  console.log("BROWSER REGRESSION TEST PASSED: guest, authenticated portal menus, wallet drawer exception, account isolation, Video Studio menu, and sign-in guard.");
})().catch(error => {
  console.error(error);
  process.exit(1);
});
