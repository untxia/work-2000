"""Veille de l'agent : il passe tout Vyra en revue et signale ce qui demande une action humaine.

Il **ne recopie aucune règle** : il interroge les modules qui les portent (dossier, formalités, RGPD, planning) et
rassemble leurs constats en une seule liste, classée par urgence, chacun avec ce qu'il propose de faire. Il ne fait
rien lui-même : c'est une liste de travail, l'humain agit.

Ce qu'il repère (`TYPES`) :
- **dossiers** : pièces ou données manquantes avant une mission validée, pièces qui expirent bientôt, dossiers
  incomplets sans mission, consentement de contact absent alors qu'une mission arrive ;
- **contrats et formalités** : DPAE et contrats en retard ou à faire bientôt, DPAE bloquée (numéro de sécu manquant) ;
- **RGPD** : personnes à prévenir avant suppression, personnes à supprimer ;
- **planning** : absence ou congés qui tombent sur une mission validée, mission bientôt commencée sans tout son
  monde, repos de 11 heures non respecté entre deux créneaux.

Il **apprend** de vos retours, sans modèle externe ni jeton : « utile » fait monter ce type de constat, « pas
pertinent » le fait descendre et le masque 30 jours (poids `vigilance.<type>` dans `agent_poids`, même mécanique que
services/apprentissage.py). L'urgence propre à chaque constat (gravité) reste fixée ici.

Limites : la liste est recalculée à chaque appel (rapide pour une agence, à mettre en cache au-delà de quelques
milliers de fiches) ; le repos de 11 heures n'est vérifié qu'entre créneaux courts (une affectation de plusieurs jours
n'a pas d'horaires journaliers) ; la durée maximale hebdomadaire n'est pas contrôlée pour la même raison.
"""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app import models as m
from app.services import apprentissage, dossier, obligations, rgpd

#: Horizon de la veille : missions et pièces regardées dans les jours qui viennent.
HORIZON_MISSION = timedelta(days=14)
HORIZON_PIECE = timedelta(days=30)
HORIZON_POSTES = timedelta(days=7)
URGENT = timedelta(hours=48)
REPOS_MINIMUM = timedelta(hours=11)
#: Un créneau plus long ne se compare pas pour le repos (affectation sur plusieurs jours, sans horaires du jour).
CRENEAU_COURT = timedelta(hours=14)
#: Durée pendant laquelle un constat jugé « pas pertinent » reste masqué.
MASQUE = timedelta(days=30)
#: Un constat compte comme « important » (compteur du menu) à partir de ce score.
SEUIL_IMPORTANT = 60


@dataclass(frozen=True)
class Type:
    categorie: str
    libelle: str
    #: Urgence de départ, de 0 à 100.
    gravite: int
    #: Ce que l'agent propose de faire.
    action: str


TYPES: dict[str, Type] = {
    "dossier_avant_mission": Type(
        "dossiers", "Dossier incomplet avant une mission", 75, "Compléter le dossier avant le début"
    ),
    "dossier_incomplet": Type("dossiers", "Dossier incomplet", 25, "Demander les pièces (espace personnel)"),
    "piece_expire_bientot": Type("dossiers", "Pièce qui expire bientôt", 40, "Demander la pièce renouvelée"),
    "consentement_absent": Type("dossiers", "Consentement de contact absent", 35, "Recueillir le consentement"),
    "formalite_en_retard": Type("contrats", "Formalité en retard", 90, "Valider puis transmettre sans attendre"),
    "formalite_bientot": Type("contrats", "Formalité à faire bientôt", 55, "Préparer et valider"),
    "dpae_bloquee": Type("contrats", "DPAE bloquée", 85, "Obtenir le numéro de sécurité sociale"),
    "rgpd_a_prevenir": Type("rgpd", "À prévenir avant suppression", 45, "Envoyer la prévenance (écran Conformité)"),
    "rgpd_a_supprimer": Type("rgpd", "À supprimer (durée de conservation écoulée)", 60, "Supprimer (écran Conformité)"),
    "absence_sur_mission": Type("planning", "Absence sur une mission validée", 85, "Signaler l'absence et remplacer"),
    "mission_non_pourvue": Type(
        "planning", "Mission bientôt sans tout son monde", 65, "Proposer ou valider des intérimaires"
    ),
    "repos_insuffisant": Type("planning", "Repos de 11 heures non respecté", 70, "Décaler un des deux créneaux"),
}

CATEGORIES = {"dossiers": "Dossiers", "contrats": "Contrats et formalités", "rgpd": "RGPD", "planning": "Planning"}


@dataclass(frozen=True)
class Constat:
    type: str
    titre: str
    detail: str
    #: Ce que le constat concerne : `interimaire`, `candidat` ou `mission`, et son identifiant (lien dans l'interface).
    cible: str
    id_cible: int
    #: Rend la clé unique quand une même cible a plusieurs constats du même type (une formalité, une pièce…).
    precision: str = ""
    #: Urgence ajoutée à la gravité du type (ex. une mission qui commence dans moins de 48 h).
    bonus: int = 0

    @property
    def cle(self) -> str:
        return f"{self.type}:{self.cible}:{self.id_cible}:{self.precision}"


