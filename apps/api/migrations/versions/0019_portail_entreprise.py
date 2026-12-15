"""portail entreprise

Revision ID: 0019
Revises: 0018
"""
from alembic import op
import sqlalchemy as sa


revision = '0019'
down_revision = '0018'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('acces_entreprise',
    sa.Column('id_acces', sa.Integer(), nullable=False),
    sa.Column('id_entreprise', sa.Integer(), nullable=False),
    sa.Column('empreinte', sa.String(length=64), nullable=False),
    sa.Column('libelle', sa.String(length=80), nullable=True),
    sa.Column('cree_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.Column('expire_le', sa.DateTime(), nullable=False),
    sa.Column('revoque_le', sa.DateTime(), nullable=True),
    sa.Column('dernier_acces', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['id_entreprise'], ['entreprise_utilisatrice.id_entreprise'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id_acces'),
    sa.UniqueConstraint('empreinte')
    )
    op.create_index(op.f('ix_acces_entreprise_id_entreprise'), 'acces_entreprise', ['id_entreprise'], unique=False)
    with op.batch_alter_table('mission') as batch:
        batch.add_column(sa.Column('origine', sa.String(length=20), server_default='agence', nullable=False))
        batch.add_column(sa.Column('precisions', sa.Text(), nullable=True))
        batch.create_check_constraint('ck_mission_origine', "origine IN ('agence', 'entreprise')")


def downgrade() -> None:
    with op.batch_alter_table('mission') as batch:
        batch.drop_constraint('ck_mission_origine', type_='check')
        batch.drop_column('precisions')
        batch.drop_column('origine')
    op.drop_index(op.f('ix_acces_entreprise_id_entreprise'), table_name='acces_entreprise')
    op.drop_table('acces_entreprise')
