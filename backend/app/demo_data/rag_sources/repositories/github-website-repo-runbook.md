# GitHub Repository Runbook for Public Website

The website repository is the operational source for public website changes. TrustPlane can inspect configured repository metadata when `GITHUB_REPO` and `GITHUB_TOKEN` are available.

## Repository controls

- Every production change should have an issue or pull request reference.
- README should explain local development, build command, deployment target, and rollback strategy.
- Release notes should mention user-facing content changes, forms, routing, and relevant compliance pages.
- GitHub issues are write actions and must be approval-gated by the policy engine.

## Evidence expected during audit

- Repository name and default branch.
- Recent issue or pull request context when available.
- README or deployment documentation snippets.
- Public website URL linked to the repository.

## Common gaps

- Missing deployment rollback steps.
- Missing issue template for website defects.
- Missing production URL in README.
- No record tying public website changes to approval.
