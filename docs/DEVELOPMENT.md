# 우리챔버오케스트라 — 개발 가이드

코드 구조·배포·개발 관행입니다. 나무말미는 동일 UI 복제가 아니라 **기능·패턴 참고**입니다.

- **에이전트 공통:** [`../AGENTS.md`](../AGENTS.md) · [`AGENT_CONTEXT.md`](AGENT_CONTEXT.md) (CMS·스키마·메뉴 — Codex/Antigravity 포함)
- **코딩 규칙:** [`CODING_RULES.md`](CODING_RULES.md) (공개/관리자 경계)
- **공개 UI:** [`UI_GUIDE.md`](UI_GUIDE.md) · [`UI_BUTTON_GUIDE.md`](UI_BUTTON_GUIDE.md) · [`UI_UX_GUIDE.md`](UI_UX_GUIDE.md)
- **관리자 UI:** [`ADMIN_UI_GUIDE.md`](ADMIN_UI_GUIDE.md) · [`ADMIN_UI_BUTTON_GUIDE.md`](ADMIN_UI_BUTTON_GUIDE.md) · [`ADMIN_UI_UX_GUIDE.md`](ADMIN_UI_UX_GUIDE.md)
- **문서 목록:** [`README.md`](README.md)

---

## 1. 기술 스택

나무말미(`nm_dev`)와 **동일 계열**을 유지합니다.

| 영역 | 기술 |
|------|------|
| 프레임워크 | Next.js 15 (App Router) |
| UI | React 19, TypeScript |
| 스타일 | Tailwind CSS v4 |
| Node | **20+** (`.nvmrc` 권장) |
| 배포 | Vercel (GitHub 연동 CI/CD) |
| DB·파일 | **Supabase** (PostgreSQL + Storage) |

> 공개: 소개 + 문의(접수 → 관리자 상태·메모). 답변 메일은 시스템이 보내지 않음.  
> 관리자: 히어로·활동·단원·FAQ·문의·작업 이력. 단원 공개 동의는 이후.  
> 이메일·외부 API 자동화는 1차 범위 밖.

---

## 2. 저장소·배포

| 항목 | 값 |
|------|-----|
| GitHub | `jwkang07/wco-web` |
| Production | https://wco-web.vercel.app |
| 브랜치 | `main` push → Vercel 자동 빌드 |

### 로컬 실행

```bash
npm install
npm run dev      # http://localhost:3000 (.next-dev 캐시)
npm run build    # .next 캐시
npm run lint
```

- `.env.local`은 **커밋 금지**
- 배포: `git push origin main` 또는 `npx vercel deploy --prod`

### 개발 서버는 1개만

Cursor · Codex · Antigravity(또는 터미널)가 **동시에** `npm run dev`를 실행하면 포트가 3000/3001로 갈라지고 메모리·응답이 나빠질 수 있다.
**한 개의 개발 서버만** 사용한다. `scripts/dev-server.mjs`의 자동 재시작은 유지한다.

포트 점검·종료 (`scripts/kill-dev-ports.mjs`, Windows `netstat` 기반):

```bash
node scripts/kill-dev-ports.mjs                 # 점검만 (종료 안 함)
node scripts/kill-dev-ports.mjs --force --port 3000
```

- `--force`만으로는 종료하지 않는다. `--force`와 `--port 3000|3001`이 **함께** 있어야 한다.
- `--force`는 **선택한 포트의 현재 LISTENING PID만** 대상으로 한다. 다른 Node 프로세스는 건드리지 않는다.
- 자동 재시작 관리 프로세스(`dev-server.mjs` 등)는 추측 종료하지 않는다. **해당 서버를 실행한 터미널에서 직접 종료**하는 것이 원칙이다.
- Cursor, Codex, Antigravity에서 개발 서버를 **동시에 실행하지 말 것**.

### 나무말미와 같은 원칙

1. **Git push → GitHub → Vercel Redeploy**
2. `NEXT_PUBLIC_*`는 빌드 시점에 박힘 — URL 변경 시 **재빌드**
3. 시크릿 키는 서버 전용 — 클라이언트·Git에 넣지 않음

