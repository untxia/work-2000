"""annonces de mission (message lié à une mission) et motif d'absence d'une affectation

Revision ID: 0008
Revises: 0007
"""
import sqlalchemy as sa
from alembic import op

revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('affectation') as batch:
        batch.add_column(sa.Column('motif_absence', sa.Text(), nullable=True))
    with op.batch_alter_table('message') as batch:
        batch.add_column(sa.Column('id_mission', sa.Integer(), nullable=True))
        batch.create_foreign_key('fk_message_mission', 'mission', ['id_mission'], ['id_mission'], ondelete='SET NULL')


def downgrade() -> None:
    with op.batch_alter_table('message') as batch:
        batch.drop_constraint('fk_message_mission', type_='foreignkey')
        batch.drop_column('id_mission')
    with op.batch_alter_table('affectation') as batch:
        batch.drop_column('motif_absence')
