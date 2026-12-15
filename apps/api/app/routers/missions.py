"""Missions et planning des intérimaires.

Une affectation est d'abord *proposée* (par un humain ou par l'agent IA) puis
*validée* par un clic humain. Seule une affectation validée occupe le planning.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.database import get_db
from app.recherche import filtrer_par_texte
from app.routers.interimaires import trouver as trouver_interimaire
from app.services import agent, apprentissage, dossier, obligations, planning
from app.services.rgpd import enregistrer_contact
from app.valeurs import OrigineAffectation, StatutAffectation, StatutMission
from app.validation import naif

router = APIRouter(prefix="/missions", tags=["missions"])
affectations_router = APIRouter(prefix="/affectations", tags=["missions"])


# Transitions autorisées : une mission terminée ou annulée ne bouge plus.
TRANSITIONS = {
    "ajoutee": {"en_cours", "finie", "annulee"},
    "en_cours": {"finie", "annulee"},
    "finie": set(),
    "annulee": set(),
}


class MissionCreate(BaseModel):
    id_entreprise: int
    id_perimetre: Optional[int] = None
    metier: str
    localisation: str
    date_debut: datetime
    date_fin: datetime
    nombre_postes: int = 1

    @model_validator(mode="after")
    def _coherence(self):
        if naif(self.date_fin) < naif(self.date_debut):
            raise ValueError("La date de fin est antérieure à la date de début")
        if self.nombre_postes < 1:
            raise ValueError("Il faut au moins un poste")
        return self


class MissionUpdate(BaseModel):
    metier: Optional[str] = None
    localisation: Optional[str] = None
    date_debut: Optional[datetime] = None
    date_fin: Optional[datetime] = None
    nombre_postes: Optional[int] = None
    statut: Optional[StatutMission] = None


class MissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_mission: int
    id_entreprise: int
    id_perimetre: Optional[int]
    metier: str
    localisation: str
    date_debut: datetime
    date_fin: datetime
    nombre_postes: int
    statut: str
    origine: str
    precisions: Optional[str]
    entreprise_nom: str = ""
    entreprise_secteur: Optional[str] = None


class AffectationCreate(BaseModel):
    id_interimaire: int
    debut: Optional[datetime] = None
    fin: Optional[datetime] = None
    origine: OrigineAffectation = "manuel"
    #: Pause non travaillée du créneau, en minutes (8 h au plus) : la durée travaillée = créneau - pause.
    pause_minutes: int = Field(default=0, ge=0, le=480)
    note: Optional[str] = Field(default=None, max_length=500)


class AffectationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_affectation: int
    id_mission: int
    id_interimaire: int
    debut: datetime
    fin: datetime
    statut: str
    origine: str
    valide_le: Optional[datetime]
    motif: Optional[str] = None
    motif_absence: Optional[str] = None
    pause_minutes: int = 0
    note: Optional[str] = None
    #: Avis de l'intérimaire depuis son espace personnel : `en_attente`, `accepte` ou `refuse` (avec `reponse_motif`).
    reponse_interimaire: str = "en_attente"
    reponse_le: Optional[datetime] = None
    reponse_motif: Optional[str] = None
    interimaire_nom: str = ""
    mission_metier: str = ""
    mission_debut: Optional[datetime] = None
    mission_fin: Optional[datetime] = None
    entreprise_nom: str = ""
    alertes: list[str] = []


class PropositionsAutomatiques(BaseModel):
    #: Nombre maximal de propositions ; par défaut, autant que de postes à pourvoir.
    nombre: Optional[int] = Field(default=None, ge=1, le=50)


class AnnonceIn(BaseModel):
    #: Nombre maximal de personnes à annoncer (les mieux classées d'abord).
    nombre: int = Field(default=20, ge=1, le=100)


class AnnonceOut(BaseModel):
    #: Identifiants des messages préparés, à valider dans l'écran Messages.
    ids_messages: list[int]
    nombre: int


class AbsenceIn(BaseModel):
    motif: Optional[str] = None
    #: Faire proposer un remplaçant par l'agent (à valider).
    remplacer: bool = True


class AbsenceOut(BaseModel):
    absente: "AffectationOut"
    remplacement: Optional["AffectationOut"] = None


class DisponibleOut(BaseModel):
    id_interimaire: int
    prenom: str
    nom: str
    canal_prefere: Optional[str]
    consentement_contact: bool
    dossier_complet: bool


def _mission(db: Session, id_mission: int) -> m.Mission:
    mission = db.get(m.Mission, id_mission)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission non trouvée")
    return mission


def _mission_out(mission: m.Mission) -> MissionOut:
    """Mission avec le nom et le secteur de l'entreprise, pour l'affichage."""
    sortie = MissionOut.model_validate(mission)
    sortie.entreprise_nom = mission.entreprise.nom
    sortie.entreprise_secteur = mission.entreprise.secteur
    return sortie


def _affectation_out(a: m.Affectation) -> AffectationOut:
    """Affectation avec les noms à afficher, les alertes de dossier et les indisponibilités sur le créneau."""
    sortie = AffectationOut.model_validate(a)
    sortie.interimaire_nom = f"{a.interimaire.prenom} {a.interimaire.nom}"
    sortie.mission_metier = a.mission.metier
    sortie.mission_debut = a.mission.date_debut
    sortie.mission_fin = a.mission.date_fin
    sortie.entreprise_nom = a.mission.entreprise.nom
    sortie.alertes = dossier.alertes(a.interimaire) + [
        planning.alerte_indisponibilite(x) for x in planning.indisponibilites_sur(a.interimaire, a.debut, a.fin)
    ]
    return sortie


def _affectation(db: Session, id_affectation: int) -> m.Affectation:
    a = db.get(m.Affectation, id_affectation)
    if not a:
        raise HTTPException(status_code=404, detail="Affectation non trouvée")
    return a


def _occupe(db: Session, id_interimaire: int, debut: datetime, fin: datetime, sauf: int | None = None):
    """Affectations validées de l'intérimaire qui chevauchent [debut, fin[."""
    q = db.query(m.Affectation).filter(
        m.Affectation.id_interimaire == id_interimaire,
        m.Affectation.statut == "valide",
        m.Affectation.debut < fin,
        m.Affectation.fin > debut,
    )
    if sauf is not None:
        q = q.filter(m.Affectation.id_affectation != sauf)
    return q


