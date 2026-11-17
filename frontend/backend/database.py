"""MySQL database configuration for the Carbon Footprint & Supply Chain Tracker."""

import os
import re
from contextlib import contextmanager
from datetime import date
from decimal import Decimal

from dotenv import load_dotenv

env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
load_dotenv(env_path)

DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "ecopulse_ai")

TABLES = {
    "company_profile",
    "suppliers",
    "materials",
    "facilities",
    "products",
    "product_stages",
    "shipments",
    "reduction_targets",
    "decarbonization_initiatives",
    "anomaly_alerts",
    "monthly_emissions",
    "emission_factors",
}


class RowDict(dict):
    """Dictionary row that also supports DB-API integer-index access."""

    def __getitem__(self, key):
        if isinstance(key, int):
            try:
                return list(self.values())[key]
            except IndexError:
                return None
        return super().__getitem__(key)


class MySQLCursorWrapper:
    """Adapt question-mark placeholders and dictionary rows for existing queries."""

    def __init__(self, raw_cursor):
        self._cursor = raw_cursor

    def execute(self, query, params=None):
        query = query.replace("?", "%s")
        if params is not None:
            return self._cursor.execute(query, params)
        return self._cursor.execute(query)

    def executemany(self, query, params_seq):
        return self._cursor.executemany(query.replace("?", "%s"), params_seq)

    def fetchone(self):
        row = self._cursor.fetchone()
        return self._normalize_row(row) if row is not None else None

    def fetchall(self):
        return [self._normalize_row(row) for row in self._cursor.fetchall()]

    @staticmethod
    def _normalize_row(row):
        return RowDict({
            key: float(value) if isinstance(value, Decimal) else value
            for key, value in row.items()
        })

    @property
    def lastrowid(self):
        return self._cursor.lastrowid

    @property
    def rowcount(self):
        return self._cursor.rowcount

    def close(self):
        self._cursor.close()

    def __iter__(self):
        return iter(self.fetchall())


class MySQLConnectionWrapper:
    """Connection wrapper that provides dictionary-based MySQL cursors."""

    def __init__(self, raw_connection):
        self._connection = raw_connection

    def cursor(self):
        return MySQLCursorWrapper(self._connection.cursor())

    def commit(self):
        self._connection.commit()

    def rollback(self):
        self._connection.rollback()

    def close(self):
        self._connection.close()


def _validate_database_name():
    if not re.fullmatch(r"[A-Za-z0-9_]+", DB_NAME):
        raise ValueError("DB_NAME may contain only letters, numbers, and underscores.")


def get_mysql_connection():
    """Connect to the configured MySQL database without creating or replacing it."""
    import pymysql
    import pymysql.cursors

    _validate_database_name()
    connection = pymysql.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME,
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
        connect_timeout=3,
    )
    return MySQLConnectionWrapper(connection)


def get_db():
    """Return a MySQL connection; connection failures are surfaced to the caller."""
    return get_mysql_connection()


@contextmanager
def transaction():
    """Commit successful write work and roll back on errors."""
    connection = get_db()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def get_active_engine():
    """Verify MySQL connectivity and return the only supported engine."""
    connection = get_mysql_connection()
    connection.close()
    return "mysql"


def get_emission_factor(factor_category, factor_code, geography="Global"):
    """Read the currently effective factor from MySQL; never substitute a default."""
    connection = get_db()
    try:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT factor_value, unit, source_name, source_url, assumptions
            FROM emission_factors
            WHERE factor_category = ?
              AND factor_code = ?
              AND geography = ?
              AND is_active = 1
              AND valid_from <= ?
              AND (valid_to IS NULL OR valid_to >= ?)
            ORDER BY valid_from DESC
            LIMIT 1
            """,
            (factor_category, factor_code, geography, date.today(), date.today()),
        )
        factor = cursor.fetchone()
        if factor is None:
            raise LookupError(
                f"No active {factor_category} factor '{factor_code}' is configured "
                f"for '{geography}'."
            )
        return dict(factor)
    finally:
        connection.close()


def list_emission_factors():
    """List effective MySQL factor records for calculator controls and audits."""
    connection = get_db()
    try:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT factor_category, factor_code, factor_value, unit, geography,
                   source_name, source_url, assumptions, valid_from, valid_to
            FROM emission_factors
            WHERE is_active = 1
              AND valid_from <= ?
              AND (valid_to IS NULL OR valid_to >= ?)
            ORDER BY factor_category, factor_code, geography
            """,
            (date.today(), date.today()),
        )
        return [dict(row) for row in cursor.fetchall()]
    finally:
        connection.close()


def _schema_statements(schema_content):
    statements = []
    current = []
    for line in schema_content.splitlines():
        trimmed = line.strip()
        if not trimmed or trimmed.startswith("--"):
            continue
        current.append(line)
        if trimmed.endswith(";"):
            statements.append("\n".join(current))
            current = []
    if current:
        raise ValueError("schema.sql contains an unterminated SQL statement.")
    return statements


