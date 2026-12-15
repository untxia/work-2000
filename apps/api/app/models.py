"""Modèles SQLAlchemy de Vyra (voir docs/MCD.md et docs/MLD.md)."""

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app import heure
from app.crypto import EncryptedString
from app.database import Base
from app.valeurs import (
    AVIS_CONSTAT,
    CANAUX,
    CATEGORIES_COFFRE,
    EVENEMENTS_APPRENTISSAGE,
    ORIGINES_AFFECTATION,
    ORIGINES_INDISPONIBILITE,
    ORIGINES_MISSION,
    REPONSES_INTERIMAIRE,
    ROLES,
    SAISISSEURS_RELEVE,
    STATUTS_ACOMPTE,
    STATUTS_AFFECTATION,
    STATUTS_CONTRAT,
    STATUTS_ENVOI,
    STATUTS_MESSAGE,
    STATUTS_MISSION,
    STATUTS_OBLIGATION,
    STATUTS_RELEVE,
    TYPES_DESTINATAIRE,
    TYPES_DOCUMENT,
    TYPES_OBLIGATION,
    VALIDEURS_RELEVE,
    VERIFICATIONS_DOCUMENT,
    en_liste,
)


class Competence(Base):
    __tablename__ = "competence"

    id_competence: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(120), unique=True)
    description: Mapped[Optional[str]] = mapped_column(Text)


class Candidat(Base):
    __tablename__ = "candidat"
    __table_args__ = (
        Index("ix_candidat_localisation_exp", "localisation", "experience_annees"),
        CheckConstraint(en_liste("canal_prefere", CANAUX, nullable=True), name="ck_candidat_canal_prefere"),
    )

    id_candidat: Mapped[int] = mapped_column(primary_key=True)
    prenom: Mapped[str] = mapped_column(String(100))
    nom: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    telephone: Mapped[Optional[str]] = mapped_column(String(30))
    localisation: Mapped[str] = mapped_column(String(120))
    statut_disponibilite: Mapped[str] = mapped_column(String(50), default="indisponible")
    experience_annees: Mapped[Optional[int]] = mapped_column(Integer)
    metier: Mapped[Optional[str]] = mapped_column(String(120))
    titre_poste: Mapped[Optional[str]] = mapped_column(String(120))
    code_rome: Mapped[Optional[str]] = mapped_column(String(5))
    consentement_envoi: Mapped[bool] = mapped_column(Boolean, default=False)
    date_consentement: Mapped[Optional[datetime]] = mapped_column(DateTime)
    canal_prefere: Mapped[Optional[str]] = mapped_column(String(20))  # canal habituel, modifiable à chaque envoi
    date_dernier_contact: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    prevenu_le: Mapped[Optional[datetime]] = mapped_column(DateTime)  # prévenance de suppression envoyée
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    supprime_le: Mapped[Optional[datetime]] = mapped_column(DateTime)  # droit à l'oubli (soft delete)

    competences: Mapped[list["CandidatCompetence"]] = relationship(
        back_populates="candidat", cascade="all, delete-orphan"
    )
    interdictions: Mapped[list["Interdiction"]] = relationship(
        back_populates="candidat", cascade="all, delete-orphan"
    )
    envois: Mapped[list["EnvoiProfil"]] = relationship(back_populates="candidat")


class CandidatCompetence(Base):
    __tablename__ = "candidat_competence"

    id_candidat: Mapped[int] = mapped_column(
        ForeignKey("candidat.id_candidat", ondelete="CASCADE"), primary_key=True
    )
    id_competence: Mapped[int] = mapped_column(
        ForeignKey("competence.id_competence", ondelete="CASCADE"), primary_key=True
    )

    candidat: Mapped[Candidat] = relationship(back_populates="competences")
    competence: Mapped[Competence] = relationship()


class PerimetreRecherche(Base):
    __tablename__ = "perimetre_recherche"

    id_perimetre: Mapped[int] = mapped_column(primary_key=True)
    metier: Mapped[Optional[str]] = mapped_column(String(120))
    code_rome: Mapped[Optional[str]] = mapped_column(String(5))
    localisation: Mapped[str] = mapped_column(String(120))
    rayon_km: Mapped[Optional[int]] = mapped_column(Integer)
    experience_min: Mapped[Optional[int]] = mapped_column(Integer)
    experience_max: Mapped[Optional[int]] = mapped_column(Integer)
    description: Mapped[Optional[str]] = mapped_column(Text)
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    competences: Mapped[list["PerimetreCompetence"]] = relationship(
        back_populates="perimetre", cascade="all, delete-orphan"
    )
    matchings: Mapped[list["Matching"]] = relationship(
        back_populates="perimetre", cascade="all, delete-orphan"
    )