@router.get("/", response_model=list[MissionOut])
def lister_missions(
    statut: Optional[StatutMission] = None,
    recherche: Optional[str] = Query(None, max_length=100, description="Métier, ville ou entreprise"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(m.Mission)
    if statut:
        q = q.filter(m.Mission.statut == statut)
    if recherche and recherche.strip():
        q = q.join(m.EntrepriseUtilisatrice, m.Mission.id_entreprise == m.EntrepriseUtilisatrice.id_entreprise)
        q = filtrer_par_texte(q, recherche, m.Mission.metier, m.Mission.localisation, m.EntrepriseUtilisatrice.nom)
    return [_mission_out(x) for x in q.order_by(m.Mission.date_debut, m.Mission.id_mission).offset(skip).limit(limit)]


@router.post("/", response_model=MissionOut, status_code=201)
def creer_mission(body: MissionCreate, db: Session = Depends(get_db)):
    if not db.get(m.EntrepriseUtilisatrice, body.id_entreprise):
        raise HTTPException(status_code=404, detail="Entreprise non trouvée")
    if body.id_perimetre is not None and not db.get(m.PerimetreRecherche, body.id_perimetre):
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")
    mission = m.Mission(
        **body.model_dump(exclude={"date_debut", "date_fin"}),
        date_debut=naif(body.date_debut),
        date_fin=naif(body.date_fin),
    )
    db.add(mission)
    db.flush()
    if settings.agent_proposition_auto:
        agent.proposer(db, mission)
    db.commit()
    return _mission_out(mission)


@router.get("/{id_mission}", response_model=MissionOut)
def obtenir_mission(id_mission: int, db: Session = Depends(get_db)):
    return _mission_out(_mission(db, id_mission))


@router.patch("/{id_mission}", response_model=MissionOut)
def modifier_mission(id_mission: int, body: MissionUpdate, db: Session = Depends(get_db)):
    """Modifie une mission : statut, métier, lieu, dates, nombre de postes.

    Les dates et le nombre de postes sont contrôlés contre le planning (voir `planning.conflits_modification`) :
    la modification est refusée en entier, avec la liste de ce qui bloque. Les créneaux qui couvraient toute
    la mission suivent ses nouvelles dates.
    """
    mission = _mission(db, id_mission)
    champs = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    statut = champs.pop("statut", None)

    if mission.statut in ("finie", "annulee") and champs:
        raise HTTPException(status_code=409, detail=f"La mission est {mission.statut} : elle ne peut plus être modifiée")
    if statut and statut != mission.statut and statut not in TRANSITIONS[mission.statut]:
        raise HTTPException(status_code=409, detail=f"Passage impossible de « {mission.statut} » à « {statut} »")

    debut = naif(champs["date_debut"]) if "date_debut" in champs else mission.date_debut
    fin = naif(champs["date_fin"]) if "date_fin" in champs else mission.date_fin
    postes = champs.get("nombre_postes", mission.nombre_postes)
    if fin < debut:
        raise HTTPException(status_code=422, detail="La date de fin est antérieure à la date de début")
    if postes < 1:
        raise HTTPException(status_code=422, detail="Il faut au moins un poste")

    changement_planning = (debut, fin, postes) != (mission.date_debut, mission.date_fin, mission.nombre_postes)
    if changement_planning and statut != "annulee":
        problemes = planning.conflits_modification(db, mission, debut, fin, postes)
        if problemes:
            raise HTTPException(status_code=409, detail=" ; ".join(problemes))

    if statut and statut != mission.statut:
        mission.statut = statut
        if statut == "annulee":  # l'annulation libère tous les créneaux
            for a in mission.affectations:
                if a.statut != "annule":
                    a.statut = "annule"
                    obligations.annuler_pour_affectation(a)

    if mission.statut != "annulee":
        planning.suivre_la_mission(mission, debut, fin)
    for k in ("metier", "localisation", "nombre_postes"):
        if k in champs:
            setattr(mission, k, champs[k])
    db.commit()
    return _mission_out(mission)


@router.get("/{id_mission}/interimaires-disponibles", response_model=list[DisponibleOut])
def interimaires_disponibles(id_mission: int, db: Session = Depends(get_db)):
    """Intérimaires proposables : libres sur la période (ni créneau validé, ni indisponibilité), pas déjà sur la mission."""
    mission = _mission(db, id_mission)
    # Exclus : déjà pris sur un créneau validé qui chevauche, ou déjà proposé ou validé sur cette mission.
    pris = select(m.Affectation.id_interimaire).where(
        (
            (m.Affectation.statut == "valide")
            & (m.Affectation.debut < mission.date_fin)
            & (m.Affectation.fin > mission.date_debut)
        )
        | ((m.Affectation.id_mission == id_mission) & (m.Affectation.statut != "annule"))
    )
    libres = (
        db.query(m.Interimaire)
        .filter(
            m.Interimaire.supprime_le.is_(None),
            m.Interimaire.id_interimaire.not_in(pris),
            m.Interimaire.id_interimaire.not_in(planning.ids_indisponibles(mission.date_debut, mission.date_fin)),
        )
        .order_by(m.Interimaire.nom, m.Interimaire.prenom)
        .all()
    )
    return [
        DisponibleOut(
            id_interimaire=i.id_interimaire,
            prenom=i.prenom,
            nom=i.nom,
            canal_prefere=i.canal_prefere,
            consentement_contact=i.consentement_contact,
            dossier_complet=dossier.diagnostic(i)["complet"],
        )
        for i in libres
    ]


@router.post(
    "/{id_mission}/propositions-automatiques", response_model=list[AffectationOut], status_code=201
)
def proposer_automatiquement(
    id_mission: int, body: PropositionsAutomatiques | None = None, db: Session = Depends(get_db)
):
    """L'agent propose des intérimaires pour les postes à pourvoir. Rien n'est validé : un humain décide."""
    mission = _mission(db, id_mission)
    creees = agent.proposer(db, mission, body.nombre if body else None)
    db.commit()
    return [_affectation_out(a) for a in creees]


@router.post("/{id_mission}/annonce", response_model=AnnonceOut, status_code=201)
def preparer_annonce(id_mission: int, body: AnnonceIn | None = None, db: Session = Depends(get_db)):
    """L'agent prépare l'annonce de la mission pour les intérimaires proposables ; envoi après validation."""
    mission = _mission(db, id_mission)
    messages = agent.preparer_annonce(db, mission, (body or AnnonceIn()).nombre)
    db.commit()
    return AnnonceOut(ids_messages=[x.id_message for x in messages], nombre=len(messages))


@router.get("/{id_mission}/affectations", response_model=list[AffectationOut])
def lister_affectations(id_mission: int, db: Session = Depends(get_db)):
    mission = _mission(db, id_mission)
    return [_affectation_out(a) for a in sorted(mission.affectations, key=lambda a: (a.debut, a.id_affectation))]


@router.post("/{id_mission}/affectations", response_model=AffectationOut, status_code=201)
def proposer_affectation(id_mission: int, body: AffectationCreate, db: Session = Depends(get_db)):
    mission = _mission(db, id_mission)
    if mission.statut in ("finie", "annulee"):
        raise HTTPException(status_code=409, detail=f"La mission est {mission.statut} : plus d'affectation possible")
    interimaire = trouver_interimaire(db, body.id_interimaire)

    debut = naif(body.debut) if body.debut else mission.date_debut
    fin = naif(body.fin) if body.fin else mission.date_fin
    if fin <= debut:
        raise HTTPException(status_code=422, detail="Le créneau doit finir après son début")
    if debut < mission.date_debut or fin > mission.date_fin:
        raise HTTPException(status_code=422, detail="Le créneau sort des dates de la mission")
    if body.pause_minutes * 60 >= (fin - debut).total_seconds():
        raise HTTPException(status_code=422, detail="La pause doit être plus courte que le créneau")
    doublon = (
        db.query(m.Affectation)
        .filter(
            m.Affectation.id_mission == id_mission,
            m.Affectation.id_interimaire == interimaire.id_interimaire,
            m.Affectation.debut == debut,
            m.Affectation.statut != "annule",
        )
        .first()
    )
    if doublon:
        raise HTTPException(status_code=409, detail="Cet intérimaire est déjà proposé sur ce créneau")

    a = m.Affectation(
        id_mission=id_mission, id_interimaire=interimaire.id_interimaire,
        debut=debut, fin=fin, origine=body.origine,
        pause_minutes=body.pause_minutes, note=(body.note or "").strip() or None,
    )
    db.add(a)
    db.commit()
    return _affectation_out(a)


@affectations_router.get("/", response_model=list[AffectationOut])
def lister_affectations_a_traiter(
    statut: Optional[StatutAffectation] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Affectations de toutes les missions, par exemple les propositions à valider (`statut=propose`)."""
    q = db.query(m.Affectation)
    if statut:
        q = q.filter(m.Affectation.statut == statut)
    return [
        _affectation_out(a)
        for a in q.order_by(m.Affectation.debut, m.Affectation.id_affectation).offset(skip).limit(limit)
    ]


@affectations_router.get("/{id_affectation}", response_model=AffectationOut)
def obtenir_affectation(id_affectation: int, db: Session = Depends(get_db)):
    return _affectation_out(_affectation(db, id_affectation))


def _valider(db: Session, a: m.Affectation) -> None:
    """Règle de validation d'une proposition, seule ou en lot : 409 avec la raison si elle est impossible.

    Rien n'est modifié tant que tous les contrôles ne sont pas passés. Pas de commit : c'est l'appelant qui décide.
    """
    if a.statut != "propose":
        raise HTTPException(status_code=409, detail=f"Affectation déjà {a.statut}")
    mission = a.mission
    if mission.statut in ("finie", "annulee"):
        raise HTTPException(status_code=409, detail=f"La mission est {mission.statut}")
    if a.interimaire.supprime_le:
        raise HTTPException(status_code=409, detail="Intérimaire supprimé")

    if _occupe(db, a.id_interimaire, a.debut, a.fin, sauf=a.id_affectation).first():
        raise HTTPException(status_code=409, detail="L'intérimaire est déjà pris sur ce créneau")
    pourvus = {
        x.id_interimaire for x in mission.affectations
        if x.statut == "valide" and x.id_affectation != a.id_affectation
    }
    if a.id_interimaire not in pourvus and len(pourvus) >= mission.nombre_postes:
        raise HTTPException(status_code=409, detail="Tous les postes de la mission sont pourvus")

    a.statut = "valide"
    a.valide_le = heure.maintenant()
    enregistrer_contact(a.interimaire, a.valide_le)
    if mission.statut == "ajoutee" and mission.date_debut <= a.valide_le:
        mission.statut = "en_cours"
    obligations.creer_pour_affectation(db, a)
    apprentissage.apprendre(db, a, "validee", a.valide_le)


@affectations_router.post("/{id_affectation}/valider", response_model=AffectationOut)
def valider_affectation(id_affectation: int, db: Session = Depends(get_db)):
    """Clic de validation (contrôle humain). Les alertes de dossier sont renvoyées, pas bloquantes."""
    a = _affectation(db, id_affectation)
    _valider(db, a)
    db.commit()
    return _affectation_out(a)


class LotAffectationsIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=200)


class RefusAffectation(BaseModel):
    id_affectation: int
    raison: str


class ResultatLotAffectations(BaseModel):
    validees: list[AffectationOut]
    #: Propositions laissées telles quelles, avec la raison (déjà prise, postes pourvus, intérimaire supprimé...).
    refusees: list[RefusAffectation]


@affectations_router.post("/valider-lot", response_model=ResultatLotAffectations)
def valider_lot(body: LotAffectationsIn, db: Session = Depends(get_db)):
    """Valide plusieurs propositions d'un clic, dans l'ordre demandé.

    Chacune est jugée seule avec la même règle que la validation seule : celles qui ne peuvent pas l'être reviennent
    avec leur raison, sans empêcher les autres. Deux propositions qui se chevauchent pour la même personne : la
    première passe, la seconde est refusée.
    """
    validees: list[m.Affectation] = []
    refusees: list[RefusAffectation] = []
    for id_affectation in dict.fromkeys(body.ids):
        a = db.get(m.Affectation, id_affectation)
        if a is None:
            refusees.append(RefusAffectation(id_affectation=id_affectation, raison="Affectation non trouvée"))
            continue
        try:
            _valider(db, a)
        except HTTPException as e:
            refusees.append(RefusAffectation(id_affectation=id_affectation, raison=str(e.detail)))
        else:
            db.flush()  # la suivante voit ce créneau comme occupé
            validees.append(a)
    db.commit()
    return ResultatLotAffectations(validees=[_affectation_out(a) for a in validees], refusees=refusees)


@affectations_router.post("/{id_affectation}/signaler-absence", response_model=AbsenceOut)
def signaler_absence(id_affectation: int, body: AbsenceIn, db: Session = Depends(get_db)):
    """Absence ou annulation d'un intérimaire : le créneau est libéré et l'agent propose un remplaçant.

    Le remplaçant n'est que **proposé** : un humain le valide dans « À valider ».
    """
    a = _affectation(db, id_affectation)
    if a.statut == "annule":
        raise HTTPException(status_code=409, detail="Affectation déjà annulée")
    a.statut = "annule"
    a.motif_absence = (body.motif or "").strip() or "Absence signalée"
    obligations.annuler_pour_affectation(a)
    apprentissage.apprendre(db, a, "absence")
    db.flush()

    remplacement = None
    if body.remplacer and a.mission.statut not in ("finie", "annulee"):
        creees = agent.proposer(db, a.mission, nombre=1)
        remplacement = creees[0] if creees else None
    db.commit()
    return AbsenceOut(
        absente=_affectation_out(a),
        remplacement=_affectation_out(remplacement) if remplacement else None,
    )


@affectations_router.post("/{id_affectation}/annuler", response_model=AffectationOut)
def annuler_affectation(id_affectation: int, db: Session = Depends(get_db)):
    a = _affectation(db, id_affectation)
    if a.statut == "annule":
        raise HTTPException(status_code=409, detail="Affectation déjà annulée")
    etait_une_proposition = a.statut == "propose"
    a.statut = "annule"
    obligations.annuler_pour_affectation(a)
    if etait_une_proposition:
        apprentissage.apprendre(db, a, "refusee")  # une proposition écartée par l'humain : l'agent s'en souvient
    db.commit()
    return _affectation_out(a)
