"""Espace personnel : ce que la personne connectée (intérimaire ou candidat) voit et fait elle-même.

Toutes les routes exigent un compte du personnel (`exiger_personne`) et ne servent **que** les données de la
personne connectée : l'identifiant vient du compte, jamais de l'adresse. Une personne ne peut donc ni lire ni
modifier celles d'une autre. Les fonctions réservées aux intérimaires (planning, pièces, absences) refusent un
candidat.

Ce que la personne fait ici ne remplace pas les décisions de l'agence : une réponse à un créneau (« je suis là » ou
« je ne peux pas ») est un avis que l'agence voit avant de valider ; une pièce déposée est « à vérifier » ; une
absence déclarée alimente les propositions à venir mais n'annule aucune mission validée (l'agence est prévenue).
"""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from app import crypto, heure, validation
from app import models as m
from app.database import get_db
from app.routers.planning import PERIODE_MAX
from app.security import Acteur, exiger_personne
from app.services import apprentissage, espace, planning, rgpd
from app.valeurs import Canal, ReponseInterimaire, TypeDocument

router = APIRouter(prefix="/moi", tags=["espace personnel"], dependencies=[Depends(exiger_personne)])

#: Plus longue absence déclarable en une fois.
ABSENCE_MAX_JOURS = 366


# --- schémas ------------------------------------------------------------------------------------------------------


class ACompleter(BaseModel):
    code: str
    libelle: str
    #: `manquant`, `a_verifier` (déposé, en attente de contrôle), `refuse` (à redéposer) ou `expire`.
    etat: str


class MonProfil(BaseModel):
    type: Literal["interimaire", "candidat"]
    prenom: str
    nom: str
    email: str
    telephone: Optional[str]
    localisation: Optional[str]
    canal_prefere: Optional[str]
    consentement: bool
    #: Intérimaires seulement.
    permis_conduire: Optional[str] = None
    rib_masque: Optional[str] = None
    numero_secu_masque: Optional[str] = None
    #: Candidats seulement.
    statut_disponibilite: Optional[str] = None
    a_completer: list[ACompleter] = []


class ProfilUpdate(BaseModel):
    telephone: Optional[str] = Field(default=None, max_length=30)
    localisation: Optional[str] = Field(default=None, max_length=120)
    canal_prefere: Optional[Canal] = None
    consentement: Optional[bool] = None
    #: Intérimaires seulement.
    permis_conduire: Optional[str] = Field(default=None, max_length=20)
    rib: Optional[str] = None
    numero_secu: Optional[str] = None
    #: Candidats seulement.
    statut_disponibilite: Optional[str] = Field(default=None, max_length=50)

    _rib = field_validator("rib")(validation.rib_ou_erreur)
    _secu = field_validator("numero_secu")(validation.secu_ou_erreur)

    @field_validator("statut_disponibilite")
    @classmethod
    def _disponibilite_renseignee(cls, valeur: Optional[str]) -> Optional[str]:
        if valeur is None or not valeur.strip():
            raise ValueError("Indiquez votre disponibilité")
        return valeur


class MonCreneau(BaseModel):
    id_affectation: int
    id_mission: int
    metier: str
    entreprise: str
    localisation: str
    #: Adresse de l'entreprise quand elle est connue.
    adresse: Optional[str]
    #: Lien qui ouvre l'itinéraire vers le lieu dans l'application de cartes.
    itineraire: str
    debut: datetime
    fin: datetime
    pause_minutes: int
    note: Optional[str]
    #: `propose` (en attente de validation par l'agence) ou `valide`.
    statut: str
    reponse: str
    reponse_motif: Optional[str]


class MonAbsence(BaseModel):
    id_indisponibilite: int
    debut: datetime
    fin: datetime
    motif: Optional[str]
    origine: str
    #: Vrai pour une absence déclarée par la personne : elle peut la retirer.
    retirable: bool


