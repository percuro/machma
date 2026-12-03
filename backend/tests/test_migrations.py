"""The migrations build the schema the models describe, on an empty database and back, and keep
the data of a household that was created with the first release."""

import sqlite3
import tempfile
import unittest
from pathlib import Path

from app.db.database import Base
from tests.migration_support import alembic

# A household as the first release keeps it: two people with accounts and a child without one
HOUSEHOLD_0_1 = """
INSERT INTO users (id, username, display_name, password_hash, is_active, role, placeholder)
    VALUES (1, 'uli', 'Uli', 'x', 1, 'admin', 0), (2, 'sam', 'Sam', 'x', 1, 'user', 0),
    (3, '~placeholder-3', 'Emma', '!', 0, 'user', 1);
INSERT INTO groups (id, name, timezone, day_end_hour) VALUES (1, 'Familie', 'Europe/Vienna', 2),
    (2, 'Home', NULL, 0);
INSERT INTO memberships (group_id, user_id, role, active) VALUES (1, 1, 'admin', 1), (1, 2, 'member', 1),
    (1, 3, 'member', 1), (2, 2, 'admin', 1);
"""


class MigrationTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name) / "app.db"

    def query(self, sql: str) -> list[tuple]:
        connection = sqlite3.connect(self.path)
        try:
            return connection.execute(sql).fetchall()
        finally:
            connection.close()

    def tables(self) -> set[str]:
        rows = self.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        return {name for (name,) in rows}

    def snapshot(self, tables: dict[str, list[str]]) -> dict[str, list[tuple]]:
        return {
            table: self.query(f"SELECT {', '.join(columns)} FROM {table} ORDER BY rowid")
            for table, columns in tables.items()
        }

    def columns(self) -> dict[str, list[str]]:
        return {
            table: [f'"{name}"' for (_, name, *_rest) in self.query(f"PRAGMA table_info({table})")]
            for table in sorted(self.tables() - {"alembic_version"})
        }

    def test_upgrade_creates_every_table_of_the_models(self):
        alembic(self.path, "upgrade", "head")
        self.assertEqual(self.tables() - {"alembic_version"}, set(Base.metadata.tables))

    def test_downgrade_removes_everything(self):
        alembic(self.path, "upgrade", "head")
        alembic(self.path, "downgrade", "base")
        self.assertEqual(self.tables(), {"alembic_version"})

    def test_a_household_of_0_1_survives_the_upgrade_and_the_way_back(self):
        alembic(self.path, "upgrade", "0001")
        connection = sqlite3.connect(self.path)
        connection.executescript(HOUSEHOLD_0_1)
        connection.close()
        columns = self.columns()
        before = self.snapshot(columns)

        alembic(self.path, "upgrade", "head")
        self.assertEqual(self.snapshot(columns), before)

        alembic(self.path, "downgrade", "0001")
        self.assertEqual(self.snapshot(columns), before)


if __name__ == "__main__":
    unittest.main()
