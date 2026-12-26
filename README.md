# VHire
AI-powered recruitment management platform.

## Current prototype
- Recruitment overview and basic activity metrics
- Job requisition creation, editing and filtering
- Candidate profile creation, editing and search
- Candidate pipeline stages
- Transparent keyword-overlap matching indicators
- CSV export
- Responsive layout for mobile and desktop

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Publish with GitHub Pages
1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then Save.
4. Wait for GitHub Pages to publish the site.

## Important prototype limitations
This version stores demo and user-entered data in the browser's localStorage. It has no server-side database, authentication, company isolation, encrypted resume storage, audit trail, or production security controls. Do not upload real candidate CVs or personal data to this prototype.

The matching indicator is a simple keyword overlap calculation, not a validated assessment of candidate quality. It must not be used to automatically reject, rank out, or make employment decisions. Recruiters must review candidates and make all decisions.

## Planned next milestones
1. Secure backend, authentication and multi-tenant workspaces.
2. Private resume storage, consent/source metadata and deletion controls.
3. Resume parsing and recruiter-reviewed candidate summaries.
4. Job-specific matching with visible evidence and bias evaluation.
5. Interview workflows, communication drafts and reporting.
6. Automated tests, security review, backups and production deployment.

## License
All rights reserved. This repository is private and proprietary to the repository owner.
