"""Connexion, profil et gestion des comptes (règles dans app/services/comptes.py)."""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.security import Acteur, authentifier, authentifier_tout_compte, exiger_admin
from app.services import comptes
from app.valeurs import ROLES_AGENCE, RoleAgence

# Connexion : seule route publique de l'application, avec /health.
connexion_router = APIRouter(prefix="/auth", tags=["auth"])
# Profil : ouvert à tout compte authentifié, de l'agence ou du personnel.
profil_router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(authentifier_tout_compte)])
# Invitations à l'espace personnel : comptes de l'agence.
invitations_router = APIRouter(prefix="/invitations", tags=["comptes"], dependencies=[Depends(authentifier)])
# Gestion des comptes : administrateurs seulement.
utilisateurs_router = APIRouter(prefix="/utilisateurs", tags=["utilisateurs"], dependencies=[Depends(exiger_admin)])


class ConnexionIn(BaseModel):
    email: str
    mot_de_passe: str


class DemandeReinitialisation(BaseModel):
    email: str


class Reinitialisation(BaseModel):
    jeton: str
    mot_de_passe: str


class MessageOut(BaseModel):
    message: str


class JetonOut(BaseModel):
    jeton: str
    nom: str
    email: str
    role: str


class ProfilOut(BaseModel):
    email: str
    nom: str
    role: str
    #: `jeton`, `cle_service` ou `acces_ouvert` (développement sans compte).
    via: str


class ChangementMotDePasse(BaseModel):
    ancien: str
    nouveau: str


class UtilisateurCreate(BaseModel):
    email: EmailStr
    nom: str
    mot_de_passe: str
    role: RoleAgence = "recruteur"


class UtilisateurUpdate(BaseModel):
    nom: Optional[str] = None
    role: Optional[RoleAgence] = None
    actif: Optional[bool] = None
    mot_de_passe: Optional[str] = None


class UtilisateurOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_utilisateur: int
    email: str
    nom: str
    role: str
    actif: bool
    derniere_connexion: Optional[datetime]


@connexion_router.post("/connexion", response_model=JetonOut)
def se_connecter(body: ConnexionIn, db: Session = Depends(get_db)):
    try:
        utilisateur = comptes.authentifier(db, body.email, body.mot_de_passe)
    except comptes.ConnexionBloquee as e:
        raise HTTPException(
            status_code=429, detail="Trop d'échecs de connexion : réessayez dans quelques minutes"
        ) from e
    if utilisateur is None:
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    return JetonOut(
        jeton=comptes.creer_jeton(utilisateur), nom=utilisateur.nom, email=utilisateur.email, role=utilisateur.role
    )


@connexion_router.post("/mot-de-passe-oublie", response_model=MessageOut, status_code=202)
def mot_de_passe_oublie(body: DemandeReinitialisation, db: Session = Depends(get_db)):
    """Envoie un lien de réinitialisation par mail. La réponse est la même que le compte existe ou non."""
    comptes.demander_reinitialisation(db, body.email)
    return MessageOut(message="Si un compte existe avec cet email, un message vient de lui être envoyé.")


@connexion_router.post("/reinitialiser", status_code=204)
def reinitialiser_mot_de_passe(body: Reinitialisation, db: Session = Depends(get_db)):
    """Choisit un nouveau mot de passe grâce au lien reçu par mail (valable une heure, un seul usage)."""
    try:
        comptes.reinitialiser_mot_de_passe(db, body.jeton, body.mot_de_passe)
    except comptes.LienInvalide as e:
        raise HTTPException(status_code=400, detail="Ce lien est invalide ou a expiré : refaites une demande") from e
    except comptes.MotDePasseFaible as e:
        raise HTTPException(status_code=422, detail=str(e)) from e


@profil_router.get("/moi", response_model=ProfilOut)
def mon_profil(acteur: Acteur = Depends(authentifier_tout_compte)):
    return ProfilOut(email=acteur.email, nom=acteur.nom, role=acteur.role, via=acteur.via)


@profil_router.post("/mot-de-passe", status_code=204)
def changer_mon_mot_de_passe(
    body: ChangementMotDePasse, acteur: Acteur = Depends(authentifier_tout_compte), db: Session = Depends(get_db)
):
    if acteur.via != "jeton":
        raise HTTPException(status_code=400, detail="Seul un compte utilisateur a un mot de passe")
    utilisateur = db.query(m.Utilisateur).filter(m.Utilisateur.email == acteur.email).one()
    if not comptes.verifier_mot_de_passe(body.ancien, utilisateur.mot_de_passe_hash):
        raise HTTPException(status_code=403, detail="Mot de passe actuel incorrect")
    try:
        comptes.verifier_robustesse(body.nouveau)
    except comptes.MotDePasseFaible as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    utilisateur.mot_de_passe_hash = comptes.hacher_mot_de_passe(body.nouveau)
    db.commit()


@utilisateurs_router.get("/", response_model=list[UtilisateurOut])
def lister_utilisateurs(db: Session = Depends(get_db)):
    """Comptes de l'agence (ceux du personnel se gèrent depuis la fiche de la personne)."""
    return db.query(m.Utilisateur).filter(m.Utilisateur.role.in_(ROLES_AGENCE)).order_by(m.Utilisateur.nom).all()