class PerimetreCompetence(Base):
    __tablename__ = "perimetre_competence"

    id_perimetre: Mapped[int] = mapped_column(
        ForeignKey("perimetre_recherche.id_perimetre", ondelete="CASCADE"), primary_key=True
    )
    id_competence: Mapped[int] = mapped_column(
        ForeignKey("competence.id_competence", ondelete="CASCADE"), primary_key=True
    )
    obligatoire: Mapped[bool] = mapped_column(Boolean, default=False)

    perimetre: Mapped[PerimetreRecherche] = relationship(back_populates="competences")
    competence: Mapped[Competence] = relationship()


class Matching(Base):
    __tablename__ = "matching"
    __table_args__ = (
        UniqueConstraint("id_candidat", "id_perimetre", name="uq_matching_candidat_perimetre"),
        CheckConstraint("score >= 0 AND score <= 100", name="ck_matching_score"),
        Index("ix_matching_perimetre_score", "id_perimetre", "score"),
    )

    id_matching: Mapped[int] = mapped_column(primary_key=True)
    id_candidat: Mapped[int] = mapped_column(ForeignKey("candidat.id_candidat", ondelete="CASCADE"))
    id_perimetre: Mapped[int] = mapped_column(
        ForeignKey("perimetre_recherche.id_perimetre", ondelete="CASCADE")
    )
    score: Mapped[float] = mapped_column(Float)
    date_matching: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    perimetre: Mapped[PerimetreRecherche] = relationship(back_populates="matchings")
    criteres: Mapped[list["MatchingCritere"]] = relationship(
        back_populates="matching", cascade="all, delete-orphan"
    )


class MatchingCritere(Base):
    __tablename__ = "matching_critere"
    __table_args__ = (
        UniqueConstraint("id_matching", "nom_critere", name="uq_critere_matching_nom"),
    )

    id_critere: Mapped[int] = mapped_column(primary_key=True)
    id_matching: Mapped[int] = mapped_column(ForeignKey("matching.id_matching", ondelete="CASCADE"))
    nom_critere: Mapped[str] = mapped_column(String(50))
    poids: Mapped[int] = mapped_column(Integer)
    score_obtenu: Mapped[float] = mapped_column(Float)
    commentaire: Mapped[Optional[str]] = mapped_column(Text)

    matching: Mapped[Matching] = relationship(back_populates="criteres")


class EntrepriseUtilisatrice(Base):
    __tablename__ = "entreprise_utilisatrice"
    __table_args__ = (
        CheckConstraint(en_liste("canal_prefere", CANAUX, nullable=True), name="ck_entreprise_canal_prefere"),
    )

    id_entreprise: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(150))
    secteur: Mapped[Optional[str]] = mapped_column(String(120))
    localisation: Mapped[Optional[str]] = mapped_column(String(120))
    adresse: Mapped[Optional[str]] = mapped_column(String(255))
    email_contact: Mapped[str] = mapped_column(String(254))
    accepte_profils: Mapped[bool] = mapped_column(Boolean, default=True)
    motif_refus: Mapped[Optional[str]] = mapped_column(Text)
    canal_prefere: Mapped[Optional[str]] = mapped_column(String(20))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    interdictions: Mapped[list["Interdiction"]] = relationship(back_populates="entreprise")
    envois: Mapped[list["EnvoiProfil"]] = relationship(back_populates="entreprise")


class Interdiction(Base):
    __tablename__ = "interdiction"
    __table_args__ = (
        UniqueConstraint("id_candidat", "id_entreprise", name="uq_interdiction_candidat_entreprise"),
    )

    id_interdiction: Mapped[int] = mapped_column(primary_key=True)
    id_candidat: Mapped[int] = mapped_column(ForeignKey("candidat.id_candidat", ondelete="CASCADE"))
    id_entreprise: Mapped[int] = mapped_column(
        ForeignKey("entreprise_utilisatrice.id_entreprise", ondelete="CASCADE")
    )
    raison: Mapped[Optional[str]] = mapped_column(Text)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    candidat: Mapped[Candidat] = relationship(back_populates="interdictions")
    entreprise: Mapped[EntrepriseUtilisatrice] = relationship(back_populates="interdictions")


