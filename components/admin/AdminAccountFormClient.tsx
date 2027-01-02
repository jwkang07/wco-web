"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  blockAdminAccountAction,
  checkAdminUsernameAction,
  saveAdminAccountAction,
} from "@/app/admin/(panel)/admin-account-actions";
import { AdminFormFeedback } from "@/components/admin/AdminFormFeedback";
import { AdminPageHeader } from "@/components/admin/AdminUi";
import {
  ADMIN_PASSWORD_RULE,
  ADMIN_PASSWORD_RULE_MESSAGE,
  isValidAdminEmail,
  isValidAdminPassword,
  isValidAdminPhone,
} from "@/lib/admin-account-rules";
import { failAdminField } from "@/lib/admin-form-focus";
import type { AdminFeedback } from "@/lib/admin-ui-messages";

export type AdminAccountFormInitial = {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  isActive: boolean;
};

const inputClass = "w-full max-w-md rounded border border-black/20 px-3 py-2 text-sm outline-none focus:border-[#5a554c]";
const readOnlyClass = "bg-black/[0.04] text-[#6B6B6B]";
const secondaryButtonClass =
  "rounded border border-black/20 bg-white px-5 py-2 text-sm font-medium transition hover:bg-black/[0.04]";

/** 관리자 등록·수정 — 나무말미 AdminAccountFormClient 와 동일 구성 */
export function AdminAccountFormClient({
  mode,
  initial,
  listHref,
  isSelf = false,
}: {
  mode: "create" | "edit";
  initial?: AdminAccountFormInitial;
  listHref: string;
  /** 본인 계정이면 로그인차단·삭제 불가 */
  isSelf?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [usernameChecked, setUsernameChecked] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);

  /** 아이디는 입력 단계부터 영문 소문자·숫자·_ 만 (대문자는 소문자로 바꾸고 그 외 문자는 버림) */
  function handleUsernameChange(value: string) {
    setUsername(value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
    setUsernameChecked(false);
    setUsernameAvailable(false);
  }

  function handleCheckUsername() {
    setFeedback(null);
    startTransition(async () => {
      const res = await checkAdminUsernameAction(username);
      setUsernameChecked(true);
      setUsernameAvailable(res.ok);
      if (res.ok) {
        setFeedback({ tone: "success", message: "사용 가능한 아이디입니다." });
      } else {
        failAdminField(setFeedback, res.fieldId ?? "admin-username", res.error);
      }
    });
  }

  function validatePasswordPair(requirePassword: boolean): boolean {
    if (password || passwordConfirm || requirePassword) {
      if (!isValidAdminPassword(password)) {
        return failAdminField(setFeedback, "admin-password", ADMIN_PASSWORD_RULE_MESSAGE);
      }
      if (password !== passwordConfirm) {
        return failAdminField(setFeedback, "admin-password-confirm", "비밀번호가 일치하지 않습니다.");
      }
    }
    return true;
  }

  function validate(): boolean {
    if (mode === "create") {
      if (!name.trim()) return failAdminField(setFeedback, "admin-name", "이름을 입력해주세요.");
      if (!username.trim()) {
        return failAdminField(setFeedback, "admin-username", "아이디를 입력해주세요.");
      }
      if (!usernameChecked || !usernameAvailable) {
        return failAdminField(setFeedback, "admin-username-check", "아이디 중복체크를 진행해주세요.");
      }
      if (!validatePasswordPair(true)) return false;
    } else if (!validatePasswordPair(false)) {
      return false;
    }
    if (!email.trim()) return failAdminField(setFeedback, "admin-email", "이메일을 입력해주세요.");
    if (!isValidAdminEmail(email)) {
      return failAdminField(setFeedback, "admin-email", "이메일 형식이 올바르지 않습니다.");
    }
    if (!phone.trim()) {
      return failAdminField(setFeedback, "admin-phone", "휴대전화번호를 입력해주세요.");
    }
    if (!isValidAdminPhone(phone)) {
      return failAdminField(setFeedback, "admin-phone", "휴대전화번호 형식이 올바르지 않습니다.");
    }
    return true;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!validate()) return;
    const confirmMsg =
      mode === "edit" ? "관리자 정보를 수정하시겠습니까?" : "관리자를 등록하시겠습니까?";
    if (!window.confirm(confirmMsg)) return;
    startTransition(async () => {
      const res = await saveAdminAccountAction({
        id: initial?.id,
        name,
        username,
        password,
        passwordConfirm,
        email,
        phone,
        // 수정은 사용자가 로그인 여부를 바꾼 경우에만 전송 (그사이 바뀐 차단 상태를 덮어쓰지 않게)
        isActive:
          mode === "edit" ? (isActive !== initial?.isActive ? isActive : undefined) : true,
      });
      if (!res.ok) {
        failAdminField(setFeedback, res.fieldId ?? "admin-name", res.error);
        return;
      }
      router.push(listHref);
      router.refresh();
    });
  }

  /** 삭제 = 로그인 차단 (물리 삭제 없음, 나무말미와 동일) */
  function handleDelete() {
    if (!initial) return;
    if (
      !window.confirm(
        "해당 관리자의 로그인을 차단하시겠습니까?\n(계정은 유지되며, 로그인만 불가합니다.)",
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await blockAdminAccountAction(initial.id);
      if (!res.ok) {
        setFeedback({ tone: "error", message: res.error });
        return;
      }
      router.push(listHref);
      router.refresh();
    });
  }

  return (
    <div>
      <AdminPageHeader title="관리자 관리" />

      <AdminFormFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="overflow-hidden rounded-xl border border-black/10 bg-white"
      >
        <div className="divide-y divide-black/10">
          <FormRow>
            <Field label="이름" required={mode === "create"}>
              <input
                id="admin-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                readOnly={mode === "edit"}
                maxLength={40}
                className={`${inputClass} ${mode === "edit" ? readOnlyClass : ""}`}
              />
              {mode === "edit" ? (
                <p className="mt-1 text-xs text-[#6B6B6B]">수정 화면에서는 이름을 변경할 수 없습니다.</p>
              ) : null}
            </Field>
          </FormRow>

          <FormRow>
            <Field
              label="아이디"
              required={mode === "create"}
              hint={mode === "create" ? "영문 대문자는 소문자로 입력됩니다." : undefined}
            >
              {mode === "create" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    id="admin-username"
                    type="text"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={30}
                    pattern="[a-z0-9_]{3,30}"
                    className={inputClass}
                    placeholder="영문 소문자·숫자·_ 3~30자"
                  />
                  <button
                    id="admin-username-check"
                    type="button"
                    onClick={handleCheckUsername}
                    disabled={pending}
                    className={`shrink-0 ${secondaryButtonClass} px-4`}
                  >
                    중복확인
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  value={username}
                  readOnly
                  className={`${inputClass} ${readOnlyClass}`}
                />
              )}
              {mode === "create" && usernameChecked ? (
                <p className={`mt-1 text-xs ${usernameAvailable ? "text-[#5a554c]" : "text-red-600"}`}>
                  {usernameAvailable ? "사용 가능한 아이디입니다." : "사용할 수 없는 아이디입니다."}
                </p>
              ) : null}
              {mode === "edit" ? (
                <p className="mt-1 text-xs text-[#6B6B6B]">아이디는 수정할 수 없습니다.</p>
              ) : null}
            </Field>
          </FormRow>

          <FormRow>
            <Field
              label="비밀번호"
              required={mode === "create"}
              hint={
                mode === "edit"
                  ? "변경 시에만 입력하세요. 비워두면 기존 비밀번호를 유지합니다."
                  : ADMIN_PASSWORD_RULE
              }
            >
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                maxLength={16}
                className={inputClass}
              />
            </Field>
          </FormRow>

          <FormRow>
            <Field label="비밀번호확인" required={mode === "create"}>
              <input
                id="admin-password-confirm"
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                maxLength={16}
                className={inputClass}
              />
            </Field>
          </FormRow>

          <FormRow>
            <Field label="이메일" required>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={80}
                className={inputClass}
              />
            </Field>
          </FormRow>

          <FormRow>
            <Field label="휴대전화번호" required hint="예: 010-1234-5678">
              <input
                id="admin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={15}
                className={inputClass}
              />
            </Field>
          </FormRow>

          {mode === "edit" ? (
            <FormRow>
              <fieldset id="admin-login-status">
                <legend className="text-sm font-medium">
                  로그인여부{" "}
                  <span className="text-red-600" aria-hidden>
                    *
                  </span>
                </legend>
                <div className="mt-2 flex flex-wrap gap-4">
                  <Radio
                    value="enabled"
                    checked={isActive}
                    onChange={() => setIsActive(true)}
                    label="로그인허용"
                  />
                  <Radio
                    value="disabled"
                    checked={!isActive}
                    onChange={() => setIsActive(false)}
                    label="로그인차단"
                    disabled={isSelf}
                  />
                </div>
                {isSelf ? (
                  <p className="mt-1 text-xs text-[#6B6B6B]">본인 계정은 로그인차단·삭제할 수 없습니다.</p>
                ) : null}
              </fieldset>
            </FormRow>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 border-t border-black/10 px-4 py-5 sm:gap-5">
          <Link href={listHref} className={secondaryButtonClass}>
            목록
          </Link>
          {mode === "edit" && !isSelf ? (
            <button type="button" onClick={handleDelete} disabled={pending} className={secondaryButtonClass}>
              삭제
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-[#5a554c] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#433f38] disabled:opacity-60"
          >
            {mode === "edit" ? "수정" : "등록"}
          </button>
        </div>
      </form>
    </div>
  );
}

function FormRow({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-4 sm:px-6">{children}</div>;
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full">
      <p className="mb-2 text-sm font-medium">
        {label}
        {required ? (
          <>
            {" "}
            <span className="text-red-600" aria-hidden>
              *
            </span>
            <span className="sr-only">(필수)</span>
          </>
        ) : null}
      </p>
      {children}
      {hint ? <p className="mt-1 text-xs text-[#6B6B6B]">{hint}</p> : null}
    </div>
  );
}

function Radio({
  value,
  checked,
  onChange,
  label,
  disabled,
}: {
  value: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input
        type="radio"
        name="admin-login-status"
        value={value}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="accent-[#5a554c]"
      />
      {label}
    </label>
  );
}
