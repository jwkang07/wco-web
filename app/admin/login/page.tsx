import Image from "next/image";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { ADMIN_HOME_HREF } from "@/lib/admin-nav";
import { isAdminPathname } from "@/lib/admin-path";
import { getSiteUrl } from "@/lib/seo";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const nextPath =
    params.next && isAdminPathname(params.next) ? params.next : ADMIN_HOME_HREF;
  // 도메인 연결 후 NEXT_PUBLIC_SITE_URL 만 바꾸면 표시도 따라감
  const siteHost = new URL(getSiteUrl()).host;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#f7f7f6] bg-[radial-gradient(ellipse_at_top,#efe9e1_0%,transparent_60%)] px-4 py-12">
      <main className="w-full max-w-sm">
        <div className="overflow-hidden rounded border border-black/10 bg-white shadow-[0_8px_30px_rgba(90,85,76,0.08)]">
          <div className="border-b border-black/5 bg-[#faf9f7] px-8 pb-6 pt-8 text-center">
            <Image
              src="/images/logo/wco-header-logo.png"
              alt="Woori Chamber Orchestra (우리챔버오케스트라)"
              width={816}
              height={180}
              priority
              className="mx-auto h-10 w-auto"
            />
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#5a554c]/10 px-3 py-1 text-xs font-semibold text-[#5a554c]">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#5a554c]" />
              관리자 전용
            </p>
            <h1 className="mt-3 text-lg font-bold text-[#2b2a28]">WCO 관리자 로그인</h1>
            <p className="mt-1 text-sm text-[#6B6B6B]">
              홈페이지 콘텐츠를 관리하는 화면입니다.
            </p>
          </div>
          <div className="px-8 py-7">
            {params.reason === "blocked" ? (
              <p role="alert" className="mb-5 rounded border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                로그인이 차단되어 로그아웃되었습니다. 다른 관리자에게 문의해 주세요.
              </p>
            ) : null}
            <AdminLoginForm nextPath={nextPath} />
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-[#8a8780]">
          <Link href="/" className="underline-offset-2 hover:text-[#5a554c] hover:underline">
            ← 홈페이지로 이동
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          {siteHost}
        </p>
      </main>
    </div>
  );
}
