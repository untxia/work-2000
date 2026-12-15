"""Veille de l'agent : il passe tout Vyra en revue et signale ce qui demande une action humaine.

Il **ne recopie aucune règle** : il interroge les modules qui les portent (dossier, formalités, RGPD, planning) et
rassemble leurs constats en une seule liste, classée par urgence, chacun avec ce qu'il propose de faire. Il ne fait
rien lui-même : c'est une liste de travail, l'humain agit.

Ce qu'il repère (`TYPES`) :
- **dossiers** : pièces ou données manquantes avant une mission validée, pièces qui expirent bientôt, dossiers
  incomplets sans mission, consentement de contact absent alors qu'une mission arrive, visite médicale ou habilitation
  (CACES, habilitation électrique) périmée avant la fin d'une mission, visite médicale non enregistrée ;
- **contrats et formalités** : DPAE et contrats en retard ou à faire bientôt, DPAE bloquée (numéro de sécu manquant) ;
- **RGPD** : personnes à prévenir avant suppression, personnes à supprimer ;
- **demandes et heures** : heures non saisies, contestées ou que le client tarde à valider, besoins exprimés par les
  entreprises et pas encore pourvus, contrats générés mais non signés, acomptes et messages en attente de réponse
  (le texte d'un message n'est jamais repris dans un constat : il peut contenir une information sensible) ;
- **planning** : absence ou congés qui tombent sur une mission validée, mission bientôt commencée sans tout son
  monde, repos de 11 heures non respecté entre deux créneaux, plus de 48 heures de créneaux dans une semaine, fin de
  période d'essai dans les 48 heures.

Les points urgents peuvent partir par mail aux administrateurs (`envoyer_le_recapitulatif`, bouton de l'écran Veille,
ou `python -m app.services.vigilance` dans une tâche planifiée chaque matin).

Il **apprend** de vos retours, sans modèle externe ni jeton : « utile » fait monter ce type de constat, « pas
pertinent » le fait descendre et le masque 30 jours (poids `vigilance.<type>` dans `agent_poids`, même mécanique que
services/apprentissage.py). L'urgence propre à chaque constat (gravité) reste fixée ici.

Limites : la liste est recalculée à chaque appel (rapide pour une agence, à mettre en cache au-delà de quelques
milliers de fiches) ; le repos de 11 heures et les 48 heures par semaine ne sont vérifiés que sur les créneaux courts
(une affectation de plusieurs jours n'a pas d'horaires journaliers) ; la durée de la période d'essai suit la règle
générale de l'intérim (2, 3 ou 5 jours travaillés selon la durée de la mission, jours fériés ignorés) : à faire
confirmer, une convention ou le contrat peut prévoir autre chose.
"""

import logging
import math
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.services import apprentissage, dossier, fournisseurs, obligations, planning, rgpd

logger = logging.getLogger(__name__)

#: Horizon de la veille : missions et pièces regardées dans les jours qui viennent.
HORIZON_MISSION = timedelta(days=14)
HORIZON_PIECE = timedelta(days=30)
HORIZON_POSTES = timedelta(days=7)
URGENT = timedelta(hours=48)
REPOS_MINIMUM = timedelta(hours=11)
#: Un créneau plus long ne se compare pas pour le repos (affectation sur plusieurs jours, sans horaires du jour).
CRENEAU_COURT = timedelta(hours=14)
#: Pièces dont la date compte pour travailler : sans elles à jour, la mission ne devrait pas commencer.
HABILITATIONS = ("visite_medicale", "caces", "habilitation_electrique")
DUREE_HEBDO_MAX = timedelta(hours=48)
#: Constats à partir desquels un point part dans le récapitulatif par mail.
SEUIL_URGENT = 80
#: Durée pendant laquelle un constat jugé « pas pertinent » reste masqué.
MASQUE = timedelta(days=30)
#: Les avis (qui nomment un constat, donc une personne) ne sont pas gardés au-delà.
CONSERVATION_AVIS = timedelta(days=90)
#: Heures non saisies : on attend ce délai après la fin du créneau (la personne peut les saisir le soir même).
RELEVE_ATTENTE = timedelta(hours=24)
#: Heures saisies mais pas validées par le client : on relance au bout de ce délai.
RELEVE_A_VALIDER = timedelta(days=3)
#: On ne remonte pas les heures des créneaux plus anciens que cela (le sujet est clos ou perdu).
RELEVE_FENETRE = timedelta(days=30)
#: Une demande (contrat à signer, acompte, message) devient plus urgente après ce délai.
DEMANDE_EN_RETARD = timedelta(days=2)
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
    #: Une obligation légale (DPAE, contrats, suppression RGPD) ne peut pas être jugée « pas pertinente » : elle reste
    #: visible tant qu'elle n'est pas faite, et le retour de l'humain ne peut pas la faire descendre.
    masquable: bool = True