class EnvoiProfil(Base):
    __tablename__ = "envoi_profil"
    __table_args__ = (
        UniqueConstraint(
            "id_candidat", "id_entreprise", "id_perimetre", name="uq_envoi_candidat_entreprise_perimetre"
        ),
        CheckConstraint(en_liste("canal", CANAUX), name="ck_envoi_canal"),
        CheckConstraint(en_liste("statut", STATUTS_ENVOI), name="ck_envoi_statut"),
        Index("ix_envoi_candidat_entreprise", "id_candidat", "id_entreprise"),
    )

    id_envoi: Mapped[int] = mapped_column(primary_key=True)
    id_candidat: Mapped[int] = mapped_column(ForeignKey("candidat.id_candidat"))
    id_entreprise: Mapped[int] = mapped_column(ForeignKey("entreprise_utilisatrice.id_entreprise"))
    id_perimetre: Mapped[Optional[int]] = mapped_column(
        ForeignKey("perimetre_recherche.id_perimetre", ondelete="SET NULL")
    )
    canal: Mapped[str] = mapped_column(String(20), default="email")
    statut: Mapped[str] = mapped_column(String(20), default="en_attente")
    score: Mapped[Optional[float]] = mapped_column(Float)
    date_envoi: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    log_rgpd: Mapped[Optional[str]] = mapped_column(Text)

    candidat: Mapped[Candidat] = relationship(back_populates="envois")
    entreprise: Mapped[EntrepriseUtilisatrice] = relationship(back_populates="envois")
    messages: Mapped[list["Message"]] = relationship(
        back_populates="envoi", cascade="all, delete-orphan"
    )


class LotMessage(Base):
    """Texte partagé par plusieurs messages envoyés d'un seul geste (envoi groupé).

    `contenu` et `objet` sont un modèle où seuls `{prenom}` et `{nom}` restent à remplir : chaque message du
    lot en est la version rendue pour son destinataire. Modifier le lot réécrit tous les messages pas encore
    partis (voir app/services/messagerie.py, `modifier_lot`).
    """

    __tablename__ = "lot_message"

    id_lot: Mapped[int] = mapped_column(primary_key=True)
    objet: Mapped[Optional[str]] = mapped_column(String(200))
    contenu: Mapped[str] = mapped_column(Text)
    modele: Mapped[Optional[str]] = mapped_column(String(50))  # NULL = texte libre
    id_mission: Mapped[Optional[int]] = mapped_column(ForeignKey("mission.id_mission", ondelete="SET NULL"))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    messages: Mapped[list["Message"]] = relationship(back_populates="lot")


class Message(Base):
    """Message préparé, à valider d'un clic avant envoi (voir app/services/messagerie.py).

    L'adresse n'est pas copiée : elle est lue sur la fiche du destinataire au moment de l'envoi.
    """

    __tablename__ = "message"
    __table_args__ = (
        CheckConstraint(en_liste("canal", CANAUX), name="ck_message_canal"),
        CheckConstraint(en_liste("statut", STATUTS_MESSAGE), name="ck_message_statut"),
        CheckConstraint(
            en_liste("destinataire_type", TYPES_DESTINATAIRE), name="ck_message_destinataire_type"
        ),
        Index("ix_message_statut", "statut"),
        Index("ix_message_lot", "id_lot"),
    )

    id_message: Mapped[int] = mapped_column(primary_key=True)
    id_envoi: Mapped[Optional[int]] = mapped_column(
        ForeignKey("envoi_profil.id_envoi", ondelete="CASCADE")
    )
    id_mission: Mapped[Optional[int]] = mapped_column(
        ForeignKey("mission.id_mission", ondelete="SET NULL")
    )  # mission annoncée, pour les annonces
    id_lot: Mapped[Optional[int]] = mapped_column(
        ForeignKey("lot_message.id_lot", ondelete="SET NULL")
    )  # envoi groupé : texte partagé
    destinataire_type: Mapped[str] = mapped_column(String(20))
    destinataire_id: Mapped[int] = mapped_column(Integer)
    template_id: Mapped[Optional[str]] = mapped_column(String(50))  # NULL = texte libre
    canal: Mapped[str] = mapped_column(String(20))
    objet: Mapped[Optional[str]] = mapped_column(String(200))
    contenu: Mapped[str] = mapped_column(Text)
    statut: Mapped[str] = mapped_column(String(20), default="a_valider")
    erreur: Mapped[Optional[str]] = mapped_column(Text)
    fournisseur: Mapped[Optional[str]] = mapped_column(String(30))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    envoye_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    reponse_le: Mapped[Optional[datetime]] = mapped_column(DateTime)  # saisie à la main : pas de canal entrant

    envoi: Mapped[Optional[EnvoiProfil]] = relationship(back_populates="messages")
    lot: Mapped[Optional[LotMessage]] = relationship(back_populates="messages")