---

## 3. 폴더 구조

```
wco_web/
├── app/                    # App Router
│   ├── layout.tsx          # 공개 셸
│   ├── page.tsx            # 홈
│   ├── about|activities|musicians|employment|contact/
│   ├── admin/              # 관리자 (예정) — 공개 layout과 분리
│   ├── robots.ts
│   └── sitemap.ts
├── components/
│   ├── (공개) Hero, PageShell, SiteHeader …
│   └── admin/              # 관리자 전용 컴포넌트 (예정)
├── lib/
│   ├── site.ts · content.ts · seo.ts
│   └── admin-* (예정)
├── public/
│   ├── images/
│   └── llms.txt
├── docs/                   # UI·코딩 가이드 (README.md)
└── scripts/
```

### 단일 소스

- **메뉴·푸터·로고:** `lib/site.ts`
- **히어로 높이:** `components/Hero.tsx`
- **색 토큰:** `app/globals.css` `@theme`

---

## 4. 페이지 추가 (공개)

1. `lib/site.ts`의 `nav`에 항목 추가
2. `app/{section}/page.tsx` 생성 + `PageShell`
3. [`UI_GUIDE.md`](UI_GUIDE.md) 체크리스트
4. 폼이면 [`UI_BUTTON_GUIDE.md`](UI_BUTTON_GUIDE.md) · [`UI_UX_GUIDE.md`](UI_UX_GUIDE.md)

---

## 5. 폼·문의 연동 (기능 참고)

나무말미에 있는 아래 **기능**을 WCO에도 써도 된다. 파일을 그대로 붙이지 말고, WCO 컴포넌트·카피로 다시 맞춘다.

| 참고할 기능 | WCO에서의 방향 |
|-------------|----------------|
| 폼 UI 유틸·인라인 피드백 | 공개 문의 폼에 같은 UX 원칙 적용 |
| 성공 패널·액션 버튼 패턴 A/B | WCO 색·문구로 구현 |
| 관리자 피드백·패턴 F | `components/admin/`에 WCO용으로 구현 |
| 검증·honeypot·sanitize | 동일 원칙 |

검증: 이중 검증, 첫 오류만, honeypot, sanitize.

### 외부 연동

| 항목 | WCO 1차 |
|------|---------|
| 문의 답변 | 전화·개별 메일(운영). 시스템 자동 답장 없음 |
| 문의 관리 | 상태 변경 + 메모 |
| 이메일·외부 API | 없음 |
| DB·Storage | Supabase |

---

## 6. 코드 스타일 (요약)

자세한 내용: [`CODING_RULES.md`](CODING_RULES.md)

| 항목 | 규칙 |
|------|------|
| 컴포넌트 | Server Component 기본 |
| CSS | 공개 `wco-*` / 관리자 중립 `#5a554c` |
| 범위 | 요청된 기능만 |

---

## 7. SEO·메타

| 항목 | 위치 |
|------|------|
| metadataBase · OG · canonical | `app/layout.tsx` |
| JSON-LD | `components/JsonLd.tsx` + `lib/seo.ts` |
| robots / sitemap / llms.txt | `app/robots.ts`, `app/sitemap.ts`, `public/llms.txt` |

도메인 확정 시 `NEXT_PUBLIC_SITE_URL` + `llms.txt` URL 갱신.  
관리자·시안 경로는 sitemap/llms에 넣지 않음.

---

## 8. 로고·에셋

- 헤더 로고: 제공 PNG만 — 임의 재디자인 금지
- CI: `docs/reference/woori_CI.ai`

---

## 9. 체크리스트

- [ ] `npm run build` 통과
- [ ] 올바른 UI 가이드(공개 vs 관리자) 준수
- [ ] `.env*` 미커밋
- [ ] push 후 Vercel 확인

---

## 10. 의존성 취약점 (기록 · 2026-09-26)

`npm audit --omit=dev` 기준:

| 항목 | 내용 |
|------|------|
| 건수 | High 1 · Moderate 1 (보고상 2 vulnerabilities) |
| 영향 | Next.js에 포함된 `postcss` 경로 (`node_modules/next/node_modules/postcss`) |
| 자동 권장 | `npm audit fix --force` → **Next.js 16** 메이저 설치 |

