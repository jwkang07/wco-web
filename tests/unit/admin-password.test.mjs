import { test } from "node:test";
import assert from "node:assert/strict";
import { hashAdminPassword, verifyAdminPasswordHash } from "../../lib/admin-password.ts";

test("해시는 scrypt 형식이고 원문을 포함하지 않는다 (시드 스크립트와 같은 형식)", async () => {
  const h = await hashAdminPassword("abc123!@");
  assert.match(h, /^scrypt\$16384\$8\$1\$[^$]+\$[^$]+$/);
  assert.ok(!h.includes("abc123!@"));
});

test("같은 비밀번호도 해시가 매번 다르다 (salt)", async () => {
  assert.notEqual(await hashAdminPassword("abc123!@"), await hashAdminPassword("abc123!@"));
});

test("맞는 비밀번호만 통과", async () => {
  const h = await hashAdminPassword("abc123!@");
  assert.equal(await verifyAdminPasswordHash("abc123!@", h), true);
  assert.equal(await verifyAdminPasswordHash("abc123!#", h), false);
  assert.equal(await verifyAdminPasswordHash("", h), false);
});

test("형식이 깨진 해시는 예외 없이 거부", async () => {
  for (const bad of ["", "plain", "bcrypt$1$2$3$4$5", "scrypt$16384$8$1$only5parts"]) {
    assert.equal(await verifyAdminPasswordHash("abc123!@", bad), false, bad);
  }
});

test("로그인 응답 시간 맞추기용 더미 해시는 어떤 비밀번호와도 일치하지 않는다", async () => {
  const DUMMY =
    "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
  for (const pw of ["admin123!", "abc123!@", ""]) {
    assert.equal(await verifyAdminPasswordHash(pw, DUMMY), false);
  }
});
