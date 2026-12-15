"""Contrat de mission : texte généré à partir d'un modèle (pas par un modèle de langage), puis signé par la personne.

Pourquoi un modèle fixe : un contrat engage l'agence ; son texte doit être prévisible et relu une fois pour toutes,
pas reformulé à chaque génération. L'agence n'apporte que ce que l'application ne sait pas (motif de recours,
qualification, rémunération). La validation humaine reste : on ne génère qu'à partir d'une formalité déjà validée.

Limites connues :
- le modèle ci-dessous est une base de travail : **à faire valider par un juriste** avant tout usage réel (mentions
  obligatoires, clauses de la convention collective, essai, indemnités de fin de mission, avantages) ;
- c'est un texte, pas un PDF (aucune bibliothèque de mise en page n'est installée) ;
- un contrat de mise à disposition (entreprise cliente) n'est pas généré : seul le contrat de mission l'est.
"""

import hashlib
from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.services import obligations

LIBELLES_MOTIFS = {
    "accroissement_activite": "Accroissement temporaire d'activité",
    "remplacement": "Remplacement d'un salarié absent",
    "saisonnier": "Emploi saisonnier",
    "usage": "Emploi pour lequel il est d'usage constant de ne pas recourir au CDI",
}

#: Un contrat remplaçant un salarié doit nommer la personne remplacée.
MOTIF_AVEC_REMPLACE = "remplacement"

REMUNERATION_MAX = Decimal("500")
TEXTE_MAX = 120


class ContratBloque(ValueError):
    """Le contrat ne peut pas être généré ou modifié dans l'état actuel (message destiné à l'agence)."""


class ContratInvalide(ValueError):
    """Une information fournie pour le contrat est incohérente (message destiné à l'agence)."""


def empreinte(contenu: str) -> str:
    return hashlib.sha256(contenu.encode()).hexdigest()


def _date(d: datetime) -> str:
    return d.strftime("%d/%m/%Y")


def _heure(d: datetime) -> str:
    return d.strftime("%H h %M")


def texte_du_contrat(
    a: m.Affectation, motif: str, salarie_remplace: str | None, qualification: str, remuneration: Decimal
) -> str:
    """Le texte du contrat de mission pour ce créneau."""
    i, mission = a.interimaire, a.mission
    motif_texte = LIBELLES_MOTIFS[motif]
    if salarie_remplace:
        motif_texte += f" ({salarie_remplace})"
    pause = f"{a.pause_minutes} minutes de pause non rémunérée" if a.pause_minutes else "sans pause déduite"
    lignes = [
        "CONTRAT DE MISSION (TRAVAIL TEMPORAIRE)",
        "",
        f"Entre {settings.agence_nom}, entreprise de travail temporaire,",
        f"et {i.prenom} {i.nom}, salarié(e) temporaire.",
        "",
        "Article 1 - Mission",
        f"Entreprise utilisatrice : {mission.entreprise.nom}"
        + (f", {mission.entreprise.adresse}" if mission.entreprise.adresse else ""),
        f"Poste : {mission.metier} - qualification : {qualification}",
        f"Lieu de la mission : {mission.localisation}",
        "",
        "Article 2 - Motif du recours",
        motif_texte,
        "",
        "Article 3 - Durée et horaires",
        f"Du {_date(a.debut)} à {_heure(a.debut)} au {_date(a.fin)} à {_heure(a.fin)} ({pause}).",
        "",
        "Article 4 - Rémunération",
        f"Taux horaire brut : {remuneration:.2f} euros.".replace(".", ","),
        "",
        "Article 5 - Signature",
        "Ce contrat est signé électroniquement par le salarié, avec un code à usage unique reçu par mail.",
    ]
    return "\n".join(lignes)


def _controler(motif: str, salarie_remplace: str | None, qualification: str, remuneration: Decimal) -> None:
    if motif == MOTIF_AVEC_REMPLACE and not (salarie_remplace or "").strip():
        raise ContratInvalide("Un remplacement doit indiquer la personne remplacée")
    if not qualification.strip():
        raise ContratInvalide("Indiquez la qualification du poste")
    if not Decimal("0") < remuneration <= REMUNERATION_MAX:
        raise ContratInvalide(f"Le taux horaire doit être compris entre 0 et {REMUNERATION_MAX} euros")


def generer(
    db: Session,
    obligation: m.ObligationContrat,
    motif: str,
    salarie_remplace: str | None,
    qualification: str,
    remuneration: Decimal,
) -> m.Contrat:
    """Génère (ou régénère tant qu'il n'est pas signé) le contrat d'une formalité « contrat de mission » validée."""
    if obligation.type_obligation != "contrat_mission":
        raise ContratBloque("Seul le contrat de mission est généré par l'application")
    if obligation.statut != "valide":
        raise ContratBloque("Validez d'abord la formalité : le contrat se génère à partir d'une formalité validée")
    existant = obligation.contrat
    if existant is not None and existant.statut == "signe":
        raise ContratBloque("Ce contrat est déjà signé : il ne peut plus être modifié")
    _controler(motif, salarie_remplace, qualification, remuneration)
    contenu = texte_du_contrat(
        obligation.affectation, motif, (salarie_remplace or "").strip() or None, qualification.strip(), remuneration
    )
    contrat = existant or m.Contrat(obligation=obligation)
    contrat.contenu, contrat.empreinte, contrat.statut = contenu, empreinte(contenu), "a_signer"
    contrat.code_hash = contrat.code_expire_le = contrat.code_envoye_le = None
    contrat.tentatives = 0
    db.add(contrat)
    db.flush()
    return contrat


def annuler(contrat: m.Contrat) -> None:
    if contrat.statut == "signe":
        raise ContratBloque("Ce contrat est déjà signé : il ne peut plus être annulé")
    contrat.statut = "annule"
    contrat.code_hash = contrat.code_expire_le = None


def marquer_transmis(contrat: m.Contrat, maintenant: datetime | None = None) -> None:
    """Une fois signé, le contrat est aussi remis à la personne : la formalité passe à « transmis »."""
    reference = f"Signé électroniquement (empreinte {contrat.empreinte[:12]})"
    obligations.transmettre(contrat.obligation, reference, maintenant or heure.maintenant())
