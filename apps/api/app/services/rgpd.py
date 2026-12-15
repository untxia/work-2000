"""Conservation des données personnelles : prévenance puis suppression.

Règle du schéma fonctionnel : une personne dont le dernier contact date de plus de
RGPD_RETENTION_JOURS (2 ans) est supprimée, après une prévenance envoyée au moins
RGPD_PREAVIS_JOURS (30 jours) avant.

Fonctionnement, en trois temps :
1. `echeances` liste qui doit être prévenu et qui peut être supprimé ;
2. `prevenir` enregistre qu'une personne a été prévenue (à appeler une fois le message parti) ;
3. `purger` anonymise ceux dont la prévenance est échue. Par défaut il ne fait que simuler.

Définition retenue de « dernier contact » (à confirmer, voir docs/CAHIER_DE_BORD.md) :
création de la fiche, consentement donné, envoi de son profil à une entreprise, validation
d'une affectation, activité dans son espace personnel (profil modifié, réponse à un créneau, absence déclarée,
pièce déposée). Tout nouveau contact remet à zéro la prévenance. Pour changer cette
définition, appeler `enregistrer_contact` aux endroits voulus ; c'est le seul point d'entrée.

Pièces d'identité et autres pièces du dossier : conservées tant que la personne est inscrite à l'agence, effacées avec
tout le reste dès qu'elle ne l'est plus, c'est-à-dire quand sa fiche est supprimée (par l'agence, par la personne
elle-même depuis son espace avec « Me désinscrire », ou par la purge ci-dessous).

Ne sont jamais purgées les personnes en relation en cours : intérimaire avec une affectation
validée qui n'est pas terminée. Ne sont pas couvertes : les entreprises (pas de suppression
logique à ce jour) et les envois déjà tracés, conservés sans identité (décision à prendre).
"""

import argparse
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Literal

from sqlalchemy.orm import Session, object_session

from app import heure
from app import models as m
from app.config import settings

TypePersonne = Literal["candidat", "interimaire"]


@dataclass(frozen=True)
class Echeance:
    type: TypePersonne
    id: int
    nom: str
    dernier_contact: datetime
    prevenu_le: datetime | None
    #: Date à partir de laquelle la suppression est possible (rétention écoulée et préavis respecté).
    suppression_possible_le: datetime


def enregistrer_contact(personne: m.Candidat | m.Interimaire, quand: datetime | None = None) -> None:
    """Note un contact : repousse l'échéance et annule une prévenance déjà faite."""
    personne.date_dernier_contact = quand or heure.maintenant()
    personne.prevenu_le = None


def _effacer_les_traces(personne: m.Candidat | m.Interimaire, type_: TypePersonne, id_: int) -> None:
    """Ce qui nomme encore la personne ailleurs que sur sa fiche : son compte, les messages qu'on lui a écrits, les avis
    de la veille qui la visent. Le compte reste (le lien avec la fiche) mais n'ouvre plus rien et ne la nomme plus."""
    db = object_session(personne)
    if db is None:
        return
    compte = (
        db.query(m.Utilisateur)
        .filter((m.Utilisateur.id_interimaire if type_ == "interimaire" else m.Utilisateur.id_candidat) == id_)
        .first()
    )
    if compte is not None:
        compte.email = f"supprime-compte-{compte.id_utilisateur}@anonyme.invalid"
        compte.nom = "Anonyme"
        compte.actif = False
        compte.mot_de_passe_hash = "supprime"  # aucun mot de passe ne correspond plus
    for message in db.query(m.Message).filter(m.Message.destinataire_type == type_, m.Message.destinataire_id == id_):
        message.objet = None
        message.contenu = "Message effacé (droit à l'oubli)"
    db.query(m.AgentAvis).filter(m.AgentAvis.cle.like(f"%:{type_}:{id_}:%")).delete(synchronize_session=False)


def anonymiser_candidat(c: m.Candidat, quand: datetime | None = None) -> None:
    """Droit à l'oubli : efface l'identité et ce qui la nomme ailleurs, garde l'historique des envois sans identité."""
    c.supprime_le = quand or heure.maintenant()
    c.prenom, c.nom = "Anonyme", "Anonyme"
    c.email = f"supprime-{c.id_candidat}@anonyme.invalid"
    c.telephone = None
    c.canal_prefere = None
    c.consentement_envoi = False
    c.prevenu_le = None
    _effacer_les_traces(c, "candidat", c.id_candidat)


def anonymiser_interimaire(i: m.Interimaire, quand: datetime | None = None) -> None:
    """Droit à l'oubli : efface identité, coordonnées, RIB, sécu, pièces, coffre-fort, messages à l'agence,
    indisponibilités et texte libre des créneaux (notes, motifs, qui peuvent contenir une donnée de santé) ;
    le planning reste, sans identité.

    Limite : un contrat **signé** est conservé tel quel (il nomme encore la personne) car l'agence doit garder les
    contrats de mission ; la durée et la forme de cette conservation sont à valider avec le service juridique
    (voir « Pièges connus » d'ARCHITECTURE.md). Les contrats non signés ou annulés sont supprimés."""
    i.supprime_le = quand or heure.maintenant()
    i.prenom, i.nom = "Anonyme", "Anonyme"
    i.email = f"supprime-interimaire-{i.id_interimaire}@anonyme.invalid"
    i.telephone = i.localisation = i.permis_conduire = None
    i.rib = i.numero_secu = None
    i.canal_prefere = None
    i.consentement_contact = False
    i.prevenu_le = None
    i.documents.clear()
    i.coffre.clear()
    i.messages_agence.clear()
    i.indisponibilites.clear()
    for a in i.affectations:
        a.note = a.reponse_motif = None
        if a.releve is not None:
            a.releve.motif_contestation = None
        for obligation in a.obligations:
            if obligation.contrat is not None and obligation.contrat.statut != "signe":
                obligation.contrat = None
        if a.motif_absence:
            a.motif_absence = "Absence"  # reste renseigné : il sert à ne pas reproposer la personne sur la mission
    _effacer_les_traces(i, "interimaire", i.id_interimaire)


