/** 작업 이력 표시용 라벨 — 기록 키(writeAuditLog 호출부의 action·entityType)와 맞춘다 (나무말미와 동일 구조) */

const ACTION_LABELS: Record<string, string> = {
  create: "등록",
  update: "수정",
  delete: "삭제",
  status: "상태변경",
  login: "로그인",
  logout: "로그아웃",
};

/** 메뉴명은 관리자 내비(lib/admin-nav.ts) 라벨과 같게 */
const ENTITY_LABELS: Record<string, string> = {
  session: "로그인",
  admins: "관리자 관리",
  page_heroes: "상단비주얼",
  histories: "히스토리",
  performances: "공연 활동",
  press_articles: "보도자료",
  notices: "공지사항",
  musicians: "우리단원",
  inquiries: "공연문의",
  faqs: "FAQ",
};

export function auditActionLabel(action: string) {
  return ACTION_LABELS[action] ?? action;
}

export function auditEntityLabel(entityType: string) {
  return ENTITY_LABELS[entityType] ?? entityType;
}

export type AuditRange = "7d" | "30d" | "all";

export const AUDIT_RANGE_OPTIONS: { value: AuditRange; label: string }[] = [
  { value: "7d", label: "최근 7일" },
  { value: "30d", label: "최근 30일" },
  { value: "all", label: "전체" },
];

export const AUDIT_RANGE_DAYS: Record<AuditRange, number | null> = {
  "7d": 7,
  "30d": 30,
  all: null,
};

export type AuditLogItem = {
  id: string;
  createdAt: string;
  adminUsername: string;
  action: string;
  entityType: string;
  summary: string;
};
