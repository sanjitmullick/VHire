# VHire production platform

The platform is being built separately from the existing root-level static recruiter prototype.

## Run locally

Requirements: Node.js 22+ and npm.

```bash
cd platform
npm install
cp .env.example .env
```

Set the Supabase project URL and public anon/publishable key in `.env`, then:

```bash
npm run dev
```

For a production build:

```bash
npm run typecheck
npm run build
```

Never place a Supabase service-role key in `VITE_*` variables or browser code.

## Database

Apply the SQL migration in `supabase/migrations/` to a dedicated development Supabase project after reviewing it. The migration assumes Supabase Auth and its `auth.users` / `auth.uid()` objects.

## Current scope

This is an initial authentication and secure tenant data foundation, not a completed ATS. Workspace provisioning requires a trusted server-side endpoint and is intentionally not exposed as a client-side operation.

See [implementation status](IMPLEMENTATION_STATUS.md) for remaining work and deployment limitations.
