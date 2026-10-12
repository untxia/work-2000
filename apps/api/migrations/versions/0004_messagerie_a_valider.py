"""messagerie : destinataire, objet, résultat d'envoi et file à valider

Revision ID: 0004
Revises: 0003
"""
import sqlalchemy as sa
from alembic import op

revision = '0004'
down_revision = '0003'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('message') as batch:
        batch.alter_column('date_envoi', new_column_name='cree_le')
        batch.alter_column('id_envoi', existing_type=sa.Integer(), nullable=True)
        batch.add_column(sa.Column('destinataire_type', sa.String(length=20), nullable=True))
        batch.add_column(sa.Column('destinataire_id', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('objet', sa.String(length=200), nullable=True))
        batch.add_column(sa.Column('erreur', sa.Text(), nullable=True))
        batch.add_column(sa.Column('fournisseur', sa.String(length=30), nullable=True))
        batch.add_column(sa.Column('envoye_le', sa.DateTime(), nullable=True))

    # Les messages existants étaient adressés à l'entreprise de leur envoi et jamais partis.
    op.execute(
        "UPDATE message SET destinataire_type = 'entreprise', "
        "destinataire_id = (SELECT id_entreprise FROM envoi_profil "
        "WHERE envoi_profil.id_envoi = message.id_envoi)"
    )
    op.execute("UPDATE message SET statut = 'a_valider' WHERE statut = 'en_attente'")

    with op.batch_alter_table('message') as batch:
        batch.alter_column('destinataire_type', existing_type=sa.String(length=20), nullable=False)
        batch.alter_column('destinataire_id', existing_type=sa.Integer(), nullable=False)
        batch.create_check_constraint(
            'ck_message_statut', "statut IN ('a_valider','envoye','echec','refuse')")
        batch.create_check_constraint(
            'ck_message_destinataire_type', "destinataire_type IN ('candidat','interimaire','entreprise')")
        batch.create_index('ix_message_statut', ['statut'])


def downgrade() -> None:
    # Les contraintes d'abord : l'ancien statut « en_attente » n'est pas autorisé par ck_message_statut.
    with op.batch_alter_table('message') as batch:
        batch.drop_index('ix_message_statut')
        batch.drop_constraint('ck_message_destinataire_type', type_='check')
        batch.drop_constraint('ck_message_statut', type_='check')

    # L'ancien modèle exige un envoi : les messages sans envoi (prévenances, messages libres) sont perdus.
    op.execute("DELETE FROM message WHERE id_envoi IS NULL")
    op.execute("UPDATE message SET statut = 'en_attente'")

    with op.batch_alter_table('message') as batch:
        batch.drop_column('envoye_le')
        batch.drop_column('fournisseur')
        batch.drop_column('erreur')
        batch.drop_column('objet')
        batch.drop_column('destinataire_id')
        batch.drop_column('destinataire_type')
        batch.alter_column('id_envoi', existing_type=sa.Integer(), nullable=False)
        batch.alter_column('cree_le', new_column_name='date_envoi')