TYPES: dict[str, Type] = {
    "dossier_avant_mission": Type(
        "dossiers", "Dossier incomplet avant une mission", 75, "Compléter le dossier avant le début"
    ),
    "dossier_incomplet": Type("dossiers", "Dossier incomplet", 25, "Demander les pièces (espace personnel)"),
    "piece_expire_bientot": Type("dossiers", "Pièce qui expire bientôt", 40, "Demander la pièce renouvelée"),
    "consentement_absent": Type("dossiers", "Consentement de contact absent", 35, "Recueillir le consentement"),
    "formalite_en_retard": Type(
        "contrats", "Formalité en retard", 90, "Valider puis transmettre sans attendre", masquable=False
    ),
    "formalite_bientot": Type("contrats", "Formalité à faire bientôt", 55, "Préparer et valider", masquable=False),
    "dpae_bloquee": Type("contrats", "DPAE bloquée", 85, "Obtenir le numéro de sécurité sociale", masquable=False),
    "rgpd_a_prevenir": Type("rgpd", "À prévenir avant suppression", 45, "Envoyer la prévenance (écran Conformité)"),
    "rgpd_a_supprimer": Type(
        "rgpd", "À supprimer (durée de conservation écoulée)", 60, "Supprimer (écran Conformité)", masquable=False
    ),
    "absence_sur_mission": Type("planning", "Absence sur une mission validée", 85, "Signaler l'absence et remplacer"),
    "mission_non_pourvue": Type(
        "planning", "Mission bientôt sans tout son monde", 65, "Proposer ou valider des intérimaires"
    ),
    "repos_insuffisant": Type("planning", "Repos de 11 heures non respecté", 70, "Décaler un des deux créneaux"),
    "habilitation_perimee": Type(
        "dossiers", "Visite médicale ou habilitation périmée pendant une mission", 80, "Faire renouveler avant le début"
    ),
    "visite_medicale_absente": Type(
        "dossiers", "Visite médicale non enregistrée", 30, "Programmer la visite d'information et de prévention"
    ),
    "duree_hebdo_depassee": Type("planning", "Plus de 48 heures dans la semaine", 75, "Alléger le planning de la semaine"),
    "fin_periode_essai": Type("planning", "Fin de période d'essai", 50, "Faire le point avec l'entreprise avant la fin"),
    "releve_manquant": Type("demandes", "Heures non saisies", 50, "Relancer la personne ou saisir ses heures"),
    "releve_conteste": Type("demandes", "Heures contestées par le client", 55, "Faire ressaisir les heures par la personne"),
    "releve_non_valide": Type("demandes", "Heures non validées par le client", 45, "Relancer l'entreprise ou valider"),
    "besoin_entreprise": Type(
        "demandes", "Besoin exprimé par une entreprise", 70, "Valider les propositions ou proposer des intérimaires"
    ),
    "contrat_non_signe": Type(
        "demandes", "Contrat en attente de signature", 55, "Relancer la personne pour qu'elle signe", masquable=False
    ),
    "acompte_en_attente": Type("demandes", "Demande d'acompte en attente", 50, "Accorder ou refuser"),
    "message_en_attente": Type("demandes", "Message d'une personne sans réponse", 45, "Répondre puis le marquer traité"),
}

