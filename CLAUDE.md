# Four Ferrets — Project Instructions for Claude

Four Ferrets is a travel and Hajj/Umrah agency. This repo is the company website plus an
internal **contracts system** built from the company's Excel data, replacing an old
FileMaker Pro system. The site is **bilingual: Arabic (RTL) and English**.

## Skills to use — and when

Use these skills automatically whenever the task matches. Don't wait to be asked.

### Arabic / English (every UI task)
- `dualkit:dualkit-rtl-layout`: any page, component or CSS. Every screen must work RTL and LTR.
- `dualkit:dualkit-bilingual-copy`: any user-facing text, labels, errors, translation files.
- `dualkit:dualkit-gulf-formats`: money, dates (include Hijri where relevant for Hajj/Umrah), phone numbers, IDs, IBANs.
- `dualkit:dualkit-type-pairing`: fonts and typography.

### Design and frontend
- `frontend-design` / `ui-ux-pro-max`: building or restyling pages.
- `design:accessibility-review`: before a page is called done.
- `design:ux-copy`: buttons, empty states, error messages.

### Data and database (contracts system)
- `xlsx`: reading or cleaning the company's Excel files.
- `data:explore-data` and `data:validate-data`: profile Excel data before importing it, then check it after.
- `data:sql-queries` / `data:write-query`: writing SQL.
- `db-schema-spy:db-schema-spy`: look up the real schema before writing queries or migrations; use `/db-schema-spy:erd` for diagrams.

### Security (the site stores customer and contract data)
- `security-guidance` hooks run automatically on code edits.
- Run `owasp-security-audit:security-audit` or `claude-security:claude-security` before every release,
  and whenever auth, payments, file uploads or contract data handling changes.

### Testing
- `e2e-test-generator:e2e-test-generator`: write end-to-end tests for key flows
  (browse packages → book → contract created; staff login → edit contract).

### Writing
- `unslop:unslop`: review pass on all **English** marketing/website copy. It doesn't cover Arabic.

## Rules
- Never commit secrets, `.env` files or real customer data. Use fake test data.
- Customer personal data (names, passport details, phone numbers) must be validated, access-controlled and never logged.
- When migrating from Excel/FileMaker, keep a written field mapping (old field → new column) in `docs/field-mapping.md`.
- Ask before deleting data or running destructive migrations.
