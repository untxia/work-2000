-- Schéma PostgreSQL de Work 2000 (généré depuis les modèles SQLAlchemy).
-- Source de vérité en production : les migrations Alembic (apps/api/migrations).
-- rib et numero_secu contiennent des jetons chiffrés (Fernet), jamais la valeur en clair.

CREATE TABLE agent_avis (
	id_avis SERIAL NOT NULL,
	cle VARCHAR(120) NOT NULL,
	type_constat VARCHAR(40) NOT NULL,
	avis VARCHAR(10) NOT NULL,
	donne_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	jusqu_au TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id_avis),
	CONSTRAINT ck_agent_avis CHECK (avis IN ('utile','inutile'))
);

CREATE INDEX ix_agent_avis_cle ON agent_avis (cle);

CREATE TABLE agent_poids (
	critere VARCHAR(40) NOT NULL,
	poids FLOAT NOT NULL,
	observations INTEGER DEFAULT '0' NOT NULL,
	mis_a_jour TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (critere)
);


CREATE TABLE candidat (
	id_candidat SERIAL NOT NULL,
	prenom VARCHAR(100) NOT NULL,
	nom VARCHAR(100) NOT NULL,
	email VARCHAR(254) NOT NULL,
	telephone VARCHAR(30),
	localisation VARCHAR(120) NOT NULL,
	statut_disponibilite VARCHAR(50) NOT NULL,
	experience_annees INTEGER,
	metier VARCHAR(120),
	titre_poste VARCHAR(120),
	code_rome VARCHAR(5),
	consentement_envoi BOOLEAN NOT NULL,
	date_consentement TIMESTAMP WITHOUT TIME ZONE,
	canal_prefere VARCHAR(20),
	date_dernier_contact TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	prevenu_le TIMESTAMP WITHOUT TIME ZONE,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	supprime_le TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id_candidat),
	CONSTRAINT ck_candidat_canal_prefere CHECK (canal_prefere IS NULL OR canal_prefere IN ('email','sms','whatsapp')),
	UNIQUE (email)
);

CREATE INDEX ix_candidat_localisation_exp ON candidat (localisation, experience_annees);

CREATE TABLE competence (
	id_competence SERIAL NOT NULL,
	nom VARCHAR(120) NOT NULL,
	description TEXT,
	PRIMARY KEY (id_competence),
	UNIQUE (nom)
);


CREATE TABLE entreprise_utilisatrice (
	id_entreprise SERIAL NOT NULL,
	nom VARCHAR(150) NOT NULL,
	secteur VARCHAR(120),
	localisation VARCHAR(120),
	adresse VARCHAR(255),
	email_contact VARCHAR(254) NOT NULL,
	accepte_profils BOOLEAN NOT NULL,
	motif_refus TEXT,
	canal_prefere VARCHAR(20),
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_entreprise),
	CONSTRAINT ck_entreprise_canal_prefere CHECK (canal_prefere IS NULL OR canal_prefere IN ('email','sms','whatsapp'))
);


CREATE TABLE perimetre_recherche (
	id_perimetre SERIAL NOT NULL,
	metier VARCHAR(120),
	code_rome VARCHAR(5),
	localisation VARCHAR(120) NOT NULL,
	rayon_km INTEGER,
	experience_min INTEGER,
	experience_max INTEGER,
	description TEXT,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_perimetre)
);


CREATE TABLE acces_entreprise (
	id_acces SERIAL NOT NULL,
	id_entreprise INTEGER NOT NULL,
	empreinte VARCHAR(64) NOT NULL,
	libelle VARCHAR(80),
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	expire_le TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	revoque_le TIMESTAMP WITHOUT TIME ZONE,
	dernier_acces TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id_acces),
	FOREIGN KEY(id_entreprise) REFERENCES entreprise_utilisatrice (id_entreprise) ON DELETE CASCADE,
	UNIQUE (empreinte)
);

CREATE INDEX ix_acces_entreprise_id_entreprise ON acces_entreprise (id_entreprise);

CREATE TABLE candidat_competence (
	id_candidat INTEGER NOT NULL,
	id_competence INTEGER NOT NULL,
	PRIMARY KEY (id_candidat, id_competence),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat) ON DELETE CASCADE,
	FOREIGN KEY(id_competence) REFERENCES competence (id_competence) ON DELETE CASCADE
);


