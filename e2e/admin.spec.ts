import { expect, test } from "@playwright/test";

// /admin 은 proxy 가 공개 관리자 경로(기본 /wco-console)로 보내므로 base path 와 무관하게 동작
test("관리자 로그인 화면이 렌더된다", async ({ page }) => {
  const res = await page.goto("/admin");
  expect(res?.status()).toBeLessThan(400);
  await expect(page.getByText("WCO 관리자")).toBeVisible();
  await expect(page.locator("#username")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();
  // 계정 정보가 HTML에 미리 채워져 노출되지 않아야 한다
  await expect(page.locator("#username")).toHaveValue("");
  await expect(page.locator("#password")).toHaveValue("");
});

test("비로그인 상태로 관리자 목록에 가면 로그인으로 보낸다", async ({ page }) => {
  await page.goto("/admin/notices");
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.locator("#password")).toBeVisible();
});

/**
 * 로그인 후 목록 진입 — 계정은 playwright.config.ts 가 테스트 서버에 주입(E2E_ADMIN_*).
 * 주의: Supabase 연결 상태면 admin_audit_logs 에 "e2e-admin 로그인" 1건이 기록된다.
 */
const adminUser = process.env.E2E_ADMIN_USERNAME;
const adminPass = process.env.E2E_ADMIN_PASSWORD;

test("로그인 후 공지 목록에 진입한다", async ({ page }) => {
  test.skip(!adminUser || !adminPass, "E2E_ADMIN_USERNAME/PASSWORD 미설정");

  // 하이드레이션 전에 입력하면 값이 덮어써질 수 있어 networkidle 까지 대기
  await page.goto("/admin", { waitUntil: "networkidle" });
  await page.locator("#username").fill(adminUser!);
  await page.locator("#password").fill(adminPass!);
  await expect(page.locator("#username")).toHaveValue(adminUser!);
  await expect(page.locator("#password")).toHaveValue(adminPass!);
  await page.locator('button[type="submit"]').click();
  // 로그인 화면이 관리자 루트(/wco-console)에도 렌더되므로 URL 대신 폼이 사라지는 것으로 판정
  await expect(page.locator("#password")).toHaveCount(0, { timeout: 15_000 });

  await page.goto("/admin/notices");
  await expect(page).not.toHaveURL(/\/login/);
  // DB 미연결(CI)이면 목록 대신 로드 실패 안내가 나오므로 제목으로 진입만 확인
  await expect(page.getByRole("heading", { name: "공지사항" })).toBeVisible();

  // 관리자 관리 — 메뉴 진입·등록 폼 (DB 미연결이면 목록 대신 로드 실패 안내)
  await page.getByRole("link", { name: "관리자 관리" }).click();
  await expect(page.getByRole("heading", { name: "관리자 관리" })).toBeVisible();
  // DB 연결 시에만 검색 조건(구분 이름/아이디)이 렌더됨
  if ((await page.getByText("불러오지 못했습니다").count()) === 0) {
    await expect(page.getByLabel("구분")).toBeVisible();
  }
  await page.goto("/admin/admins/new");
  await expect(page.locator("#admin-password-confirm")).toBeVisible();
  await expect(page.getByRole("button", { name: "중복확인" })).toBeVisible();
});

// 같은 IP·아이디로 15분에 8회 초과 실패하면 차단 (나무말미와 동일 기준)
test("로그인 실패가 반복되면 시도 횟수 제한 안내가 나온다", async ({ page }) => {
  await page.goto("/admin", { waitUntil: "networkidle" });
  for (let i = 0; i < 9; i += 1) {
    await page.locator("#username").fill("e2e-rate-limit-probe");
    await page.locator("#password").fill("wrong-password");
    // 직전 오류 문구가 남아 있으므로 서버 응답(POST)을 기다려 한 번씩 확실히 제출
    await Promise.all([
      page.waitForResponse((res) => res.request().method() === "POST"),
      page.locator('button[type="submit"]').click(),
    ]);
  }
  await expect(page.getByText("시도 횟수가 많습니다")).toBeVisible();
});

// 환경변수 계정은 지정된 아이디로만 로그인 (비밀번호가 맞아도 다른 아이디는 거부)
test("환경변수 비밀번호로 다른 아이디는 로그인되지 않는다", async ({ page }) => {
  test.skip(!adminPass, "E2E_ADMIN_PASSWORD 미설정");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await page.locator("#username").fill("someone-else");
  await page.locator("#password").fill(adminPass!);
  await Promise.all([
    page.waitForResponse((res) => res.request().method() === "POST"),
    page.locator('button[type="submit"]').click(),
  ]);
  await expect(page.getByText("아이디 또는 비밀번호가 올바르지 않습니다.")).toBeVisible();
});

// 내부 rewrite 표식 헤더를 외부에서 위조해도 로그인 없이 관리자 데이터를 받을 수 없다
test("위조한 내부 헤더로 관리자 화면을 우회할 수 없다", async ({ request }) => {
  for (const path of ["/admin/inquiries", "/admin/admins"]) {
    const res = await request.get(path, {
      headers: { "x-wco-admin-internal": "1", RSC: "1" },
      maxRedirects: 0,
    });
    expect(res.status(), path).toBeGreaterThanOrEqual(300);
    expect(res.status(), path).toBeLessThan(400);
    expect(res.headers()["location"] ?? "", path).not.toContain("/admin/");
  }
});
