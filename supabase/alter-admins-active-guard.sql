-- 로그인허용(is_active) 관리자가 0명이 되는 변경을 DB에서 거부.
-- 동시 요청(두 관리자가 서로 차단)도 막도록 BEFORE 트리거에서 advisory lock 으로 직렬화하고,
-- AFTER 문장 트리거에서 커밋된 최신 상태로 다시 센다 (READ COMMITTED: 문장마다 새 스냅샷).
-- 검사는 "이번 문장이 로그인허용 계정을 실제로 줄였을 때"만 — 0명인 초기 상태의 무관한 수정은 허용.

-- 아이디는 소문자만 (등록·로그인·시드 모두 소문자로 통일)
alter table public.admins drop constraint if exists admins_username_lowercase;
alter table public.admins
  add constraint admins_username_lowercase check (username = lower(username));

create or replace function public.admins_active_guard_lock()
returns trigger
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.admins.active_guard'));
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.admins_active_guard_check()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from old_rows where is_active)
     and not exists (select 1 from public.admins where is_active) then
    raise exception 'ADMINS_LAST_ACTIVE: 로그인허용 관리자가 최소 1명은 있어야 합니다.';
  end if;
  return null;
end;
$$;

drop trigger if exists admins_active_guard_lock on public.admins;
create trigger admins_active_guard_lock
  before update of is_active or delete on public.admins
  for each row execute function public.admins_active_guard_lock();

-- transition table 은 이벤트 1개·컬럼 목록 없이만 허용 → UPDATE / DELETE 를 나눠 둔다
drop trigger if exists admins_active_guard_check on public.admins;
drop trigger if exists admins_active_guard_check_update on public.admins;
create trigger admins_active_guard_check_update
  after update on public.admins
  referencing old table as old_rows
  for each statement execute function public.admins_active_guard_check();

drop trigger if exists admins_active_guard_check_delete on public.admins;
create trigger admins_active_guard_check_delete
  after delete on public.admins
  referencing old table as old_rows
  for each statement execute function public.admins_active_guard_check();