class MonPlanning(BaseModel):
    du: datetime
    au: datetime
    creneaux: list[MonCreneau]
    absences: list[MonAbsence]


class ReponseIn(BaseModel):
    reponse: ReponseInterimaire
    motif: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def _pas_de_retour_a_l_attente(self):
        if self.reponse == "en_attente":
            raise ValueError("Répondez « accepte » ou « refuse »")
        return self


class AbsenceIn(BaseModel):
    debut: datetime
    fin: datetime
    #: Court et facultatif (« congés », « formation »…). Ne pas y inscrire de donnée de santé.
    motif: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def _coherence(self):
        debut, fin = validation.naif(self.debut), validation.naif(self.fin)
        if fin <= debut:
            raise ValueError("L'absence doit finir après son début")
        if (fin - debut).days > ABSENCE_MAX_JOURS:
            raise ValueError(f"Une absence ne peut pas dépasser {ABSENCE_MAX_JOURS} jours : déclarez-en plusieurs")
        return self


class AbsenceCreee(BaseModel):
    absence: MonAbsence
    #: Missions déjà validées sur cette période : elles ne sont pas annulées, l'agence est prévenue.
    creneaux_concernes: list[MonCreneau]


class PieceDemandee(BaseModel):
    type_document: str
    libelle: str
    etat: str
    id_document: Optional[int]


class MonDocument(BaseModel):
    id_document: int
    type_document: str
    nom_fichier: Optional[str]
    taille: Optional[int]
    date_reception: datetime
    date_expiration: Optional[datetime]
    verification: str
    #: Raison du refus, quand l'agence a refusé la pièce.
    commentaire: Optional[str]


class MesDocuments(BaseModel):
    requis: list[PieceDemandee]
    documents: list[MonDocument]


class DepotDocument(BaseModel):
    type_document: TypeDocument
    nom_fichier: str = Field(max_length=255)
    #: Contenu du fichier en base64 (PDF, JPEG ou PNG, 3 Mo au plus).
    contenu: str
    date_expiration: Optional[datetime] = None


# --- accès ----------------------------------------------------------------------------------------------------------


def interimaire_connecte(db: Session, acteur: Acteur) -> m.Interimaire:
    """La fiche de l'intérimaire connecté (toujours lue depuis son compte, jamais depuis la requête)."""
    if acteur.id_interimaire is None:
        raise HTTPException(status_code=403, detail="Cette fonction est réservée aux intérimaires")
    return db.get(m.Interimaire, acteur.id_interimaire)


def _creneau_out(a: m.Affectation) -> MonCreneau:
    return MonCreneau(
        id_affectation=a.id_affectation,
        id_mission=a.id_mission,
        metier=a.mission.metier,
        entreprise=a.mission.entreprise.nom,
        localisation=a.mission.localisation,
        adresse=a.mission.entreprise.adresse,
        itineraire=espace.lien_itineraire(a.mission.entreprise.adresse, a.mission.localisation),
        debut=a.debut,
        fin=a.fin,
        pause_minutes=a.pause_minutes,
        note=a.note,
        statut=a.statut,
        reponse=a.reponse_interimaire,
        reponse_motif=a.reponse_motif,
    )


def _absence_out(x: m.Indisponibilite) -> MonAbsence:
    return MonAbsence(
        id_indisponibilite=x.id_indisponibilite,
        debut=x.debut,
        fin=x.fin,
        motif=x.motif,
        origine=x.origine,
        retirable=x.origine == "interimaire",
    )


def _document_out(d: m.DocumentInterimaire) -> MonDocument:
    return MonDocument(
        id_document=d.id_document,
        type_document=d.type_document,
        nom_fichier=d.nom_fichier,
        taille=d.taille,
        date_reception=d.date_reception,
        date_expiration=d.date_expiration,
        verification=d.verification,
        commentaire=d.commentaire,
    )


# --- profil ---------------------------------------------------------------------------------------------------------


