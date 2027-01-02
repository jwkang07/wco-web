/**
 * 관리자 계정 입력 규칙 — 브라우저·서버 공용 (나무말미 lib/admin-account.ts 와 동일)
 */

/** 영문 소문자·숫자·특수문자(!@#$%^&*) 각 1자 이상, 8~16자 */
export const ADMIN_PASSWORD_RULE = "영문 소문자, 숫자, 특수문자(!@#$%^&*) 포함 8~16자";
export const ADMIN_PASSWORD_RULE_MESSAGE =
  "비밀번호는 영문 소문자,숫자,특수문자(!@#$%^&*)포함 8~16자 이내로 입력해주세요";

export function isValidAdminPassword(password: string) {
  return /^(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])[a-z0-9!@#$%^&*]{8,16}$/.test(password);
}

/** 영문 소문자·숫자·밑줄(_) 3~30자 — DB 제약(admins_username_lowercase)과 동일 */
export function isValidAdminUsername(username: string) {
  return /^[a-z0-9_]{3,30}$/.test(username);
}

export function isValidAdminEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** 숫자 9~11자리 (하이픈 허용) */
export function isValidAdminPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return /^[0-9-]+$/.test(phone.trim()) && digits.length >= 9 && digits.length <= 11;
}
