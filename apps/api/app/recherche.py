"""Recherche texte des listes : un seul endroit pour la règle.

Règle : chaque mot saisi doit se retrouver (sans tenir compte des majuscules) dans au moins une des
colonnes données ; « jean pau » trouve donc Jean Dupont habitant Pau.

Limite : sur SQLite (développement et tests), la casse n'est ignorée que pour les lettres sans accent ;
PostgreSQL (production) l'ignore aussi pour les lettres accentuées.
"""

from typing import Optional

from sqlalchemy import or_
from sqlalchemy.orm import Query
from sqlalchemy.orm.attributes import InstrumentedAttribute

CARACTERE_ECHAPPEMENT = "\\"


def _echapper(mot: str) -> str:
    """Neutralise les jokers SQL (`%`, `_`) pour que le texte saisi soit cherché tel quel."""
    for special in (CARACTERE_ECHAPPEMENT, "%", "_"):
        mot = mot.replace(special, CARACTERE_ECHAPPEMENT + special)
    return mot


def filtrer_par_texte(q: Query, texte: Optional[str], *colonnes: InstrumentedAttribute) -> Query:
    """Restreint `q` aux lignes dont les colonnes contiennent chaque mot de `texte` ; sans texte, rien ne change."""
    for mot in (texte or "").split():
        motif = f"%{_echapper(mot)}%"
        q = q.filter(or_(*(c.ilike(motif, escape=CARACTERE_ECHAPPEMENT) for c in colonnes)))
    return q