**이번 작업에서 Next.js 16으로 강제 업그레이드하지 않는다.**
호환성·회귀 위험이 커서, **별도 브랜치에서 Next 16 검증 후** 처리한다.
운영 공개 전 **관리자 인증 보완**과 함께 해결할 항목으로 둔다.
비밀값·계정정보는 문서에 기록하지 않는다.

---

## 11. CI · 단위 테스트 · 스모크 E2E

- Node 버전: `.nvmrc`(24) — Vercel 운영 런타임(24.x)과 같게. CI도 이 파일을 읽음
- 단위 테스트: `npm run test:unit` — Node 내장 `node --test`(추가 의존성 없음), `tests/unit/*.test.mjs`. DB·서버 불필요.
  대상: 계정 규칙, 비밀번호 해시, 세션 토큰(위조·만료·환경변수 아이디), 입력 정제, 관리자 경로, 서울 시간, 작업 이력 라벨.
  `@/` 경로는 `tests/unit/alias-hooks.mjs`가 해석
- 작업 이력 누락 검사: `npm run check:audit` — `app/admin/(panel)/**/*actions.ts`의 저장 기능이 `writeAuditLog`를 부르지 않으면 실패 (나무말미와 동일)
- 새 메뉴에서 작업 이력을 남기면 `lib/admin-audit-labels.ts`에 한글 라벨도 추가 — 단위 테스트가 누락을 잡음

### 기존 (스모크 E2E)

### CI (`.github/workflows/ci.yml`)

`main` push · 모든 PR에서 `npm ci` → `npm run lint` → `npm run build`.

GitHub → Settings → Secrets and variables → Actions 에 아래 **이름**으로 등록(값은 Vercel과 동일, 문서에 기록 금지). 미등록이어도 빌드는 통과한다(앱이 정적 폴백).

| Secret 이름 | 용도 |
|-------------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 공개 URL |
| `NEXT_PUBLIC_ADMIN_BASE_PATH` | 관리자 공개 경로 |
| `NEXT_PUBLIC_SITE_URL` | canonical origin (커스텀 도메인 연결 시) |

`SUPABASE_SERVICE_ROLE_KEY`·`ADMIN_*` 등 서버 시크릿은 CI에 넣지 않는다.

### 스모크 E2E (Playwright)

```bash
npx playwright install chromium   # 최초 1회
npm run test:e2e                  # build → next start(:3100) → 테스트
```

- `e2e/public.spec.ts`: 홈, 공지·보도·공연 목록 → 첫 글 상세
- `e2e/admin.spec.ts`: 로그인 화면, 비로그인 리다이렉트, (선택) 로그인 후 공지 목록
- `.env.local`이 없으면 정적 폴백으로 돌고 **상세 진입은 skip**. 있으면 연결된 DB를 읽고, 상세 진입마다 해당 글 `view_count`가 +1 된다.
- 로그인 테스트: `playwright.config.ts`가 테스트 서버에만 전용 계정(`e2e-admin`)을 주입한다. 운영 계정과 무관. DB 연결 상태면 `admin_audit_logs`에 로그인 1건이 기록된다.
- 이미 켜 둔 서버를 검사하려면 `PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e` (이때 로그인 테스트는 `E2E_ADMIN_USERNAME`/`E2E_ADMIN_PASSWORD`를 직접 줘야 실행).
- Windows PowerShell에서 `npm` 실행이 막히면 `npm.cmd run test:e2e`.

### 의존성 취약점 정책

- CI는 `npm audit --omit=dev --audit-level=moderate` — **배포물(운영 의존성)** 취약점이 있으면 실패.
- 개발 도구(eslint 플러그인의 `minimatch@3`) moderate 경고는 상위 패키지가 고칠 때까지 남는다. 배포물에 포함되지 않음.
- `.github/dependabot.yml`: 매주 월요일 09:00(KST) 업데이트 PR 자동 생성 → CI 통과 확인 후 머지.
- `package.json` `overrides`: Sentry 빌드 플러그인 `glob`, eslint 계열 `minimatch@10`→`11` 강제. 상위 패키지가 따라오면 제거 가능.

