"""Suivi des formalités liées à une mission : DPAE, contrat de mission, contrat de mise à disposition.

Ce que fait l'application : calculer l'échéance de chaque formalité dès qu'une affectation est validée,
alerter quand elle approche ou qu'elle est dépassée, et garder la **validation humaine** (qui, quand) puis
la transmission (date, référence).

Ce qu'elle ne fait pas : générer le document, ni le transmettre à l'URSSAF ou à la personne. Il manque
d'ailleurs des données pour une vraie DPAE (date et lieu de naissance, nationalité…).

Délais retenus, à faire valider par votre service juridique (ils sont regroupés ici pour être changés) :
- DPAE : avant le début de la mission (le délai est « au plus tard avant l'embauche », préparable dès 8 jours avant) ;
- contrat de mission et contrat de mise à disposition : dans les 2 jours ouvrables qui suivent le début
  de la mission.

Limite : les jours ouvrables ne tiennent compte que des week-ends, pas des jours fériés.
"""

from dataclasses import dataclass
from datetime import datetime, time, timedelta
from typing import Literal

from sqlalchemy.orm import Session

from app import heure
from app import models as m

#: Jours avant le début à partir desquels la DPAE peut être préparée.
DPAE_OUVERTURE_JOURS = 8
#: Jours ouvrables après le début de la mission pour transmettre les contrats.
CONTRATS_JOURS_OUVRABLES = 2
#: Une mission validée moins de 48 h avant son début est « de dernière minute » : DPAE et contrats
#: sont à traiter tout de suite (schéma fonctionnel).
DERNIERE_MINUTE = timedelta(hours=48)
#: Une échéance est « bientôt » quand elle tombe dans ce délai.
BIENTOT = timedelta(days=2)

Delai = Literal["traite", "en_retard", "bientot", "dans_les_delais"]


@dataclass(frozen=True)
class Regle:
    libelle: str
    description: str


REGLES: dict[str, Regle] = {
    "dpae": Regle("DPAE", "Déclaration préalable à l'embauche, avant le début de la mission"),
    "contrat_mission": Regle(
        "Contrat de mission", f"À transmettre à l'intérimaire sous {CONTRATS_JOURS_OUVRABLES} jours ouvrables"
    ),
    "contrat_mise_a_disposition": Regle(
        "Contrat de mise à disposition",
        f"À transmettre à l'entreprise utilisatrice sous {CONTRATS_JOURS_OUVRABLES} jours ouvrables",
    ),
}


class ObligationNonTraitable(ValueError):
    """La formalité ne peut pas passer à l'étape demandée (message destiné à l'utilisateur)."""


def jours_ouvrables_apres(debut: datetime, nombre: int) -> datetime:
    """Fin de journée du n-ième jour ouvrable (hors week-ends) suivant la date donnée."""
    jour = debut.date()
    restant = nombre
    while restant > 0:
        jour += timedelta(days=1)
        if jour.weekday() < 5:
            restant -= 1
    return datetime.combine(jour, time(23, 59, 59))


def echeance(type_obligation: str, debut_mission: datetime) -> datetime:
    if type_obligation == "dpae":
        return debut_mission
    return jours_ouvrables_apres(debut_mission, CONTRATS_JOURS_OUVRABLES)


def creer_pour_affectation(db: Session, affectation: m.Affectation) -> list[m.ObligationContrat]:
    """Crée les formalités d'une affectation validée (une seule fois par type)."""
    existantes = {o.type_obligation for o in affectation.obligations}
    creees = []
    for type_obligation in REGLES:
        if type_obligation in existantes:
            continue
        obligation = m.ObligationContrat(
            id_affectation=affectation.id_affectation,
            type_obligation=type_obligation,
            echeance=echeance(type_obligation, affectation.debut),
        )
        db.add(obligation)
        affectation.obligations.append(obligation)
        creees.append(obligation)
    return creees


def annuler_pour_affectation(affectation: m.Affectation) -> None:
    """Annule les formalités non encore transmises. Une formalité transmise reste : elle est à défaire à la main."""
    for obligation in affectation.obligations:
        if obligation.statut != "transmis":
            obligation.statut = "annule"


def derniere_minute(obligation: m.ObligationContrat) -> bool:
    """Vrai si la formalité a été créée moins de 48 h avant le début de la mission."""
    debut = obligation.affectation.debut
    cree = obligation.cree_le or heure.maintenant()
    return debut - cree < DERNIERE_MINUTE


def delai(obligation: m.ObligationContrat, maintenant: datetime | None = None) -> Delai:
    maintenant = maintenant or heure.maintenant()
    if obligation.statut in ("transmis", "annule"):
        return "traite"
    if obligation.echeance < maintenant:
        return "en_retard"
    if obligation.echeance - maintenant <= BIENTOT:
        return "bientot"
    return "dans_les_delais"


def valider(obligation: m.ObligationContrat, par: str, maintenant: datetime | None = None) -> None:
    """Validation humaine : on a vérifié que la formalité est prête à partir."""
    if obligation.statut != "a_faire":
        raise ObligationNonTraitable(f"Cette formalité est déjà « {obligation.statut} »")
    interimaire = obligation.affectation.interimaire
    if obligation.type_obligation == "dpae" and not interimaire.numero_secu:
        raise ObligationNonTraitable("DPAE impossible : le numéro de sécurité sociale de l'intérimaire manque")
    if interimaire.supprime_le:
        raise ObligationNonTraitable("L'intérimaire a été supprimé")
    obligation.statut = "valide"
    obligation.valide_le = maintenant or heure.maintenant()
    obligation.valide_par = par


def transmettre(obligation: m.ObligationContrat, reference: str | None, maintenant: datetime | None = None) -> None:
    """Enregistre que le document est parti ; `reference` : accusé de réception ou numéro de contrat."""
    if obligation.statut != "valide":
        raise ObligationNonTraitable("Validez d'abord la formalité avant de la marquer comme transmise")
    obligation.statut = "transmis"
    obligation.transmis_le = maintenant or heure.maintenant()
    obligation.reference = (reference or "").strip() or None
