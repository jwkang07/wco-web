import {
  deleteAdminAccountAction,
  saveAdminAccountAction,
} from "@/app/admin/(panel)/admin-account-actions";
import { AdminActionForm } from "@/components/admin/AdminActionForm";
import { AdminDeleteButton } from "@/components/admin/AdminDeleteButton";
import {
  AdminFormActions,
  AdminFormCard,
  AdminFormFields,
  AdminFormRow,
  AdminPageHeader,
  adminCheckClassName,
  fieldClassName,
  labelClassName,
} from "@/components/admin/AdminUi";
import type { AdminAccountRow } from "@/lib/admin-accounts";
import { ADMIN_LIMITS } from "@/lib/admin-field-limits";
import { ADMIN_PASSWORD_RULE } from "@/lib/admin-password";
import { adminPath } from "@/lib/admin-path";
import { requireAdminSession } from "@/lib/admin-session";
import { createServiceClient } from "@/lib/supabase/admin";

const hintClassName = "mt-1.5 block text-xs font-normal text-[#6B6B6B]";

export default async function AdminAccountEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const isNew = id === "new";
  const session = await requireAdminSession();
  let row: AdminAccountRow | null = null;
  if (!isNew) {
    const sb = createServiceClient();
    const { data } = await sb.from("admins").select("*").eq("id", id).maybeSingle();
    row = data as AdminAccountRow | null;
  }
  const isSelf = row?.username === session.username;
  const L = ADMIN_LIMITS.adminAccount;

  return (
    <div>
      <AdminPageHeader title={isNew ? "관리자 등록" : "관리자 수정"} />
      <AdminFormCard>
        <AdminActionForm
          action={saveAdminAccountAction}
          confirmNoun="관리자"
          confirmMode={isNew ? "create" : "edit"}
          fields={[
            { name: "display_name", fieldId: "field-name", label: "이름", required: true, maxLength: L.name },
            ...(isNew
              ? [
                  { name: "username", fieldId: "field-username", label: "아이디", required: true, maxLength: 30 },
                  { name: "password", fieldId: "field-password", label: "비밀번호", required: true, maxLength: 16 },
                  { name: "password_confirm", fieldId: "field-password-confirm", label: "비밀번호확인", required: true, maxLength: 16 },
                ]
              : []),
          ]}
        >
          {!isNew ? <input type="hidden" name="id" value={id} /> : null}
          <AdminFormFields>
            <AdminFormRow>
              <label className={labelClassName()} id="field-name">
                이름 <span className="text-red-600" aria-hidden>*</span>
                <input
                  name="display_name"
                  data-admin-focus
                  maxLength={L.name}
                  defaultValue={row?.display_name ?? ""}
                  className={fieldClassName()}
                />
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <label className={labelClassName()} id="field-username">
                아이디 {isNew ? <span className="text-red-600" aria-hidden>*</span> : null}
                <input
                  name="username"
                  data-admin-focus
                  maxLength={30}
                  autoComplete="off"
                  readOnly={!isNew}
                  placeholder="영문 소문자·숫자·_ 3~30자"
                  defaultValue={row?.username ?? ""}
                  className={`${fieldClassName()} ${!isNew ? "bg-black/[0.03] text-[#6B6B6B]" : ""}`}
                />
                {!isNew ? <span className={hintClassName}>아이디는 변경할 수 없습니다.</span> : null}
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <label className={labelClassName()} id="field-password">
                비밀번호 {isNew ? <span className="text-red-600" aria-hidden>*</span> : null}
                <input
                  name="password"
                  type="password"
                  data-admin-focus
                  maxLength={16}
                  autoComplete="new-password"
                  className={fieldClassName()}
                />
                <span className={hintClassName}>
                  {isNew ? ADMIN_PASSWORD_RULE : `변경할 때만 입력 (${ADMIN_PASSWORD_RULE})`}
                </span>
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <label className={labelClassName()} id="field-password-confirm">
                비밀번호확인 {isNew ? <span className="text-red-600" aria-hidden>*</span> : null}
                <input
                  name="password_confirm"
                  type="password"
                  data-admin-focus
                  maxLength={16}
                  autoComplete="new-password"
                  className={fieldClassName()}
                />
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <label className={labelClassName()} id="field-email">
                이메일
                <input
                  name="email"
                  type="email"
                  data-admin-focus
                  maxLength={L.email}
                  defaultValue={row?.email ?? ""}
                  className={fieldClassName()}
                />
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <label className={labelClassName()} id="field-phone">
                휴대전화번호
                <input
                  name="phone"
                  data-admin-focus
                  maxLength={L.phone}
                  placeholder="예: 010-1234-5678"
                  defaultValue={row?.phone ?? ""}
                  className={fieldClassName()}
                />
              </label>
            </AdminFormRow>
            <AdminFormRow>
              <fieldset id="field-status">
                <legend className={labelClassName()}>로그인</legend>
                <div className="mt-2 flex flex-wrap gap-6">
                  <label className={adminCheckClassName()}>
                    <input
                      type="radio"
                      name="is_active"
                      value="true"
                      defaultChecked={row ? row.is_active : true}
                    />
                    로그인허용
                  </label>
                  <label className={adminCheckClassName()}>
                    <input
                      type="radio"
                      name="is_active"
                      value="false"
                      defaultChecked={row ? !row.is_active : false}
                      disabled={isSelf}
                    />
                    로그인차단
                  </label>
                </div>
                {isSelf ? (
                  <p className="mt-1.5 text-xs text-[#6B6B6B]">본인 계정은 차단·삭제할 수 없습니다.</p>
                ) : null}
              </fieldset>
            </AdminFormRow>
          </AdminFormFields>
          <AdminFormActions
            cancelHref={adminPath("/admins")}
            submitLabel={isNew ? "등록" : "수정"}
            deleteAction={
              !isNew && !isSelf ? (
                <AdminDeleteButton action={deleteAdminAccountAction} id={id} noun="관리자" />
              ) : null
            }
          />
        </AdminActionForm>
      </AdminFormCard>
    </div>
  );
}
