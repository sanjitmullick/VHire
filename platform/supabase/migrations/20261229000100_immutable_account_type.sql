-- Prevent signed-in users from changing their account type after onboarding.
-- Trusted server-side maintenance using postgres/service_role may still correct a profile.
create or replace function public.prevent_user_profile_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.account_type is distinct from old.account_type
     and current_user not in ('postgres', 'service_role') then
    raise exception 'Account type is fixed after signup. Contact support for an approved correction.';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_user_profile_role_change() from public, anon, authenticated;

drop trigger if exists user_profiles_account_type_immutable on public.user_profiles;
create trigger user_profiles_account_type_immutable
before update of account_type on public.user_profiles
for each row
execute function public.prevent_user_profile_role_change();
