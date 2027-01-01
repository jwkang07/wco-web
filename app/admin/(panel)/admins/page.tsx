import { adminPath } from "@/lib/admin-path";
import {
  AdminAccountListClient,
  type AdminAccountListItem,
} from "@/components/admin/AdminAccountListClient";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/admin-session";

export default async function AdminAccountsPage() {
  // 개인정보·계정 조회 직전 세션 재확인 (레이아웃 재사용 시에도 차단)
  await requireAdminSession();
  let items: AdminAccountListItem[] = [];
  let loadError: string | undefined;
  try {
    const sb = createServiceClient();
    const { data, error } = await sb
      .from("admins")
      .select("id, username, display_name, email, phone, is_active, created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (error) loadError = error.message;
    items = (data ?? []).map((row) => ({
      id: String(row.id),
      href: adminPath(`/admins/${row.id}`),
      name: String(row.display_name || "-"),
      username: String(row.username),
      email: String(row.email ?? ""),
      phone: String(row.phone ?? ""),
      isActive: Boolean(row.is_active),
    }));
  } catch (e) {
    loadError = e instanceof Error ? e.message : "unknown";
  }

  return (
    <AdminAccountListClient
      items={items}
      loadError={loadError}
      registerHref={adminPath("/admins/new")}
    />
  );
}
