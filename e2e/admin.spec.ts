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

  // 작업 이력 — 기간 구분(최근 7일·30일·전체). DB 미연결이면 로드 실패 안내
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: "작업 이력" })).toBeVisible();
  await expect(page.getByLabel("기간").locator("option")).toHaveText(["최근 7일", "최근 30일", "전체"]);
  // 목록은 액션으로 비동기 조회 — 로딩이 끝난 뒤 성공(건수)·실패(재시도 버튼)를 구분해 확인
  const summary = page.getByTestId("audit-summary");
  await expect(summary).not.toHaveText("불러오는 중…", { timeout: 15_000 });
  if ((await summary.innerText()).includes("조회 실패")) {
    // DB 미연결(CI) — 검색 조건은 유지되고 다시 조회할 수 있어야 한다
    await expect(page.getByRole("button", { name: "다시 조회" })).toBeVisible();
    await expect(page.getByLabel("기간")).toBeVisible();
  } else {
    await expect(summary).toHaveText(/^최근 30일 · 총 [\d,]+건$/);
  }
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
test("위조한 내부 헤더로 관리자 화면을 우회할 수 없다", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const locationOf = (res: { headers(): Record<string, string> }) =>
    new URL(res.headers()["location"] ?? "", origin);

  for (const sub of ["/inquiries", "/admins"]) {
    // 표식이 없을 때와 잘못된 표식일 때 같은 흐름이어야 한다
    for (const marker of [undefined, "1", "forged-token"]) {
      const headers: Record<string, string> = { RSC: "1" };
      if (marker) headers["x-wco-admin-internal"] = marker;
      const label = `${sub} marker=${marker ?? "(없음)"}`;

      // 1) 내부 경로 직접 요청 → 공개 관리자 경로로 정확히 전환
      const first = await request.get(`/admin${sub}`, { headers, maxRedirects: 0 });
      expect(first.status(), label).toBe(307);
      const publicPath = locationOf(first);
      expect(publicPath.pathname, label).toMatch(new RegExp(`^/[^/]+${sub}$`));
      expect(publicPath.pathname, label).not.toMatch(/^\/admin\//);

      // 2) 공개 경로(비로그인) → 로그인으로 이동
      const second = await request.get(publicPath.pathname, { headers, maxRedirects: 0 });
      expect(second.status(), label).toBe(307);
      const login = locationOf(second);
      expect(login.pathname, label).toMatch(/\/login$/);
      expect(login.searchParams.get("next"), label).toBe(publicPath.pathname);

      // 3) 최종 화면은 로그인 폼 (관리자 데이터 없음)
      const final = await request.get(`${login.pathname}${login.search}`);
      expect(final.status(), label).toBe(200);
      const html = await final.text();
      expect(html, label).toContain('id="password"');
      expect(html, label).not.toContain("관리자 목록");
    }
  }
});

// 관리자 등록 — 아이디는 입력 단계부터 영문 소문자·숫자·_ 만
test("관리자 등록 아이디는 대문자를 소문자로 바꾸고 허용 외 문자는 막는다", async ({ page }) => {
  test.skip(!adminUser || !adminPass, "E2E_ADMIN_USERNAME/PASSWORD 미설정");
  await page.goto("/admin", { waitUntil: "networkidle" });
  await page.locator("#username").fill(adminUser!);
  await page.locator("#password").fill(adminPass!);
  await page.locator('button[type="submit"]').click();
  await expect(page.locator("#password")).toHaveCount(0, { timeout: 15_000 });

  await page.goto("/admin/admins/new", { waitUntil: "networkidle" });
  const id = page.locator("#admin-username");
  await id.pressSequentially("New_Admin-01 한");
  await expect(id).toHaveValue("new_admin01");
  await expect(page.getByText("영문 대문자는 소문자로 입력됩니다.")).toBeVisible();
});
