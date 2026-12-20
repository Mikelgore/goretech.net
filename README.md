# Goretech — goretech.net

Goretech business website, established 1993.

Live site: https://goretech.net/

This repo holds the static site for goretech.net. `index.html` is the site,
and `demo/cnd-portal/` is the documentation portal pilot demo.
Deployed via Cloudflare Worker `spring-hat-b494` with goretech.net as the custom domain.

## Deploying

Auto-deploy is connected through Cloudflare Workers Builds:
pushing or merging to `main` publishes to goretech.net automatically.
Pull requests get preview deployments. `wrangler.jsonc` holds the Worker
configuration (static assets from the repo root), and `.assetsignore`
keeps repo files like this README from being served as web pages.

Business-only site: Goretech history, small-business IT / cloud / security services,
and the retirement projects OpenWorks (AI help for small businesses) and
4GISR (drone disaster triage). No personal projects, and no DoD/Army job details.
