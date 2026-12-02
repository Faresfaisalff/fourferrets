---
name: upload-pack
description: Prepare the manual GitHub upload (pushing is blocked) - collect the files changed since the last upload into one folder and zip, check no secrets or client data are inside, and tell the owner what to drag into GitHub. Use when the owner says "prepare the upload", "pack for GitHub" or /upload-pack.
disable-model-invocation: true
---

# Prepare the GitHub upload

The owner's GitHub account can't push (see the memory note on manual uploads). They upload files by hand on github.com
(Add file → Upload files). This prepares exactly what to upload. It never pushes and never touches the real project folder's
secrets.

## 1. Work out what changed

- The last upload is marked by the git tag `uploaded`. Base = that tag: `git rev-parse --verify -q uploaded`.
- No tag yet: show the last 15 commits (`git log --oneline -15`) and ask the owner which commit they last uploaded
  (or "everything" for a full copy). Don't guess.
- Uncommitted changes: stop and say they must be committed first (offer to commit). Only committed work is uploaded.
- Changed files: `git diff --name-only --diff-filter=ACMR <base> HEAD`. Deleted files: `git diff --name-only --diff-filter=D <base> HEAD`
  (GitHub's upload page can't delete; list these so the owner deletes them by hand on github.com).

## 2. Build the folder and zip

- Folder: `D:\four-ferrets-website\fourferrets-update-<YYYY-MM-DD>` (add `-2`, `-3` if it exists). Never inside the project.
- Copy with git, so the exact committed bytes and folders are used and nothing untracked can slip in:
  `git archive --format=zip -o <folder>.zip HEAD -- <changed files>` then unzip it into `<folder>`.
  Full copy ("everything"): `git archive --format=zip -o <folder>.zip HEAD`.

## 3. Check it before handing it over (all must pass; stop and report if not)

- No file named or inside: `.env` (any `.env*` except `*.example`), `backend/secrets/`, `backend/data-import/`,
  `backend/uploads/`, `backend/private-uploads/`, `backend/backups/`, `*.pem`, `*.key`, `*.p12`, `*.xlsx`, `*.xls`, `*.csv`.
- No secret-looking text in the files: search for `BEGIN .*PRIVATE KEY`, `JWT_SECRET=` followed by a real value,
  `mongodb://` with a password, `AI_API_KEY=` with a value, `sk-`/`AIza` keys. Report file and line, never the value.
- Count the files and the zip size.

## 4. Tell the owner (plain words)

- Where the folder and zip are (full paths).
- How many files, and the list grouped by folder (short).
- Files to delete by hand on GitHub, if any.
- Steps: open the repository on github.com → Add file → Upload files → drag the CONTENTS of the folder (not the folder
  itself) so the paths match → write a short message → Commit changes.
- After they confirm the upload worked, move the marker: `git tag -f uploaded HEAD` (ask first; it's how the next pack
  knows where to start).
