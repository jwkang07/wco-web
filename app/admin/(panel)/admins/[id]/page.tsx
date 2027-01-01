import { notFound } from "next/navigation";
import { AdminAccountFormClient } from "@/components/admin/AdminAccountFormClient";
import { ADMIN_DB_UNAVAILABLE_MESSAGE, type AdminAccountRow } from "@/lib/admin-accounts";
import { adminPath } from "@/lib/admin-path";
import { requireAdminSession } from "@/lib/admin-session";
import { createServiceClient } from "@/lib/supabase/admin";

export default async function AdminAccountEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listHref = adminPath("/admins");
  if (id === "new") {
    return <AdminAccountFormClient mode="create" listHref={listHref} />;
  }

  // 형식이 잘못된 주소는 DB 조회 전에 404 (uuid 변환 오류를 장애로 오판하지 않음)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();

  const session = await requireAdminSession();
  const sb = createServiceClient();
  const { data, error } = await sb.from("admins").select("*").eq("id", id).maybeSingle();
  // 조회 실패를 "계정 없음(404)"으로 오판하지 않음
  if (error) throw new Error(ADMIN_DB_UNAVAILABLE_MESSAGE);
  const row = data as AdminAccountRow | null;
  if (!row) notFound();

  return (
    <AdminAccountFormClient
      mode="edit"
      listHref={listHref}
      isSelf={row.username === session.username}
      initial={{
        id: row.id,
        name: row.display_name,
        username: row.username,
        email: row.email,
        phone: row.phone,
        isActive: row.is_active,
      }}
    />
  );
}
