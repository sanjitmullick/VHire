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


## AI Talent Passport and Live Interview Architecture
Status: Product direction approved on 2026-12-28

### Product decisions
- Interview model: adaptive, role-specific live conversational AI interviews with follow-up questions grounded in the candidate's answers.
- Talent Passport: hybrid. Reuse general skills evidence where relevant, but require a fresh role-specific interview or assessment when the role's competencies materially differ.
- Client submission: direct submission is permitted only under explicit candidate consent and transparent, configurable job-related eligibility rules. The system may submit eligible profiles automatically, but must not auto-reject candidates or make final employment decisions. Recruiter and client oversight remain available.
- Video format: live audio/video interview with a clearly disclosed AI interviewer. Provide accessible alternatives and reasonable accommodations.

### Candidate experience
1. Candidate creates an account and verifies contact details.
2. Candidate uploads a CV and confirms extracted profile facts before use.
3. Candidate sets job preferences and consent choices.
4. Matching service recommends jobs with explanations: matched requirements, supporting evidence, gaps and uncertainty. Match indicators are not hiring probabilities.
5. Candidate applies and sees interview purpose, data use, recording/transcription choices, expected duration and available alternatives before consent.
6. Live interview service runs a structured core plus adaptive follow-ups. Follow-ups must be relevant to the role competency and the candidate's actual answer.
7. Candidate receives an evidence-based feedback report, with clear distinction between demonstrated evidence, not assessed and needs verification.
8. Candidate controls sharing of the Talent Passport and can view each employer/client recipient and application status.

### Talent Passport model
- Identity and profile: candidate-controlled professional details, CV versions, experience and education.
- General evidence: reusable skills assessments, credentials and interview evidence with date, method and provenance.
- Role-specific evidence: job ID, competency framework version, interview session, questions, transcript excerpts, scoring rubric version and evidence references.
- Feedback: strengths, development suggestions, uncertain or unassessed areas, and appeal/correction route.
- Sharing: explicit purpose-bound consent, recipient, expiry/withdrawal status and access log.
- Do not present AI-generated assessments as verified credentials. Preserve source and confidence metadata.

### Live interview architecture
- Browser candidate client: camera/microphone permission, device check, consent gate, live session UI, reconnect handling and accessibility controls.
- Session orchestration API: creates an authorised interview session, loads job rubric and candidate-approved profile evidence, enforces duration and state transitions.
- Realtime media layer: WebRTC-capable provider or managed realtime voice/video service. Keep media transport separate from LLM orchestration.
- Speech layer: streaming speech-to-text and text-to-speech with transcript timestamps and correction support.
- Interview agent: asks one question at a time, follows a competency plan, creates answer-grounded follow-ups, avoids prohibited/personal questions and handles off-topic or technical failures gracefully.
- Assessment service: evaluates transcript and work-sample evidence against a versioned job rubric. Do not assess appearance, facial expression, emotion, accent, eye contact or other irrelevant proxies.
- Human review and candidate report service: produces explainable evidence summaries, not a final suitability verdict.

### Employer submission and review
- Eligibility rules are job-specific, published to candidates and limited to essential, job-related criteria.
- Candidate must opt in to direct submission and see the employer/client, role and information being shared.
- AI can automatically package and submit a profile only when the candidate's consent is active and the rules are met.
- Never automatically reject, hide or permanently rank out a candidate. Borderline, missing or low-confidence evidence goes to review or remains available through normal application routes.
- Employers receive CV, relevant Talent Passport evidence, interview summary, rubric version, limitations and source provenance.
- Employers make all progression, rejection and hiring decisions. Record human decision, reason category and timestamp.

### Suggested domain entities
CandidateProfile, ResumeVersion, CandidatePreference, CandidateConsent, Job, JobCompetency, MatchAssessment, Application, TalentPassport, EvidenceItem, InterviewTemplate, InterviewSession, InterviewTurn, TranscriptSegment, AssessmentRubric, AssessmentResult, ClientSubmission, CandidateNotification, AuditEvent.
All tenant-owned records require tenant_id and server-side tenant membership enforcement.

