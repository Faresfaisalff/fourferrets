# Contracts System — Build Spec (from `backend/data-import/test.xlsx`)

This spec turns the company's Excel contract sheet into a contracts system inside the
Four Ferrets website. `test.xlsx` is a **test file** (36 rows, 196 columns, one sheet
`Sheet1`); the real, larger file will follow with the same layout, so everything here
must work for any number of rows.

> **Privacy:** the sheet holds real client names, national ID numbers, phones and
> addresses. Never commit it (it lives in `backend/data-import/`, which is git-ignored),
> never log full rows, and never expose ID numbers to clients or the public site.

---

## 1. What the sheet is

Each row is one **Umrah membership contract**: a client buys a number of hotel
**nights** (used for Umrah trips over several years), pays a **deposit**, and pays the
rest in **installments**. The sheet then tracks collections, nights used, trips, and
cancellations.

### Rows to skip
- **Row 2 (`Ref` = 10000, `ClientName` = "individual", no `ContractNo`) is a totals /
  summary row, not a contract.** Skip any row with an empty `ContractNo`.
- Skip fully empty rows.

### Columns to ignore (derived, helper, or junk)
Everything in this list is computed inside Excel; the system recomputes what it needs.
`#Key`, `InvNo`, all `_____Section_____` divider columns, `=======Summeries`,
`=============`, `EmptyField`, `sdfadfdsfsdfsdfsdf`, every `*_Summary` and `*_Sum`
column, `K1`–`k4` (phone variants without the leading 0), `Phone4` (Phone1 + Phone2
joined), `Month_EndOfContract`, `Year_EndOfContract`, `LastTripDateM/Y/D`,
`CheckPoint_1`, `CheckPoint_2`, `TestValues`, `NightsCheckPoint`,
`TotalRevenu_CheckPoint`, all `%` columns, `NoOfInstallments_Calc`,
`Installments_Calc#Dep`, `اجمالي الاقساط من توزيعة الاقساط`, `NPs_Total`,
`NPs_Installments`, `LastDue`, `ContractUsed_*`, `NoFinished_*` / `NotFinished_*`,
`UsedNightsNew`, `BalanceNightsNew`, `NotSentToAlx_Sum`, `CompanyFullName`.

---

## 2. Data model

Replace the current small `Contract` model (keep its `username` link — see §4) with
the fields below. Dates are stored as `"YYYY-MM-DD"` strings, matching the rest of the
codebase. Money is in EGP, stored as Numbers.

### Contract (one document per `ContractNo`, unique)

