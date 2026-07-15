# March 2026 Login Incident Note

Date: 2026-03-18
Severity: SEV-2
Services: login service, identity gateway

## Summary

A release caused sign-in and token refresh problems for about 41 minutes. The team rolled back to the previous version, but they closed the incident before checking all the important recovery signals.

## What we learned

- Dashboard verification was skipped. The team checked readiness, but did not confirm that sign-in errors, slow responses, and alerts had gone back to normal.
- Database compatibility was not checked. The rolled-back app version was briefly running against a newer database shape from the failed release.
- Real user testing was incomplete. Basic sign-in looked better first, but token refresh and some callback flows were still failing.
- The checklist did not explain when to stop and escalate because of database changes or user-facing failures.

## Suggested follow-up

1. Add dashboard verification to the rollback checklist.
2. Add a simple database-change check before rollback is called complete.
3. Add a short sign-in smoke test after rollback.
4. Link the checklist to this incident note.
