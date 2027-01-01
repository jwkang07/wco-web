-- 로그인허용(is_active) 관리자가 0명이 되는 변경을 DB에서 거부.
-- 동시 요청(두 관리자가 서로 차단)도 막도록 BEFORE 트리거에서 advisory lock 으로 직렬화하고,
-- AFTER 문장 트리거에서 커밋된 최신 상태로 다시 센다 (READ COMMITTED: 문장마다 새 스냅샷).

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
  if not exists (select 1 from public.admins where is_active) then
    raise exception 'ADMINS_LAST_ACTIVE: 로그인허용 관리자가 최소 1명은 있어야 합니다.';
  end if;
  return null;
end;
$$;

drop trigger if exists admins_active_guard_lock on public.admins;
create trigger admins_active_guard_lock
  before update of is_active or delete on public.admins
  for each row execute function public.admins_active_guard_lock();

drop trigger if exists admins_active_guard_check on public.admins;
create trigger admins_active_guard_check
  after update of is_active or delete on public.admins
  for each statement execute function public.admins_active_guard_check();
