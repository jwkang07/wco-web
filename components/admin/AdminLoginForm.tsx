"use client";

import { useActionState } from "react";
import { AdminFormFeedback } from "@/components/admin/AdminFormFeedback";
import { adminLoginAction, type AdminLoginState } from "@/app/admin/actions";
import type { AdminFeedback } from "@/lib/admin-ui-messages";

const initial: AdminLoginState = {};

export function AdminLoginForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState(adminLoginAction, initial);
  const feedback: AdminFeedback | null = state.error
    ? { tone: "error", message: state.error }
    : null;

  return (
    <form
      action={action}
      className="space-y-5"
      noValidate
    >
      <input type="hidden" name="next" value={nextPath} />
      <AdminFormFeedback feedback={feedback} />
      <div>
        <label className="text-sm font-semibold text-[#2b2a28]" htmlFor="username">
          아이디
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          placeholder="아이디를 입력하세요"
          required
          className="mt-1.5 w-full rounded border border-black/15 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-[#b5b1aa] focus:border-[#5a554c] focus:ring-2 focus:ring-[#5a554c]/15"
        />
      </div>
      <div>
        <label className="text-sm font-semibold text-[#2b2a28]" htmlFor="password">
          비밀번호
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="비밀번호를 입력하세요"
          required
          className="mt-1.5 w-full rounded border border-black/15 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-[#b5b1aa] focus:border-[#5a554c] focus:ring-2 focus:ring-[#5a554c]/15"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="mt-1 w-full rounded bg-[#5a554c] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4a463f] disabled:opacity-60"
      >
        {pending ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
