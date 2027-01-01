# Dr. Eman Ameen Pharmacy: review and refactoring plan

> **Status, January 2027:** phases 0 to 5 are built on the branch `refactor/full-plan`; file names below are those of the old version.
> Still open: installing it in the pharmacy (see [UPGRADE.md](UPGRADE.md)), a second backup disk, a decision on whether the repository should be public, a professional's check of the controlled-medicine rules, and drug interaction warnings, which need a licensed medical database.

Reviewed 1 January 2027. Version: GitHub `main`, commit `9fe4b53` (24 December 2026).

**Verdict: refactor step by step; do not rewrite.** The base is sound: FastAPI, PostgreSQL, migrations, a stock ledger, first-expiry-first-out selling and Arabic/English. The urgent problems are in backups, returns, stock updates and reports.

How to read the evidence:

- **Reproduced**: I ran it through the real API on a throwaway PostgreSQL 18 database. Production uses PostgreSQL 16.
- **Observed**: seen directly on this PC.
- **Code**: found by reading, not run.

## 1. Do these first: this PC

| # | Problem | Evidence |
|---|---|---|
| 1 | **Nightly backups are failing.** Two scheduled tasks ran on 31 December at 23:00 and both returned error 1. One points to `F:\Pharmacy-Deployment`, which no longer exists. The other points to an old copy, `F:\DR.EMAN AMEEN PHARMACY`. The newest backup in the installed folder is from 31 October. | Observed |
| 2 | **Restoring a backup destroys Arabic text.** The dump file is correct, but the restore script's PowerShell pipe turned Arabic into `???` and still reported success. Tested with the same pipe into a local `psql`, not through Docker. | Reproduced |
| 3 | **The installed copy is behind GitHub.** `F:\DR.Eman Ameen` is at 3 November and lacks the 24 December fix that blocks selling expired medicine. | Observed |

If the pharmacy runs on a different PC, check these three points there too.

Until item 2 is fixed, do not use `restore_database.bat` on real data.

## 2. Bugs that change money or stock

| # | Problem | Result | Where |
|---|---|---|---|
| 4 | **Returns can refund twice.** One box drawn from two batches is saved as two lines of "1 box". | Sold 1 box for 30.00; returning both lines refunded 60.00, and stock rose from 110 to 140 tablets | `app/services/sales.py`, `_allocate_fefo_item`, `create_return` |
| 5 | **Daily profit is wrong for boxes and strips.** Daily cost multiplies by boxes sold instead of tablets. | Two boxes: true cost 30.00, daily report 1.00. Daily profit showed 59.00 instead of 30.00 | `app/services/financial.py`, `get_daily_breakdown` |
| 6 | **An order can be received twice** when two requests arrive together; the row is not locked. | Stock doubled in 11 of 12 attempts | `app/services/purchases.py`, `receive_purchase` |
| 7 | **Simultaneous write-offs lose one.** | Stock no longer matched the ledger in 11 of 12 attempts | `write_off_stock` |
| 8 | **Partial receiving closes the order.** | Received 1 of 2 lines; the second was refused (409) | `receive_purchase` |
| 9 | **The same medicine on two lines can crash checkout**, for example a box and strips, when stock is short. | 6 + 6 from a stock of 10 gave error 500. Stock was not damaged | `create_sale` |
| 10 | **A resent checkout creates a second sale.** The button is disabled while saving, but a network retry is not covered. | The same sale sent twice was saved twice | `POST /sales` |
| 11 | **Unit cost is rounded to two decimals.** | Bought for 1,000.00, recorded as 990.00 | `receive_purchase`, `medicine_batches.purchase_price` |
| 12 | **Customer credit after a return disagrees with itself.** | Balance was -100.00 but the ledger line said 0.00 | `create_return` |
| 13 | **A purchase with another product's package unit is accepted** and counted as single units. | 4 boxes recorded as 4 tablets | `create_purchase` |

All ten are reproduced. Past data may already contain errors from items 4 to 8 and 11, so it needs a reconciliation check, not only a code fix. I did not inspect the live database because Docker was not running.

## 3. Security and compliance

| # | Problem | Evidence |
|---|---|---|
| 14 | The login lockout is bypassed by forging one request header: 20 wrong passwords, no block. | Reproduced |
| 15 | Price changes, new users and password resets leave no audit record. | Reproduced |
| 16 | A cashier can give a 100% discount and sell a prescription-only item with no prescription and no warning from the server. | Reproduced |
| 17 | Cashiers receive cost prices from the API. | Reproduced |
| 18 | One-character passwords are accepted, and old logins keep working after a password reset (up to 8 hours). | Reproduced |
| 19 | Searching the controlled-medicines report by invoice number fails with error 500. | Reproduced |
| 20 | When a controlled sale is refused, the cashier sees only "An error occurred" because the screen cannot read the detailed Arabic message. | Code |
| 21 | The GitHub repository is public. The current database password and secret key are **not** in its history, but the full source code is visible. | Observed |

