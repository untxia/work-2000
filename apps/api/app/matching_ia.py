"""Matching candidats ↔ périmètres : scoring multi-critères explicable.

Le score global (0-100) est la somme pondérée de cinq critères. Chaque critère
est renvoyé avec son poids, sa note et un commentaire (exigence d'explicabilité
de l'AI Act) : il n'y a pas de boîte noire.

Pour modifier le scoring :
- un poids : changer POIDS (la somme doit rester 100) ;
- la règle d'un critère : modifier la fonction `scorer_*` correspondante ;
- un nouveau critère : ajouter une fonction `scorer_*`, une entrée dans POIDS et
  une ligne dans `calcul_score_candidat`. Les tests de `test_workflow.py`
  vérifient la liste des critères et que les poids totalisent 100.

Limites connues (voir docs/CAHIER_DE_BORD.md) :
- la localisation compare des noms de ville ; la distance réelle et le rayon ne
  sont pas calculés (une ville différente vaut 50 si un rayon est fixé, sinon 30) ;
- une compétence obligatoire manquante met le critère Compétences à 0 mais ne
  met pas le score global à 0 ;
- les blocages d'envoi (interdiction, refus, doublon) sont dans `raisons_blocage`
  et sont vérifiés à l'envoi, pas pendant le scoring.
"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from app import heure
from app import models as m

# Poids des critères, en % ; leur somme vaut 100.
POIDS = {
    "Localisation": 20,
    "Disponibilité": 25,
    "Expérience": 20,
    "Compétences": 20,
    "Métier": 15,
}


@dataclass
class MatchingScore:
    """Score global d'un candidat pour un périmètre, avec le détail par critère."""

    score: float
    id_candidat: int
    id_perimetre: int
    criteres: dict[str, dict[str, Any]] = field(default_factory=dict)
    timestamp: datetime = field(default_factory=datetime.now)

    def add_critere(self, nom: str, obtenu: float, commentaire: str = "") -> None:
        self.criteres[nom] = {"poids": POIDS[nom], "obtenu": obtenu, "commentaire": commentaire}