class Interimaire(Base):
    """Personne placée (ou à placer) en mission. Données sensibles chiffrées en base."""

    __tablename__ = "interimaire"
    __table_args__ = (
        CheckConstraint(en_liste("canal_prefere", CANAUX, nullable=True), name="ck_interimaire_canal_prefere"),
    )

    id_interimaire: Mapped[int] = mapped_column(primary_key=True)
    id_candidat: Mapped[Optional[int]] = mapped_column(
        ForeignKey("candidat.id_candidat", ondelete="SET NULL"), unique=True
    )
    prenom: Mapped[str] = mapped_column(String(100))
    nom: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    telephone: Mapped[Optional[str]] = mapped_column(String(30))
    localisation: Mapped[Optional[str]] = mapped_column(String(120))
    canal_prefere: Mapped[Optional[str]] = mapped_column(String(20))
    consentement_contact: Mapped[bool] = mapped_column(Boolean, default=False)
    date_consentement: Mapped[Optional[datetime]] = mapped_column(DateTime)
    permis_conduire: Mapped[Optional[str]] = mapped_column(String(20))  # catégories, ex. « B »
    rib: Mapped[Optional[str]] = mapped_column(EncryptedString)
    numero_secu: Mapped[Optional[str]] = mapped_column(EncryptedString)
    date_dernier_contact: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    prevenu_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    supprime_le: Mapped[Optional[datetime]] = mapped_column(DateTime)

    documents: Mapped[list["DocumentInterimaire"]] = relationship(
        back_populates="interimaire", cascade="all, delete-orphan"
    )
    coffre: Mapped[list["DocumentCoffre"]] = relationship(cascade="all, delete-orphan")
    acomptes: Mapped[list["DemandeAcompte"]] = relationship(
        back_populates="interimaire", cascade="all, delete-orphan"
    )
    messages_agence: Mapped[list["MessageAgence"]] = relationship(
        back_populates="interimaire", cascade="all, delete-orphan"
    )
    affectations: Mapped[list["Affectation"]] = relationship(back_populates="interimaire")
    indisponibilites: Mapped[list["Indisponibilite"]] = relationship(
        back_populates="interimaire", cascade="all, delete-orphan"
    )


class Indisponibilite(Base):
    """Période pendant laquelle un intérimaire ne peut pas travailler (congés, autre emploi).

    Le motif est facultatif et court : ne pas y inscrire de donnée de santé. Il est effacé avec la
    personne (droit à l'oubli).
    """

    __tablename__ = "indisponibilite"
    __table_args__ = (
        CheckConstraint("fin > debut", name="ck_indisponibilite_periode"),
        CheckConstraint(en_liste("origine", ORIGINES_INDISPONIBILITE), name="ck_indisponibilite_origine"),
        Index("ix_indisponibilite_interimaire_debut", "id_interimaire", "debut"),
    )

    id_indisponibilite: Mapped[int] = mapped_column(primary_key=True)
    id_interimaire: Mapped[int] = mapped_column(
        ForeignKey("interimaire.id_interimaire", ondelete="CASCADE")
    )
    debut: Mapped[datetime] = mapped_column(DateTime)
    fin: Mapped[datetime] = mapped_column(DateTime)
    motif: Mapped[Optional[str]] = mapped_column(String(200))
    #: `interimaire` : déclarée par la personne dans son espace (elle peut la retirer) ; `agence` : saisie par l'agence.
    origine: Mapped[str] = mapped_column(String(20), default="agence", server_default="agence")
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    interimaire: Mapped[Interimaire] = relationship(back_populates="indisponibilites")


class DocumentInterimaire(Base):
    """Pièce reçue. Le fichier, quand il a été déposé par la personne, est conservé **chiffré** (`contenu`) ; une pièce
    enregistrée par l'agence sans fichier n'a que ses métadonnées."""

    __tablename__ = "document_interimaire"
    __table_args__ = (
        CheckConstraint(en_liste("type_document", TYPES_DOCUMENT), name="ck_document_type"),
        CheckConstraint(en_liste("verification", VERIFICATIONS_DOCUMENT), name="ck_document_verification"),
    )

    id_document: Mapped[int] = mapped_column(primary_key=True)
    id_interimaire: Mapped[int] = mapped_column(
        ForeignKey("interimaire.id_interimaire", ondelete="CASCADE")
    )
    type_document: Mapped[str] = mapped_column(String(30))
    date_reception: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    date_expiration: Mapped[Optional[datetime]] = mapped_column(DateTime)
    commentaire: Mapped[Optional[str]] = mapped_column(Text)
    #: Pièce déposée par la personne : `a_verifier` jusqu'au contrôle de l'agence ; `refuse` demande un nouveau dépôt.
    verification: Mapped[str] = mapped_column(String(20), default="verifie", server_default="verifie")
    nom_fichier: Mapped[Optional[str]] = mapped_column(String(255))
    type_mime: Mapped[Optional[str]] = mapped_column(String(100))
    taille: Mapped[Optional[int]] = mapped_column(Integer)
    contenu: Mapped[Optional[bytes]] = mapped_column(LargeBinary)

    interimaire: Mapped[Interimaire] = relationship(back_populates="documents")


