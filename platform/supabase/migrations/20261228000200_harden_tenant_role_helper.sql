-- VHire security hardening: restrict the tenant-role helper to signed-in users.
-- Authenticated execution is required because the RLS policies call this helper.
REVOKE ALL ON FUNCTION public.vhire_has_tenant_role(uuid, text[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.vhire_has_tenant_role(uuid, text[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.vhire_has_tenant_role(uuid, text[]) TO authenticated;
