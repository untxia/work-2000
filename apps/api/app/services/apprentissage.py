"""Apprentissage de l'agent : il ajuste lui-même ses critères d'après les décisions humaines.

Aucun modèle externe, aucune clé d'API, aucun envoi de donnée : tout se calcule ici, en quelques additions, donc **zéro
jeton** consommé et un résultat immédiat. C'est une régression logistique en ligne, volontairement petite :

- chaque couple (intérimaire, mission) est décrit par quelques **critères** (`CRITERES` : même ville, dossier complet,
  déjà venu chez cette entreprise…), chacun valant 0 ou 1 ;
- le score est la somme des poids des critères présents (les poids de départ sont ceux de la première version à règles) ;
- chaque **décision humaine** corrige les poids : valider, ou une réponse « je suis là », est un exemple positif ;
  refuser une proposition, une absence ou un « je ne peux pas » est un exemple négatif. L'erreur (ce que l'agent
  attendait moins ce qui s'est passé) décide de l'ampleur de la correction : une surprise corrige beaucoup, une
  évidence presque rien ;
- les nouveaux critères démarrent à 0 : tant que rien n'est appris, le classement est exactement celui d'avant.

Chaque décision n'est apprise **qu'une fois** (journal `agent_apprentissage`), ce qui permet de rejouer tout l'historique
(`rejouer`) pour que l'agent apprenne tout de suite de ce qui existe déjà, sans doublon.

L'agent reste explicable : le motif d'une proposition cite en mots les critères favorables, jamais les poids. Il ne fait
que **proposer** ; l'humain valide.

Limites connues : il apprend des préférences de l'agence (ce qu'elle valide), pas une vérité ; avec peu de décisions les
poids bougent peu ; les critères sont ceux listés ici (il ne comprend pas le texte libre) ; au rejeu, « contact récent »
est lu à la date du rejeu et non à celle de la décision. Pour ajouter un critère : une entrée dans `CRITERES` et sa
valeur dans `caracteristiques`.
"""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.services import dossier

CONTACT_RECENT = timedelta(days=90)
#: Score à partir duquel l'agent s'attend à ce que la proposition soit retenue, et largeur de la transition.
SEUIL = 50.0
ECHELLE = 25.0
#: Taille d'un pas d'apprentissage, en points par unité d'erreur ; les poids restent dans [PLANCHER, PLAFOND].
TAUX = 10.0
PLANCHER, PLAFOND = -40.0, 100.0


@dataclass(frozen=True)
class Critere:
    libelle: str
    #: Poids avant tout apprentissage.
    depart: float
    #: Phrase du motif quand le critère est présent et favorable.
    raison: str


CRITERES: dict[str, Critere] = {
    "ville": Critere("Même ville que la mission", 40, "habite {ville} comme la mission"),
    "dossier": Critere("Dossier complet", 30, "dossier complet"),
    "contact": Critere("Contact récent (moins de 90 jours)", 20, "contact récent"),
    "canal": Critere("Canal habituel connu", 10, "canal habituel connu"),
    "entreprise": Critere("Déjà venu chez cette entreprise", 0, "a déjà travaillé chez cette entreprise"),
    "metier": Critere("A déjà fait ce métier", 0, "a déjà fait ce métier"),
    "fiable": Critere("Aucune absence dans son historique", 0, "aucune absence dans son historique"),
}
#: Un critère appris n'est cité dans le motif qu'au-delà de ce poids (pas de bruit).
POIDS_CITABLE = 5.0

#: Résultat appris pour chaque type de décision (1 : bon choix, 0 : mauvais choix).
RESULTATS = {"validee": 1.0, "reponse_acceptee": 1.0, "refusee": 0.0, "absence": 0.0, "reponse_refusee": 0.0}


def poids(db: Session) -> dict[str, float]:
    """Poids actuels : ceux appris, sinon ceux de départ."""
    appris = {p.critere: p.poids for p in db.query(m.AgentPoids)}
    return {code: appris.get(code, c.depart) for code, c in CRITERES.items()}


