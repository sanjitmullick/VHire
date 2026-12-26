# VHire Product Blueprint
Version: 1.0
Status: Product direction approved

## Positioning
VHire is a white-label recruitment operating system for recruitment agencies and corporate HR teams. It combines ATS workflows, recruiter CRM, AI-assisted talent matching and talent intelligence.

## Customer segments
### Recruitment agencies
- Multi-client vacancy management
- Candidate ownership and talent pools
- Client submissions and feedback
- Placement, fee and replacement tracking
- Recruiter performance and revenue reporting
- Branded client and candidate portals

### Corporate HR teams
- Department and business-unit workspaces
- Requisition approvals and headcount tracking
- Hiring manager collaboration
- Interview scorecards and offer workflows
- Source effectiveness and time-to-hire analytics
- Internal mobility and talent pools

## Product pillars
1. ATS and recruitment CRM
2. AI-assisted recruitment and matching
3. Talent intelligence and analytics
4. Workflow automation and integrations
5. White-label and multi-tenant administration

## White-label capabilities
- Tenant-specific name, logo, favicon and colour system
- Custom domain and email templates
- Branded candidate application portal
- Branded client review portal
- Tenant-specific workflow and terminology configuration
- Subscription and feature entitlements
- Tenant-level data export and deletion

## Multi-tenant architecture principles
- Tenant is the primary security boundary.
- All tenant-owned tables include tenant_id.
- Enforce PostgreSQL row-level security and server-side authorization.
- Never trust tenant_id supplied by the browser without validating session membership.
- Cross-tenant access tests are release blockers.
- Support platform-level administration separately from customer roles.

## Core entities
Tenant, Workspace, User, Membership, Role, Permission, Client, Job, Candidate, CandidateConsent, ResumeFile, Application, PipelineStage, Interview, InterviewFeedback, Offer, Placement, ActivityEvent, Integration, BrandSettings, Subscription, AuditEvent.

## AI feature design
- Resume parsing returns structured fields with confidence and source evidence.
- Candidate matching compares job-related criteria and displays evidence, gaps and uncertainty.
- Recruiters can edit parsed data and override suggestions.
- AI-generated summaries and outreach remain drafts until approved.
- No autonomous rejection, ranking-out or employment decision.
- Evaluate quality, consistency and potential adverse impact before release.

## Delivery sequence
### Milestone 0.2 (implemented in prototype)
White-label brand preview in the UI plus architecture and roadmap documentation.

### Milestone 0.3 (next engineering milestone)
Production foundation:
- React + TypeScript frontend
- Managed authentication and MFA
- PostgreSQL schema with tenant_id
- Row-level security policies
- Tenant membership and role-based authorization
- Audit events
- Automated tenant isolation tests
- Private file storage foundation

### Milestone 0.4
Secure resume upload, text extraction, recruiter correction, matching evidence and human review.

### Milestone 0.5
Agency/client workflows and corporate hiring-manager workflows.

### Milestone 0.6
Analytics, talent rediscovery, recruiter copilot and workflow automation.

### Milestone 1.0
Security/privacy review, operational monitoring, backups, billing, support and production launch.

## Commercial model hypotheses
- Agency Starter: small recruiter teams
- Agency Growth: multiple recruiters, clients and branded portals
- Corporate: hiring teams, approvals and analytics
- Enterprise White-label: custom domain, advanced roles, integrations and service commitments

Pricing and packaging require customer discovery; no price is assumed in this blueprint.

## Non-negotiable safeguards
No real candidate data in the static demo. No secrets in the public repository. No public resume URLs. No AI-only hiring decisions. Human approval for communications, interviews, candidate progression and offers.
