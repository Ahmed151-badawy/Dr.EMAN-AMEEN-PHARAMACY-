# Dr. Eman Ameen Pharmacy Management System

The till, stock, purchasing and accounts of one pharmacy, in Arabic and English. It runs on a Windows PC with Docker; other PCs on the same network open it in a browser.

| | |
| :--- | :--- |
| Server | Python 3.12, FastAPI, SQLAlchemy 2, Alembic |
| Database | PostgreSQL 16 |
| Screens | React 18, TypeScript, Vite, served by nginx |
| Runs with | Docker Compose: `db`, `api`, `frontend` |

## What it does

- **Selling:** barcode or name search, box / strip / tablet units, the batch that expires first goes first, expired stock is never sold. Cash, card, wallet, pay later and insurance.
- **Cash shifts:** opening cash, money in and out, blind count at closing, difference.
- **Returns and cancellations:** part returns refund exactly what was paid; today's sale can be cancelled by a pharmacist or administrator.
- **Stock:** batches with expiry and cost, write-offs, stock counts (also used for opening stock), a ledger of every movement, low-stock and expiry alerts.
- **Purchasing:** orders, part deliveries, supplier balances and payments.
- **Money:** daily and period profit, expenses, customer debts, insurance claims.
- **Controlled medicines:** required purchaser and prescription details, register with Excel export.
- **Demand forecast:** moving average, weighted average or exponential smoothing of past sales, with reorder suggestions. This is arithmetic, not machine learning.
- **Control:** four roles, discount limits with manager approval, and an activity log that cannot be edited.

Not included: drug interaction warnings (they need a licensed medical database), several branches, electronic invoicing.

## Install

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and copy this folder to the PC.
2. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` (also inside `DATABASE_URL`) and `SECRET_KEY`. The server refuses to start in production with a weak key.
3. Run `scripts\windows\install_pharmacy.bat` and follow the steps. It creates the owner's account and the nightly backup.
4. Open `http://localhost`.

Moving from an older version: [docs/UPGRADE.md](docs/UPGRADE.md).

## Settings (`.env`)

| Name | Meaning | Default |
| :--- | :--- | :--- |
| `BACKUP_COPY_DIR` | Folder for the second copy of every backup: USB drive or another disk | empty |
| `MAX_DISCOUNT_PERCENT_CASHIER` | Largest discount a cashier gives alone | 5 |
| `MAX_DISCOUNT_PERCENT_PHARMACIST` | Largest discount a pharmacist gives alone | 20 |
| `REQUIRE_OPEN_SHIFT` | `true` refuses sales without an open cash shift | `false` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | How long a login lasts | 480 |
| `FRONTEND_PORT`, `API_PORT` | Ports on the PC. The API port is open to this PC only | 80, 8000 |

## Backups

`scripts\windows\backup_database.bat` runs every night at 23:00 if Docker is on. Managers see a warning on every screen when the last good backup is older than 36 hours or there is no second copy. Backup files are **not encrypted**: keep the USB drive somewhere safe. See [docs/BACKUP.md](docs/BACKUP.md) and [docs/RECOVERY.md](docs/RECOVERY.md).

`docker compose exec -T api python scripts/check_data.py` lists records that do not add up. It only reads.

## Code

```text
app/core/            settings, database, money, transactions, search
app/modules/<area>/  api.py, service.py, schemas.py, models.py for each area:
                     alerts audit catalogue credit customers finance forecasting insurance
                     purchasing reports sales shifts stock suppliers system users
alembic/             database migrations
frontend/src/pages/  one file per screen, its parts in a folder of the same name
frontend/src/lib/    addresses, formatting, request ids
scripts/windows/     install, start, stop, backup, restore
tests/               server tests        frontend/e2e/   browser tests
```

Rules worth keeping:

- Stock changes only together with a row in `inventory_movements`, with the batch row locked.
- Money is `Decimal` and rounded in `app/core/money.py`. Reports add up in one place, `finance/service.py`.
- Sales, returns and payments carry a `client_request_id`, so a repeated request is recorded once.
- Changes to prices, users, discounts and stock call `audit.record`.

## Tests

```powershell
pip install -r requirements-dev.txt
$env:TEST_DATABASE_URL = "postgresql+psycopg2://user:password@localhost:5432/pharmacy_test"   # its data is deleted
pytest

cd frontend
npm ci
npm test          # calculations
npm run build
$env:E2E_DATABASE_URL = "postgresql+psycopg2://user:password@localhost:5432/pharmacy_e2e"     # empty and migrated
npm run test:e2e  # real screens against the real server
```

GitHub runs all of them on every pull request.

---

## 🤝 Contributing

Contributions are welcome.

1. Fork the repository and create a feature branch: `git checkout -b feature/your-feature`
2. Make your changes with tests.
3. Run the test suite and linters.
4. Open a pull request describing the change and its motivation.

---

## 👥 Credits

- **Architecture and engineering:** Ahmed Badawy
- **Domain partner:** Dr. Eman Ameen Pharmacy, for workflow validation and deployment testing

---

## 📄 License

Released under the [MIT License](LICENSE).

<div align="center">

<sub>Built to reduce waste, prevent stockouts, and keep patients supplied.</sub>

</div>