def caracteristiques(
    i: m.Interimaire, mission: m.Mission, maintenant: datetime, avant: datetime | None = None
) -> dict[str, float]:
    """Valeur (0 ou 1) de chaque critère pour cet intérimaire sur cette mission.

    L'historique (« déjà venu », « absences ») ne compte que ce qui s'est passé avant `avant` (le début de la mission par
    défaut) et jamais la mission elle-même : au rejeu, une décision ne s'explique pas par son propre résultat.
    """
    avant = avant or mission.date_debut
    passees = [
        a for a in i.affectations if a.id_mission != mission.id_mission and a.fin <= avant and a.statut != "propose"
    ]
    venues = [a for a in passees if a.statut == "valide"]
    return {
        "ville": float(bool(i.localisation and i.localisation.strip().lower() == mission.localisation.strip().lower())),
        "dossier": float(dossier.diagnostic(i, maintenant)["complet"]),
        "contact": float(maintenant - i.date_dernier_contact <= CONTACT_RECENT),
        "canal": float(bool(i.canal_prefere)),
        "entreprise": float(any(a.mission.id_entreprise == mission.id_entreprise for a in venues)),
        "metier": float(any(a.mission.metier.strip().lower() == mission.metier.strip().lower() for a in venues)),
        "fiable": float(not any(a.motif_absence for a in passees)),
    }


def score(valeurs: dict[str, float], les_poids: dict[str, float]) -> float:
    return sum(les_poids[code] * x for code, x in valeurs.items())


def raisons(valeurs: dict[str, float], les_poids: dict[str, float], mission: m.Mission, i: m.Interimaire) -> list[str]:
    """Les critères favorables en mots, dans l'ordre du plus pesant ; jamais de chiffres."""
    cites = [
        code
        for code, x in valeurs.items()
        if x and les_poids[code] > 0 and (CRITERES[code].depart > 0 or les_poids[code] >= POIDS_CITABLE)
    ]
    cites.sort(key=lambda code: -les_poids[code])
    return [CRITERES[code].raison.format(ville=i.localisation) for code in cites]


def _attendu(points: float) -> float:
    """Probabilité que l'agence retienne une proposition de ce score (0 à 1)."""
    return 1 / (1 + math.exp(-(points - SEUIL) / ECHELLE))


def apprendre(db: Session, a: m.Affectation, evenement: str, maintenant: datetime | None = None) -> bool:
    """Apprend une décision sur un créneau ; renvoie `False` si elle était déjà apprise. L'appelant fait le commit."""
    if db.query(m.AgentApprentissage).filter_by(id_affectation=a.id_affectation, evenement=evenement).first():
        return False
    maintenant = maintenant or heure.maintenant()
    valeurs = caracteristiques(a.interimaire, a.mission, maintenant, avant=a.debut)
    actuels = poids(db)
    erreur = RESULTATS[evenement] - _attendu(score(valeurs, actuels))
    try:
        # Dans un point de sauvegarde : si la même décision arrive deux fois en même temps (double clic), la seconde
        # se heurte à l'unicité du journal et ne change rien, sans faire échouer la requête.
        with db.begin_nested():
            for code, x in valeurs.items():
                if not x:
                    continue
                ligne = db.get(m.AgentPoids, code) or m.AgentPoids(critere=code, poids=actuels[code], observations=0)
                ligne.poids = min(PLAFOND, max(PLANCHER, actuels[code] + TAUX * erreur))
                ligne.observations += 1
                ligne.mis_a_jour = maintenant
                db.add(ligne)
            db.add(m.AgentApprentissage(id_affectation=a.id_affectation, evenement=evenement))
            db.flush()
    except IntegrityError:
        return False
    return True


def rejouer(db: Session) -> int:
    """Apprend de tout l'historique déjà en base (dans l'ordre où les choses se sont passées) ; renvoie le nombre appris.

    Une décision déjà apprise est ignorée : on peut relancer sans risque. Les missions annulées ne comptent pas (leurs
    créneaux ne disent rien sur la personne).
    """
    appris = 0
    for a in db.query(m.Affectation).join(m.Mission).filter(m.Mission.statut != "annulee").order_by(m.Affectation.cree_le):
        evenements = []
        if a.statut == "valide":
            evenements.append("validee")
        elif a.statut == "annule" and a.motif_absence:
            evenements.append("absence")
        elif a.statut == "annule" and a.valide_le is None:
            # comme en direct : seule une proposition écartée avant validation est un refus (une annulation après
            # validation ne dit rien de la personne)
            evenements.append("refusee")
        if a.reponse_interimaire == "accepte":
            evenements.append("reponse_acceptee")
        elif a.reponse_interimaire == "refuse":
            evenements.append("reponse_refusee")
        appris += sum(apprendre(db, a, e) for e in evenements)
    return appris


def reinitialiser(db: Session) -> None:
    """Oublie tout : poids de départ, journal vide, avis sur la veille effacés (l'historique peut être rejoué ensuite)."""
    db.query(m.AgentAvis).delete()
    db.query(m.AgentApprentissage).delete()
    db.query(m.AgentPoids).delete()
    db.flush()