class Mission(Base):
    __tablename__ = "mission"
    __table_args__ = (
        CheckConstraint("date_fin >= date_debut", name="ck_mission_dates"),
        CheckConstraint(en_liste("statut", STATUTS_MISSION), name="ck_mission_statut"),
        CheckConstraint(en_liste("origine", ORIGINES_MISSION), name="ck_mission_origine"),
        CheckConstraint("nombre_postes >= 1", name="ck_mission_postes"),
        Index("ix_mission_statut_debut", "statut", "date_debut"),
    )

    id_mission: Mapped[int] = mapped_column(primary_key=True)
    id_entreprise: Mapped[int] = mapped_column(ForeignKey("entreprise_utilisatrice.id_entreprise"))
    id_perimetre: Mapped[Optional[int]] = mapped_column(
        ForeignKey("perimetre_recherche.id_perimetre", ondelete="SET NULL")
    )
    metier: Mapped[str] = mapped_column(String(120))
    localisation: Mapped[str] = mapped_column(String(120))
    date_debut: Mapped[datetime] = mapped_column(DateTime)
    date_fin: Mapped[datetime] = mapped_column(DateTime)
    nombre_postes: Mapped[int] = mapped_column(Integer, default=1)
    statut: Mapped[str] = mapped_column(String(20), default="ajoutee")
    origine: Mapped[str] = mapped_column(String(20), default="agence", server_default="agence")
    #: Précisions libres de l'entreprise (horaires, consignes) quand elle a exprimé le besoin.
    precisions: Mapped[Optional[str]] = mapped_column(Text)
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    entreprise: Mapped[EntrepriseUtilisatrice] = relationship()
    affectations: Mapped[list["Affectation"]] = relationship(
        back_populates="mission", cascade="all, delete-orphan"
    )


class Affectation(Base):
    """Créneau d'un intérimaire sur une mission : le planning.

    Une affectation est d'abord proposée (par un humain ou par l'agent IA) puis
    validée par un clic humain ; seule une affectation validée occupe le planning.
    """

    __tablename__ = "affectation"
    __table_args__ = (
        UniqueConstraint("id_mission", "id_interimaire", "debut", name="uq_affectation_creneau"),
        CheckConstraint("fin > debut", name="ck_affectation_creneau"),
        CheckConstraint("pause_minutes >= 0", name="ck_affectation_pause"),
        CheckConstraint(en_liste("reponse_interimaire", REPONSES_INTERIMAIRE), name="ck_affectation_reponse"),
        CheckConstraint(en_liste("statut", STATUTS_AFFECTATION), name="ck_affectation_statut"),
        CheckConstraint(en_liste("origine", ORIGINES_AFFECTATION), name="ck_affectation_origine"),
        Index("ix_affectation_interimaire_debut", "id_interimaire", "debut"),
    )

    id_affectation: Mapped[int] = mapped_column(primary_key=True)
    id_mission: Mapped[int] = mapped_column(ForeignKey("mission.id_mission", ondelete="CASCADE"))
    id_interimaire: Mapped[int] = mapped_column(ForeignKey("interimaire.id_interimaire"))
    debut: Mapped[datetime] = mapped_column(DateTime)
    fin: Mapped[datetime] = mapped_column(DateTime)
    statut: Mapped[str] = mapped_column(String(20), default="propose")
    origine: Mapped[str] = mapped_column(String(20), default="manuel")
    valide_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    motif: Mapped[Optional[str]] = mapped_column(Text)  # pourquoi cette proposition (agent)
    motif_absence: Mapped[Optional[str]] = mapped_column(Text)  # renseigné quand l'intérimaire est absent
    pause_minutes: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # pause non travaillée du créneau
    note: Mapped[Optional[str]] = mapped_column(Text)  # consigne ou remarque libre sur le créneau
    #: Réponse de l'intérimaire depuis son espace personnel : elle n'engage pas l'agence, qui valide ensuite.
    reponse_interimaire: Mapped[str] = mapped_column(String(20), default="en_attente", server_default="en_attente")
    reponse_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    reponse_motif: Mapped[Optional[str]] = mapped_column(String(200))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    mission: Mapped[Mission] = relationship(back_populates="affectations")
    interimaire: Mapped[Interimaire] = relationship(back_populates="affectations")
    obligations: Mapped[list["ObligationContrat"]] = relationship(
        back_populates="affectation", cascade="all, delete-orphan"
    )
    releve: Mapped[Optional["ReleveHeures"]] = relationship(
        back_populates="affectation", cascade="all, delete-orphan", uselist=False
    )


