import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  adminPath,
  getAdminBasePath,
  isAdminPathname,
  toInternalAdminPath,
  toPublicAdminPath,
} from "../../lib/admin-path.ts";

const saved = {
  pub: process.env.NEXT_PUBLIC_ADMIN_BASE_PATH,
  priv: process.env.ADMIN_BASE_PATH,
};
const setBase = (v) => {
  delete process.env.ADMIN_BASE_PATH;
  if (v === undefined) delete process.env.NEXT_PUBLIC_ADMIN_BASE_PATH;
  else process.env.NEXT_PUBLIC_ADMIN_BASE_PATH = v;
};
afterEach(() => {
  for (const [k, v] of [["NEXT_PUBLIC_ADMIN_BASE_PATH", saved.pub], ["ADMIN_BASE_PATH", saved.priv]]) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

test("기본 관리자 경로는 /wco-console", () => {
  setBase(undefined);
  assert.equal(getAdminBasePath(), "/wco-console");
  assert.equal(adminPath("/notices"), "/wco-console/notices");
  assert.equal(adminPath(), "/wco-console");
});

test("공개 사이트 경로·/admin 등은 관리자 경로로 쓸 수 없다 (기본값으로 대체)", () => {
  for (const blocked of ["/admin", "/contact", "/", "/api", "  "]) {
    setBase(blocked);
    assert.equal(getAdminBasePath(), "/wco-console", blocked);
  }
});

test("공개 ↔ 내부 경로 변환", () => {
  setBase("/secret-panel/");
  assert.equal(getAdminBasePath(), "/secret-panel");
  assert.equal(toInternalAdminPath("/secret-panel"), "/admin");
  assert.equal(toInternalAdminPath("/secret-panel/admins/new"), "/admin/admins/new");
  assert.equal(toInternalAdminPath("/secret-panelx"), null, "접두어만 같은 경로는 관리자 아님");
  assert.equal(toPublicAdminPath("/admin/inquiries"), "/secret-panel/inquiries");
  assert.equal(toPublicAdminPath("/admin"), "/secret-panel");
  assert.equal(isAdminPathname("/secret-panel/audit"), true);
  assert.equal(isAdminPathname("/secret-panelx"), false);
  assert.equal(isAdminPathname("/activities/notices"), false);
});
