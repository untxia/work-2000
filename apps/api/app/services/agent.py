"""Agent de proposition : croise les données pour proposer des intérimaires sur une mission.

C'est la brique « Agent IA » du schéma fonctionnel (docs/SCHEMA_FONCTIONNEL.md), dans une première
version **à règles, explicable** : aucun modèle externe, aucune donnée personnelle envoyée à un tiers.
Il **propose seulement** : chaque proposition garde son origine `agent` et son motif, et attend le clic
de validation d'un humain (écran « À valider »).

Qui est proposable : intérimaire actif, ayant donné son consentement de contact, sans créneau validé ni
indisponibilité qui chevauche la mission et pas déjà sur la mission.

Classement (points, cumulés) — à ajuster ici :
- même ville que la mission : 40 ;
- dossier complet (données et pièces) : 30 ;
- contact récent, moins de 90 jours : 20 ;
- canal habituel renseigné (joignable sans question) : 10.
Le motif de chaque proposition liste les points obtenus, pour pouvoir l'expliquer à la personne concernée
(exigence d'explicabilité de l'AI Act).

Pour brancher un modèle de langage plus tard : remplacer `classer` par un appel au modèle en gardant la même
sortie (liste d'`Candidature` avec un motif), le reste (création des propositions, validation humaine) ne change pas.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.services import dossier, messagerie, planning, templates

MODELE_ANNONCE = "annonce_mission"
POINTS_VILLE = 40
POINTS_DOSSIER = 30
POINTS_CONTACT_RECENT = 20
POINTS_CANAL = 10
CONTACT_RECENT = timedelta(days=90)


@dataclass(frozen=True)
class Candidature:
    interimaire: m.Interimaire
    points: int
    raisons: list[str]

    @property
    def motif(self) -> str:
        return f"Proposé par l'agent ({self.points} points) : " + " ; ".join(self.raisons)


def _proposables(db: Session, mission: m.Mission) -> list[m.Interimaire]:
    """Intérimaires que l'on peut proposer : actifs, contactables, libres sur la période, pas déjà sur la mission."""
    occupes = select(m.Affectation.id_interimaire).where(
        (
            (m.Affectation.statut == "valide")
            & (m.Affectation.debut < mission.date_fin)
            & (m.Affectation.fin > mission.date_debut)
        )
        | ((m.Affectation.id_mission == mission.id_mission) & (m.Affectation.statut != "annule"))
        # une personne absente de cette mission n'est pas reproposée comme remplaçante
        | ((m.Affectation.id_mission == mission.id_mission) & m.Affectation.motif_absence.is_not(None))
    )
    return (
        db.query(m.Interimaire)
        .filter(
            m.Interimaire.supprime_le.is_(None),
            m.Interimaire.consentement_contact.is_(True),
            m.Interimaire.id_interimaire.not_in(occupes),
            m.Interimaire.id_interimaire.not_in(planning.ids_indisponibles(mission.date_debut, mission.date_fin)),
        )
        .all()
    )


def classer(interimaires: list[m.Interimaire], mission: m.Mission, maintenant: datetime) -> list[Candidature]:
    """Classe les intérimaires du meilleur au moins bon ; égalité départagée par le nom (résultat stable)."""
    candidatures = []
    for i in interimaires:
        points, raisons = 0, []
        if i.localisation and i.localisation.strip().lower() == mission.localisation.strip().lower():
            points += POINTS_VILLE
            raisons.append(f"habite {i.localisation} comme la mission (+{POINTS_VILLE})")
        if dossier.diagnostic(i, maintenant)["complet"]:
            points += POINTS_DOSSIER
            raisons.append(f"dossier complet (+{POINTS_DOSSIER})")
        if maintenant - i.date_dernier_contact <= CONTACT_RECENT:
            points += POINTS_CONTACT_RECENT
            raisons.append(f"contact récent (+{POINTS_CONTACT_RECENT})")
        if i.canal_prefere:
            points += POINTS_CANAL
            raisons.append(f"canal habituel connu (+{POINTS_CANAL})")
        candidatures.append(Candidature(i, points, raisons or ["disponible, sans autre critère favorable"]))
    return sorted(candidatures, key=lambda c: (-c.points, c.interimaire.nom, c.interimaire.id_interimaire))


