"""Règles du planning partagées par les missions, l'agent et le calendrier.

Une seule définition de « occupé » et d'« indisponible », pour que l'écran des disponibles, les
propositions de l'agent et les alertes de validation disent la même chose.

Un créneau est un intervalle [debut, fin[ : deux créneaux qui se touchent ne se chevauchent pas.
"""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.services.obligations import echeance


def indisponibilites_sur(interimaire: m.Interimaire, debut: datetime, fin: datetime) -> list[m.Indisponibilite]:
    """Indisponibilités de la personne qui chevauchent [debut, fin[, de la plus proche à la plus lointaine."""
    return sorted(
        (x for x in interimaire.indisponibilites if x.debut < fin and x.fin > debut), key=lambda x: x.debut
    )


def creneaux_valides_sur(interimaire: m.Interimaire, debut: datetime, fin: datetime) -> list[m.Affectation]:
    """Créneaux validés de la personne qui chevauchent [debut, fin[, du plus proche au plus lointain."""
    return sorted(
        (a for a in interimaire.affectations if a.statut == "valide" and a.debut < fin and a.fin > debut),
        key=lambda a: a.debut,
    )


def ids_indisponibles(debut: datetime, fin: datetime):
    """Sous-requête : intérimaires ayant une indisponibilité qui chevauche [debut, fin[."""
    return select(m.Indisponibilite.id_interimaire).where(
        m.Indisponibilite.debut < fin, m.Indisponibilite.fin > debut
    )


def alerte_indisponibilite(indisponibilite: m.Indisponibilite) -> str:
    """Phrase destinée à l'utilisateur qui valide une affectation."""
    texte = f"Indisponible du {indisponibilite.debut:%d/%m/%Y} au {indisponibilite.fin:%d/%m/%Y}"
    return f"{texte} ({indisponibilite.motif})" if indisponibilite.motif else texte


def _couvre_toute_la_mission(a: m.Affectation, mission: m.Mission) -> bool:
    return a.debut == mission.date_debut and a.fin == mission.date_fin


def conflits_modification(
    db: Session, mission: m.Mission, debut: datetime, fin: datetime, nombre_postes: int
) -> list[str]:
    """Ce qui empêche de donner ces dates et ce nombre de postes à la mission (liste vide : c'est possible).

    - un créneau qui couvre toute la mission la suit (voir `suivre_la_mission`) ; un créneau partiel
      ne doit pas sortir des nouvelles dates ;
    - une personne validée ne doit pas se retrouver sur un créneau déjà pris ailleurs ;
    - on ne peut pas descendre sous le nombre de personnes déjà validées.
    """
    problemes = []
    for a in mission.affectations:
        if a.statut == "annule":
            continue
        nom = f"{a.interimaire.prenom} {a.interimaire.nom}"
        if _couvre_toute_la_mission(a, mission):
            if a.statut == "valide" and (a_pris := _occupe_ailleurs(db, a, debut, fin)):
                problemes.append(
                    f"{nom} est déjà pris du {a_pris.debut:%d/%m/%Y} au {a_pris.fin:%d/%m/%Y} sur les nouvelles dates"
                )
        elif a.debut < debut or a.fin > fin:
            problemes.append(
                f"Le créneau de {nom} ({a.debut:%d/%m/%Y} → {a.fin:%d/%m/%Y}) sort des nouvelles dates"
            )
    valides = {a.id_interimaire for a in mission.affectations if a.statut == "valide"}
    if nombre_postes < len(valides):
        problemes.append(
            f"{len(valides)} personne(s) sont déjà validées : "
            f"le nombre de postes ne peut pas descendre à {nombre_postes}"
        )
    return problemes


def _occupe_ailleurs(db: Session, a: m.Affectation, debut: datetime, fin: datetime) -> m.Affectation | None:
    return (
        db.query(m.Affectation)
        .filter(
            m.Affectation.id_interimaire == a.id_interimaire,
            m.Affectation.statut == "valide",
            m.Affectation.id_affectation != a.id_affectation,
            m.Affectation.debut < fin,
            m.Affectation.fin > debut,
        )
        .first()
    )


def suivre_la_mission(mission: m.Mission, debut: datetime, fin: datetime) -> None:
    """Applique les nouvelles dates : les créneaux qui couvraient toute la mission la suivent.

    Les échéances de DPAE et de contrats non transmis sont recalculées. Une formalité déjà transmise
    n'est pas touchée : elle est à corriger à la main auprès de l'organisme.
    """
    for a in mission.affectations:
        if a.statut == "annule" or not _couvre_toute_la_mission(a, mission):
            continue
        a.debut, a.fin = debut, fin
        for o in a.obligations:
            if o.statut in ("a_faire", "valide"):
                o.echeance = echeance(o.type_obligation, debut)
    mission.date_debut, mission.date_fin = debut, fin