CATEGORIES = {
    "dossiers": "Dossiers",
    "contrats": "Contrats et formalités",
    "rgpd": "RGPD",
    "planning": "Planning",
    "demandes": "Demandes et heures",
}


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


def _majuscule(texte: str) -> str:
    return texte[:1].upper() + texte[1:]


def jours_d_essai(duree_mission: timedelta) -> int:
    """Durée de la période d'essai d'un contrat de mission, en jours travaillés (règle générale de l'intérim)."""
    if duree_mission <= timedelta(days=31):
        return 2
    if duree_mission <= timedelta(days=62):
        return 3
    return 5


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
        manques = dossier.manques(i, maintenant)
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
        derniers = [
            d
            for d in (dossier.dernier_depot(i, t) for t in {d.type_document for d in i.documents})
            if d is not None and d.verification != "refuse"
        ]
        perimees = set()
        if prochaines:
            a = prochaines[0]
            for d in derniers:
                if d.type_document in HABILITATIONS and d.date_expiration:
                    if d.date_expiration < a.fin:
                        perimees.add(d.id_document)
                        constats.append(
                            Constat(
                                "habilitation_perimee",
                                _nom(i),
                                f"{_majuscule(dossier.LIBELLES_DOCUMENTS[d.type_document])} valable jusqu'au "
                                f"{d.date_expiration:%d/%m/%Y} ; mission {a.mission.metier} "
                                f"du {a.debut:%d/%m} au {a.fin:%d/%m}",
                                "interimaire",
                                i.id_interimaire,
                                precision=str(d.id_document),
                            )
                        )
            if not any(d.type_document == "visite_medicale" for d in derniers):
                constats.append(
                    Constat(
                        "visite_medicale_absente",
                        _nom(i),
                        f"Mission {a.mission.metier} le {a.debut:%d/%m} : aucune visite médicale dans le dossier",
                        "interimaire",
                        i.id_interimaire,
                    )
                )
        for d in derniers:
            if (
                d.id_document not in perimees
                and d.date_expiration
                and maintenant <= d.date_expiration <= maintenant + HORIZON_PIECE
            ):
                constats.append(
                    Constat(
                        "piece_expire_bientot",
                        _nom(i),
                        f"{_majuscule(dossier.LIBELLES_DOCUMENTS[d.type_document])} expire le {d.date_expiration:%d/%m/%Y}",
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
    lundi = datetime.combine((maintenant - timedelta(days=maintenant.weekday())).date(), datetime.min.time())
    de_la_semaine = (
        db.query(m.Affectation)
        .join(m.Interimaire)
        .filter(m.Affectation.statut == "valide", m.Affectation.fin >= lundi, m.Interimaire.supprime_le.is_(None))
        .order_by(m.Affectation.id_interimaire, m.Affectation.debut)
        .all()
    )
    valides = [a for a in de_la_semaine if a.fin >= maintenant]
    for a in valides:
        for x in planning.indisponibilites_sur(a.interimaire, a.debut, a.fin):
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
    # Plus de 48 heures de créneaux courts dans une même semaine (pauses déduites)
    semaines: dict[tuple[int, int, int], timedelta] = defaultdict(timedelta)
    for a in de_la_semaine:
        if a.fin - a.debut <= CRENEAU_COURT:
            annee, semaine, _ = a.debut.isocalendar()
            semaines[(a.id_interimaire, annee, semaine)] += a.fin - a.debut - timedelta(minutes=a.pause_minutes)
    personnes = {a.id_interimaire: a.interimaire for a in de_la_semaine}
    for (id_interimaire, annee, semaine), duree in semaines.items():
        if duree > DUREE_HEBDO_MAX:
            constats.append(
                Constat(
                    "duree_hebdo_depassee",
                    _nom(personnes[id_interimaire]),
                    f"{duree.total_seconds() / 3600:.0f} h de travail prévues la semaine {semaine}",
                    "interimaire",
                    id_interimaire,
                    precision=f"{annee}-{semaine}",
                )
            )
    # Fin de période d'essai dans les 48 heures : le moment de faire le point avec l'entreprise
    contrats = {(a.id_mission, a.id_interimaire) for a in valides}
    for id_mission, id_interimaire in contrats:
        mission = db.get(m.Mission, id_mission)
        debut = min(a.debut for a in mission.affectations if a.statut == "valide" and a.id_interimaire == id_interimaire)
        if debut > maintenant:
            continue
        jours = jours_d_essai(mission.date_fin - debut)
        fin_essai = obligations.jours_ouvrables_apres(debut - timedelta(days=1), jours)
        if maintenant <= fin_essai <= maintenant + URGENT:
            constats.append(
                Constat(
                    "fin_periode_essai",
                    _nom(personnes[id_interimaire]),
                    f"Période d'essai de {jours} jours travaillés jusqu'au {fin_essai:%d/%m} ; mission {mission.metier} "
                    f"chez {mission.entreprise.nom}",
                    "mission",
                    id_mission,
                    precision=str(id_interimaire),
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


def _heures(db: Session, maintenant: datetime) -> list[Constat]:
    """Heures à saisir, à ressaisir (contestées) ou à faire valider par le client."""
    constats = []
    debut_fenetre = maintenant - RELEVE_FENETRE
    creneaux = (
        db.query(m.Affectation)
        .filter(m.Affectation.statut == "valide", m.Affectation.fin < maintenant, m.Affectation.fin > debut_fenetre)
        .all()
    )
    for a in creneaux:
        i, mission = a.interimaire, a.mission
        if i.supprime_le:
            continue
        lieu = f"{mission.metier} chez {mission.entreprise.nom}, créneau du {a.debut:%d/%m}"
        r = a.releve
        if r is None:
            if maintenant - a.fin >= RELEVE_ATTENTE:
                constats.append(
                    Constat("releve_manquant", _nom(i), lieu, "interimaire", i.id_interimaire, str(a.id_affectation))
                )
        elif r.statut == "conteste":
            constats.append(
                Constat("releve_conteste", _nom(i), lieu, "interimaire", i.id_interimaire, str(a.id_affectation))
            )
        elif r.statut == "saisi" and maintenant - r.saisi_le >= RELEVE_A_VALIDER:
            constats.append(
                Constat(
                    "releve_non_valide", f"{mission.entreprise.nom} - {_nom(i)}", lieu, "mission", mission.id_mission,
                    str(r.id_releve),
                )
            )
    return constats


def _demandes(db: Session, maintenant: datetime) -> list[Constat]:
    """Ce que les entreprises et les personnes ont demandé et qui attend l'agence."""
    constats = []
    for mission in db.query(m.Mission).filter(
        m.Mission.origine == "entreprise", m.Mission.statut == "ajoutee", m.Mission.date_fin > maintenant
    ):
        if any(a.statut == "valide" for a in mission.affectations):
            continue
        propositions = sum(1 for a in mission.affectations if a.statut == "propose")
        etat = f"{propositions} proposition(s) à valider" if propositions else "aucune proposition"
        detail = f"{mission.metier} à {mission.localisation}, du {mission.date_debut:%d/%m %H:%M} : {etat}"
        bonus = 25 if mission.date_debut - maintenant < URGENT else 0
        constats.append(
            Constat("besoin_entreprise", mission.entreprise.nom, detail, "mission", mission.id_mission, bonus=bonus)
        )
    for c in db.query(m.Contrat).filter(m.Contrat.statut == "a_signer"):
        a = c.obligation.affectation
        if a.interimaire.supprime_le:
            continue
        bonus = 25 if a.mission.date_debut - maintenant < URGENT else 0
        constats.append(
            Constat(
                "contrat_non_signe", _nom(a.interimaire),
                f"Contrat de mission {a.mission.metier} chez {a.mission.entreprise.nom}, début le {a.debut:%d/%m %H:%M}",
                "interimaire", a.id_interimaire, str(c.id_contrat), bonus,
            )
        )
    for d in db.query(m.DemandeAcompte).filter(m.DemandeAcompte.statut == "en_attente"):
        if d.interimaire.supprime_le:
            continue
        bonus = 15 if maintenant - d.demande_le >= DEMANDE_EN_RETARD else 0
        constats.append(
            Constat(
                "acompte_en_attente", _nom(d.interimaire), f"{d.montant_euros} euros demandés le {d.demande_le:%d/%m}",
                "interimaire", d.id_interimaire, str(d.id_demande), bonus,
            )
        )
    for x in db.query(m.MessageAgence).filter(m.MessageAgence.traite_le.is_(None)):
        if x.interimaire.supprime_le:
            continue
        bonus = 15 if maintenant - x.envoye_le >= timedelta(days=1) else 0
        constats.append(
            Constat(
                "message_en_attente", _nom(x.interimaire), f"Message reçu le {x.envoye_le:%d/%m à %H:%M}",
                "interimaire", x.id_interimaire, str(x.id_message), bonus,
            )
        )
    return constats


def _poids(db: Session) -> dict[str, float]:
    appris = {p.critere: p.poids for p in db.query(m.AgentPoids).filter(m.AgentPoids.critere.like("vigilance.%"))}
    return {code: appris.get(f"vigilance.{code}", 0.0) for code in TYPES}


def score(constat: Constat, poids: dict[str, float]) -> int:
    """Urgence du constat : gravité de son type, urgence propre, et ce que l'agent a appris de vos retours."""
    return round(TYPES[constat.type].gravite + constat.bonus + poids[constat.type])


def urgence(note: int) -> str:
    """`urgent`, `important` ou `a_prevoir` : les seuils ne vivent qu'ici (l'interface affiche ce mot)."""
    if note >= SEUIL_URGENT:
        return "urgent"
    return "important" if note >= SEUIL_IMPORTANT else "a_prevoir"


def constats(db: Session, maintenant: datetime | None = None) -> list[tuple[Constat, int]]:
    """Tous les constats du moment, sans ceux jugés « pas pertinents » récemment, du plus urgent au moins urgent."""
    maintenant = maintenant or heure.maintenant()
    masques = {a.cle for a in db.query(m.AgentAvis).filter(m.AgentAvis.avis == "inutile", m.AgentAvis.jusqu_au > maintenant)}
    tous = (
        _dossiers(db, maintenant) + _formalites(db, maintenant) + _rgpd(db, maintenant) + _planning(db, maintenant)
        + _heures(db, maintenant) + _demandes(db, maintenant)
    )
    poids = _poids(db)
    notes = [(c, score(c, poids)) for c in tous if c.cle not in masques]
    return sorted(notes, key=lambda cs: (-cs[1], cs[0].type, cs[0].titre))


class AvisImpossible(ValueError):
    """Le retour ne peut pas être pris en compte (message destiné à l'utilisateur)."""


def donner_un_avis(db: Session, cle: str, type_: str, avis: str, maintenant: datetime | None = None) -> None:
    """Retour de l'humain sur un constat : l'agent ajuste l'importance de ce type de constat ; « inutile » le masque.

    Un même constat n'apprend qu'une fois (cliquer dix fois ne pousse pas un type au-delà du raisonnable) ; une
    obligation légale ne se masque pas. Les avis de plus de 90 jours sont effacés. Ne valide pas : l'appelant commit.
    """
    maintenant = maintenant or heure.maintenant()
    if avis == "inutile" and not TYPES[type_].masquable:
        raise AvisImpossible("Obligation légale : ce point reste affiché tant qu'il n'est pas traité")
    db.query(m.AgentAvis).filter(m.AgentAvis.donne_le < maintenant - CONSERVATION_AVIS).delete()
    deja = db.query(m.AgentAvis).filter_by(cle=cle).first()
    db.add(
        m.AgentAvis(
            cle=cle,
            type_constat=type_,
            avis=avis,
            donne_le=maintenant,
            jusqu_au=maintenant + MASQUE if avis == "inutile" else None,
        )
    )
    if deja is not None or not TYPES[type_].masquable:
        db.flush()
        return
    code = f"vigilance.{type_}"
    ligne = db.get(m.AgentPoids, code) or m.AgentPoids(critere=code, poids=0.0, observations=0)
    attendu = 1 / (1 + math.exp(-(TYPES[type_].gravite + ligne.poids - apprentissage.SEUIL) / apprentissage.ECHELLE))
    erreur = (1.0 if avis == "utile" else 0.0) - attendu
    ligne.poids = min(apprentissage.PLAFOND, max(apprentissage.PLANCHER, ligne.poids + apprentissage.TAUX * erreur))
    ligne.observations += 1
    ligne.mis_a_jour = maintenant
    db.add(ligne)
    db.flush()


@dataclass(frozen=True)
class Recapitulatif:
    points: int
    destinataires: list[str]
    envoye: bool
    #: Pourquoi rien n'est parti (rien d'urgent, pas d'administrateur, envoi impossible).
    raison: str | None = None


def texte_du_recapitulatif(urgents: list[tuple[Constat, int]]) -> str:
    """Le mail : combien de points urgents, de quel type, et ce que l'agent propose.

    Ni nom ni détail : un mail circule hors de Vyra, et un motif d'absence peut contenir une donnée de santé. Le détail
    se lit dans l'écran Veille, derrière la connexion.
    """
    lignes = [f"Bonjour,\n\nLa veille de l'agent a repéré {len(urgents)} point(s) urgent(s) dans Vyra :"]
    for code, libelle in CATEGORIES.items():
        types = [c.type for c, _ in urgents if TYPES[c.type].categorie == code]
        if types:
            lignes.append(f"\n{libelle}")
            lignes += [
                f"- {types.count(t)} × {TYPES[t].libelle} → {TYPES[t].action}" for t in dict.fromkeys(types)
            ]
    if settings.url_publique:
        lignes.append(f"\nTout voir : {settings.url_publique.rstrip('/')}/vigilance")
    lignes.append("\nL'agent ne fait rien de lui-même : chaque point attend votre décision.")
    return "\n".join(lignes)


def envoyer_le_recapitulatif(db: Session, maintenant: datetime | None = None) -> Recapitulatif:
    """Envoie par mail aux administrateurs actifs les points urgents du moment ; rien s'il n'y a rien d'urgent."""
    urgents = [(c, n) for c, n in constats(db, maintenant) if n >= SEUIL_URGENT]
    admins = [u.email for u in db.query(m.Utilisateur).filter(m.Utilisateur.role == "admin", m.Utilisateur.actif.is_(True))]
    if not urgents:
        return Recapitulatif(0, admins, False, "Rien d'urgent : aucun mail envoyé")
    if not admins:
        return Recapitulatif(len(urgents), [], False, "Aucun administrateur actif à prévenir")
    objet = f"Vyra : {len(urgents)} point(s) urgent(s) à traiter"
    texte = texte_du_recapitulatif(urgents)
    try:
        fournisseur = fournisseurs.fournisseur_pour("email")
        for email in admins:
            fournisseur.envoyer("email", email, objet, texte)
    except fournisseurs.ErreurEnvoi as e:
        logger.warning("Récapitulatif de la veille : le mail n'a pas pu partir (%s)", e)
        return Recapitulatif(len(urgents), admins, False, f"Envoi impossible : {e}")
    return Recapitulatif(len(urgents), admins, True)


def main() -> None:
    """Tâche planifiée (chaque matin par exemple) : envoie le récapitulatif des urgences aux administrateurs."""
    from app.database import SessionLocal

    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        r = envoyer_le_recapitulatif(db)
    print(f"{r.points} point(s) urgent(s) ; " + ("mail envoyé" if r.envoye else (r.raison or "rien envoyé")))


if __name__ == "__main__":
    main()