class ReleveHeures(Base):
    """Heures réellement faites sur un créneau validé (voir app/services/releves.py).

    Un seul relevé par créneau. La personne (ou l'agence pour elle) le saisit ; l'entreprise cliente (ou l'agence) le valide
    ou le conteste. Les heures prévues restent sur l'affectation : le relevé ne les remplace pas.
    """

    __tablename__ = "releve_heures"
    __table_args__ = (
        CheckConstraint("fin > debut", name="ck_releve_periode"),
        CheckConstraint("pause_minutes >= 0", name="ck_releve_pause"),
        CheckConstraint(en_liste("statut", STATUTS_RELEVE), name="ck_releve_statut"),
        CheckConstraint(en_liste("saisi_par", SAISISSEURS_RELEVE), name="ck_releve_saisi_par"),
        CheckConstraint(en_liste("valide_par", VALIDEURS_RELEVE, nullable=True), name="ck_releve_valide_par"),
        Index("ix_releve_statut", "statut"),
    )

    id_releve: Mapped[int] = mapped_column(primary_key=True)
    id_affectation: Mapped[int] = mapped_column(
        ForeignKey("affectation.id_affectation", ondelete="CASCADE"), unique=True
    )
    debut: Mapped[datetime] = mapped_column(DateTime)
    fin: Mapped[datetime] = mapped_column(DateTime)
    pause_minutes: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    statut: Mapped[str] = mapped_column(String(20), default="saisi", server_default="saisi")
    saisi_par: Mapped[str] = mapped_column(String(20), default="interimaire", server_default="interimaire")
    saisi_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    valide_par: Mapped[Optional[str]] = mapped_column(String(20))
    valide_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    #: Pourquoi le relevé est contesté (court, effacé avec la personne).
    motif_contestation: Mapped[Optional[str]] = mapped_column(String(200))

    affectation: Mapped[Affectation] = relationship(back_populates="releve")


class AccesEntreprise(Base):
    """Lien d'accès secret d'une entreprise utilisatrice à son portail (besoins, validation des heures).

    Seule l'empreinte (sha256) du jeton est stockée : le lien lui-même n'est montré qu'une fois, à la création.
    Un lien expire et se révoque ; il n'ouvre que les données de son entreprise.
    """

    __tablename__ = "acces_entreprise"

    id_acces: Mapped[int] = mapped_column(primary_key=True)
    id_entreprise: Mapped[int] = mapped_column(
        ForeignKey("entreprise_utilisatrice.id_entreprise", ondelete="CASCADE"), index=True
    )
    empreinte: Mapped[str] = mapped_column(String(64), unique=True)
    #: Pour s'y retrouver dans la liste (« Chef de rayon », « Comptabilité »).
    libelle: Mapped[Optional[str]] = mapped_column(String(80))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    expire_le: Mapped[datetime] = mapped_column(DateTime)
    revoque_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    dernier_acces: Mapped[Optional[datetime]] = mapped_column(DateTime)

    entreprise: Mapped[EntrepriseUtilisatrice] = relationship()


class DemandeAcompte(Base):
    """Demande d'acompte d'une personne, que l'agence accorde ou refuse.

    Seule la décision est enregistrée : aucun paiement n'est déclenché par l'application (l'agence verse l'acompte
    et le déduit de la paie avec ses outils habituels).
    """

    __tablename__ = "demande_acompte"
    __table_args__ = (
        CheckConstraint("montant_euros > 0", name="ck_acompte_montant"),
        CheckConstraint(en_liste("statut", STATUTS_ACOMPTE), name="ck_acompte_statut"),
        Index("ix_acompte_statut", "statut"),
    )

    id_demande: Mapped[int] = mapped_column(primary_key=True)
    id_interimaire: Mapped[int] = mapped_column(ForeignKey("interimaire.id_interimaire", ondelete="CASCADE"))
    montant_euros: Mapped[int] = mapped_column(Integer)
    interimaire: Mapped[Interimaire] = relationship(back_populates="acomptes")
    statut: Mapped[str] = mapped_column(String(20), default="en_attente", server_default="en_attente")
    demande_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    traite_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    traite_par: Mapped[Optional[str]] = mapped_column(String(254))
    #: Raison du refus, montrée à la personne (court).
    motif_refus: Mapped[Optional[str]] = mapped_column(String(200))


