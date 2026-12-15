"""relevés d'heures : heures réelles saisies puis validées par le client ou l'agence

Revision ID: 0018
Revises: 0017
"""
import sqlalchemy as sa
from alembic import op

revision = '0018'
down_revision = '0017'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('releve_heures',
    sa.Column('id_releve', sa.Integer(), nullable=False),
    sa.Column('id_affectation', sa.Integer(), nullable=False),
    sa.Column('debut', sa.DateTime(), nullable=False),
    sa.Column('fin', sa.DateTime(), nullable=False),
    sa.Column('pause_minutes', sa.Integer(), server_default='0', nullable=False),
    sa.Column('statut', sa.String(length=20), server_default='saisi', nullable=False),
    sa.Column('saisi_par', sa.String(length=20), server_default='interimaire', nullable=False),
    sa.Column('saisi_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('valide_par', sa.String(length=20), nullable=True),
    sa.Column('valide_le', sa.DateTime(), nullable=True),
    sa.Column('motif_contestation', sa.String(length=200), nullable=True),
    sa.CheckConstraint("saisi_par IN ('interimaire','agence')", name='ck_releve_saisi_par'),
    sa.CheckConstraint("statut IN ('saisi','valide','conteste')", name='ck_releve_statut'),
    sa.CheckConstraint("valide_par IS NULL OR valide_par IN ('client','agence')", name='ck_releve_valide_par'),
    sa.CheckConstraint('fin > debut', name='ck_releve_periode'),
    sa.CheckConstraint('pause_minutes >= 0', name='ck_releve_pause'),
    sa.ForeignKeyConstraint(['id_affectation'], ['affectation.id_affectation'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_releve'),
    sa.UniqueConstraint('id_affectation')
    )
    op.create_index('ix_releve_statut', 'releve_heures', ['statut'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_releve_statut', table_name='releve_heures')
    op.drop_table('releve_heures')
