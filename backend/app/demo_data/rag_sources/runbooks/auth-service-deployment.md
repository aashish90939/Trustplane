# Auth Service Deployment SOP

Owner: Platform Identity Team
Service: auth-service
Last reviewed: 2026-02-20

## Standard Deployment Process

The normal deployment path uses a canary rollout. Release managers deploy to 10% of traffic first, monitor health checks, then gradually increase traffic.

## Feature Flags

High-risk authentication changes must be protected with feature flags. The owning engineer must verify that flags can be disabled without redeploying.

## Basic Health Checks

Deployment automation checks container readiness, `/healthz`, and basic service availability. Canary validation should include selected synthetic login checks before full rollout.

## Roll Forward Preference

For low-risk UI or configuration problems, roll forward with a patch. For authentication failures, rollback is preferred when the service has a known stable previous image.