| Field | From column | Notes |
|---|---|---|
| `contractNo` | `ContractNo` | **unique key**; import upserts on this |
| `ref` | `Ref` | internal sheet reference |
| `contractDate` | `ContractDate` | |
| `reportNo`, `reportDate` | `ReportNo`, `ReportDate` | |
| `clientType` | `ClientType` | `Contract` / `Individual` |
| `hotelsLevel` | `HotelsLevel` | 3 or 4 (stars) |
| `client.name` | `ClientName` | Arabic |
| `client.spouseName` | `WifeName` | optional |
| `client.job` | `Job` | optional |
| `client.nationality` | `Nationality` | |
| `client.address`, `client.area` | `Address`, `Area` | |
| `client.email` | `E_Mail` | usually empty |
| `client.phones` | `Phone1`, `Phone2`, `Phone3` | array; normalize to 11-digit `01…` strings (the sheet sometimes drops the leading 0 — re-add it) |
| `client.idType`, `client.idNumber` | `IDType`, `IDNumber` | trim (`"رقم قومي "` has a trailing space). **Staff-only.** |
| `pax` | `Pax` | persons per trip |
| `nights` | `Nights` | nights purchased |
| `umrahCount` | `Omras_FromSoldNights` | number of Umrah trips included |
| `yearsOfContract` | `YearsOfContract` | |
| `endOfContract` | `EndOfContract` (or `EndOfContract_Manual` if filled) | |
| `delivery.method`, `delivery.date` | `ContractDelivery`, `ContractDeliveryDate` | |
| `remarks` | `Remarks` | |
| `purchaseType` | `KindOfPurchase` | `تقسيط` → `installments`, `كاش` → `cash` |
| `purchasePrice` | `PurchasePrice` | |
| `deposit` | `Deposit` | |
| `depositCollected` | `DepositPartsCollected_Total` | |
| `installmentPlan` | `NPs1..10` + `Amount1..10` | array of `{ count, amount }`, only non-empty pairs, in order (e.g. 24 × 750). |
| `installmentEveryMonths` | `Every` | 1, 3 or 6 |
| `firstDueDate` | `FirstDueDate` | |
| `installmentsCollected` | `CollectedInstallments` | amount collected so far |
| `installmentsPaidCount` | `NoOfCollected` | |
| `discounts` | `Discounts` | |
| `nextDue.date`, `nextDue.amount` | `NextDueDate`, `NextCheckAmount` | |
| `cancellation` | `CancelationReason`, `CancelationFees`, `RefundedAmount`, `TotalPaidManualToCancel`, `UsedNightsCost_Cancelation`, `CXL` | only when present |
| `office` | `Office` (+ `OfficeRef`) | sales branch |
| `csOffice` | `CSOffice` | customer-service office |
| `team` | `CollectionSV`, `Collector`, `Sales` | names, often empty |
| `accountOwner` | `CurrentAccount` | staff account that owns the record |
| `nightsUsed` | `UsedNights` | |
| `reservedNights` | `ReservedNights` | |
| `umrahFees.total`, `umrahFees.paid` | `TotalOmrasFees`, `TotalOmrasPaidFees` | |
| `lastTrip.no`, `lastTrip.date` | `LastTripNo`, `LastTripDate` | |
| `lastUse` | `LastUse` | |
| `umrahStatus` | `OmraStatus` | `حجز` → `booked`, `تم الاستخدام` → `used` |
| `hajj.used`, `hajj.balance` | `UsedHajj`, `BalanceHajj` | |
| `sentToAlex` | `SentToAlx` | boolean |
| `isActive` | `Active` | 1/0 |
| `flags` | `UC`, `Full`, `PC`, `CXL` | keep as booleans (meaning to confirm — see §7) |
| `username` | — | link to a website client account (see §4); empty on import |

### Computed (virtuals or computed on read — never trusted from Excel)
- `totalInstallments = Σ count × amount` over `installmentPlan`
- `installmentsBalance = totalInstallments − installmentsCollected − discounts`
- `totalPaid = depositCollected + installmentsCollected`
- `paidPercent = totalPaid / purchasePrice`
- `nightsBalance = nights − nightsUsed` (can be negative)
- `lastDueDate = firstDueDate + (Σcount − 1) × installmentEveryMonths` months
- `status`:
  `cancelled` if cancellation flag set → else `expired` if `endOfContract` < today →
  else `paid` if `installmentsBalance` ≤ 0 → else `active`.

### Validation found in the test file
- Contract **34490**: price 36,000 − deposit 24,000 = 12,000 and its plan
  (`NPs`/`Amount`) also totals 12,000, but the sheet's own `TotalInstallments` says
  11,500 (its `CheckPoint_1` = 500 flags the same gap). Trust the plan. The importer must
  **not** fail on this: import it, and add a **warning** to the import report
  (`sheet TotalInstallments ≠ plan total`).
- Also warn when `plan total ≠ purchasePrice − deposit` for installment contracts.
- General rule: collect per-row warnings (missing phone, unparsable date, plan mismatch,
  negative nights balance) and show them after import instead of rejecting the row.

---

## 3. Excel import

- Endpoint: `POST /api/contracts/import` (Admin + Manager), multipart upload of an
  `.xlsx` file. Add `multer` (memory storage) and `xlsx` (SheetJS) to the backend.
- Read the first sheet, header row 1. Match columns **by header name**, not by position
  (the real file may add or reorder columns).