def relation_en_cours(i: m.Interimaire, maintenant: datetime) -> bool:
    return any(a.statut == "valide" and a.fin >= maintenant for a in i.affectations)


def _echeance(type_: TypePersonne, id_: int, nom: str, contact: datetime, prevenu: datetime | None) -> Echeance:
    expire = contact + timedelta(days=settings.rgpd_retention_jours)
    delai = prevenu + timedelta(days=settings.rgpd_preavis_jours) if prevenu else None
    possible = max(expire, delai) if delai else expire
    return Echeance(type_, id_, nom, contact, prevenu, possible)


def _personnes(db: Session, maintenant: datetime) -> list[Echeance]:
    """Personnes actives hors relation en cours, avec leur échéance."""
    resultat = []
    for c in db.query(m.Candidat).filter(m.Candidat.supprime_le.is_(None)):
        resultat.append(
            _echeance("candidat", c.id_candidat, f"{c.prenom} {c.nom}", c.date_dernier_contact, c.prevenu_le)
        )
    for i in db.query(m.Interimaire).filter(m.Interimaire.supprime_le.is_(None)):
        if not relation_en_cours(i, maintenant):
            resultat.append(
                _echeance("interimaire", i.id_interimaire, f"{i.prenom} {i.nom}", i.date_dernier_contact, i.prevenu_le)
            )
    return resultat


def echeances(
    db: Session, maintenant: datetime | None = None
) -> tuple[list[Echeance], list[Echeance]]:
    """Renvoie (à prévenir, à supprimer)."""
    maintenant = maintenant or heure.maintenant()
    preavis = timedelta(days=settings.rgpd_preavis_jours)
    a_prevenir, a_supprimer = [], []
    for e in _personnes(db, maintenant):
        expire = e.dernier_contact + timedelta(days=settings.rgpd_retention_jours)
        if e.prevenu_le is None:
            if maintenant >= expire - preavis:
                a_prevenir.append(e)
        elif maintenant >= e.suppression_possible_le:
            a_supprimer.append(e)
    tri = lambda e: (e.suppression_possible_le, e.type, e.id)  # noqa: E731
    return sorted(a_prevenir, key=tri), sorted(a_supprimer, key=tri)


class PersonneIntrouvable(LookupError):
    pass


class PrevenanceImpossible(ValueError):
    pass


def _charger(db: Session, type_: TypePersonne, id_: int) -> m.Candidat | m.Interimaire:
    modele = m.Candidat if type_ == "candidat" else m.Interimaire
    personne = db.get(modele, id_)
    if personne is None or personne.supprime_le:
        raise PersonneIntrouvable(f"{type_} {id_} introuvable")
    return personne


def prevenir(db: Session, type_: TypePersonne, id_: int, maintenant: datetime | None = None) -> Echeance:
    """Enregistre que la personne a été prévenue. Refusé si elle n'est pas dans la liste à prévenir."""
    maintenant = maintenant or heure.maintenant()
    a_prevenir, _ = echeances(db, maintenant)
    if not any(e.type == type_ and e.id == id_ for e in a_prevenir):
        raise PrevenanceImpossible("Cette personne n'est pas à prévenir : son dernier contact est trop récent.")
    personne = _charger(db, type_, id_)
    personne.prevenu_le = maintenant
    db.commit()
    return _echeance(type_, id_, f"{personne.prenom} {personne.nom}", personne.date_dernier_contact, maintenant)


def purger(db: Session, *, simuler: bool = True, maintenant: datetime | None = None) -> list[Echeance]:
    """Anonymise les personnes à supprimer. Avec `simuler`, ne modifie rien et renvoie la liste."""
    maintenant = maintenant or heure.maintenant()
    _, a_supprimer = echeances(db, maintenant)
    if not simuler:
        for e in a_supprimer:
            personne = _charger(db, e.type, e.id)
            if isinstance(personne, m.Candidat):
                anonymiser_candidat(personne, maintenant)
            else:
                anonymiser_interimaire(personne, maintenant)
        db.commit()
    return a_supprimer


def main() -> None:
    """`python -m app.services.rgpd` : affiche les échéances ; `--executer` effectue la purge."""
    from app.database import SessionLocal

    parseur = argparse.ArgumentParser(description="Échéances de conservation des données personnelles")
    parseur.add_argument("--executer", action="store_true", help="anonymise réellement les personnes échues")
    arguments = parseur.parse_args()

    with SessionLocal() as db:
        a_prevenir, _ = echeances(db)
        supprimes = purger(db, simuler=not arguments.executer)
    print(f"À prévenir : {len(a_prevenir)}")
    print(f"{'Supprimés' if arguments.executer else 'À supprimer (simulation)'} : {len(supprimes)}")
    for e in supprimes:
        print(f"  - {e.type} n° {e.id} (dernier contact {e.dernier_contact:%d/%m/%Y})")


if __name__ == "__main__":
    main()