CREATE TABLE envoi_profil (
	id_envoi SERIAL NOT NULL,
	id_candidat INTEGER NOT NULL,
	id_entreprise INTEGER NOT NULL,
	id_perimetre INTEGER,
	canal VARCHAR(20) NOT NULL,
	statut VARCHAR(20) NOT NULL,
	score FLOAT,
	date_envoi TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	log_rgpd TEXT,
	PRIMARY KEY (id_envoi),
	CONSTRAINT uq_envoi_candidat_entreprise_perimetre UNIQUE (id_candidat, id_entreprise, id_perimetre),
	CONSTRAINT ck_envoi_canal CHECK (canal IN ('email','sms','whatsapp')),
	CONSTRAINT ck_envoi_statut CHECK (statut IN ('en_attente','envoye','lu','accepte','rejete')),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat),
	FOREIGN KEY(id_entreprise) REFERENCES entreprise_utilisatrice (id_entreprise),
	FOREIGN KEY(id_perimetre) REFERENCES perimetre_recherche (id_perimetre) ON DELETE SET NULL
);

CREATE INDEX ix_envoi_candidat_entreprise ON envoi_profil (id_candidat, id_entreprise);

CREATE TABLE interdiction (
	id_interdiction SERIAL NOT NULL,
	id_candidat INTEGER NOT NULL,
	id_entreprise INTEGER NOT NULL,
	raison TEXT,
	date_creation TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_interdiction),
	CONSTRAINT uq_interdiction_candidat_entreprise UNIQUE (id_candidat, id_entreprise),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat) ON DELETE CASCADE,
	FOREIGN KEY(id_entreprise) REFERENCES entreprise_utilisatrice (id_entreprise) ON DELETE CASCADE
);


CREATE TABLE interimaire (
	id_interimaire SERIAL NOT NULL,
	id_candidat INTEGER,
	prenom VARCHAR(100) NOT NULL,
	nom VARCHAR(100) NOT NULL,
	email VARCHAR(254) NOT NULL,
	telephone VARCHAR(30),
	localisation VARCHAR(120),
	canal_prefere VARCHAR(20),
	consentement_contact BOOLEAN NOT NULL,
	date_consentement TIMESTAMP WITHOUT TIME ZONE,
	permis_conduire VARCHAR(20),
	rib TEXT,
	numero_secu TEXT,
	date_dernier_contact TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	prevenu_le TIMESTAMP WITHOUT TIME ZONE,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	supprime_le TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id_interimaire),
	CONSTRAINT ck_interimaire_canal_prefere CHECK (canal_prefere IS NULL OR canal_prefere IN ('email','sms','whatsapp')),
	UNIQUE (id_candidat),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat) ON DELETE SET NULL,
	UNIQUE (email)
);


CREATE TABLE matching (
	id_matching SERIAL NOT NULL,
	id_candidat INTEGER NOT NULL,
	id_perimetre INTEGER NOT NULL,
	score FLOAT NOT NULL,
	date_matching TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_matching),
	CONSTRAINT uq_matching_candidat_perimetre UNIQUE (id_candidat, id_perimetre),
	CONSTRAINT ck_matching_score CHECK (score >= 0 AND score <= 100),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat) ON DELETE CASCADE,
	FOREIGN KEY(id_perimetre) REFERENCES perimetre_recherche (id_perimetre) ON DELETE CASCADE
);

CREATE INDEX ix_matching_perimetre_score ON matching (id_perimetre, score);

CREATE TABLE mission (
	id_mission SERIAL NOT NULL,
	id_entreprise INTEGER NOT NULL,
	id_perimetre INTEGER,
	metier VARCHAR(120) NOT NULL,
	localisation VARCHAR(120) NOT NULL,
	date_debut TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	date_fin TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	nombre_postes INTEGER NOT NULL,
	statut VARCHAR(20) NOT NULL,
	origine VARCHAR(20) DEFAULT 'agence' NOT NULL,
	precisions TEXT,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_mission),
	CONSTRAINT ck_mission_dates CHECK (date_fin >= date_debut),
	CONSTRAINT ck_mission_statut CHECK (statut IN ('ajoutee','en_cours','finie','annulee')),
	CONSTRAINT ck_mission_origine CHECK (origine IN ('agence','entreprise')),
	CONSTRAINT ck_mission_postes CHECK (nombre_postes >= 1),
	FOREIGN KEY(id_entreprise) REFERENCES entreprise_utilisatrice (id_entreprise),
	FOREIGN KEY(id_perimetre) REFERENCES perimetre_recherche (id_perimetre) ON DELETE SET NULL
);

