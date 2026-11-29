# Field mapping: Excel / FileMaker → contracts database

How each column of the company's contracts sheet (exported from the old FileMaker Pro system) is
stored in the website's database (MongoDB collection `contracts`, model `backend/models/Contract.js`).

The source of truth is the code: `FIELD_COLUMNS` and `rowToContract()` in
`backend/lib/contractImport.js`. **When either changes, update this file in the same commit.**

## How the import works

- The import is used by **Contracts → Import** (staff with the `import` power) and by `npm run import:contracts`.
- Columns are matched **by header name**, so their order doesn't matter. The first sheet, row 1, holds the headers.
- Each row is **added or updated by `ContractNo`**. Contracts are never deleted by an import.
- If **none** of a field's columns is in the file (e.g. a partial export), the stored value is **kept**, not cleared.
- Every cell is also saved, as Excel displays it, in `sheet` (encrypted), so nothing from the file is lost.
- Warnings name only the row number, the contract number and the column, **never names, phones or IDs**.
- **Encrypted** = saved encrypted at rest (`lib/encryptPlugin.js`); a raw database read shows ciphertext.
- Dates are stored as text `YYYY-MM-DD`. They're read from Excel date numbers, `YYYY-MM-DD`, or day/month/year (Egyptian order).

## Contract and report

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `ContractNo` | `contractNo` | text, required | | The key: one contract per number |
| `Ref` | `ref` | text | | |
| `ContractDate` | `contractDate` | date | | |
| `ReportNo` | `reportNo` | text | | |
| `ReportDate` | `reportDate` | date | | |
| `ClientType` | `clientType` | text | | |
| `HotelsLevel` | `hotelsLevel` | number | | Hotel stars |
| `YearsOfContract` | `yearsOfContract` | number | | |
| `EndOfContract_Manual`, `EndOfContract` | `endOfContract` | date | | The manual date wins when both are filled |
| `ContractDelivery` | `delivery.method` | text | yes | |
| `ContractDeliveryDate` | `delivery.date` | date | | |
| `Remarks` | `remarks` | text | yes | |
| `Active` | `isActive` | `1` = yes | | Empty = active |
| `SentToAlx` | `sentToAlex` | `1` = yes | | |
| `UC`, `Full`, `PC` | `flags.UC`, `flags.Full`, `flags.PC` | `1` = yes | | |
| `CXL` | `flags.CXL` | `1` = cancelled | | Also decides how `CancelationReason` is read |

## Client (personal data, staff only)

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `ClientName` | `client.name` | text | yes | |
| `WifeName` | `client.spouseName` | text | yes | |
| `Job` | `client.job` | text | yes | |
| `Nationality` | `client.nationality` | text | yes | |
| `Address` | `client.address` | text | yes | |
| `Area` | `client.area` | text | yes | |
| `E_Mail` | `client.email` | text | yes | |
| `Phone1`, `Phone2`, `Phone3` | `client.phones` (list) | digits only, duplicates removed | yes | Warns when not 11 digits. A keyed fingerprint goes to `client.phonesFp` for exact search |
| `IDType` | `client.idType` | text | yes | |
| `IDNumber` | `client.idNumber` | text | yes | **Never shown to clients or the public site.** Fingerprint in `client.idFp` |

## Nights, Umrah and Hajj

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `Pax` | `pax` | number | | Travellers |
| `Nights` | `nights` | number, empty = 0 | | See "Nights change" below |
| `Omras_FromSoldNights` | `umrahCount` | number | | On new contracts typed on the website: nights ÷ 9 |
| `UsedNights` | `nightsUsed` | number, empty = 0 | | Nights used in the old system |
| `ReservedNights` | `reservedNights` | number | | |
| `TotalOmrasFees`, `TotalOmrasPaidFees` | `umrahFees.total`, `umrahFees.paid` | number | | |
| `LastTripNo`, `LastTripDate` | `lastTrip.no`, `lastTrip.date` | text, date | | |
| `LastUse` | `lastUse` | date | | |
| `OmraStatus` | `umrahStatus` | `حجز` / `booked` → `booked`; `تم الاستخدام` / `used` → `used` | | Other values: warning, stored empty |
| `UsedHajj`, `BalanceHajj` | `hajj.used`, `hajj.balance` | number | | |

## Money and installments

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `KindOfPurchase` | `purchaseType` | `تقسيط` / `installments` → `installments`; `كاش` / `cash` → `cash` | | Other values: warning, stored empty |
| `PurchasePrice` | `purchasePrice` | number, empty = 0 | | |
| `Deposit` | `deposit` | number, empty = 0 | | |
| `DepositPartsCollected_Total` | `depositCollected` | number, empty = 0 | | |
| `NPs1`…`NPs10` with `Amount1`…`Amount10` | `installmentPlan` (list of `{count, amount}`) | number pairs, empty pairs skipped | | Warns on a half-filled pair. Plan total checked against `TotalInstallments` and price − deposit |
| `Every` | `installmentEveryMonths` | number | | Months between installments |
| `FirstDueDate` | `firstDueDate` | date | | |
| `CollectedInstallments` | `installmentsCollected` | number, empty = 0 | | |
| `NoOfCollected` | `installmentsPaidCount` | number, empty = 0 | | |
| `Discounts` | `discounts` | number, empty = 0 | | |
| `NextDueDate`, `NextCheckAmount` | `nextDue.date`, `nextDue.amount` | date, number | | |
| `TotalInstallments` | (not stored as a field) | | | Only checked; kept in `sheet` |

## Cancellation (only when `CXL` = 1)

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `CancelationReason` | `cancellation.reason` | text | yes | When the contract is **not** cancelled, this column goes to `sheetNotes` (encrypted) instead |
| `TotalPaidManualToCancel` | `cancellation.totalPaid` | number | | |
| `CancelationFees` | `cancellation.fees` | number | | |
| `RefundedAmount` | `cancellation.refunded` | number | | |
| `UsedNightsCost_Cancelation` | `cancellation.usedNightsCost` | number | | |

## Offices and team

| Excel column | Database field | Type / conversion | Encrypted | Notes |
|---|---|---|---|---|
| `Office` | `office` | text | | |
| `OfficeRef` | `officeRef` | text | | |
| `CSOffice` | `csOffice` | text | | |
| `CollectionSV` | `team.collectionSupervisor` | text | | |
| `Collector` | `team.collector` | text | | |
| `Sales` | `team.sales` | text | | |
| `CurrentAccount` | `accountOwner` | text | | |

## Fields set on the website only (never read from or overwritten by an import)

`username` (linked client login), `source`, `createdBy`, `updatedBy`, `websiteNights` (nights of trips
booked on the website), `blocked`, `archived`, `hajjType`, `payments`, `extensions`, `giftOf`,
`giftsAllowed`, `comments`.

Worked out from the stored fields, not stored themselves (`lib/contractCalc.js`): nights balance
= `nights` − `nightsUsed` − `websiteNights`, never below 0; installment totals and balances; paid
percent; last due date.

## Nights change (2026-11-29)

Trips are 9 or 18 nights. On 2026-11-29 every contract whose `nights` was a multiple of 10 was
changed to 9 per 10 (10 → 9, 20 → 18, 30 → 27 …): 15,323 contracts. A full encrypted backup and an
undo list (contract id + old nights only) were saved in `backend/backups/` first.

**Importing an older sheet brings back the old values** (10, 20 …) for the contracts it updates,
because the `Nights` column is copied as it is. Convert the sheet first, or ask for the import
to convert them.
