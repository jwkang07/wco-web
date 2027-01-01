import { InquiryListClient } from "@/components/admin/InquiryListClient";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/admin-session";

export default async function AdminInquiriesPage() {
  // 개인정보·계정 조회 직전 세션 재확인 (레이아웃 재사용 시에도 차단)
  await requireAdminSession();
  let rows: Array<{
    id: string;
    created_at: string;
    name: string;
    organization: string | null;
    email: string;
    phone: string | null;
    status: string;
  }> = [];
  let loadError: string | undefined;
  try {
    const sb = createServiceClient();
    const { data, error } = await sb
      .from("inquiries")
      .select("id, created_at, name, organization, email, phone, status")
      .order("created_at", { ascending: false });
    if (error) loadError = error.message;
    rows = data ?? [];
  } catch (e) {
    loadError = e instanceof Error ? e.message : "unknown";
  }

  return <InquiryListClient items={rows} loadError={loadError} />;
}
