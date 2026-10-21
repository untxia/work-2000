"""Fichiers de déploiement Vercel : ils doivent rester d'accord avec l'API."""

from pathlib import Path

RACINE = Path(__file__).resolve().parents[3]


def _dependances(chemin: Path) -> list[str]:
    lignes = chemin.read_text(encoding="utf-8").splitlines()
    return [ligne.strip() for ligne in lignes if ligne.strip() and not ligne.startswith("#")]


def test_les_dependances_de_la_fonction_vercel_sont_celles_de_l_api():
    assert _dependances(RACINE / "requirements.txt") == _dependances(RACINE / "apps/api/requirements.txt")
