# Admin CMS setup

The admin interface is prepared on an isolated feature branch. It does not publish to the live main branch until reviewed and merged.

Worker endpoint: https://mrrmano-admin-api.mrrmano.workers.dev

## Architecture
- Static admin interface: /my_admin_page/ on GitHub Pages.
- Private API: Cloudflare Worker, restricted by CORS to https://mrrmano.github.io.
- Sign-in: username mrrmano plus a password stored only as a Cloudflare Worker secret.
- Publishing: a fine-grained GitHub token used only by the Worker to update data/site-content.json on main.
- Medium WriteUps remain controlled by the existing scheduled sync workflow.

## Required Worker secrets
Add these as Secret text variables in the Worker settings. Never commit them to GitHub or paste them into chat.

- ADMIN_PASSWORD: choose a unique, long password that is not used on another account.
- SESSION_SECRET: generate a random value with at least 32 bytes of entropy.
- GITHUB_TOKEN: a GitHub fine-grained personal access token restricted to the mrrmano/mrrmano.github.io repository, with Contents: Read and write only.

The Worker is not ready for login until all three secrets are configured. The GitHub token is never sent to the browser.

## Rollback
Disable or delete only the mrrmano-admin-api Worker to disable the CMS API. Existing public website pages continue to load from GitHub Pages. The mrrmano-staging repository remains an independent backup.
