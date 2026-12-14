"""Indexing can't silently regress: assert key indexes/uniques in metadata,
and that every table's DDL compiles for MySQL 8 (production database)."""
from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateIndex, CreateTable

from app.db import Base
import app.models  # noqa: F401

TABLES = Base.metadata.tables


def _index_columns(table_name):
    return {tuple(c.name for c in ix.columns) for ix in TABLES[table_name].indexes}


def _unique_columns(table_name):
    cols = set()
    for constraint in TABLES[table_name].constraints:
        if constraint.__class__.__name__ == "UniqueConstraint":
            cols.add(tuple(c.name for c in constraint.columns))
    for col in TABLES[table_name].columns:
        if col.unique:
            cols.add((col.name,))
    return cols


def test_unique_constraints():
    assert ("email",) in _unique_columns("users")
    assert ("slug",) in _unique_columns("workspaces")  # feedback slug
    assert ("token_hash",) in _unique_columns("password_reset_tokens")


def test_foreign_keys_indexed():
    for table in TABLES.values():
        indexed_first = {cols[0] for cols in _index_columns(table.name)}
        for col in table.columns:
            if col.foreign_keys:
                assert col.name in indexed_first, \
                    f"{table.name}.{col.name} (FK) has no index"


def test_composite_indexes_for_real_queries():
    expected = {
        "contacts": {("workspace_id", "name"), ("workspace_id", "phone")},
        "deals": {("workspace_id", "stage"), ("workspace_id", "assignee_id")},
        "tasks": {("workspace_id", "assignee_id", "due_date"),
                  ("workspace_id", "done", "due_date")},
        "invoices": {("workspace_id", "status")},
        "feedback": {("workspace_id", "created_at")},
        "activities": {("contact_id", "created_at")},
        "invites": {("workspace_id", "email")},
        "users": {("workspace_id",)},  # team member list (no memberships table)
    }
    for table_name, wanted in expected.items():
        have = _index_columns(table_name)
        assert wanted <= have, f"{table_name} missing {wanted - have}"


def test_ddl_compiles_for_mysql():
    dialect = mysql.dialect()
    for table in TABLES.values():
        ddl = str(CreateTable(table).compile(dialect=dialect))
        assert "CREATE TABLE" in ddl
        for ix in table.indexes:
            assert "INDEX" in str(CreateIndex(ix).compile(dialect=dialect))
    # No SQLite-only types: every String column has an explicit length.
    for table in TABLES.values():
        for col in table.columns:
            if col.type.__class__.__name__ == "String":
                assert col.type.length, f"{table.name}.{col.name} String without length"
