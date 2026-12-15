"""Rappels automatiques de l'agent : contrats à signer, heures à saisir ou à corriger, heures à valider par le client.

L'agent **prépare** les messages, un humain les **valide** d'un clic dans « Messages » (comme tout message). Les points à
relancer viennent de la veille (`services/vigilance.py`), qui reste la seule règle de « qu'est-ce qui est en retard » :
un point jugé « pas pertinent » par l'agence n'est pas relancé.

Règles :
- une personne reçoit au plus un message par type de rappel (la liste de ses créneaux est regroupée), une entreprise un
  seul pour toutes ses heures à valider ;
- pas de nouveau rappel tant qu'un autre du même type attend d'être validé, ni avant `DELAI_RAPPEL` après le dernier
  (même refusé : l'agence a dit non) ;
- au plus `RAPPELS_MAX` rappels du même type par destinataire sur `FENETRE_RAPPELS` : au-delà, c'est à l'agence d'appeler ;
- une personne sans consentement de contact, ou sans coordonnées pour son canal, n'est pas relancée.

Limites : le contrat de mise à disposition (côté client) n'étant pas généré par Vyra, aucun rappel de signature ne part vers
les entreprises ; leur rappel porte sur la validation des heures. Le lien du portail est secret et n'est jamais redonné :
le message renvoie au lien déjà transmis.
"""

import logging
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.services import messagerie, templates, vigilance

logger = logging.getLogger(__name__)

DELAI_RAPPEL = timedelta(days=2)
FENETRE_RAPPELS = timedelta(days=14)
RAPPELS_MAX = 3

#: Type de constat de la veille → modèle de message envoyé à la personne concernée.
MODELES_PERSONNE = {
    "contrat_non_signe": "rappel_signature_contrat",
    "releve_manquant": "rappel_heures_a_saisir",
    "releve_conteste": "rappel_heures_a_corriger",
}
MODELE_ENTREPRISE = "rappel_validation_heures"

RAISON_CONSENTEMENT = "sans consentement de contact"
RAISON_COORDONNEES = "sans coordonnées pour son canal"
RAISON_DEJA_RELANCE = "déjà relancé récemment"
RAISON_ASSEZ_RELANCE = "relancé plusieurs fois : à appeler"


@dataclass
class Rappels:
    """Résultat d'une préparation : les messages créés et, par raison, ceux qui n'ont pas été préparés."""

    messages: list[m.Message] = field(default_factory=list)
    ignores: dict[str, int] = field(default_factory=lambda: defaultdict(int))


def _lien_espace() -> str:
    base = settings.url_publique.rstrip("/") if settings.url_publique else None
    return f"{base}/mon-espace" if base else "adresse de votre espace personnel"


def _a_relancer(db: Session, modele: str, destinataire: messagerie.Destinataire, maintenant: datetime) -> str | None:
    """Raison de ne pas relancer maintenant, ou `None`."""
    precedents = (
        db.query(m.Message)
        .filter(
            m.Message.template_id == modele,
            m.Message.destinataire_type == destinataire.type,
            m.Message.destinataire_id == destinataire.id,
            m.Message.cree_le >= maintenant - FENETRE_RAPPELS,
        )
        .all()
    )
    en_attente = any(p.statut == "a_valider" for p in precedents)
    recent = any(p.cree_le >= maintenant - DELAI_RAPPEL for p in precedents)
    if en_attente or recent:
        return RAISON_DEJA_RELANCE
    if len(precedents) >= RAPPELS_MAX:
        return RAISON_ASSEZ_RELANCE
    return None


def _preparer_un(
    db: Session, resultat: Rappels, modele: str, type_: str, id_: int, lignes: list[str], maintenant: datetime
) -> None:
    destinataire = messagerie.charger_destinataire(db, type_, id_)
    canal = destinataire.canal_prefere or "email"
    if not destinataire.contactable:
        resultat.ignores[RAISON_CONSENTEMENT] += 1
        return
    if not (destinataire.email if canal == "email" else destinataire.telephone):
        resultat.ignores[RAISON_COORDONNEES] += 1
        return
    raison = _a_relancer(db, modele, destinataire, maintenant)
    if raison:
        resultat.ignores[raison] += 1
        return
    valeurs = {**messagerie.variables_automatiques(destinataire), "liste": "\n".join(f"- {x}" for x in lignes),
               "lien": _lien_espace()}
    resultat.messages.append(
        messagerie.creer_message(
            db,
            destinataire_type=type_,
            destinataire_id=id_,
            canal=canal,
            modele=modele,
            objet=templates.rendre_objet(modele, **valeurs),
            contenu=templates.rendre(modele, **valeurs),
        )
    )


def preparer(db: Session, maintenant: datetime | None = None) -> Rappels:
    """Prépare (sans les envoyer) les messages de rappel des points en retard. Ne valide rien : un humain le fait."""
    maintenant = maintenant or heure.maintenant()
    par_personne: dict[tuple[str, int], list[str]] = defaultdict(list)
    par_entreprise: dict[int, list[str]] = defaultdict(list)
    for constat, _ in vigilance.constats(db, maintenant):
        if constat.type in MODELES_PERSONNE:
            par_personne[(MODELES_PERSONNE[constat.type], constat.id_cible)].append(constat.detail)
        elif constat.type == "releve_non_valide":
            mission = db.get(m.Mission, constat.id_cible)
            par_entreprise[mission.id_entreprise].append(constat.detail)

    resultat = Rappels()
    for (modele, id_interimaire), lignes in par_personne.items():
        _preparer_un(db, resultat, modele, "interimaire", id_interimaire, lignes, maintenant)
    for id_entreprise, lignes in par_entreprise.items():
        _preparer_un(db, resultat, MODELE_ENTREPRISE, "entreprise", id_entreprise, lignes, maintenant)
    db.commit()
    return resultat


def main() -> None:
    """Tâche planifiée (chaque matin par exemple) : prépare les rappels, à valider ensuite dans « Messages »."""
    from app.database import SessionLocal

    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        r = preparer(db)
    print(f"{len(r.messages)} rappel(s) préparé(s) ; ignorés : {dict(r.ignores) or 'aucun'}")


if __name__ == "__main__":
    main()
