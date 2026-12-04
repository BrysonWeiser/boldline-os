---
name: github-two-businesses
topic: GitHub
task: keep the agency (boldline-os) and the detailing business repos separate, and keep Claude's GitHub access working for both
keywords: [github, 403, push refused, covetdetailing, BrysonWeiser, two accounts, collaborator, claude github app, connect github, detailing repo, separate repos, do not combine]
status: verified
summary: 2026-12-03. Pushes to BrysonWeiser/boldline-os started failing with 403 ("Claude doesn't have GitHub access to BrysonWeiser/boldline-os"). Cause (most likely) - Bryson connected a second GitHub account, covetdetailing (his detailing business, built in a separate Claude Code session), and claude.ai holds ONE GitHub sign-in, so it replaced BrysonWeiser; his claude.ai GitHub page showed the Claude app installed only on covetdetailing. Fix given - (1) on GitHub as covetdetailing add BrysonWeiser as a collaborator on the detailing repo and accept the invite; (2) on claude.ai Disconnect GitHub and reconnect signed in as BrysonWeiser (install the Claude app on BrysonWeiser if prompted; keep it installed on covetdetailing); (3) check both repos under "Check repository status". Standing rule (CLAUDE.md): the two businesses stay separate - separate repos, separate sessions, never read/change/merge the detailing repo from an agency session.
verified: 2026-12-03
---

## Update (2026-12-03): solely owned, so move it

- Bryson: "the detailing business is solely owned by me" (earlier KB notes describe an October co-owned version with a
  friend; this one is his alone). Recommended instead of the collaborator route: TRANSFER the detailing repo from
  covetdetailing to BrysonWeiser (repo Settings > General > Danger Zone > Transfer ownership), accept as BrysonWeiser,
  reconnect claude.ai GitHub as BrysonWeiser, make sure the Claude app on BrysonWeiser covers both repos, then check
  any hosting hooked to the old repo still deploys. Still two separate repos; the separation rule is unchanged.

## Resolved (2026-12-03 evening)

- Bryson transferred covet-dashboard from covetdetailing to BrysonWeiser and reconnected claude.ai GitHub as
  BrysonWeiser. Pushes to boldline-os work again; the 5 held commits went out and the people section deployed
  (rollback/20261204T033903Z at b071de8). If a 403 "Claude doesn't have GitHub access" ever returns, first check
  which GitHub account claude.ai is signed in as (it holds one), then the Claude app installation on BrysonWeiser.

## State when this was written (historical)

- Three commits (people section + deploy log + this rule) were committed locally on the dev branch and merged locally
  into main but NOT pushed. Once access is back: push the dev branch, push `rollback/<UTC>` at the current origin/main,
  merge again if origin/main moved, push main, and fix the DEPLOYS.md row's rollback name to the one actually pushed.
