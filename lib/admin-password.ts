/**
 * 관리자 비밀번호 해시 — Node 내장 scrypt (추가 의존성 없음).
 * 저장 형식: scrypt$N$r$p$<salt b64>$<hash b64>
 * scripts/seed-admin-account.mjs 도 같은 형식으로 만든다.
 */
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 64;

function derive(password: string, salt: Buffer, n: number, r: number, p: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LEN, { N: n, r, p }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashAdminPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyAdminPasswordHash(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  try {
    const expected = Buffer.from(hashB64, "base64");
    const key = await derive(password, Buffer.from(saltB64, "base64"), Number(n), Number(r), Number(p));
    return key.length === expected.length && timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

/** 영문 소문자·숫자·특수문자(!@#$%^&*) 각 1자 이상, 8~16자 (나무말미와 동일) */
export const ADMIN_PASSWORD_RULE = "영문 소문자, 숫자, 특수문자(!@#$%^&*) 포함 8~16자";

export function isValidAdminPassword(password: string) {
  return (
    /^[a-z0-9!@#$%^&*]{8,16}$/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[!@#$%^&*]/.test(password)
  );
}

/** 영문 소문자·숫자·_ 3~30자 */
export function isValidAdminUsername(username: string) {
  return /^[a-z0-9_]{3,30}$/.test(username);
}