CREATE INDEX ix_mission_statut_debut ON mission (statut, date_debut);

CREATE TABLE perimetre_competence (
	id_perimetre INTEGER NOT NULL,
	id_competence INTEGER NOT NULL,
	obligatoire BOOLEAN NOT NULL,
	PRIMARY KEY (id_perimetre, id_competence),
	FOREIGN KEY(id_perimetre) REFERENCES perimetre_recherche (id_perimetre) ON DELETE CASCADE,
	FOREIGN KEY(id_competence) REFERENCES competence (id_competence) ON DELETE CASCADE
);


CREATE TABLE affectation (
	id_affectation SERIAL NOT NULL,
	id_mission INTEGER NOT NULL,
	id_interimaire INTEGER NOT NULL,
	debut TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	fin TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	statut VARCHAR(20) NOT NULL,
	origine VARCHAR(20) NOT NULL,
	valide_le TIMESTAMP WITHOUT TIME ZONE,
	motif TEXT,
	motif_absence TEXT,
	pause_minutes INTEGER DEFAULT '0' NOT NULL,
	note TEXT,
	reponse_interimaire VARCHAR(20) DEFAULT 'en_attente' NOT NULL,
	reponse_le TIMESTAMP WITHOUT TIME ZONE,
	reponse_motif VARCHAR(200),
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_affectation),
	CONSTRAINT uq_affectation_creneau UNIQUE (id_mission, id_interimaire, debut),
	CONSTRAINT ck_affectation_creneau CHECK (fin > debut),
	CONSTRAINT ck_affectation_pause CHECK (pause_minutes >= 0),
	CONSTRAINT ck_affectation_reponse CHECK (reponse_interimaire IN ('en_attente','accepte','refuse')),
	CONSTRAINT ck_affectation_statut CHECK (statut IN ('propose','valide','annule')),
	CONSTRAINT ck_affectation_origine CHECK (origine IN ('manuel','agent')),
	FOREIGN KEY(id_mission) REFERENCES mission (id_mission) ON DELETE CASCADE,
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire)
);

CREATE INDEX ix_affectation_interimaire_debut ON affectation (id_interimaire, debut);

CREATE TABLE demande_acompte (
	id_demande SERIAL NOT NULL,
	id_interimaire INTEGER NOT NULL,
	montant_euros INTEGER NOT NULL,
	statut VARCHAR(20) DEFAULT 'en_attente' NOT NULL,
	demande_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	traite_le TIMESTAMP WITHOUT TIME ZONE,
	traite_par VARCHAR(254),
	motif_refus VARCHAR(200),
	PRIMARY KEY (id_demande),
	CONSTRAINT ck_acompte_montant CHECK (montant_euros > 0),
	CONSTRAINT ck_acompte_statut CHECK (statut IN ('en_attente','accordee','refusee')),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE
);

CREATE INDEX ix_acompte_statut ON demande_acompte (statut);

CREATE TABLE document_coffre (
	id_document SERIAL NOT NULL,
	id_interimaire INTEGER NOT NULL,
	categorie VARCHAR(20) NOT NULL,
	libelle VARCHAR(120) NOT NULL,
	nom_fichier VARCHAR(255) NOT NULL,
	type_mime VARCHAR(100) NOT NULL,
	taille INTEGER NOT NULL,
	contenu BYTEA NOT NULL,
	depose_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	depose_par VARCHAR(254) NOT NULL,
	PRIMARY KEY (id_document),
	CONSTRAINT ck_coffre_categorie CHECK (categorie IN ('bulletin_paie','autre')),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE
);

CREATE INDEX ix_document_coffre_id_interimaire ON document_coffre (id_interimaire);

CREATE TABLE document_interimaire (
	id_document SERIAL NOT NULL,
	id_interimaire INTEGER NOT NULL,
	type_document VARCHAR(30) NOT NULL,
	date_reception TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	date_expiration TIMESTAMP WITHOUT TIME ZONE,
	commentaire TEXT,
	verification VARCHAR(20) DEFAULT 'verifie' NOT NULL,
	nom_fichier VARCHAR(255),
	type_mime VARCHAR(100),
	taille INTEGER,
	contenu BYTEA,
	PRIMARY KEY (id_document),
	CONSTRAINT ck_document_type CHECK (type_document IN ('piece_identite','justificatif_rib','attestation_secu','permis_conduire','visite_medicale','caces','habilitation_electrique')),
	CONSTRAINT ck_document_verification CHECK (verification IN ('verifie','a_verifier','refuse')),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE
);


