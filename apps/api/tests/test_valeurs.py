"""Les listes de valeurs ont une source unique : valeurs.py."""

from typing import get_args

from sqlalchemy import CheckConstraint

from app import valeurs
from app.models import EnvoiProfil, Mission


def _conditions(modele) -> dict[str, str]:
    """Condition SQL de chaque contrainte CHECK nommée d'une table."""
    return {
        str(c.name): str(c.sqltext)
        for c in modele.__table__.constraints
        if isinstance(c, CheckConstraint) and c.name
    }


def test_en_liste_produit_la_condition_sql():
    assert valeurs.en_liste("canal", valeurs.CANAUX) == "canal IN ('email','sms','whatsapp')"
    assert valeurs.en_liste("c", ("a",), nullable=True) == "c IS NULL OR c IN ('a')"


def test_les_types_de_l_api_suivent_les_tuples():
    assert get_args(valeurs.Canal) == valeurs.CANAUX
    assert get_args(valeurs.StatutMission) == valeurs.STATUTS_MISSION


def test_les_contraintes_de_la_base_suivent_les_tuples():
    assert _conditions(EnvoiProfil)["ck_envoi_statut"] == valeurs.en_liste("statut", valeurs.STATUTS_ENVOI)
    assert _conditions(Mission)["ck_mission_statut"] == valeurs.en_liste("statut", valeurs.STATUTS_MISSION)
