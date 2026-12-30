# EcoPulse — Carbon Footprint & Supply Chain Tracker

EcoPulse keeps the existing React frontend and Python Flask API while using **MySQL 8 as its only runtime database**. SQLite is used only as a read-only source by the optional migration script; the original `backend\sustainability.db` is not removed.

## Synthetic data notice

The included fixture rows and emission-factor examples are synthetic demonstration data. Their factors, sources, and assumptions are identified in `schema.sql` and the database factor register. They are not verified real-world emissions data and must not be used for corporate reporting or compliance claims without independent validation.

## Architecture

- `frontend\` — React application.
- `backend\app.py` — Flask API; persistent reads and writes go to MySQL.
- `backend\database.py` — MySQL connection, transaction, schema initialization, and factor lookup.
- `schema.sql` — MySQL 8 DDL, synthetic fixture data, and views.
- `queries.sql` — example joins, aggregation, subqueries, date analysis, and transactions.
- `migrate_to_mysql.py` — non-destructive importer from the existing SQLite file.
- `run.py` — initializes MySQL, builds the frontend if needed, then starts Flask.

### Tables

`company_profile`, `suppliers`, `materials`, `facilities`, `products`, `product_stages`, `shipments`, `reduction_targets`, `decarbonization_initiatives`, `anomaly_alerts`, `monthly_emissions`, and `emission_factors`.

### Views

- `v_product_carbon_breakdown` — product lifecycle stage totals and product metadata.
- `v_supplier_leaderboard` — supplier ESG ranking.

The schema uses InnoDB, `utf8mb4`, primary and foreign keys, unique constraints, checks, and indexes. Important links include materials to suppliers, product stages to products/suppliers/facilities, shipments to products, and initiatives to reduction targets. Alert entity references remain text-based because they are polymorphic across entity types.

## Windows setup

### 1. Install and start MySQL 8

Install MySQL Server 8 and ensure the service is running. In MySQL Workbench, connect to your local server and execute:

```sql
CREATE DATABASE ecopulse_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Create or choose a MySQL user with privileges on `ecopulse_ai`. Do not put credentials in source control.

### 2. Configure the environment

From PowerShell in the project root:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Set `DB_HOST`, `DB_PORT`, `DB_USER`, and `DB_PASSWORD` for your MySQL server. Keep `DB_NAME=ecopulse_ai`. Do not share or commit `.env`.

### 3. Install Python dependencies and launch

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python run.py
```

`run.py` initializes the schema and launches the app at `http://localhost:5000`. It does not create the database itself; create `ecopulse_ai` first. Schema or connection failures stop startup and are reported; there is no SQLite fallback. The initial business fixtures are inserted only when the database has no tables. Effective-dated sample factors are added idempotently.

On the first launch, `run.py` builds `frontend\dist` using npm if it does not exist. Install Node.js and npm first. To run the backend and Vite frontend separately, open two PowerShell terminals from the project root.

```powershell
# Terminal 1: Flask backend (connects to MySQL and initializes the schema)
Set-Location backend
python app.py
```

```powershell
# Terminal 2: React + Vite frontend
Set-Location frontend
npm install
npm run dev
```

Vite proxies `/api` requests to `http://127.0.0.1:5000`. Keep the backend terminal running while using the frontend at `http://localhost:5173`.

### 4. Verify

With the app running, open `http://localhost:5000/api/health` and `http://localhost:5000/api/db/status`. The database status reports MySQL and the configured database name. API endpoints such as `/api/dashboard/stats`, `/api/products`, `/api/suppliers`, `/api/shipments`, `/api/targets`, and `/api/anomalies` return database-backed values.

Run tests from the project root:

```powershell
python -m unittest discover -s tests -v
```

The platform integration tests require a running MySQL server and an initialized `ecopulse_ai` database. Do not interpret a skipped or failed connection as a passing integration test.

## Existing SQLite data migration

Back up both databases before importing. Configure `.env`, confirm the MySQL server is running, then run from the project root:

```powershell
python migrate_to_mysql.py
```

The importer opens `backend\sustainability.db` read-only, validates required tables and foreign keys, and inserts source records without overwriting destination data. Duplicate primary or unique keys are skipped and reported for manual review. Other constraint failures abort and roll back the imported rows. The migration does not delete, rename, or modify the SQLite file. If you have records in both databases, reconcile reported key conflicts manually before relying on the combined data.

## SQL resources

Open `schema.sql` in MySQL Workbench for the complete relational model and documented synthetic fixture assumptions. `run.py` applies idempotent DDL during startup; do not drop tables or reset the database to rerun setup. `queries.sql` contains representative DBMS queries, including joins, grouping and `HAVING`, subqueries, aggregates, date-based analysis, and a transaction example.

## Limits and reporting

Emission factors are effective-dated MySQL records and API calculations use those stored values. Values labeled as synthetic remain assumptions, not verified sources. Scenario simulations are estimates, not audited reductions. Validate factors, boundaries, units, and source documentation before using outputs for external reporting.

### Metric definitions

- **Dashboard total:** rounded Scope 1 facility total + Scope 2 facility total + Scope 3 application aggregation. Scope 3 is supplier annual emissions plus shipment emissions; the application does not establish that these datasets are non-overlapping, so the sum is illustrative rather than a verified GHG inventory.
- **Baseline reduction:** `(baseline Scope 1 + 2 + 3 - current dashboard total) / baseline total × 100`; zero when no baseline is configured.
- **Target progress:** `clamp((baseline - current) / (baseline - target) × 100, 0, 100)` when the target is below the baseline; otherwise zero. This measures share of the required reduction achieved, not whether the target is on a time-based trajectory.
- **Alert-weighted data-quality score:** start at 100, subtract 12 for each active Critical alert and 5 for each active Warning alert, with a floor of 35. Open and In Review alerts are active. This is a prioritization heuristic, not ESG assurance, CSRD verification, or an audit result.
- **Alert counts:** Open, In Review, and Resolved are separate database statuses. Total alerts are the sum of those statuses; an In Review alert is not counted as Resolved.
