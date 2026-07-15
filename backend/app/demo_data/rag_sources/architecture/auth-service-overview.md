# Auth Service Architecture Overview

The auth-service owns password login, token issuance, token refresh, logout, and OAuth callback processing. It depends on the identity database, Redis session cache, and identity-gateway routing layer.

## Critical Dependencies

- PostgreSQL identity database for user credentials and migration state.
- Redis for refresh token and session metadata.
- OAuth providers for social login callbacks.
- Monitoring dashboards for login success rate, token refresh failures, latency, and saturation.

## Operational Risk

Because auth-service changes can block user access, rollback validation must include infrastructure health and user-facing authentication flows.
