"""add assigned_to column to suspicious_events

Revision ID: 004_add_assigned_to_suspicious_events
Revises: 003_add_reviewed_to_suspicious_events
Create Date: 2026-12-06 13:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '004_add_assigned_to_suspicious_events'
down_revision: Union[str, None] = '003_add_reviewed_to_suspicious_events'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'suspicious_events',
        sa.Column('assigned_to', sa.String(length=128), nullable=True)
    )
    op.create_index('ix_suspicious_events_assigned_to', 'suspicious_events', ['assigned_to'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_suspicious_events_assigned_to', table_name='suspicious_events')
    op.drop_column('suspicious_events', 'assigned_to')