def valeurs_mission(mission: m.Mission) -> dict[str, str]:
    """Variables de modèle qui décrivent la mission (métier, entreprise, lieu, dates)."""
    return {
        "metier": mission.metier,
        "entreprise": mission.entreprise.nom,
        "localisation": mission.localisation,
        "debut": f"{mission.date_debut:%d/%m/%Y}",
        "fin": f"{mission.date_fin:%d/%m/%Y}",
    }


def suggerer_destinataires(
    db: Session, mission: m.Mission, limite: int = 20, maintenant: datetime | None = None
) -> list[Candidature]:
    """Les meilleurs intérimaires proposables pour la mission, classés, avec leurs raisons.

    Sert à pré-remplir la liste des destinataires d'un envoi : l'utilisateur la relit et la corrige.
    """
    candidatures = classer(_proposables(db, mission), mission, maintenant or datetime.now())
    return candidatures[: max(0, limite)]


def preparer_annonce(
    db: Session, mission: m.Mission, limite: int = 20, maintenant: datetime | None = None
) -> list[m.Message]:
    """Prépare l'annonce de la mission pour les meilleurs intérimaires proposables, à valider dans Messages.

    Rien n'est envoyé : chaque message attend le clic de validation. Une personne déjà annoncée sur cette
    mission (message en attente ou envoyé) n'est pas annoncée une seconde fois.
    """
    maintenant = maintenant or datetime.now()
    if mission.statut in ("finie", "annulee"):
        return []
    deja = {
        id_dest
        for (id_dest,) in db.query(m.Message.destinataire_id).filter(
            m.Message.id_mission == mission.id_mission,
            m.Message.template_id == MODELE_ANNONCE,
            m.Message.destinataire_type == "interimaire",
            m.Message.statut.in_(("a_valider", "envoye")),
        )
    }
    valeurs = valeurs_mission(mission)
    retenus = [
        c.interimaire
        for c in classer(_proposables(db, mission), mission, maintenant)
        if c.interimaire.id_interimaire not in deja
    ][:limite]

    # Plusieurs personnes : un seul texte partagé (lot), relu et validé en une fois dans Messages.
    lot = None
    if len(retenus) > 1:
        a_remplir = {**valeurs, "prenom": "{prenom}", "nom": "{nom}"}
        lot = messagerie.creer_lot(
            db,
            contenu=templates.rendre(MODELE_ANNONCE, **a_remplir),
            objet=templates.rendre_objet(MODELE_ANNONCE, **a_remplir),
            modele=MODELE_ANNONCE,
            id_mission=mission.id_mission,
        )
    messages = []
    for i in retenus:
        pour_i = {**valeurs, "prenom": i.prenom, "nom": i.nom}
        messages.append(
            messagerie.creer_message(
                db,
                destinataire_type="interimaire",
                destinataire_id=i.id_interimaire,
                contenu=templates.rendre(MODELE_ANNONCE, **pour_i),
                objet=templates.rendre_objet(MODELE_ANNONCE, **pour_i),
                modele=MODELE_ANNONCE,
                id_mission=mission.id_mission,
                id_lot=lot.id_lot if lot else None,
            )
        )
    return messages


def postes_a_pourvoir(mission: m.Mission) -> int:
    """Postes qui n'ont ni intérimaire validé ni proposition en attente."""
    pris = {a.id_interimaire for a in mission.affectations if a.statut in ("valide", "propose")}
    return max(0, mission.nombre_postes - len(pris))


def proposer(
    db: Session, mission: m.Mission, nombre: int | None = None, maintenant: datetime | None = None
) -> list[m.Affectation]:
    """Crée les propositions de l'agent (statut `propose`, origine `agent`) ; ne valide jamais rien.

    `nombre` limite le nombre de propositions ; par défaut, autant que de postes à pourvoir.
    """
    maintenant = maintenant or datetime.now()
    if mission.statut in ("finie", "annulee"):
        return []
    a_creer = postes_a_pourvoir(mission) if nombre is None else nombre
    creees = []
    for candidature in classer(_proposables(db, mission), mission, maintenant)[: max(0, a_creer)]:
        affectation = m.Affectation(
            id_mission=mission.id_mission,
            id_interimaire=candidature.interimaire.id_interimaire,
            debut=mission.date_debut,
            fin=mission.date_fin,
            origine="agent",
            motif=candidature.motif,
        )
        db.add(affectation)
        creees.append(affectation)
    db.flush()
    return creees
