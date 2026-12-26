# VHire
White-label recruitment technology for recruitment agencies and corporate HR teams.

## Product strategy
VHire is planned as a multi-tenant, white-label recruitment platform combining:
- Applicant tracking and recruitment CRM
- AI-assisted resume parsing, candidate matching and recruiter copilot
- Talent intelligence and recruitment analytics
- Workflow automation and integrations
- Agency and corporate client portals

## Current milestone: 0.2 — White-label workspace preview
The browser prototype now includes a **Brand & workspace** page where a user can preview an agency/company name, product display name, tagline and brand colour. The preview is saved in that browser's local storage only.

## Current prototype capabilities
- Recruitment overview and sample activity metrics
- Job requisition creation, editing and filtering
- Candidate profile creation, editing and search
- Candidate pipeline stages
- Transparent keyword-overlap matching indicators
- CSV export
- White-label brand preview
- Responsive layout for mobile and desktop

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Publish
This repository is configured for GitHub Pages. The public demo URL is:
https://sanjitmullick.github.io/VHire/

## Architecture direction for the production platform
Production VHire should use:
- Web frontend: React/TypeScript (planned migration from this static prototype)
- Authentication: managed identity provider with MFA and secure sessions
- Database: PostgreSQL with tenant_id on every tenant-owned record
- Tenant isolation: database row-level security, server-side authorization and automated cross-tenant access tests
- File storage: private object storage with short-lived signed URLs, malware scanning and retention controls
- AI services: server-side orchestration, structured outputs, evaluation and human review
- Background jobs: resume parsing, notifications, imports and report generation
- Observability: audit events, error monitoring, backups and security alerts

## Core tenant model
- Platform: VHire operator and support administrators
- Tenant: agency or corporate customer
- Workspace: business unit or recruiting team inside a tenant
- User: tenant-scoped member with role and permissions
- Client: agency customer account (where applicable)
- Job: requisition owned by a tenant/workspace
- Candidate: tenant-owned profile with source and consent metadata
- Application: candidate-to-job relationship and pipeline history
- File: private resume/document metadata and storage reference
- Activity: append-only audit event

Every query and mutation must be authorized server-side against the active tenant. Never rely on browser-side tenant IDs or localStorage for access control.

## Initial role model
- Platform administrator: platform operations, no routine access to customer candidate content
- Tenant owner: billing, branding, users and tenant configuration
- Tenant administrator: workspace configuration and permissions
- Recruiter: jobs, candidates and applications assigned to permitted workspaces
- Hiring manager: review assigned requisitions and candidates
- Client reviewer: access only to explicitly shared submissions and feedback

## AI and employment fairness safeguards
- AI provides decision support, not automated hiring decisions.
- Never auto-reject candidates based on an AI score.
- Show evidence and missing information behind every match explanation.
- Allow recruiters to correct parsed data and record overrides.
- Evaluate matching quality and adverse impact before any production use.
- Do not infer or score protected characteristics.
- Keep human review and consistent job-related criteria in every hiring workflow.

## Privacy and security requirements
- Do not upload real candidate data to this static prototype.
- Obtain and record candidate notice/consent where required.
- Provide access, correction, export and deletion workflows.
- Encrypt data in transit and at rest.
- Keep resumes in private storage; never expose public file URLs.
- Define retention periods and deletion jobs.
- Maintain audit logs for access, exports, edits and sharing.
- Separate tenant data and test isolation continuously.
- Keep secrets and API keys out of GitHub source code.

## Roadmap
1. **0.1 — Recruiter dashboard:** jobs, candidate CRM, pipeline, basic matching indicator and CSV export.
2. **0.2 — White-label workspace preview:** browser-local branding controls and product architecture blueprint.
3. **0.3 — Production foundation:** React/TypeScript app, authentication, PostgreSQL, tenant isolation, roles and audit events.
4. **0.4 — Candidate intelligence:** secure resume upload, parsing, editable extracted fields and evidence-based matching.
5. **0.5 — Agency and corporate workflows:** client portal, submissions, interview feedback and offer tracking.
6. **0.6 — Intelligence and automation:** analytics, recruiter copilot, workflow triggers and approved integrations.
7. **1.0 — Commercial readiness:** security review, privacy operations, accessibility, monitoring, backups, billing and support.

## Important prototype limitations
The current demo stores data in browser localStorage. It has no server-side authentication, database, tenant isolation, private resume storage, audit trail or production security controls. Do not upload real candidate CVs or personal data.

The matching indicator is simple keyword overlap, not a validated assessment of candidate quality. It must not be used to automatically reject, rank out or make employment decisions. Recruiters must review candidates and make all decisions.

## License
All rights reserved. This repository is currently public for the prototype. Do not add confidential source code, secrets, API keys or real candidate information.
