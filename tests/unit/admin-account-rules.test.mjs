import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidAdminEmail,
  isValidAdminPassword,
  isValidAdminPhone,
  isValidAdminUsername,
} from "../../lib/admin-account-rules.ts";

test("아이디: 영문 소문자·숫자·_ 3~30자만", () => {
  assert.equal(isValidAdminUsername("admin_2"), true);
  assert.equal(isValidAdminUsername("abc"), true);
  assert.equal(isValidAdminUsername("a".repeat(30)), true);
  assert.equal(isValidAdminUsername("ab"), false);
  assert.equal(isValidAdminUsername("a".repeat(31)), false);
  assert.equal(isValidAdminUsername("Admin"), false, "대문자는 DB 제약과 같이 거부");
  assert.equal(isValidAdminUsername("new-admin"), false);
  assert.equal(isValidAdminUsername("한글아이디"), false);
  assert.equal(isValidAdminUsername("ad min"), false);
});

test("비밀번호: 영문 소문자·숫자·특수문자 각 1자 이상, 8~16자", () => {
  assert.equal(isValidAdminPassword("abc123!@"), true);
  assert.equal(isValidAdminPassword("admin123!"), true);
  assert.equal(isValidAdminPassword("ABC123!@"), false, "대문자 불가");
  assert.equal(isValidAdminPassword("abc12!"), false, "8자 미만");
  assert.equal(isValidAdminPassword("abcdefgh1!abcdefg"), false, "16자 초과");
  assert.equal(isValidAdminPassword("abcdefgh"), false, "숫자·특수문자 없음");
  assert.equal(isValidAdminPassword("abcd1234"), false, "특수문자 없음");
  assert.equal(isValidAdminPassword("abcd!@#$"), false, "숫자 없음");
  assert.equal(isValidAdminPassword("1234!@#$"), false, "영문 없음");
  assert.equal(isValidAdminPassword("abc123!?"), false, "허용 외 특수문자(?)");
});

test("이메일 형식", () => {
  assert.equal(isValidAdminEmail("qa@example.com"), true);
  assert.equal(isValidAdminEmail(" qa@example.com "), true);
  assert.equal(isValidAdminEmail("qa@example"), false);
  assert.equal(isValidAdminEmail("qa example.com"), false);
});

test("휴대전화: 숫자와 - 만, 숫자 9~11자리", () => {
  assert.equal(isValidAdminPhone("010-1234-5678"), true);
  assert.equal(isValidAdminPhone("01012345678"), true);
  assert.equal(isValidAdminPhone("02-123-4567"), true);
  assert.equal(isValidAdminPhone("1234"), false);
  assert.equal(isValidAdminPhone("010-1234-56789"), false);
  assert.equal(isValidAdminPhone("010 1234 5678"), false);
  assert.equal(isValidAdminPhone("+82-10-1234-5678"), false);
});
