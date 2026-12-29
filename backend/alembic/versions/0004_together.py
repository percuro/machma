"""Someone takes a task, steps in a task, done together

Adds only: three new tables. No existing table is changed, so a database of an earlier release
keeps every row as it was.

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-29 16:30:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0004"
down_revision: Union[str, Sequence[str], None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "task_steps",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("task_id", sa.Integer(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("done_mark", sa.String(length=24), nullable=True),
        sa.ForeignKeyConstraint(["group_id"], ["groups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("task_steps", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_task_steps_group_id"), ["group_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_task_steps_task_id"), ["task_id"], unique=False)

    op.create_table(
        "task_takes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("task_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("mark", sa.String(length=24), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["group_id"], ["groups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("task_id", name="uq_task_take"),
    )
    with op.batch_alter_table("task_takes", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_task_takes_group_id"), ["group_id"], unique=False)

    op.create_table(
        "completion_partners",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("completion_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["completion_id"], ["completions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["group_id"], ["groups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("completion_partners", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_completion_partners_completion_id"), ["completion_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_completion_partners_group_id"), ["group_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_completion_partners_user_id"), ["user_id"], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("completion_partners", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_completion_partners_user_id"))
        batch_op.drop_index(batch_op.f("ix_completion_partners_group_id"))
        batch_op.drop_index(batch_op.f("ix_completion_partners_completion_id"))

    op.drop_table("completion_partners")
    with op.batch_alter_table("task_takes", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_task_takes_group_id"))

    op.drop_table("task_takes")
    with op.batch_alter_table("task_steps", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_task_steps_task_id"))
        batch_op.drop_index(batch_op.f("ix_task_steps_group_id"))

    op.drop_table("task_steps")