### Suggested service boundaries and APIs
- Identity and tenant service: authentication, memberships, role permissions and tenant isolation.
- Candidate profile service: CV upload, parsing, candidate corrections and preferences.
- Job matching service: explainable matching against explicit job requirements.
- Interview service: session lifecycle, realtime media integration, turn orchestration and transcripts.
- Assessment service: rubric-based evidence analysis, confidence and limitations.
- Passport service: candidate-owned evidence aggregation and consented sharing.
- Submission service: eligibility rules, consent checks, client delivery and human decision capture.
- Notification service: transactional email/in-app updates with delivery status and templates.

Illustrative API surface (to be finalised during implementation):
- POST /api/candidate/resumes
- POST /api/jobs/{jobId}/match
- POST /api/applications
- POST /api/interviews/sessions
- POST /api/interviews/sessions/{sessionId}/turns
- POST /api/interviews/sessions/{sessionId}/complete
- GET /api/passport
- POST /api/passport/share-consents
- POST /api/submissions/evaluate
- POST /api/submissions/{submissionId}/deliver
- POST /api/applications/{applicationId}/human-decision

### Phased implementation plan
#### Phase 0 — Preserve and baseline
- Tag or record current working prototype and verify existing recruiter flows: jobs, candidates, CV extraction, matching, compare, reports, sourcing and Copilot.
- Add regression checks and document current localStorage limitations.
- Do not send real candidate CVs to the prototype or expose candidate records publicly.

#### Phase 1 — Secure production foundation
- Move from single-file static prototype to a typed application with managed authentication.
- Establish PostgreSQL, tenant_id on tenant-owned tables, row-level security and server-side authorization.
- Add private object storage, signed upload/download URLs, malware/file validation, encryption, retention and deletion.
- Add audit events, consent records, notification preferences and tenant isolation tests.
- Keep existing prototype available while the new app is built; migrate features incrementally.

#### Phase 2 — Candidate portal and matching
- Build candidate onboarding, CV parsing/correction, preferences, job discovery and application tracking.
- Implement explainable matching with evidence, gaps and confidence; no automatic rejection.
- Add consent and candidate data controls.

#### Phase 3 — Live adaptive interview MVP
- Integrate a realtime media provider and streaming speech services behind provider interfaces.
- Build interview templates, competency rubrics, consent/device checks, live sessions, adaptive follow-ups, transcripts and recovery paths.
- Start with one role family and a limited pilot; provide recorded/text-based or human-led alternatives where live video is inaccessible.

#### Phase 4 — Assessment and Talent Passport
- Create reusable general evidence and fresh role-specific evidence.
- Add candidate feedback, provenance, rubric versions, corrections/appeals and candidate-controlled sharing.
- Validate assessment consistency and job relevance before expanding roles.

#### Phase 5 — Employer portal and controlled direct submission
- Build client access, candidate evidence review, comparison, shortlist and decision capture.
- Enable direct submission only after explicit opt-in and transparent job-specific rules.
- Route uncertain cases to human review; do not automate rejection or final selection.

#### Phase 6 — Notifications, monitoring and scale
- Add transactional email and in-app status updates, retries, delivery logs and candidate-facing timelines.
- Add interview quality monitoring, model/version tracking, bias and adverse-impact evaluation, security testing, incident response, backups and cost controls.
- Expand role families and languages only after pilot validation.

### Acceptance criteria
- Existing recruiter workflows remain usable during migration.
- Tenant isolation and candidate consent checks are enforced server-side, not trusted to browser state.
- Candidate can see and withdraw sharing consent and request data correction/deletion subject to applicable retention obligations.
- Every assessment result is traceable to a job rubric version and supporting evidence.
- AI interview follow-ups are grounded in the candidate's answer and job competencies.
- No automated rejection or final hiring decision.
- Candidate receives accurate status notifications only after an authorised state change.
- Human reviewers can inspect evidence, limitations and override recommendations.