def _upgrade_stage_relationships(cursor):
    cursor.execute(
        """
        SELECT COLUMN_NAME AS column_name
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'product_stages'
        """
    )
    columns = {row["column_name"] for row in cursor.fetchall()}

    if "supplier_id" not in columns:
        cursor.execute("ALTER TABLE product_stages ADD COLUMN supplier_id INT NULL")
        cursor.execute(
            "ALTER TABLE product_stages ADD INDEX idx_product_stages_supplier (supplier_id)"
        )
        cursor.execute(
            """
            ALTER TABLE product_stages
            ADD CONSTRAINT fk_stages_supplier
            FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
            ON DELETE SET NULL ON UPDATE CASCADE
            """
        )
    if "facility_id" not in columns:
        cursor.execute("ALTER TABLE product_stages ADD COLUMN facility_id INT NULL")
        cursor.execute(
            "ALTER TABLE product_stages ADD INDEX idx_product_stages_facility (facility_id)"
        )
        cursor.execute(
            """
            ALTER TABLE product_stages
            ADD CONSTRAINT fk_stages_facility
            FOREIGN KEY (facility_id) REFERENCES facilities(id)
            ON DELETE SET NULL ON UPDATE CASCADE
            """
        )


def _ensure_material_alternative_triggers(cursor):
    cursor.execute(
        """
        SELECT TRIGGER_NAME AS trigger_name
        FROM information_schema.triggers
        WHERE trigger_schema = DATABASE()
        """
    )
    existing_triggers = {row["trigger_name"] for row in cursor.fetchall()}
    trigger_definitions = {
        "trg_product_stages_exclusive_entity_insert": """
            CREATE TRIGGER trg_product_stages_exclusive_entity_insert
            BEFORE INSERT ON product_stages
            FOR EACH ROW
            BEGIN
                IF NEW.supplier_id IS NOT NULL
                   AND NEW.facility_id IS NOT NULL THEN
                    SIGNAL SQLSTATE '45000'
                        SET MESSAGE_TEXT = 'A product stage cannot link both a supplier and a facility';
                END IF;
            END
        """,
        "trg_product_stages_exclusive_entity_update": """
            CREATE TRIGGER trg_product_stages_exclusive_entity_update
            BEFORE UPDATE ON product_stages
            FOR EACH ROW
            BEGIN
                IF NEW.supplier_id IS NOT NULL
                   AND NEW.facility_id IS NOT NULL THEN
                    SIGNAL SQLSTATE '45000'
                        SET MESSAGE_TEXT = 'A product stage cannot link both a supplier and a facility';
                END IF;
            END
        """,
        "trg_materials_no_self_alternative_insert": """
            CREATE TRIGGER trg_materials_no_self_alternative_insert
            BEFORE INSERT ON materials
            FOR EACH ROW
            BEGIN
                IF NEW.alternative_for_id IS NOT NULL
                   AND NEW.alternative_for_id = NEW.id THEN
                    SIGNAL SQLSTATE '45000'
                        SET MESSAGE_TEXT = 'A material cannot be its own alternative';
                END IF;
            END
        """,
        "trg_materials_no_self_alternative_update": """
            CREATE TRIGGER trg_materials_no_self_alternative_update
            BEFORE UPDATE ON materials
            FOR EACH ROW
            BEGIN
                IF NEW.alternative_for_id IS NOT NULL
                   AND NEW.alternative_for_id = NEW.id THEN
                    SIGNAL SQLSTATE '45000'
                        SET MESSAGE_TEXT = 'A material cannot be its own alternative';
                END IF;
            END
        """,
    }
    for trigger_name, statement in trigger_definitions.items():
        if trigger_name not in existing_triggers:
            cursor.execute(statement)


def init_db(seed_if_empty=True):
    """Apply idempotent MySQL DDL and seed only a completely empty database."""
    schema_file = os.path.join(os.path.dirname(__file__), "..", "schema.sql")
    with open(schema_file, "r", encoding="utf-8") as file:
        statements = _schema_statements(file.read())

    connection = get_mysql_connection()
    try:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT TABLE_NAME AS table_name, TABLE_TYPE AS table_type
            FROM information_schema.tables
            WHERE table_schema = DATABASE()
              AND table_type = 'BASE TABLE'
            """
        )
        existing_tables = {row["table_name"] for row in cursor.fetchall()}
        business_tables = existing_tables - {"emission_factors"}
        has_business_data = False
        for table_name in business_tables:
            cursor.execute(f"SELECT COUNT(*) AS row_count FROM `{table_name}`")
            if cursor.fetchone()["row_count"] > 0:
                has_business_data = True
                break
        should_seed = seed_if_empty and not has_business_data

        for statement in statements:
            normalized_statement = statement.lstrip().upper()
            if normalized_statement.startswith(("CREATE DATABASE ", "USE ")):
                continue
            if normalized_statement.startswith("INSERT ") and not should_seed:
                if not normalized_statement.startswith(
                    "INSERT IGNORE INTO EMISSION_FACTORS "
                ):
                    continue
            cursor.execute(statement)

        _upgrade_stage_relationships(cursor)
        _ensure_material_alternative_triggers(cursor)
        connection.commit()
        print(
            f"[Database] MySQL schema verified in '{DB_NAME}'"
            + (" with synthetic demo fixtures." if should_seed else ".")
        )
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
