"""add password hash for persistent credential authentication

Revision ID: 8d4f92a10f2b
Revises: 373142cc1b6a
"""
from alembic import op
import sqlalchemy as sa

revision = "8d4f92a10f2b"
down_revision = "373142cc1b6a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(sa.Column("password_hash", sa.String(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("password_hash")
