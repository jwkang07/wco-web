-- 관리자 관리(나무말미 관리자관리와 동일 항목) — 이메일·휴대전화 추가
alter table public.admins add column if not exists email text not null default '';
alter table public.admins add column if not exists phone text not null default '';

-- admins 는 service_role(서버)만 접근. anon 정책 없음.
alter table public.admins enable row level security;
