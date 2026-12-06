"""add reviewed column to suspicious_events

Revision ID: 003_add_reviewed_to_suspicious_events
Revises: 002_add_performance_composite_indexes
Create Date: 2026-12-06 11:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '003_add_reviewed_to_suspicious_events'
down_revision: Union[str, None] = '002_add_performance_composite_indexes'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'suspicious_events',
        sa.Column('reviewed', sa.Boolean(), nullable=False, server_default=sa.false())
    )
    op.create_index('ix_suspicious_events_reviewed', 'suspicious_events', ['reviewed'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_suspicious_events_reviewed', table_name='suspicious_events')
    op.drop_column('suspicious_events', 'reviewed')
