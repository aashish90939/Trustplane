# Service Rollback Checklist

Owner: Web Platform Team
Service: login service
Last reviewed: 2026-02-12

## Purpose

Use this checklist when a new release causes sign-in problems and the team needs to switch back to the previous version.

## Before you start

- Confirm which version failed and which version was stable before it.
- Tell the team that rollback is starting.
- Pause any new deploys until the rollback is done.

## Rollback steps

1. Deploy the previous stable version.
2. Wait until the service is up again.
3. Check that all instances are ready.
4. Check that `/healthz` returns HTTP 200.
5. Watch restart counts for five minutes.
6. Tell the team that the rollback command finished.

## Done when

The rollback is marked complete when the service is running and the health endpoint is green.

## Current limitation

This checklist is intentionally short. It does not yet explain dashboard checks, database-change checks, or a quick real user sign-in test.
