"""veille de l'agent : avis de l'humain sur les constats (utile, pas pertinent)

Revision ID: 0016
Revises: 0015
"""
import sqlalchemy as sa
from alembic import op

revision = '0016'
down_revision = '0015'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'agent_avis',
        sa.Column('id_avis', sa.Integer(), nullable=False),
        sa.Column('cle', sa.String(length=120), nullable=False),
        sa.Column('type_constat', sa.String(length=40), nullable=False),
        sa.Column('avis', sa.String(length=10), nullable=False),
        sa.Column('donne_le', sa.DateTime(), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('jusqu_au', sa.DateTime(), nullable=True),
        sa.CheckConstraint("avis IN ('utile','inutile')", name='ck_agent_avis'),
        sa.PrimaryKeyConstraint('id_avis'),
    )
    op.create_index('ix_agent_avis_cle', 'agent_avis', ['cle'])


def downgrade() -> None:
    op.drop_index('ix_agent_avis_cle', table_name='agent_avis')
    op.drop_table('agent_avis')
