"""affectation : pause (minutes) et note du créneau

Revision ID: 0012
Revises: 0011
"""
import sqlalchemy as sa
from alembic import op

revision = '0012'
down_revision = '0011'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.add_column(sa.Column('pause_minutes', sa.Integer(), server_default='0', nullable=False))
        batch.add_column(sa.Column('note', sa.Text(), nullable=True))
        batch.create_check_constraint('ck_affectation_pause', 'pause_minutes >= 0')


def downgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.drop_constraint('ck_affectation_pause', type_='check')
        batch.drop_column('note')
        batch.drop_column('pause_minutes')