### 오류 모니터링 (Sentry)

`@sentry/nextjs` — `instrumentation.ts`(서버·엣지, Server Action 오류 포함), `instrumentation-client.ts`(브라우저), `app/global-error.tsx`, `next.config.ts`의 `withSentryConfig`.
DSN이 없으면 아무것도 전송하지 않는다(로컬·CI 기본).

| 환경변수 (Vercel에 등록) | 필수 | 용도 |
|--------------------------|------|------|
| `NEXT_PUBLIC_SENTRY_DSN` | ✔ | 기존 Sentry 계정의 wco_web 프로젝트 DSN |
| `SENTRY_AUTH_TOKEN` · `SENTRY_ORG` · `SENTRY_PROJECT` | 선택 | 빌드 시 소스맵 업로드(오류 위치를 원본 코드 줄로 표시). 없으면 업로드 생략 |

---

## 12. DB 백업 · 복구

Supabase 무료 플랜은 내려받을 수 있는 자동 백업이 없으므로 **월 1회 + 큰 작업(스키마 변경·일괄 수정) 전**에 수동 백업한다.

```bash
npm run backup:db                  # DB(public 전체 테이블) + Storage 이미지
npm run backup:db -- --no-storage  # DB만
```

- 결과: `backups/<YYYYMMDD-HHmmss>/` — `manifest.json`(행 수·파일 수·커밋), `db/<table>.json`, `storage/<bucket>/…`, `schema.sql` 사본
- `backups/` 는 `.gitignore` — **문의자 개인정보·관리자 비밀번호 해시가 들어 있으므로 커밋·메신저 공유 금지**. 보관은 개인 클라우드 등 접근이 제한된 곳
- 모든 테이블을 한 트랜잭션(REPEATABLE READ)으로 읽어 같은 시점 기준
- DB 접속: `.env.local`의 `SUPABASE_DB_URL` 또는 `DATABASE_URL`. **pooler 주소**(`postgresql://postgres.<ref>:<비밀번호>@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres`)는 그대로, 예전 **직접 주소**(`db.<ref>.supabase.co`)는 pooler(6543)로 바꿔 접속 — `scripts/*.mjs`의 `pooler()` 공통. 비밀번호의 특수문자(`@ # % / :`)는 URL 인코딩 필요
- 접속에 실패하면 백업 폴더를 만들지 않음

복구 (`scripts/restore-db.mjs`) — **기본은 미리보기**, `--yes` 일 때만 변경:

```bash
npm run restore:db -- backups/20270102-010438                        # 전체 미리보기 (변경 없음)
npm run restore:db -- backups/20270102-010438 --tables notices --yes # 공지만 복구
npm run restore:db -- backups/20270102-010438 --storage --yes        # 이미지 포함 전체 복구
```

- 미리보기: 테이블별 "백업에만 있음(삭제된 행) · 내용 다름(수정된 행) · 현재에만 있음(백업 이후 생긴 행)"
- `--yes`: 한 트랜잭션에서 기본키 기준 upsert. 실패하면 전부 되돌림. **"현재에만 있음" 행은 지우지 않음**
- 관리자 로그인허용 0명 방지 트리거는 그대로 동작 (백업에 로그인허용 계정이 있으면 문제 없음)
- 다른 DB(예: 테스트 DB)로 복구: `RESTORE_DATABASE_URL` / `RESTORE_SUPABASE_URL` / `RESTORE_SUPABASE_SERVICE_ROLE_KEY`
- 리허설(2027-01-02): FAQ 1행 수정·1행 삭제 → 미리보기에서 감지 → `--yes`로 원상 복구 확인

## 13. 관련 문서

| 문서 | 위치 |
|------|------|
| 문서 인덱스 | [`README.md`](README.md) |
| 코딩 규칙 | [`CODING_RULES.md`](CODING_RULES.md) |
| CMS·스키마 맥락 | [`AGENT_CONTEXT.md`](AGENT_CONTEXT.md) |
| 나무말미 | `nm_dev/docs/*` |