class MessageAgence(Base):
    """Message écrit par une personne à l'agence depuis son espace (question, imprévu, retard…).

    Pas une messagerie : un message, un traitement (`traite_le`). L'agence répond par ses canaux habituels.
    """

    __tablename__ = "message_agence"
    __table_args__ = (Index("ix_message_agence_traite", "traite_le"),)

    id_message: Mapped[int] = mapped_column(primary_key=True)
    id_interimaire: Mapped[int] = mapped_column(
        ForeignKey("interimaire.id_interimaire", ondelete="CASCADE"), index=True
    )
    contenu: Mapped[str] = mapped_column(Text)
    envoye_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    traite_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    traite_par: Mapped[Optional[str]] = mapped_column(String(254))

    interimaire: Mapped[Interimaire] = relationship(back_populates="messages_agence")


class Utilisateur(Base):
    """Compte de connexion. Le mot de passe n'est conservé que sous forme hachée (scrypt).

    Un compte d'agence (admin, recruteur, lecteur) n'est lié à personne. Un compte du personnel est lié à **une**
    fiche : `interimaire` à un intérimaire, `candidat` à un candidat ; supprimer la fiche supprime le compte.
    """

    __tablename__ = "utilisateur"
    __table_args__ = (
        CheckConstraint(en_liste("role", ROLES), name="ck_utilisateur_role"),
        CheckConstraint(
            "(role = 'interimaire' AND id_interimaire IS NOT NULL AND id_candidat IS NULL)"
            " OR (role = 'candidat' AND id_candidat IS NOT NULL AND id_interimaire IS NULL)"
            " OR (role IN ('admin','recruteur','lecteur') AND id_interimaire IS NULL AND id_candidat IS NULL)",
            name="ck_utilisateur_lien",
        ),
    )

    id_utilisateur: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    nom: Mapped[str] = mapped_column(String(150))
    mot_de_passe_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="recruteur")
    actif: Mapped[bool] = mapped_column(Boolean, default=True)
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    derniere_connexion: Mapped[Optional[datetime]] = mapped_column(DateTime)
    id_interimaire: Mapped[Optional[int]] = mapped_column(
        ForeignKey("interimaire.id_interimaire", ondelete="CASCADE"), unique=True
    )
    id_candidat: Mapped[Optional[int]] = mapped_column(
        ForeignKey("candidat.id_candidat", ondelete="CASCADE"), unique=True
    )


class ObligationContrat(Base):
    """Formalité à accomplir pour une affectation validée : DPAE, contrat de mission, contrat de mise à disposition.

    L'application suit l'échéance et la validation humaine ; elle ne génère ni ne transmet le document
    (voir app/services/obligations.py).
    """

    __tablename__ = "obligation_contrat"
    __table_args__ = (
        UniqueConstraint("id_affectation", "type_obligation", name="uq_obligation_affectation_type"),
        CheckConstraint(en_liste("type_obligation", TYPES_OBLIGATION), name="ck_obligation_type"),
        CheckConstraint(en_liste("statut", STATUTS_OBLIGATION), name="ck_obligation_statut"),
        Index("ix_obligation_statut_echeance", "statut", "echeance"),
    )

    id_obligation: Mapped[int] = mapped_column(primary_key=True)
    id_affectation: Mapped[int] = mapped_column(
        ForeignKey("affectation.id_affectation", ondelete="CASCADE")
    )
    type_obligation: Mapped[str] = mapped_column(String(40))
    echeance: Mapped[datetime] = mapped_column(DateTime)
    statut: Mapped[str] = mapped_column(String(20), default="a_faire")
    valide_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    valide_par: Mapped[Optional[str]] = mapped_column(String(254))
    transmis_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    reference: Mapped[Optional[str]] = mapped_column(String(120))  # accusé de réception, numéro de contrat
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    affectation: Mapped[Affectation] = relationship(back_populates="obligations")
    contrat: Mapped[Optional["Contrat"]] = relationship(
        back_populates="obligation", uselist=False, cascade="all, delete-orphan"
    )


