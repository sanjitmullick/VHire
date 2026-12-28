-- Candidate consent visibility: candidates can inspect only their own consent records.
grant select on public.candidate_consents to authenticated;
drop policy if exists candidate_consents_select_self on public.candidate_consents;
create policy candidate_consents_select_self on public.candidate_consents
 for select to authenticated using(candidate_user_id=(select auth.uid()));
-- Recruiters may not directly read CV object storage. All client sharing must be consent checked by a trusted API.
