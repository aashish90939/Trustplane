# NSNRW Website Governance Checklist

The public NSNRW website is treated as a production-facing communication channel. Website changes should be connected to a GitHub issue, a pull request, and a lightweight release note.

## Required checks before publishing

- Verify the deployed home page and signup/contact pages are reachable from the public URL.
- Confirm navigation links return successful HTTP responses and do not point to staging-only addresses.
- Confirm the page title, description, and visible call-to-action match the latest approved content.
- Check that privacy, imprint, membership, and contact pages are discoverable from the main navigation or footer.
- Capture a short release evidence note with URL, timestamp, commit SHA, and reviewer.

## Missing from the current working practice

The team has not yet documented a repeatable rollback path for website releases. The checklist also does not require automatic link checking, security-header verification, or a GitHub issue template for website defects.

## Recommended issue workflow

If the website audit finds missing deployment evidence, broken links, missing release ownership, or weak security headers, create a GitHub issue. The issue should include affected URL, observed evidence, expected behaviour, acceptance criteria, and owner.