class Contrat(Base):
    """Contrat de mission généré pour une formalité, que l'intérimaire signe sur son espace avec un code reçu par mail.

    `contenu` ne change plus après la génération : `empreinte` (sha256) en est la preuve, vérifiée à la signature.
    Signature électronique **simple** : voir app/services/signature.py pour ses limites.
    """

    __tablename__ = "contrat"
    __table_args__ = (CheckConstraint(en_liste("statut", STATUTS_CONTRAT), name="ck_contrat_statut"),)

    id_contrat: Mapped[int] = mapped_column(primary_key=True)
    id_obligation: Mapped[int] = mapped_column(
        ForeignKey("obligation_contrat.id_obligation", ondelete="CASCADE"), unique=True
    )
    statut: Mapped[str] = mapped_column(String(20), default="a_signer", server_default="a_signer")
    contenu: Mapped[str] = mapped_column(Text)
    empreinte: Mapped[str] = mapped_column(String(64))
    #: Code de signature en cours : seule son empreinte est gardée ; effacé après la signature.
    code_hash: Mapped[Optional[str]] = mapped_column(String(64))
    code_envoye_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    code_expire_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    tentatives: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    signe_le: Mapped[Optional[datetime]] = mapped_column(DateTime)
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())

    obligation: Mapped[ObligationContrat] = relationship(back_populates="contrat")


class DocumentCoffre(Base):
    """Document déposé par l'agence dans le coffre-fort d'une personne (bulletin de paie, attestation…).

    Fichier conservé chiffré. Les contrats signés se lisent dans le même coffre mais viennent de `Contrat`.
    """

    __tablename__ = "document_coffre"
    __table_args__ = (CheckConstraint(en_liste("categorie", CATEGORIES_COFFRE), name="ck_coffre_categorie"),)

    id_document: Mapped[int] = mapped_column(primary_key=True)
    id_interimaire: Mapped[int] = mapped_column(
        ForeignKey("interimaire.id_interimaire", ondelete="CASCADE"), index=True
    )
    categorie: Mapped[str] = mapped_column(String(20))
    libelle: Mapped[str] = mapped_column(String(120))
    nom_fichier: Mapped[str] = mapped_column(String(255))
    type_mime: Mapped[str] = mapped_column(String(100))
    taille: Mapped[int] = mapped_column(Integer)
    contenu: Mapped[bytes] = mapped_column(LargeBinary)
    depose_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    depose_par: Mapped[str] = mapped_column(String(254))


class AgentPoids(Base):
    """Poids d'un critère de classement de l'agent, ajusté par l'apprentissage (services/apprentissage.py).

    Une ligne n'existe qu'une fois le critère touché : sans ligne, le poids de départ du code s'applique.
    """

    __tablename__ = "agent_poids"

    critere: Mapped[str] = mapped_column(String(40), primary_key=True)
    poids: Mapped[float] = mapped_column(Float)
    observations: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    mis_a_jour: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())


class AgentApprentissage(Base):
    """Journal de ce que l'agent a appris : une décision n'est apprise qu'une fois (rejouable sans doublon).

    Ne contient aucune donnée personnelle : seulement le créneau concerné et le type de décision.
    """

    __tablename__ = "agent_apprentissage"
    __table_args__ = (
        CheckConstraint(
            en_liste("evenement", EVENEMENTS_APPRENTISSAGE), name="ck_agent_apprentissage_evenement"
        ),
        UniqueConstraint("id_affectation", "evenement", name="uq_agent_apprentissage"),
    )

    id_apprentissage: Mapped[int] = mapped_column(primary_key=True)
    id_affectation: Mapped[int] = mapped_column(ForeignKey("affectation.id_affectation", ondelete="CASCADE"))
    evenement: Mapped[str] = mapped_column(String(20))
    appris_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())


class AgentAvis(Base):
    """Retour de l'humain sur un constat de la veille de l'agent (services/vigilance.py).

    `utile` fait monter ce type de constat ; `inutile` le fait descendre et masque ce constat jusqu'à `jusqu_au`.
    La clé décrit le constat (type, cible, identifiant), sans donnée personnelle.
    """

    __tablename__ = "agent_avis"
    __table_args__ = (CheckConstraint(en_liste("avis", AVIS_CONSTAT), name="ck_agent_avis"),)

    id_avis: Mapped[int] = mapped_column(primary_key=True)
    cle: Mapped[str] = mapped_column(String(120), index=True)
    type_constat: Mapped[str] = mapped_column(String(40))
    avis: Mapped[str] = mapped_column(String(10))
    donne_le: Mapped[datetime] = mapped_column(DateTime, default=heure.maintenant, server_default=func.now())
    jusqu_au: Mapped[Optional[datetime]] = mapped_column(DateTime)