CREATE TABLE indisponibilite (
	id_indisponibilite SERIAL NOT NULL,
	id_interimaire INTEGER NOT NULL,
	debut TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	fin TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	motif VARCHAR(200),
	origine VARCHAR(20) DEFAULT 'agence' NOT NULL,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_indisponibilite),
	CONSTRAINT ck_indisponibilite_periode CHECK (fin > debut),
	CONSTRAINT ck_indisponibilite_origine CHECK (origine IN ('agence','interimaire')),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE
);

CREATE INDEX ix_indisponibilite_interimaire_debut ON indisponibilite (id_interimaire, debut);

CREATE TABLE lot_message (
	id_lot SERIAL NOT NULL,
	objet VARCHAR(200),
	contenu TEXT NOT NULL,
	modele VARCHAR(50),
	id_mission INTEGER,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_lot),
	FOREIGN KEY(id_mission) REFERENCES mission (id_mission) ON DELETE SET NULL
);


CREATE TABLE matching_critere (
	id_critere SERIAL NOT NULL,
	id_matching INTEGER NOT NULL,
	nom_critere VARCHAR(50) NOT NULL,
	poids INTEGER NOT NULL,
	score_obtenu FLOAT NOT NULL,
	commentaire TEXT,
	PRIMARY KEY (id_critere),
	CONSTRAINT uq_critere_matching_nom UNIQUE (id_matching, nom_critere),
	FOREIGN KEY(id_matching) REFERENCES matching (id_matching) ON DELETE CASCADE
);


CREATE TABLE message_agence (
	id_message SERIAL NOT NULL,
	id_interimaire INTEGER NOT NULL,
	contenu TEXT NOT NULL,
	envoye_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	traite_le TIMESTAMP WITHOUT TIME ZONE,
	traite_par VARCHAR(254),
	PRIMARY KEY (id_message),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE
);

CREATE INDEX ix_message_agence_id_interimaire ON message_agence (id_interimaire);
CREATE INDEX ix_message_agence_traite ON message_agence (traite_le);

CREATE TABLE utilisateur (
	id_utilisateur SERIAL NOT NULL,
	email VARCHAR(254) NOT NULL,
	nom VARCHAR(150) NOT NULL,
	mot_de_passe_hash VARCHAR(255) NOT NULL,
	role VARCHAR(20) NOT NULL,
	actif BOOLEAN NOT NULL,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	derniere_connexion TIMESTAMP WITHOUT TIME ZONE,
	id_interimaire INTEGER,
	id_candidat INTEGER,
	PRIMARY KEY (id_utilisateur),
	CONSTRAINT ck_utilisateur_role CHECK (role IN ('admin','recruteur','lecteur','interimaire','candidat')),
	CONSTRAINT ck_utilisateur_lien CHECK ((role = 'interimaire' AND id_interimaire IS NOT NULL AND id_candidat IS NULL) OR (role = 'candidat' AND id_candidat IS NOT NULL AND id_interimaire IS NULL) OR (role IN ('admin','recruteur','lecteur') AND id_interimaire IS NULL AND id_candidat IS NULL)),
	UNIQUE (email),
	UNIQUE (id_interimaire),
	FOREIGN KEY(id_interimaire) REFERENCES interimaire (id_interimaire) ON DELETE CASCADE,
	UNIQUE (id_candidat),
	FOREIGN KEY(id_candidat) REFERENCES candidat (id_candidat) ON DELETE CASCADE
);


CREATE TABLE agent_apprentissage (
	id_apprentissage SERIAL NOT NULL,
	id_affectation INTEGER NOT NULL,
	evenement VARCHAR(20) NOT NULL,
	appris_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_apprentissage),
	CONSTRAINT ck_agent_apprentissage_evenement CHECK (evenement IN ('validee','refusee','absence','reponse_acceptee','reponse_refusee')),
	CONSTRAINT uq_agent_apprentissage UNIQUE (id_affectation, evenement),
	FOREIGN KEY(id_affectation) REFERENCES affectation (id_affectation) ON DELETE CASCADE
);


