"""indisponibilités des intérimaires (congés, autre emploi) pour le planning

Revision ID: 0009
Revises: 0008
"""
import sqlalchemy as sa
from alembic import op

revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'indisponibilite',
        sa.Column('id_indisponibilite', sa.Integer(), primary_key=True),
        sa.Column('id_interimaire', sa.Integer(), sa.ForeignKey('interimaire.id_interimaire', ondelete='CASCADE'), nullable=False),
        sa.Column('debut', sa.DateTime(), nullable=False),
        sa.Column('fin', sa.DateTime(), nullable=False),
        sa.Column('motif', sa.String(length=200), nullable=True),
        sa.Column('cree_le', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint('fin > debut', name='ck_indisponibilite_periode'),
    )
    op.create_index('ix_indisponibilite_interimaire_debut', 'indisponibilite', ['id_interimaire', 'debut'])


def downgrade() -> None:
    op.drop_index('ix_indisponibilite_interimaire_debut', table_name='indisponibilite')
    op.drop_table('indisponibilite')