The decree numbers in `app/core/controlled_policy.py` were not checked against official sources. A pharmacist or lawyer should confirm the dispensing rules.

## 4. Speed and maintainability

- **Too many database queries.** With 3,000 test products, the low-stock check took 10.2 seconds and 3,037 queries. A list of 500 products took 4.6 seconds and 1,004 queries.
- **Very large screens.** `Medicines.tsx` is about 3,600 lines; `Customers`, `POS` and `Financial` are over 2,100 each. There are more than 1,800 inline style blocks and no CSS rules that adapt the layout to screen size.
- **One 720 KB JavaScript file** loads every screen at once, plus a 1.6 MB logo.
- **No page addresses.** Refreshing returns to the dashboard and empties the cart.
- **Thin safety net.** The existing tests pass (21 passed and 1 skipped; the 11 expired-stock tests also pass on PostgreSQL; 29 import checks pass when run by hand). None covers the bugs above. Pytest does not discover those 29 checks, and there is no automatic test run on GitHub.
- **Small mismatch** between the database migrations and the models (indexes on three tables).

## 5. Best improvements to add

In order of value to the pharmacy:

1. **Cashier shift and drawer closing:** opening cash, expected cash, counted cash, difference.
2. **Supplier balances:** what is owed, per supplier and per invoice. Only payments are recorded today.
3. **Full stock count:** the current adjustment can only reduce stock.
4. **Cancel a sale or purchase order** with a reason. The statuses exist but nothing sets them.
5. **Discount limits by role**, with manager approval.
6. **Insurance claims:** insurance is only a payment label today.
7. **Arabic search** that treats أ/ا, ة/ه and ى/ي as the same letter.
8. **Drug interaction warnings**, only with a licensed and maintained medical data source.

## 6. Refactoring plan

Each phase is a separate branch and is released only when its "done" check passes.

### Phase 0: protect the data
- Keep one installed folder and one backup task; remove the two stale tasks.
- Write dumps inside the container and copy them out, avoiding the PowerShell pipe. Restore with stop-on-error.
- Add a second copy outside this PC and a visible "last successful backup" warning in the app.
- Update the installed copy to the latest version after a verified backup.

**Done when:** a backup restores into an empty database with matching row counts and intact Arabic.

### Phase 1: fix money and stock (items 4 to 13)
- Write a failing test for each bug before fixing it.
- Record sale lines and returns in base units, and store the refund amount on the return.
- Lock order, batch and sale rows before changing them. Add partial receiving.
- Add a unique request number to checkout, returns and payments.
- Store unit cost with at least four decimals and save the cost on each sale line.
- Use one shared calculation for the summary and daily reports.
- Produce a read-only reconciliation report of past data. The owner approves any correction.

**Done when:** all ten cases pass on PostgreSQL, daily totals equal the summary, and stock equals the ledger for every batch.

### Phase 2: security and audit (items 14 to 21)
- Trust only the client address set by nginx, and count failures per username as well.
- Record who changed what, old value and new value, for prices, users, discounts, credit and write-offs.
- Enforce discount, prescription and cost-price rules on the server.
- Set a minimum password length and end old sessions after a reset.
- Make the repository private if it is not meant to be public.

**Done when:** each role has tests for what it may and may not do.

### Phase 3: clean up the backend
- Organise code by area: catalogue, stock, sales, purchasing, credit, finance, reports.
- Keep database commits in one place so each operation fully succeeds or fully fails.
- Replace per-product queries with grouped queries; add indexes on sale and movement dates.
- Run tests, the migration check and the build on every GitHub push.

**Done when:** the low-stock check uses fewer than 10 queries and takes under one second with 3,000 products.

### Phase 4: clean up the screens
- Start with POS, then Medicines, Customers and Financial. Split each into small components.
- Move inline styles into shared components; add real page addresses; save the cart locally.
- Load screens on demand and compress the logo.
- Add browser tests for sell, return, receive and shift closing.

**Done when:** those four journeys pass in Arabic and English, and no screen file exceeds about 400 lines.

### Phase 5: new features
Build section 5 in order, starting with cashier shifts and supplier balances.

## 7. Not checked

- The live pharmacy database and the running Docker system.
- The screens in a browser, receipt printing and barcode hardware.
- Legal accuracy of the controlled-medicine rules.
- A full security penetration test.