@utilisateurs_router.post("/", response_model=UtilisateurOut, status_code=201)
def creer_utilisateur(body: UtilisateurCreate, db: Session = Depends(get_db)):
    try:
        return comptes.creer_utilisateur(
            db, email=body.email, nom=body.nom, mot_de_passe=body.mot_de_passe, role=body.role
        )
    except comptes.CompteExistant as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except comptes.MotDePasseFaible as e:
        raise HTTPException(status_code=422, detail=str(e)) from e


@utilisateurs_router.patch("/{id_utilisateur}", response_model=UtilisateurOut)
def modifier_utilisateur(
    id_utilisateur: int, body: UtilisateurUpdate, acteur: Acteur = Depends(exiger_admin), db: Session = Depends(get_db)
):
    """Rôle, activation, nom ou nouveau mot de passe. Un compte ne peut pas retirer ses propres droits."""
    utilisateur = db.get(m.Utilisateur, id_utilisateur)
    if utilisateur is None or utilisateur.role not in ROLES_AGENCE:
        raise HTTPException(status_code=404, detail="Compte non trouvé")
    modifications = body.model_dump(exclude_unset=True)

    if utilisateur.email == acteur.email and (
        modifications.get("actif") is False or modifications.get("role", "admin") != "admin"
    ):
        raise HTTPException(status_code=409, detail="Vous ne pouvez pas désactiver ou rétrograder votre propre compte")

    nouveau_mot_de_passe = modifications.pop("mot_de_passe", None)
    if nouveau_mot_de_passe is not None:
        try:
            comptes.verifier_robustesse(nouveau_mot_de_passe)
        except comptes.MotDePasseFaible as e:
            raise HTTPException(status_code=422, detail=str(e)) from e
        utilisateur.mot_de_passe_hash = comptes.hacher_mot_de_passe(nouveau_mot_de_passe)
    for champ, valeur in modifications.items():
        if valeur is not None:
            setattr(utilisateur, champ, valeur)
    db.commit()
    return utilisateur


# --- Invitations à l'espace personnel ---------------------------------------------------------------------------


class AccesOut(BaseModel):
    """État de l'espace personnel d'une personne."""

    existe: bool
    actif: bool = False
    #: Dernière connexion ; `None` tant que la personne n'a pas créé son mot de passe et ouvert son espace.
    derniere_connexion: Optional[datetime] = None
    email: Optional[str] = None


class InvitationOut(BaseModel):
    email: str
    #: Lien pour créer son mot de passe, valable 7 jours : à transmettre si le mail n'est pas parti. Absent si la
    #: personne s'est déjà connectée (il part alors seulement par mail).
    lien: Optional[str] = None
    compte_cree: bool
    mail_envoye: bool
    raison_mail: Optional[str] = None


class AccesUpdate(BaseModel):
    actif: bool


def _personne(db: Session, type_: str, identifiant: int) -> m.Interimaire | m.Candidat:
    modele, nom = (m.Interimaire, "Intérimaire") if type_ == "interimaires" else (m.Candidat, "Candidat")
    personne = db.get(modele, identifiant)
    if personne is None or personne.supprime_le:
        raise HTTPException(status_code=404, detail=f"{nom} non trouvé")
    return personne


def _acces(utilisateur: Optional[m.Utilisateur]) -> AccesOut:
    if utilisateur is None:
        return AccesOut(existe=False)
    return AccesOut(
        existe=True, actif=utilisateur.actif, derniere_connexion=utilisateur.derniere_connexion, email=utilisateur.email
    )


@invitations_router.get("/{type_}/{identifiant}", response_model=AccesOut)
def acces_de_la_personne(type_: Literal["interimaires", "candidats"], identifiant: int, db: Session = Depends(get_db)):
    """L'espace personnel de la personne : créé ou non, actif ou non, dernière connexion."""
    return _acces(comptes.compte_de(db, _personne(db, type_, identifiant)))


@invitations_router.post("/{type_}/{identifiant}", response_model=InvitationOut, status_code=201)
def inviter_la_personne(type_: Literal["interimaires", "candidats"], identifiant: int, db: Session = Depends(get_db)):
    """Invite la personne à créer son espace personnel : compte créé si besoin, lien de 7 jours, mail envoyé si possible."""
    try:
        invitation = comptes.inviter(db, _personne(db, type_, identifiant))
    except comptes.CompteExistant as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    return InvitationOut(
        email=invitation.utilisateur.email,
        lien=invitation.lien,
        compte_cree=invitation.cree,
        mail_envoye=invitation.mail_envoye,
        raison_mail=invitation.raison_mail,
    )


@invitations_router.patch("/{type_}/{identifiant}", response_model=AccesOut)
def activer_ou_couper_l_acces(
    type_: Literal["interimaires", "candidats"], identifiant: int, body: AccesUpdate, db: Session = Depends(get_db)
):
    """Coupe ou rétablit l'accès à l'espace personnel (par exemple en fin de collaboration)."""
    utilisateur = comptes.compte_de(db, _personne(db, type_, identifiant))
    if utilisateur is None:
        raise HTTPException(status_code=404, detail="Cette personne n'a pas d'espace personnel")
    utilisateur.actif = body.actif
    db.commit()
    return _acces(utilisateur)
