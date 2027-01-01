import { formatSeoulDate } from "@/lib/format-seoul-date";
import { adminPath } from "@/lib/admin-path";
import {
  AdminBoardListClient,
  type AdminBoardColumnDef,
  type AdminBoardRow,
} from "@/components/admin/AdminBoardListClient";
import { createServiceClient } from "@/lib/supabase/admin";

const COLUMNS: AdminBoardColumnDef[] = [
  { key: "name", header: "이름(아이디)", link: true },
  { key: "email", header: "이메일" },
  { key: "phone", header: "휴대전화번호", width: "9rem", align: "center" },
  { key: "status", header: "로그인", width: "6rem", align: "center" },
  { key: "created", header: "등록일", width: "7rem", align: "center" },
];

export default async function AdminAccountsPage() {
  let items: AdminBoardRow[] = [];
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
      searchText: `${row.display_name ?? ""} ${row.username ?? ""} ${row.email ?? ""}`,
      cells: {
        name: `${row.display_name || "-"}(${row.username})`,
        email: String(row.email || "-"),
        phone: String(row.phone || "-"),
        status: row.is_active ? "허용" : "차단",
        created: formatSeoulDate(row.created_at as string | null),
      },
    }));
  } catch (e) {
    loadError = e instanceof Error ? e.message : "unknown";
  }

  return (
    <AdminBoardListClient
      title="관리자 관리"
      description="관리자 화면에 로그인할 수 있는 계정입니다. 로그인차단 시 즉시 로그아웃됩니다."
      noun="관리자"
      items={items}
      loadError={loadError}
      registerHref={adminPath("/admins/new")}
      searchPlaceholder="이름·아이디·이메일"
      showPublishedFilter={false}
      columns={COLUMNS}
    />
  );
}
