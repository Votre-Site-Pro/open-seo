# ACSD fork of OpenSEO

Fork of [every-app/open-seo](https://github.com/every-app/open-seo), run by Votre Site Pro / ACSD at seo.votresitepro.be.

## How updates work

- `.github/workflows/acsd-sync-upstream.yml` merges upstream `main` into our `main` every Monday (or on demand from the Actions tab).
- It **merges**, never overwrites: our commits stay. On a conflict the run fails, GitHub emails the failure, and `main` is not touched.
- Every push to `main` runs `.github/workflows/acsd-docker-image.yml`: it builds `ghcr.io/votre-site-pro/open-seo-standalone` and calls the Dokploy deploy webhook. A failed build leaves `:latest` as it was, so the live site keeps running.

Dokploy (deploy.votresitepro.be, project SEO → openseo, raw compose): `OPENSEO_IMAGE=ghcr.io/votre-site-pro/open-seo-standalone:latest` in Environment, `pull_policy: always` under `x-app`, and the GHCR registry login (Pedro's `read:packages` classic token) under Settings → Registry.

Secrets needed (repo Settings → Secrets → Actions):

- `SYNC_TOKEN`: fine-grained token for this repo with Contents + Workflows write.
- `DOKPLOY_DEPLOY_WEBHOOK`: the deploy webhook URL of the OpenSEO app in Dokploy (optional; without it, redeploy by hand).

## Rules for our changes

1. New features go in `src/acsd/`. Upstream never touches that folder.
2. When core code must change, keep the edit to a few lines that call into `src/acsd/`, mark it `// ACSD - <description>`, and list it below.
3. Do not edit upstream files under `.github/workflows/`; add new `acsd-*` files instead.

## Core files we touched

Resolve merge conflicts with this list: keep upstream's version, then re-apply our few marked lines.

| File       | What we changed | Why |
| ---------- | --------------- | --- |
| _none yet_ |                 |     |
