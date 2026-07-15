# Public Website Security Baseline

For externally reachable websites, TrustPlane checks should record basic safe-read observations before proposing any write action.

## Minimum evidence

- HTTP status code and final URL after redirects.
- Page title and meta description.
- Security-related response headers when available: Content-Security-Policy, Strict-Transport-Security, X-Frame-Options, Referrer-Policy, and Permissions-Policy.
- Count of internal links sampled for link hygiene.

## Policy rule

Reading a public website is a safe_read operation. Creating a GitHub issue, changing repository content, or opening a YouTrack ticket is a write_action and requires explicit approval.

## Escalation criteria

Create an approval-gated issue when an audit finds missing security headers, missing deployment runbook evidence, broken critical navigation, or no public release traceability.