@router.get("", response_model=MonProfil)
def mon_profil(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes informations, et ce qu'il reste à compléter dans mon dossier (intérimaires)."""
    if acteur.id_interimaire is not None:
        i = interimaire_connecte(db, acteur)
        return MonProfil(
            type="interimaire", prenom=i.prenom, nom=i.nom, email=i.email, telephone=i.telephone,
            localisation=i.localisation, canal_prefere=i.canal_prefere, consentement=i.consentement_contact,
            permis_conduire=i.permis_conduire, rib_masque=validation.masquer(i.rib),
            numero_secu_masque=validation.masquer(i.numero_secu), a_completer=espace.a_completer(i),
        )
    c = db.get(m.Candidat, acteur.id_candidat)
    return MonProfil(
        type="candidat", prenom=c.prenom, nom=c.nom, email=c.email, telephone=c.telephone, localisation=c.localisation,
        canal_prefere=c.canal_prefere, consentement=c.consentement_envoi, statut_disponibilite=c.statut_disponibilite,
    )


@router.patch("/profil", response_model=MonProfil)
def modifier_mon_profil(body: ProfilUpdate, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je mets à jour mes coordonnées, mon consentement et (intérimaire) mon RIB et mon numéro de sécurité sociale."""
    modifications = body.model_dump(exclude_unset=True)
    est_interimaire = acteur.id_interimaire is not None
    interdits = ("statut_disponibilite",) if est_interimaire else ("permis_conduire", "rib", "numero_secu")
    if any(champ in modifications for champ in interdits):
        qui = "aux candidats" if est_interimaire else "aux intérimaires"
        raise HTTPException(status_code=422, detail=f"Ce champ est réservé {qui}")

    personne = interimaire_connecte(db, acteur) if est_interimaire else db.get(m.Candidat, acteur.id_candidat)
    consentement = modifications.pop("consentement", None)
    for champ, valeur in modifications.items():
        setattr(personne, champ, valeur.strip() if isinstance(valeur, str) else valeur)
    if consentement is not None:
        attribut = "consentement_contact" if est_interimaire else "consentement_envoi"
        if consentement and not getattr(personne, attribut):
            personne.date_consentement = heure.maintenant()
        setattr(personne, attribut, consentement)
    rgpd.enregistrer_contact(personne)
    db.commit()
    return mon_profil(acteur, db)


# --- planning, réponses et absences ------------------------------------------------------------------------------------


@router.get("/planning", response_model=MonPlanning)
def mon_planning(
    du: datetime = Query(..., description="Début de la période (inclus)"),
    au: datetime = Query(..., description="Fin de la période (exclue)"),
    acteur: Acteur = Depends(exiger_personne),
    db: Session = Depends(get_db),
):
    """Mes créneaux (proposés ou validés) et mes absences qui touchent [du, au[ (93 jours au plus)."""
    i = interimaire_connecte(db, acteur)
    debut, fin = validation.naif(du), validation.naif(au)
    if fin <= debut:
        raise HTTPException(status_code=422, detail="La période doit finir après son début")
    if fin - debut > PERIODE_MAX:
        raise HTTPException(status_code=422, detail="Période trop longue : 93 jours au plus")
    creneaux = (
        db.query(m.Affectation)
        .filter(
            m.Affectation.id_interimaire == i.id_interimaire,
            m.Affectation.statut != "annule",
            m.Affectation.debut < fin,
            m.Affectation.fin > debut,
        )
        .order_by(m.Affectation.debut, m.Affectation.id_affectation)
    )
    absences = (
        db.query(m.Indisponibilite)
        .filter(
            m.Indisponibilite.id_interimaire == i.id_interimaire,
            m.Indisponibilite.debut < fin,
            m.Indisponibilite.fin > debut,
        )
        .order_by(m.Indisponibilite.debut, m.Indisponibilite.id_indisponibilite)
    )
    return MonPlanning(
        du=debut, au=fin, creneaux=[_creneau_out(a) for a in creneaux], absences=[_absence_out(x) for x in absences]
    )


@router.get("/planning.ics")
def mon_agenda(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes créneaux validés à venir, au format agenda (.ics) pour les ajouter au calendrier du téléphone."""
    i = interimaire_connecte(db, acteur)
    maintenant = heure.maintenant()
    creneaux = (
        db.query(m.Affectation)
        .filter(
            m.Affectation.id_interimaire == i.id_interimaire,
            m.Affectation.statut == "valide",
            m.Affectation.fin > maintenant,
        )
        .order_by(m.Affectation.debut, m.Affectation.id_affectation)
        .all()
    )
    return Response(
        content=espace.agenda_ics(creneaux, maintenant),
        media_type="text/calendar; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="planning-vyra.ics"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.post("/creneaux/{id_affectation}/reponse", response_model=MonCreneau)
def repondre_a_un_creneau(
    id_affectation: int, body: ReponseIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)
):
    """« Je suis là » ou « je ne peux pas » pour l'un de mes créneaux.

    C'est un avis : un créneau proposé reste à valider par l'agence ; un refus sur un créneau déjà validé n'annule rien,
    il prévient l'agence, qui décide (absence et remplacement).
    """
    i = interimaire_connecte(db, acteur)
    a = db.get(m.Affectation, id_affectation)
    if a is None or a.id_interimaire != i.id_interimaire:
        raise HTTPException(status_code=404, detail="Créneau non trouvé")
    if a.statut == "annule":
        raise HTTPException(status_code=409, detail="Ce créneau est annulé")
    if a.fin < heure.maintenant():
        raise HTTPException(status_code=409, detail="Ce créneau est passé")
    a.reponse_interimaire = body.reponse
    a.reponse_le = heure.maintenant()
    a.reponse_motif = (body.motif or "").strip() or None if body.reponse == "refuse" else None
    apprentissage.apprendre(db, a, "reponse_acceptee" if body.reponse == "accepte" else "reponse_refusee")
    rgpd.enregistrer_contact(i)
    db.commit()
    return _creneau_out(a)


@router.get("/absences", response_model=list[MonAbsence])
def mes_absences(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes absences en cours ou à venir (les plus proches d'abord)."""
    i = interimaire_connecte(db, acteur)
    x = (
        db.query(m.Indisponibilite)
        .filter(m.Indisponibilite.id_interimaire == i.id_interimaire, m.Indisponibilite.fin >= heure.maintenant())
        .order_by(m.Indisponibilite.debut)
    )
    return [_absence_out(a) for a in x]


@router.post("/absences", response_model=AbsenceCreee, status_code=201)
def declarer_une_absence(body: AbsenceIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je déclare une absence (vacances, autre emploi…). Les missions déjà validées sur la période sont signalées."""
    i = interimaire_connecte(db, acteur)
    debut, fin = validation.naif(body.debut), validation.naif(body.fin)
    x = m.Indisponibilite(
        id_interimaire=i.id_interimaire,
        debut=debut,
        fin=fin,
        motif=(body.motif or "").strip() or None,
        origine="interimaire",
    )
    db.add(x)
    rgpd.enregistrer_contact(i)
    db.commit()
    concernes = planning.creneaux_valides_sur(i, debut, fin)
    return AbsenceCreee(absence=_absence_out(x), creneaux_concernes=[_creneau_out(a) for a in concernes])


@router.delete("/absences/{id_indisponibilite}", status_code=204)
def retirer_une_absence(id_indisponibilite: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je retire une absence que j'ai déclarée (pas celles saisies par l'agence)."""
    i = interimaire_connecte(db, acteur)
    x = db.get(m.Indisponibilite, id_indisponibilite)
    if x is None or x.id_interimaire != i.id_interimaire:
        raise HTTPException(status_code=404, detail="Absence non trouvée")
    if x.origine != "interimaire":
        raise HTTPException(status_code=409, detail="Absence saisie par l'agence : contactez-la pour la modifier")
    db.delete(x)
    db.commit()


# --- pièces ---------------------------------------------------------------------------------------------------------


@router.get("/documents", response_model=MesDocuments)
def mes_documents(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Les pièces qu'on me demande, avec leur état, et tout ce que j'ai déjà déposé."""
    i = interimaire_connecte(db, acteur)
    depots = sorted(i.documents, key=lambda d: (d.date_reception, d.id_document), reverse=True)
    requis = [PieceDemandee(**p) for p in espace.etat_des_documents(i)]
    return MesDocuments(requis=requis, documents=[_document_out(d) for d in depots])


@router.post("/documents", response_model=MonDocument, status_code=201)
def deposer_un_document(body: DepotDocument, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je dépose une pièce (PDF, JPEG ou PNG, 3 Mo au plus). Elle est conservée chiffrée et reste « à vérifier »."""
    i = interimaire_connecte(db, acteur)
    if len(i.documents) >= espace.DOCUMENTS_MAX:
        detail = f"Vous avez déjà déposé {espace.DOCUMENTS_MAX} pièces : retirez-en avant d'en ajouter"
        raise HTTPException(status_code=409, detail=detail)
    try:
        octets, mime = espace.lire_fichier(body.contenu)
    except espace.FichierInvalide as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    d = m.DocumentInterimaire(
        id_interimaire=i.id_interimaire,
        type_document=body.type_document,
        date_reception=heure.maintenant(),
        date_expiration=validation.naif(body.date_expiration) if body.date_expiration else None,
        verification="a_verifier",
        nom_fichier=espace.nom_de_fichier(body.nom_fichier, mime),
        type_mime=mime,
        taille=len(octets),
        contenu=crypto.chiffrer_octets(octets),
    )
    db.add(d)
    rgpd.enregistrer_contact(i)
    db.commit()
    return _document_out(d)


@router.get("/documents/{id_document}/fichier")
def telecharger_mon_document(id_document: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je retélécharge une pièce que j'ai déposée."""
    i = interimaire_connecte(db, acteur)
    d = db.get(m.DocumentInterimaire, id_document)
    if d is None or d.id_interimaire != i.id_interimaire or d.contenu is None:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    return espace.reponse_fichier(d)


@router.delete("/documents/{id_document}", status_code=204)
def retirer_mon_document(id_document: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je retire une pièce que j'ai déposée, tant que l'agence ne l'a pas validée."""
    i = interimaire_connecte(db, acteur)
    d = db.get(m.DocumentInterimaire, id_document)
    if d is None or d.id_interimaire != i.id_interimaire:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    if d.verification == "verifie":
        raise HTTPException(status_code=409, detail="Cette pièce a été validée par l'agence : contactez-la pour la retirer")
    db.delete(d)
    db.commit()


# --- désinscription ----------------------------------------------------------------------------------------------------


@router.post("/desinscription", status_code=204)
def me_desinscrire(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Je quitte l'agence : mes données sont effacées tout de suite (identité, coordonnées, RIB, numéro de sécu, pièces,
    absences, messages) et mon compte est fermé ; le planning passé reste, sans mon nom.

    Refusé tant que j'ai une mission validée en cours ou à venir : l'agence doit d'abord me remplacer.
    """
    if acteur.id_interimaire is not None:
        i = db.get(m.Interimaire, acteur.id_interimaire)
        if rgpd.relation_en_cours(i, heure.maintenant()):
            raise HTTPException(
                status_code=409,
                detail="Vous avez une mission validée en cours ou à venir : contactez votre agence pour vous désinscrire",
            )
        rgpd.anonymiser_interimaire(i)
    else:
        rgpd.anonymiser_candidat(db.get(m.Candidat, acteur.id_candidat))
    db.commit()
