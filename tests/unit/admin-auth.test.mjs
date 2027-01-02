import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  adminInternalRewriteToken,
  createAdminSessionToken,
  readAdminSession,
  verifyAdminUsername,
} from "../../lib/admin-auth.ts";

const KEYS = ["ADMIN_USERNAME", "ADMIN_PASSWORD", "ADMIN_SESSION_SECRET"];
let saved;
beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
  process.env.ADMIN_SESSION_SECRET = "unit-test-secret-0123456789abcdef";
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

test("세션 토큰: 발급한 토큰은 읽히고 아이디는 소문자", async () => {
  const token = await createAdminSessionToken("QA_User");
  assert.deepEqual(await readAdminSession(token), { username: "qa_user" });
});

test("세션 토큰: 서명·내용 위조는 거부", async () => {
  const token = await createAdminSessionToken("admin");
  const [v, exp, user, sig] = token.split(".");
  const flip = (s) => (s[0] === "A" ? "B" : "A") + s.slice(1);
  assert.equal(await readAdminSession(`${v}.${exp}.${user}.${flip(sig)}`), null, "서명 변조");
  const other = Buffer.from("intruder").toString("base64url");
  assert.equal(await readAdminSession(`${v}.${exp}.${other}.${sig}`), null, "아이디 바꿔치기");
  assert.equal(await readAdminSession(`${v}.${Number(exp) + 1e9}.${user}.${sig}`), null, "만료 연장");
  assert.equal(await readAdminSession("garbage"), null);
  assert.equal(await readAdminSession(""), null);
  assert.equal(await readAdminSession(undefined), null);
});

test("세션 토큰: 다른 비밀키로 만든 토큰은 거부", async () => {
  const token = await createAdminSessionToken("admin");
  process.env.ADMIN_SESSION_SECRET = "another-secret-key-fedcba9876543210";
  assert.equal(await readAdminSession(token), null);
});

test("세션 토큰: 만료된 토큰은 거부", async (t) => {
  const realNow = Date.now;
  const token = await createAdminSessionToken("admin");
  t.after(() => {
    Date.now = realNow;
  });
  Date.now = () => realNow() + 13 * 60 * 60 * 1000;
  assert.equal(await readAdminSession(token), null);
});

test("환경변수 아이디: ADMIN_USERNAME 미설정이면 admin 만 허용 (Codex 보류 항목)", () => {
  assert.equal(verifyAdminUsername("admin"), true);
  assert.equal(verifyAdminUsername(" ADMIN "), true, "대소문자·공백 무시");
  assert.equal(verifyAdminUsername("someone-else"), false);
  assert.equal(verifyAdminUsername(""), false);
  assert.equal(verifyAdminUsername("   "), false);
});

test("환경변수 아이디: ADMIN_USERNAME 설정 시 그 아이디만 허용", () => {
  process.env.ADMIN_USERNAME = "Manager";
  assert.equal(verifyAdminUsername("manager"), true);
  assert.equal(verifyAdminUsername("admin"), false);
});

test("proxy 내부 표식: 비밀키가 없으면 빈 값(항상 불일치), 비밀키마다 다른 값", async () => {
  const a = await adminInternalRewriteToken();
  assert.ok(a.length > 20);
  assert.notEqual(a, "1");
  process.env.ADMIN_SESSION_SECRET = "another-secret-key-fedcba9876543210";
  assert.notEqual(await adminInternalRewriteToken(), a);
  delete process.env.ADMIN_SESSION_SECRET;
  assert.equal(await adminInternalRewriteToken(), "");
});
