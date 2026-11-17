"""Non-destructive import of the existing SQLite records into MySQL."""

import os
import sqlite3

import pymysql

from backend import database

SQLITE_PATH = os.path.join(
    os.path.dirname(__file__), "backend", "sustainability.db"
)

TABLES_IN_ORDER = [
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
]


def _source_connection():
    if not os.path.isfile(SQLITE_PATH):
        raise FileNotFoundError(f"SQLite source database not found: {SQLITE_PATH}")
    source = sqlite3.connect(f"file:{SQLITE_PATH}?mode=ro", uri=True)
    source.row_factory = sqlite3.Row
    return source


def migrate():
    source = _source_connection()
    target = None
    try:
        source_tables = {
            row["name"]
            for row in source.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' "
                "AND name NOT LIKE 'sqlite_%'"
            )
        }
        missing_tables = set(TABLES_IN_ORDER) - source_tables
        if missing_tables:
            raise RuntimeError(
                "SQLite database is missing required tables: "
                + ", ".join(sorted(missing_tables))
            )

        violations = source.execute("PRAGMA foreign_key_check").fetchall()
        if violations:
            raise RuntimeError(
                f"SQLite source has {len(violations)} foreign-key violation(s); "
                "repair the source before importing."
            )

        # Apply only additive/idempotent MySQL DDL and factor fixtures. Do not
        # seed demo business rows into the destination before importing.
        database.init_db(seed_if_empty=False)
        target = database.get_db()
        cursor = target.cursor()
        inserted_counts = {}
        duplicate_counts = {}

        for table in TABLES_IN_ORDER:
            source_rows = source.execute(f'SELECT * FROM "{table}"')
            source_columns = [column[0] for column in source_rows.description]

            cursor.execute(f"SELECT * FROM `{table}` LIMIT 0")
            target_columns = {column[0] for column in cursor._cursor.description}
            missing_columns = set(source_columns) - target_columns
            if missing_columns:
                raise RuntimeError(
                    f"MySQL table '{table}' is missing columns required by the "
                    "SQLite data: " + ", ".join(sorted(missing_columns))
                )

            quoted_columns = ", ".join(f"`{column}`" for column in source_columns)
            placeholders = ", ".join(["%s"] * len(source_columns))
            insert_sql = (
                f"INSERT INTO `{table}` ({quoted_columns}) "
                f"VALUES ({placeholders})"
            )
            inserted = 0
            duplicates = 0

            for row in source_rows:
                try:
                    cursor._cursor.execute(insert_sql, tuple(row))
                    inserted += 1
                except pymysql.err.IntegrityError as error:
                    if not error.args or error.args[0] != 1062:
                        raise RuntimeError(
                            f"Import rejected a row in '{table}' due to a "
                            "constraint violation; no migration rows were committed."
                        ) from error
                    duplicates += 1

            inserted_counts[table] = inserted
            duplicate_counts[table] = duplicates

        target.commit()
        total_inserted = sum(inserted_counts.values())
        total_duplicates = sum(duplicate_counts.values())
        print(f"Imported {total_inserted} SQLite row(s) into MySQL '{database.DB_NAME}'.")
        if total_duplicates:
            print(
                f"Preserved existing MySQL data: {total_duplicates} source row(s) "
                "were skipped because a primary or unique key already exists. "
                "Review those conflicts manually if both records are needed."
            )
        for table in TABLES_IN_ORDER:
            print(
                f"  {table}: {inserted_counts[table]} inserted; "
                f"{duplicate_counts[table]} existing-key conflict(s)"
            )
    except Exception:
        if target is not None:
            target.rollback()
        raise
    finally:
        source.close()
        if target is not None:
            target.close()


if __name__ == "__main__":
    try:
        migrate()
    except pymysql.MySQLError as error:
        code = error.args[0] if error.args else "unknown"
        print(
            f"MySQL migration failed with {type(error).__name__} "
            f"(error code: {code}). Check the server and .env settings."
        )
        raise SystemExit(1) from error
