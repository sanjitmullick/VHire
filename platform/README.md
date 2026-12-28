# VHire production foundation (Phase 1)

This folder is the isolated production-platform foundation. The existing GitHub Pages prototype at the repository root is intentionally unchanged.

## Initial implementation slice

- Supabase Auth is the proposed identity provider.
- PostgreSQL is the system of record.
- Tenant membership is checked on the server through PostgreSQL Row Level Security (RLS).
- Audit events are append-only for authenticated tenant members.
- Candidate sharing consent is stored as a first-class, tenant-scoped record.
- No candidate CV files are stored in this initial slice.

## Apply locally in a Supabase project

1. Create a separate Supabase project for VHire development. Do not use production candidate data.
2. Review the SQL migration in `supabase/migrations/`.
3. Apply it using the Supabase CLI or SQL editor.
4. Keep the Supabase service-role key server-side only. Never put it in browser code or commit it.
5. Configure Auth redirect URLs only after the candidate/recruiter app has a trusted HTTPS origin.

The migration assumes Supabase's managed `auth.users` table and `auth.uid()` function. It is not intended for plain PostgreSQL without adapting those references.

## Security boundary

A browser-supplied tenant ID is never sufficient to grant access. Policies verify that the authenticated user has an active membership in the requested tenant. Application APIs must still validate role, object ownership, consent purpose and state transitions server-side.

## Not implemented yet

- Frontend authentication screens or a new React application
- Private CV/object storage and signed upload/download endpoints
- Tenant invitation and administration workflows
- Interview/video provider integration
- Email delivery
- Production deployment or secrets configuration

Do not upload real candidate CVs until private storage, retention/deletion workflows, malware validation and access logging are implemented and tested.
