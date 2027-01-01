import { notFound } from "next/navigation";
import { AdminAccountFormClient } from "@/components/admin/AdminAccountFormClient";
import type { AdminAccountRow } from "@/lib/admin-accounts";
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

  const session = await requireAdminSession();
  const sb = createServiceClient();
  const { data } = await sb.from("admins").select("*").eq("id", id).maybeSingle();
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
