# Admin CMS setup

The admin interface is prepared on an isolated feature branch. It does not publish to the live main branch until reviewed and merged.

Worker endpoint: https://mrrmano-admin-api.mrrmano.workers.dev

## Architecture
- Static admin interface: `/my_admin_page/` on GitHub Pages.
- Private API: Cloudflare Worker restricted by CORS to `https://mrrmano.github.io`.
- Sign-in: username `mrrmano` plus a password held only as a Cloudflare Worker secret.
- Content storage: a dedicated Cloudflare KV namespace, bound to the Worker as `SITE_CONTENT`.
- Medium WriteUps remain controlled by the existing scheduled sync workflow.

## Required Worker secrets
Add these as **Secret text** variables in the Worker settings. Never commit them to GitHub or paste them into chat.

- `ADMIN_PASSWORD` — choose a unique, long password that is not used on another account.
- `SESSION_SECRET` — random secret with at least 32 bytes of entropy.

The Worker is not ready for admin login until both secrets are configured. The public website can read published CMS content without logging in.

## Rollback
Disable only the `mrrmano-admin-api` Worker to disable CMS access. Existing public website files continue to load from GitHub Pages. The `mrrmano-staging` repository remains an independent backup.