- Dates arrive as Excel dates → convert to `"YYYY-MM-DD"`.
- Upsert by `contractNo`; never delete contracts that are missing from the file.
- **Dry run first:** `?dryRun=true` returns `{ toCreate, toUpdate, skipped, warnings }`
  without writing. The UI shows that preview, then the user confirms the real import.
- Also add a CLI: `npm run import:contracts -- data-import/test.xlsx` (same code path),
  for loading big files from the terminal.

---

## 4. Linking contracts to client accounts

The sheet has no website usernames. Link a contract to a client account when:
- a staff user picks the client account on the contract page (manual link), or
- a client signs up / logs in and their phone matches one of `client.phones`
  → show it as a **suggested** link for staff to approve (don't auto-link; phones can be shared in a family).

`GET /api/me/contract` (existing) should return the linked contract **without**
`client.idNumber`, `accountOwner`, `team`, or cancellation internals.

---

## 5. API

All under `/api/contracts`, staff only (`admin`, `manager`) unless noted:

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | list with search (`q` = name / phone / contractNo), filters (`status`, `office`, `purchaseType`, `umrahStatus`), sort, pagination |
| GET | `/summary` | dashboard totals: count by status, Σ purchase price, Σ collected, Σ balance, Σ nights / used / balance, overdue count |
| GET | `/:contractNo` | full contract + computed fields + generated installment schedule |
| PUT | `/:contractNo` | edit |
| POST | `/:contractNo/link` | link/unlink a client `username` |
| POST | `/import` | Excel import (dry run + commit) |
| GET | `/export` | download current data back to `.xlsx` |

Keep the existing `/api/clients/...` routes working; point their contract calls at the new model.

---

## 6. UI (inside the existing Admin/Manager portal in `frontend/`)

Add a **Contracts** tab to the admin panel (`#portal-admin`, next to Clients /
Reservations / Schedule / Inbox / Staff):

1. **Summary cards** — total contracts, active / expired / cancelled, total sold,
   collected, outstanding balance, nights sold / used / remaining.
2. **Contracts table** — contract no, client name, phone, office, purchase type,
   price, paid %, balance, nights balance, umrah status, end date, status badge.
   Search box + filters + sort. Click a row → details.
3. **Contract details** — sections: Client, Contract, Payments (deposit + installment
   plan + generated schedule with paid/unpaid rows + next due), Nights & Trips,
   Team & Office, Cancellation (if any), Linked account. Edit button for staff.
4. **Import** — upload `.xlsx` → preview (create / update / skipped / warnings) →
   confirm.
5. **Client view** (`#portal-client`) — the client sees only their own contract:
   nights remaining, trips, payments progress, next due date.

Requirements: every new label goes through `frontend/js/i18n.js` in **English and
Arabic**; RTL layout must work (client data is Arabic). Follow the existing look in
`frontend/css/style.css`. Money formatted as EGP with thousands separators. New cards
should pick up the existing GSAP reveal (`frontend/js/animations.js`) where it makes sense.

---

## 7. Open questions (ask the owner; do not guess)

1. Meaning of the `UC`, `Full`, `PC`, `CXL` flags (assumed: under collection, fully
   paid, partially cancelled, cancelled).
2. Whether clients should ever see the installment schedule or only totals.
3. Whether staff in one `Office` should only see that office's contracts.
4. Whether `CurrentAccount` (`othman`, `heba`) should map to staff accounts on the site.

---

## 8. Done when

- `npm run import:contracts -- data-import/test.xlsx` imports **35 contracts**, skips
  1 summary row, and reports **1 warning** (contract 34490).
- Summary totals over the 35 contracts (verified from the test file): purchase prices
  **1,692,300**, deposits **640,300** (all collected), collected installments
  **672,000**, nights sold **480**, nights used **60**. Installments total **1,052,000**
  and outstanding balance **380,000** when computed from the plans — the sheet shows
  1,051,500 / 379,500 only because of contract 34490's 500 gap.
- Don't use the sheet's summary row (row 2) for checks: its nights figures
  (1,680 / 1,570) don't match the rows and are stale.
- Re-running the import changes nothing (idempotent).
- Contracts tab works in English and Arabic; a client sees only their own linked contract.
