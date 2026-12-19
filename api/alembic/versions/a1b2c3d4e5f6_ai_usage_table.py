"""ai_usage table for AI agent cost accounting

Revision ID: a1b2c3d4e5f6
Revises: f6c79fcc304e
Create Date: 2026-12-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'f6c79fcc304e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'ai_usage',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('workspace_id', sa.Integer(), nullable=False),
        sa.Column('agent', sa.String(length=40), nullable=False),
        sa.Column('input_tokens', sa.Integer(), nullable=True),
        sa.Column('output_tokens', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['workspace_id'], ['workspaces.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_ai_usage_workspace_id'), 'ai_usage', ['workspace_id'], unique=False)
    op.create_index('ix_ai_usage_workspace_created', 'ai_usage',
                    ['workspace_id', 'created_at'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_ai_usage_workspace_created', table_name='ai_usage')
    op.drop_index(op.f('ix_ai_usage_workspace_id'), table_name='ai_usage')
    op.drop_table('ai_usage')
