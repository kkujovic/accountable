"""Accounts: the users table, who added and last changed each record, and row level security.

Adds the columns in place, without rebuilding any table: a rebuild on SQLite drops the old
table with foreign keys on, which would set every link to it to null. Alembic can't add a
column with a reference on SQLite, but SQLite itself can, so there it's one ALTER per column.

On Postgres it also switches on row level security, with no policies, for every table, so
Supabase's Data API can't read them with the publishable key (Concern 20).

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-15
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
PEOPLE_COLUMNS = ("created_by", "updated_by")
EARLIER_TABLES = (*RECORD_TABLES, "stage_changes", "alembic_version")


def _is_sqlite() -> bool:
    return op.get_context().dialect.name == "sqlite"


def _add_person_column(table: str, column: str) -> None:
    constraint = f"fk_{table}_{column}_users"
    if _is_sqlite():
        op.execute(
            f"ALTER TABLE {table} ADD COLUMN {column} TEXT "
            f"CONSTRAINT {constraint} REFERENCES users (id) ON DELETE SET NULL"
        )
    else:
        op.add_column(
            table,
            sa.Column(
                column, sa.Text(), sa.ForeignKey("users.id", name=constraint, ondelete="SET NULL")
            ),
        )
    op.create_index(f"ix_{table}_{column}", table, [column])


def _enable_row_level_security(table: str) -> None:
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("display_name", sa.Text()),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
    )
    for table in RECORD_TABLES:
        for column in PEOPLE_COLUMNS:
            _add_person_column(table, column)
    if not _is_sqlite():
        for table in (*EARLIER_TABLES, "users"):
            _enable_row_level_security(table)


def downgrade() -> None:
    # Dropping these columns on SQLite means rebuilding the tables, which clears every link
    # to them (see above). Accountable only migrates forward.
    raise NotImplementedError("0002 can't be downgraded")