def _nom(i: m.Interimaire) -> str:
    return f"{i.prenom} {i.nom}"


def _dossiers(db: Session, maintenant: datetime) -> list[Constat]:
    constats = []
    interimaires = db.query(m.Interimaire).filter(m.Interimaire.supprime_le.is_(None)).all()
    for i in interimaires:
        prochaines = sorted(
            (
                a
                for a in i.affectations
                if a.statut == "valide" and a.fin >= maintenant and a.debut <= maintenant + HORIZON_MISSION
            ),
            key=lambda a: a.debut,
        )
        manques = [t for t in dossier.alertes(i) if not t.startswith("Consentement")]
        if manques and prochaines:
            a = prochaines[0]
            constats.append(
                Constat(
                    "dossier_avant_mission",
                    _nom(i),
                    f"{a.mission.metier} chez {a.mission.entreprise.nom} le {a.debut:%d/%m} ; "
                    f"manque : {' ; '.join(manques)}",
                    "interimaire",
                    i.id_interimaire,
                    bonus=15 if a.debut - maintenant <= URGENT else 0,
                )
            )
        elif manques:
            constats.append(
                Constat("dossier_incomplet", _nom(i), "Manque : " + " ; ".join(manques), "interimaire", i.id_interimaire)
            )
        if prochaines and not i.consentement_contact:
            constats.append(
                Constat(
                    "consentement_absent",
                    _nom(i),
                    "Une mission validée arrive mais la personne n'a pas accepté d'être contactée",
                    "interimaire",
                    i.id_interimaire,
                )
            )
        for d in i.documents:
            if (
                d.verification != "refuse"
                and d.date_expiration
                and maintenant <= d.date_expiration <= maintenant + HORIZON_PIECE
            ):
                constats.append(
                    Constat(
                        "piece_expire_bientot",
                        _nom(i),
                        f"{dossier.LIBELLES_DOCUMENTS[d.type_document].capitalize()} expire le {d.date_expiration:%d/%m/%Y}",
                        "interimaire",
                        i.id_interimaire,
                        precision=str(d.id_document),
                    )
                )
    return constats


def _formalites(db: Session, maintenant: datetime) -> list[Constat]:
    constats = []
    a_traiter = db.query(m.ObligationContrat).filter(m.ObligationContrat.statut.in_(("a_faire", "valide")))
    for o in a_traiter:
        i, mission = o.affectation.interimaire, o.affectation.mission
        if i.supprime_le:
            continue
        detail = (
            f"{obligations.REGLES[o.type_obligation].libelle} pour {mission.metier} chez {mission.entreprise.nom}, "
            f"avant le {o.echeance:%d/%m %H:%M}"
        )
        if o.type_obligation == "dpae" and o.statut == "a_faire" and not i.numero_secu:
            constats.append(
                Constat("dpae_bloquee", _nom(i), detail, "interimaire", i.id_interimaire, precision=str(o.id_obligation))
            )
            continue
        delai = obligations.delai(o, maintenant)
        if delai == "en_retard":
            constats.append(
                Constat(
                    "formalite_en_retard", _nom(i), detail, "interimaire", i.id_interimaire, precision=str(o.id_obligation)
                )
            )
        elif delai == "bientot":
            constats.append(
                Constat(
                    "formalite_bientot", _nom(i), detail, "interimaire", i.id_interimaire, precision=str(o.id_obligation)
                )
            )
    return constats


def _rgpd(db: Session, maintenant: datetime) -> list[Constat]:
    a_prevenir, a_supprimer = rgpd.echeances(db, maintenant)
    constats = [
        Constat("rgpd_a_prevenir", e.nom, f"Dernier contact le {e.dernier_contact:%d/%m/%Y}", e.type, e.id)
        for e in a_prevenir
    ]
    constats += [
        Constat(
            "rgpd_a_supprimer", e.nom, f"Suppression possible depuis le {e.suppression_possible_le:%d/%m/%Y}", e.type, e.id
        )
        for e in a_supprimer
    ]
    return constats