def scorer_localisation(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """100 si même ville ; 50 si ville différente avec un rayon fixé ; 30 sinon ; 50 si inconnue."""
    if not candidat.localisation or not perimetre.localisation:
        return 50
    if candidat.localisation.lower() == perimetre.localisation.lower():
        return 100
    # Le calcul de distance réelle reste à faire : on ne distingue pas encore proche et lointain.
    return 50 if perimetre.rayon_km else 30


def scorer_disponibilite(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """100 immédiat ; 80 sous quelques semaines ; 0 indisponible ; 50 si le statut est inconnu."""
    statut = (candidat.statut_disponibilite or "").lower()
    if "immédiat" in statut or "immediate" in statut:
        return 100
    if "semaine" in statut or "week" in statut:
        return 80
    if "indisponible" in statut or "unavailable" in statut:
        return 0
    return 50


def scorer_experience(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """100 si expérience ≥ minimum ; 70 s'il manque au plus 2 ans ; dégradé ensuite ; 50 si inconnue."""
    if candidat.experience_annees is None:
        return 50
    manque = (perimetre.experience_min or 0) - candidat.experience_annees
    if manque <= 0:
        return 100
    if manque <= 2:
        return 70
    return max(0, 50 - manque * 10)


def scorer_competences(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """100 si toutes les compétences obligatoires sont présentes (ou s'il n'y en a pas), sinon 0."""
    requises = {c.id_competence for c in perimetre.competences if c.obligatoire}
    possedees = {c.id_competence for c in candidat.competences}
    return 100 if requises <= possedees else 0


def scorer_metier(candidat: m.Candidat, perimetre: m.PerimetreRecherche) -> float:
    """100 si même code ROME ou même métier ; 70 si domaine ROME ou mot du métier en commun ; sinon 50.

    Sans code ROME dans le périmètre, la note est neutre (70).
    """
    if not perimetre.code_rome:
        return 70

    if candidat.code_rome:
        if candidat.code_rome == perimetre.code_rome:
            return 100
        if candidat.code_rome[0] == perimetre.code_rome[0]:  # même domaine (première lettre)
            return 70

    if candidat.metier and perimetre.metier:
        metier_candidat = candidat.metier.lower()
        if metier_candidat == perimetre.metier.lower():
            return 100
        if any(mot in metier_candidat for mot in perimetre.metier.lower().split()):
            return 70

    return 50


def calcul_score_candidat(
    db: Session, candidat: m.Candidat, perimetre: m.PerimetreRecherche
) -> MatchingScore:
    """Calcule le score pondéré d'un candidat pour un périmètre, avec le détail des critères."""
    notes = {
        "Localisation": scorer_localisation(candidat, perimetre),
        "Disponibilité": scorer_disponibilite(candidat, perimetre),
        "Expérience": scorer_experience(candidat, perimetre),
        "Compétences": scorer_competences(candidat, perimetre),
        "Métier": scorer_metier(candidat, perimetre),
    }
    score = sum(notes[nom] * poids / 100 for nom, poids in POIDS.items())

    experience = candidat.experience_annees if candidat.experience_annees is not None else "N/A"
    commentaires = {
        "Localisation": f"Distance: {candidat.localisation or 'N/A'} vs {perimetre.localisation}",
        "Disponibilité": f"Statut: {candidat.statut_disponibilite or 'N/A'}",
        "Expérience": f"Expérience: {experience} ans (min: {perimetre.experience_min or 0})",
        "Compétences": (
            "Compétences obligatoires présentes" if notes["Compétences"] > 0 else "Compétences manquantes ✗"
        ),
        "Métier": f"Métier: {candidat.metier or 'N/A'} (ROME: {perimetre.code_rome or 'N/A'})",
    }

    resultat = MatchingScore(
        score=score, id_candidat=candidat.id_candidat, id_perimetre=perimetre.id_perimetre
    )
    for nom in POIDS:
        resultat.add_critere(nom, notes[nom], commentaires[nom])
    return resultat


def lister_candidats_matching(
    db: Session, perimetre: m.PerimetreRecherche, seuil: float = 60.0, limite: int = 20
) -> list[tuple[m.Candidat, MatchingScore]]:
    """Meilleurs candidats actifs (score ≥ seuil), du plus au moins bien classé, au plus `limite`."""
    candidats = db.query(m.Candidat).filter(m.Candidat.supprime_le.is_(None)).all()
    scores = [(c, calcul_score_candidat(db, c, perimetre)) for c in candidats]
    retenus = [(c, s) for c, s in scores if s.score >= seuil]
    retenus.sort(key=lambda couple: couple[1].score, reverse=True)
    return retenus[:limite]


def actualiser_matchings(db: Session, perimetre: m.PerimetreRecherche) -> int:
    """Recalcule et enregistre le score de chaque candidat actif pour ce périmètre.

    Idempotent : un candidat a au plus un matching par périmètre, mis à jour au
    recalcul. Renvoie le nombre de candidats traités.
    """
    candidats = db.query(m.Candidat).filter(m.Candidat.supprime_le.is_(None)).all()

    for candidat in candidats:
        resultat = calcul_score_candidat(db, candidat, perimetre)

        matching = (
            db.query(m.Matching)
            .filter(
                m.Matching.id_candidat == candidat.id_candidat,
                m.Matching.id_perimetre == perimetre.id_perimetre,
            )
            .first()
        )
        if matching is None:
            matching = m.Matching(
                id_candidat=candidat.id_candidat, id_perimetre=perimetre.id_perimetre, score=resultat.score
            )
            db.add(matching)
            db.flush()  # obtient id_matching avant d'enregistrer les critères
        else:
            matching.score = resultat.score
            matching.date_matching = heure.maintenant()

        existants = {c.nom_critere: c for c in matching.criteres}
        for nom, details in resultat.criteres.items():
            critere = existants.get(nom)
            if critere is None:
                critere = m.MatchingCritere(id_matching=matching.id_matching, nom_critere=nom)
                db.add(critere)
            critere.poids = details["poids"]
            critere.score_obtenu = details["obtenu"]
            critere.commentaire = details["commentaire"]

    db.commit()
    return len(candidats)


def raisons_blocage(
    db: Session,
    candidat: m.Candidat,
    entreprise: m.EntrepriseUtilisatrice,
    perimetre: m.PerimetreRecherche,
) -> list[str]:
    """Raisons pour lesquelles l'envoi du profil est bloqué (liste vide = autorisé).

    Le doublon est détecté par couple candidat/entreprise, tous périmètres confondus ;
    la base, elle, n'impose l'unicité que par triplet candidat/entreprise/périmètre.
    """
    raisons = []

    if any(i.id_entreprise == entreprise.id_entreprise for i in candidat.interdictions):
        raisons.append("Candidat interdit chez cette entreprise")

    if not entreprise.accepte_profils:
        raisons.append("L'entreprise refuse les profils")

    deja_envoye = (
        db.query(m.EnvoiProfil)
        .filter(
            m.EnvoiProfil.id_candidat == candidat.id_candidat,
            m.EnvoiProfil.id_entreprise == entreprise.id_entreprise,
        )
        .first()
    )
    if deja_envoye:
        raisons.append("Profil déjà envoyé à cette entreprise")

    return raisons


def scorer_entreprise_pour_pai(
    db: Session,
    candidat: m.Candidat,
    entreprise: m.EntrepriseUtilisatrice,
    perimetre: m.PerimetreRecherche,
) -> bool:
    """True si l'envoi du profil à l'entreprise est autorisé (aucune raison de blocage)."""
    return not raisons_blocage(db, candidat, entreprise, perimetre)
