-- Consolidate candidate consent read access into one policy and cache auth.uid() per statement.
drop policy if exists candidate_consents_select_self on public.candidate_consents;
drop policy if exists candidate_consents_select on public.candidate_consents;
create policy candidate_consents_select on public.candidate_consents
  for select to authenticated
  using (
    candidate_user_id = (select auth.uid())
    or public.vhire_has_tenant_role(tenant_id, array['owner', 'admin'])
  );