def _planning(db: Session, maintenant: datetime) -> list[Constat]:
    constats = []
    valides = (
        db.query(m.Affectation)
        .join(m.Interimaire)
        .filter(m.Affectation.statut == "valide", m.Affectation.fin >= maintenant, m.Interimaire.supprime_le.is_(None))
        .order_by(m.Affectation.id_interimaire, m.Affectation.debut)
        .all()
    )
    for a in valides:
        for x in a.interimaire.indisponibilites:
            if x.debut < a.fin and x.fin > a.debut:
                constats.append(
                    Constat(
                        "absence_sur_mission",
                        _nom(a.interimaire),
                        f"{x.motif or 'Absence'} du {x.debut:%d/%m} au {x.fin:%d/%m} ; mission {a.mission.metier} chez "
                        f"{a.mission.entreprise.nom} le {a.debut:%d/%m}",
                        "mission",
                        a.id_mission,
                        precision=f"{a.id_affectation}-{x.id_indisponibilite}",
                    )
                )
    # Repos de 11 heures entre deux créneaux courts consécutifs d'une même personne
    for avant, apres in zip(valides, valides[1:], strict=False):
        if avant.id_interimaire != apres.id_interimaire:
            continue
        if avant.fin - avant.debut > CRENEAU_COURT or apres.fin - apres.debut > CRENEAU_COURT:
            continue
        repos = apres.debut - avant.fin
        if timedelta(0) <= repos < REPOS_MINIMUM:
            constats.append(
                Constat(
                    "repos_insuffisant",
                    _nom(avant.interimaire),
                    f"{int(repos.total_seconds() // 3600)} h de repos entre le créneau du {avant.debut:%d/%m} "
                    f"et celui du {apres.debut:%d/%m}",
                    "interimaire",
                    avant.id_interimaire,
                    precision=f"{avant.id_affectation}-{apres.id_affectation}",
                )
            )
    missions = db.query(m.Mission).filter(
        m.Mission.statut.in_(("ajoutee", "en_cours")),
        m.Mission.date_fin >= maintenant,
        m.Mission.date_debut <= maintenant + HORIZON_POSTES,
    )
    for mission in missions:
        pourvus = {a.id_interimaire for a in mission.affectations if a.statut == "valide"}
        manquants = mission.nombre_postes - len(pourvus)
        if manquants > 0:
            en_attente = sum(1 for a in mission.affectations if a.statut == "propose")
            detail = (
                f"{manquants} poste(s) sur {mission.nombre_postes} sans intérimaire validé, "
                f"début le {mission.date_debut:%d/%m}"
            )
            if en_attente:
                detail += f" ; {en_attente} proposition(s) à valider"
            constats.append(
                Constat(
                    "mission_non_pourvue",
                    f"{mission.metier} chez {mission.entreprise.nom}",
                    detail,
                    "mission",
                    mission.id_mission,
                    bonus=20 if mission.date_debut - maintenant <= URGENT else 0,
                )
            )
    return constats


def _poids(db: Session) -> dict[str, float]:
    appris = {p.critere: p.poids for p in db.query(m.AgentPoids).filter(m.AgentPoids.critere.like("vigilance.%"))}
    return {code: appris.get(f"vigilance.{code}", 0.0) for code in TYPES}


def score(constat: Constat, poids: dict[str, float]) -> int:
    """Urgence du constat : gravité de son type, urgence propre, et ce que l'agent a appris de vos retours."""
    return round(TYPES[constat.type].gravite + constat.bonus + poids[constat.type])


def constats(db: Session, maintenant: datetime | None = None) -> list[tuple[Constat, int]]:
    """Tous les constats du moment, sans ceux jugés « pas pertinents » récemment, du plus urgent au moins urgent."""
    maintenant = maintenant or datetime.now()
    masques = {a.cle for a in db.query(m.AgentAvis).filter(m.AgentAvis.avis == "inutile", m.AgentAvis.jusqu_au > maintenant)}
    tous = _dossiers(db, maintenant) + _formalites(db, maintenant) + _rgpd(db, maintenant) + _planning(db, maintenant)
    poids = _poids(db)
    notes = [(c, score(c, poids)) for c in tous if c.cle not in masques]
    return sorted(notes, key=lambda cs: (-cs[1], cs[0].type, cs[0].titre))


def donner_un_avis(db: Session, cle: str, type_: str, avis: str, maintenant: datetime | None = None) -> None:
    """Retour de l'humain sur un constat : l'agent ajuste l'importance de ce type de constat ; « inutile » le masque.

    Ne valide pas : l'appelant fait le commit.
    """
    maintenant = maintenant or datetime.now()
    code = f"vigilance.{type_}"
    ligne = db.get(m.AgentPoids, code) or m.AgentPoids(critere=code, poids=0.0, observations=0)
    attendu = 1 / (1 + math.exp(-(TYPES[type_].gravite + ligne.poids - apprentissage.SEUIL) / apprentissage.ECHELLE))
    erreur = (1.0 if avis == "utile" else 0.0) - attendu
    ligne.poids = min(apprentissage.PLAFOND, max(apprentissage.PLANCHER, ligne.poids + apprentissage.TAUX * erreur))
    ligne.observations += 1
    ligne.mis_a_jour = maintenant
    db.add(ligne)
    db.add(
        m.AgentAvis(
            cle=cle,
            type_constat=type_,
            avis=avis,
            donne_le=maintenant,
            jusqu_au=maintenant + MASQUE if avis == "inutile" else None,
        )
    )
    db.flush()
