import { AuditListClient } from "@/components/admin/AuditListClient";
import { requireAdminSession } from "@/lib/admin-session";

export default async function AdminAuditPage() {
  // 목록은 listAuditLogsAction(세션 재확인)으로 기간·검색·페이지 단위 조회
  await requireAdminSession();
  return <AuditListClient />;
}
