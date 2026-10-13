"""lots de messages : un texte partagé par plusieurs destinataires

Revision ID: 0010
Revises: 0009
"""
import sqlalchemy as sa
from alembic import op

revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'lot_message',
        sa.Column('id_lot', sa.Integer(), primary_key=True),
        sa.Column('objet', sa.String(length=200), nullable=True),
        sa.Column('contenu', sa.Text(), nullable=False),
        sa.Column('modele', sa.String(length=50), nullable=True),
        sa.Column('id_mission', sa.Integer(), sa.ForeignKey('mission.id_mission', ondelete='SET NULL'), nullable=True),
        sa.Column('cree_le', sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    with op.batch_alter_table('message') as batch:
        batch.add_column(sa.Column('id_lot', sa.Integer(), nullable=True))
        batch.create_foreign_key('fk_message_lot', 'lot_message', ['id_lot'], ['id_lot'], ondelete='SET NULL')
        batch.create_index('ix_message_lot', ['id_lot'])


def downgrade() -> None:
    with op.batch_alter_table('message') as batch:
        batch.drop_index('ix_message_lot')
        batch.drop_constraint('fk_message_lot', type_='foreignkey')
        batch.drop_column('id_lot')
    op.drop_table('lot_message')
