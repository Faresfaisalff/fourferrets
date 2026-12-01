# Four Ferrets — Rules for Codex

Four Ferrets is a travel and Hajj/Umrah agency. This repo is the company website plus an internal
contracts system. The site is bilingual: Arabic (RTL) and English. CLAUDE.md has the full project
instructions; these are the rules that apply to you.

## Never open, read, print or send these (client data and secrets)
- `.env` and any `*.env*` file (anywhere, e.g. `backend/.env`)
- `backend/secrets/` (encryption key `data.key`, `vapid.json`)
- `backend/data-import/` (real client spreadsheets: names, national ID numbers, phones, addresses)
- `backend/uploads/` (client documents and photos)
- any `*.pem`, `*.key`, `*.p12` file
- the MongoDB database itself (do not connect to it or run scripts that read it)

If a review or task seems to need one of these, stop and say so instead of opening it.

## Working rules
- Review and reason about the code only. Tests use fake records (`ZZTEST-`, `zz_`).
- Do not commit, push, delete data or run migrations.
- Every screen must work in Arabic (right to left) and English.