CREATE TABLE message (
	id_message SERIAL NOT NULL,
	id_envoi INTEGER,
	id_mission INTEGER,
	id_lot INTEGER,
	destinataire_type VARCHAR(20) NOT NULL,
	destinataire_id INTEGER NOT NULL,
	template_id VARCHAR(50),
	canal VARCHAR(20) NOT NULL,
	objet VARCHAR(200),
	contenu TEXT NOT NULL,
	statut VARCHAR(20) NOT NULL,
	erreur TEXT,
	fournisseur VARCHAR(30),
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	envoye_le TIMESTAMP WITHOUT TIME ZONE,
	reponse_le TIMESTAMP WITHOUT TIME ZONE,
	PRIMARY KEY (id_message),
	CONSTRAINT ck_message_canal CHECK (canal IN ('email','sms','whatsapp')),
	CONSTRAINT ck_message_statut CHECK (statut IN ('a_valider','envoye','echec','refuse')),
	CONSTRAINT ck_message_destinataire_type CHECK (destinataire_type IN ('candidat','interimaire','entreprise')),
	FOREIGN KEY(id_envoi) REFERENCES envoi_profil (id_envoi) ON DELETE CASCADE,
	FOREIGN KEY(id_mission) REFERENCES mission (id_mission) ON DELETE SET NULL,
	FOREIGN KEY(id_lot) REFERENCES lot_message (id_lot) ON DELETE SET NULL
);

CREATE INDEX ix_message_lot ON message (id_lot);
CREATE INDEX ix_message_statut ON message (statut);

CREATE TABLE obligation_contrat (
	id_obligation SERIAL NOT NULL,
	id_affectation INTEGER NOT NULL,
	type_obligation VARCHAR(40) NOT NULL,
	echeance TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	statut VARCHAR(20) NOT NULL,
	valide_le TIMESTAMP WITHOUT TIME ZONE,
	valide_par VARCHAR(254),
	transmis_le TIMESTAMP WITHOUT TIME ZONE,
	reference VARCHAR(120),
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_obligation),
	CONSTRAINT uq_obligation_affectation_type UNIQUE (id_affectation, type_obligation),
	CONSTRAINT ck_obligation_type CHECK (type_obligation IN ('dpae','contrat_mission','contrat_mise_a_disposition')),
	CONSTRAINT ck_obligation_statut CHECK (statut IN ('a_faire','valide','transmis','annule')),
	FOREIGN KEY(id_affectation) REFERENCES affectation (id_affectation) ON DELETE CASCADE
);

CREATE INDEX ix_obligation_statut_echeance ON obligation_contrat (statut, echeance);

CREATE TABLE releve_heures (
	id_releve SERIAL NOT NULL,
	id_affectation INTEGER NOT NULL,
	debut TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	fin TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	pause_minutes INTEGER DEFAULT '0' NOT NULL,
	statut VARCHAR(20) DEFAULT 'saisi' NOT NULL,
	saisi_par VARCHAR(20) DEFAULT 'interimaire' NOT NULL,
	saisi_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	valide_par VARCHAR(20),
	valide_le TIMESTAMP WITHOUT TIME ZONE,
	motif_contestation VARCHAR(200),
	PRIMARY KEY (id_releve),
	CONSTRAINT ck_releve_periode CHECK (fin > debut),
	CONSTRAINT ck_releve_pause CHECK (pause_minutes >= 0),
	CONSTRAINT ck_releve_statut CHECK (statut IN ('saisi','valide','conteste')),
	CONSTRAINT ck_releve_saisi_par CHECK (saisi_par IN ('interimaire','agence')),
	CONSTRAINT ck_releve_valide_par CHECK (valide_par IS NULL OR valide_par IN ('client','agence')),
	UNIQUE (id_affectation),
	FOREIGN KEY(id_affectation) REFERENCES affectation (id_affectation) ON DELETE CASCADE
);

CREATE INDEX ix_releve_statut ON releve_heures (statut);

CREATE TABLE contrat (
	id_contrat SERIAL NOT NULL,
	id_obligation INTEGER NOT NULL,
	statut VARCHAR(20) DEFAULT 'a_signer' NOT NULL,
	contenu TEXT NOT NULL,
	empreinte VARCHAR(64) NOT NULL,
	code_hash VARCHAR(64),
	code_envoye_le TIMESTAMP WITHOUT TIME ZONE,
	code_expire_le TIMESTAMP WITHOUT TIME ZONE,
	tentatives INTEGER DEFAULT '0' NOT NULL,
	signe_le TIMESTAMP WITHOUT TIME ZONE,
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
	PRIMARY KEY (id_contrat),
	CONSTRAINT ck_contrat_statut CHECK (statut IN ('a_signer','signe','annule')),
	UNIQUE (id_obligation),
	FOREIGN KEY(id_obligation) REFERENCES obligation_contrat (id_obligation) ON DELETE CASCADE
);


