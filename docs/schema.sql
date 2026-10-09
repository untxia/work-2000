-- Schéma PostgreSQL de Work 2000 (généré depuis les modèles SQLAlchemy).
-- Source de vérité en production : les migrations Alembic (apps/api/migrations).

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
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	supprime_le TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id_candidat), 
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
	cree_le TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id_entreprise)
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

CREATE TABLE perimetre_competence (
	id_perimetre INTEGER NOT NULL, 
	id_competence INTEGER NOT NULL, 
	obligatoire BOOLEAN NOT NULL, 
	PRIMARY KEY (id_perimetre, id_competence), 
	FOREIGN KEY(id_perimetre) REFERENCES perimetre_recherche (id_perimetre) ON DELETE CASCADE, 
	FOREIGN KEY(id_competence) REFERENCES competence (id_competence) ON DELETE CASCADE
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


CREATE TABLE message (
	id_message SERIAL NOT NULL, 
	id_envoi INTEGER NOT NULL, 
	template_id VARCHAR(50), 
	canal VARCHAR(20) NOT NULL, 
	contenu TEXT NOT NULL, 
	statut VARCHAR(20) NOT NULL, 
	date_envoi TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id_message), 
	CONSTRAINT ck_message_canal CHECK (canal IN ('email','sms','whatsapp')), 
	FOREIGN KEY(id_envoi) REFERENCES envoi_profil (id_envoi) ON DELETE CASCADE
);

