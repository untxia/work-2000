# Dictionnaire de données — Work 2000

Décrit chaque champ des 17 tables, d'après [schema.sql](schema.sql) et [apps/api/app/models.py](../apps/api/app/models.py). Voir aussi le [MCD](MCD.md) et le [MLD](MLD.md).

Légende : **PK** clé primaire · **FK** clé étrangère · **UQ** unique · **Obl.** obligatoire (`NOT NULL`) · **Perso** donnée à caractère personnel (RGPD).

## candidat

Personne sourcée. Suppression **logique** : `supprime_le` est renseigné et les données personnelles sont anonymisées.

| Champ | Type | Obl. | Règle / valeurs | Description | Perso |
|---|---|---|---|---|---|
| id_candidat | SERIAL | ✓ | PK | Identifiant | |
| prenom | VARCHAR(100) | ✓ | « Anonyme » après suppression | Prénom | ✓ |
| nom | VARCHAR(100) | ✓ | « Anonyme » après suppression | Nom | ✓ |
| email | VARCHAR(254) | ✓ | UQ, format email ; `supprime-{id}@anonyme.invalid` après suppression | Email | ✓ |
| telephone | VARCHAR(30) | | NULL après suppression | Téléphone | ✓ |
| localisation | VARCHAR(120) | ✓ | | Ville du candidat | ✓ |
| statut_disponibilite | VARCHAR(50) | ✓ | défaut `indisponible` ; le scoring reconnaît « immédiat », « semaine », « indisponible » (texte libre, autre valeur = 50) | Disponibilité | |
| experience_annees | INTEGER | | ≥ 0 | Années d'expérience | |
| metier | VARCHAR(120) | | | Métier déclaré | |
| titre_poste | VARCHAR(120) | | | Intitulé du dernier poste | |
| code_rome | VARCHAR(5) | | ex. `D1104` | Code ROME | |
| consentement_envoi | BOOLEAN | ✓ | défaut faux ; vrai exigé pour tout envoi | Accord pour être proposé à des entreprises | ✓ |
| date_consentement | TIMESTAMP | | posé quand le consentement passe à vrai | Preuve du consentement | ✓ |
| canal_prefere | VARCHAR(20) | | `email`, `sms`, `whatsapp` ou NULL | Canal habituel, modifiable à chaque envoi | |
| date_dernier_contact | TIMESTAMP | ✓ | défaut maintenant ; mise à jour à la création, au consentement et à chaque envoi de profil ; migration : date du jour pour les fiches existantes | Date servant à la conservation (suppression à 2 ans) | |
| prevenu_le | TIMESTAMP | | NULL = pas encore prévenu ; remis à NULL par tout nouveau contact | Date de la prévenance de suppression | |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création | |
| supprime_le | TIMESTAMP | | NULL = actif | Date de suppression logique | |

Index : `ix_candidat_localisation_exp (localisation, experience_annees)`.

## competence

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_competence | SERIAL | ✓ | PK | Identifiant |
| nom | VARCHAR(120) | ✓ | UQ | Libellé (ex. « Désossage ») |
| description | TEXT | | | Précisions |

## candidat_competence

Compétences maîtrisées par un candidat.

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_candidat | INTEGER | ✓ | PK, FK → candidat, cascade | Candidat |
| id_competence | INTEGER | ✓ | PK, FK → competence, cascade | Compétence |

## perimetre_recherche

Ensemble de critères décrivant une mission.

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_perimetre | SERIAL | ✓ | PK | Identifiant |
| metier | VARCHAR(120) | | | Libellé du métier |
| code_rome | VARCHAR(5) | | | Code ROME |
| localisation | VARCHAR(120) | ✓ | | Lieu de la mission |
| rayon_km | INTEGER | | > 0 | Rayon de recherche |
| experience_min | INTEGER | | ≥ 0 ; sert au scoring (0 si absent) | Expérience minimale |
| experience_max | INTEGER | | | Expérience maximale (non utilisée par le scoring) |
| description | TEXT | | | Notes libres |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création |

## perimetre_competence

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_perimetre | INTEGER | ✓ | PK, FK → perimetre_recherche, cascade | Périmètre |
| id_competence | INTEGER | ✓ | PK, FK → competence, cascade | Compétence |
| obligatoire | BOOLEAN | ✓ | défaut faux ; vrai et manquante chez le candidat ⇒ critère Compétences = 0 | Compétence exigée ou souhaitée |

## matching

Score d'un candidat pour un périmètre. Un seul par couple (recalcul = mise à jour).

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_matching | SERIAL | ✓ | PK | Identifiant |
| id_candidat | INTEGER | ✓ | FK → candidat, cascade ; UQ avec id_perimetre | Candidat |
| id_perimetre | INTEGER | ✓ | FK → perimetre_recherche, cascade | Périmètre |
| score | FLOAT | ✓ | 0 ≤ score ≤ 100 | Score global pondéré |
| date_matching | TIMESTAMP | ✓ | défaut `now()` | Date du dernier calcul |

Index : `ix_matching_perimetre_score (id_perimetre, score)`.

## matching_critere

Détail du score, un enregistrement par critère (exigence d'explicabilité).

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_critere | SERIAL | ✓ | PK | Identifiant |
| id_matching | INTEGER | ✓ | FK → matching, cascade ; UQ avec nom_critere | Matching |
| nom_critere | VARCHAR(50) | ✓ | `Localisation`, `Disponibilité`, `Expérience`, `Compétences`, `Métier` | Critère |
| poids | INTEGER | ✓ | 20, 25, 20, 20, 15 (total 100) | Poids en % |
| score_obtenu | FLOAT | ✓ | 0–100 | Note du critère (appelée `obtenu` dans l'API) |
| commentaire | TEXT | | | Explication lisible |

## entreprise_utilisatrice

| Champ | Type | Obl. | Règle | Description | Perso |
|---|---|---|---|---|---|
| id_entreprise | SERIAL | ✓ | PK | Identifiant | |
| nom | VARCHAR(150) | ✓ | | Raison sociale | |
| secteur | VARCHAR(120) | | | Secteur d'activité | |
| localisation | VARCHAR(120) | | | Ville | |
| adresse | VARCHAR(255) | | | Adresse du siège | |
| email_contact | VARCHAR(254) | ✓ | format email | Destinataire des profils | ✓ |
| accepte_profils | BOOLEAN | ✓ | défaut vrai ; faux ⇒ tout envoi bloqué | Accepte de recevoir des profils | |
| motif_refus | TEXT | | renseigné par `/refuser` | Raison du refus | |
| canal_prefere | VARCHAR(20) | | `email`, `sms`, `whatsapp` ou NULL | Canal habituel | |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création | |

## interdiction

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_interdiction | SERIAL | ✓ | PK | Identifiant |
| id_candidat | INTEGER | ✓ | FK → candidat, cascade ; UQ avec id_entreprise | Candidat bloqué |
| id_entreprise | INTEGER | ✓ | FK → entreprise_utilisatrice, cascade | Entreprise concernée |
| raison | TEXT | | | Motif |
| date_creation | TIMESTAMP | ✓ | défaut `now()` | Date |

## envoi_profil

Trace légale d'un profil proposé à une entreprise. Jamais supprimé en cascade.

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_envoi | SERIAL | ✓ | PK | Identifiant |
| id_candidat | INTEGER | ✓ | FK → candidat (sans cascade) ; UQ (candidat, entreprise, périmètre) | Candidat proposé |
| id_entreprise | INTEGER | ✓ | FK → entreprise_utilisatrice (sans cascade) | Destinataire |
| id_perimetre | INTEGER | | FK → perimetre_recherche, `SET NULL` à la suppression | Périmètre d'origine |
| canal | VARCHAR(20) | ✓ | `email`, `sms`, `whatsapp` ; défaut `email` | Canal d'envoi |
| statut | VARCHAR(20) | ✓ | `en_attente` (défaut), `envoye`, `lu`, `accepte`, `rejete` | Avancement |
| score | FLOAT | | arrondi à 0,1 ; ≥ seuil au moment de l'envoi | Score au moment de l'envoi |
| date_envoi | TIMESTAMP | ✓ | défaut `now()` | Date de création de l'envoi |
| log_rgpd | TEXT | | une ligne par événement, horodatée | Journal de traçabilité |

Index : `ix_envoi_candidat_entreprise (id_candidat, id_entreprise)`.

## message

Message préparé, à valider avant envoi. L'adresse n'est pas copiée : elle est lue sur la fiche du destinataire au moment de l'envoi.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_message | SERIAL | ✓ | PK | Identifiant |
| id_envoi | INTEGER | | FK → envoi_profil, cascade ; NULL pour un message sans envoi (prévenance, message libre) | Envoi de profil concerné |
| id_mission | INTEGER | | FK → mission, `SET NULL` ; renseigné pour une annonce de mission | Mission annoncée |
| id_lot | INTEGER | | FK → lot_message, `SET NULL` ; renseigné pour un envoi groupé (deux destinataires ou plus) | Envoi groupé |
| destinataire_type | VARCHAR(20) | ✓ | `candidat`, `interimaire`, `entreprise` | Type du destinataire |
| destinataire_id | INTEGER | ✓ | identifiant dans la table correspondante (pas de clé étrangère : le type varie) | Destinataire |
| template_id | VARCHAR(50) | | NULL = texte libre ; `confirmation_candidat`, `notification_entreprise` (profil anonyme : voir ENDPOINTS), `aucun_candidat`, `mission_validee`, `annonce_mission`, `prevenance_suppression` | Modèle utilisé |
| canal | VARCHAR(20) | ✓ | `email`, `sms`, `whatsapp` | Canal choisi |
| objet | VARCHAR(200) | | utilisé pour les mails | Objet |
| contenu | TEXT | ✓ | | Texte final |
| statut | VARCHAR(20) | ✓ | `a_valider` (défaut), `envoye`, `echec`, `refuse` | Avancement |
| erreur | TEXT | | renseigné quand le statut est `echec` | Raison de l'échec |
| fournisseur | VARCHAR(30) | | `journal` (simulation), `smtp` | Fournisseur ayant envoyé |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de préparation |
| envoye_le | TIMESTAMP | | NULL tant que non envoyé | Date d'envoi |
| reponse_le | TIMESTAMP | | NULL tant qu'aucune réponse n'est marquée ; saisie à la main (`POST /messages/{id}/reponse`), car aucun canal entrant n'est branché | Date de la réponse |

Index : `ix_message_statut (statut)`.

## interimaire

Personne placée ou à placer en mission. Suppression **logique** et anonymisation, comme `candidat`. `rib` et `numero_secu` sont **chiffrés** (Fernet) : la base ne contient que des jetons illisibles sans `WORK2000_ENCRYPTION_KEY`.

| Champ | Type | Obl. | Règle / valeurs | Description | Perso |
|---|---|---|---|---|---|
| id_interimaire | SERIAL | ✓ | PK | Identifiant | |
| id_candidat | INTEGER | | FK → candidat (`SET NULL`), UQ | Candidat d'origine, s'il y en a un | |
| prenom | VARCHAR(100) | ✓ | « Anonyme » après suppression | Prénom | ✓ |
| nom | VARCHAR(100) | ✓ | « Anonyme » après suppression | Nom | ✓ |
| email | VARCHAR(254) | ✓ | UQ ; `supprime-interimaire-{id}@anonyme.invalid` après suppression | Email | ✓ |
| telephone | VARCHAR(30) | | NULL après suppression | Téléphone | ✓ |
| localisation | VARCHAR(120) | | | Ville | ✓ |
| canal_prefere | VARCHAR(20) | | `email`, `sms`, `whatsapp` ou NULL | Canal habituel | |
| consentement_contact | BOOLEAN | ✓ | défaut faux | Accord pour être contacté | ✓ |
| date_consentement | TIMESTAMP | | posé quand le consentement passe à vrai | Preuve du consentement | ✓ |
| permis_conduire | VARCHAR(20) | | catégories, ex. `B` ; rend la pièce « permis » obligatoire | Permis | ✓ |
| rib | TEXT | | **chiffré** ; IBAN validé (modulo 97) avant stockage ; jamais renvoyé en clair | RIB | ✓ sensible |
| numero_secu | TEXT | | **chiffré** ; 15 caractères, clé de contrôle validée ; jamais renvoyé en clair | Numéro de sécurité sociale | ✓ sensible |
| date_dernier_contact | TIMESTAMP | ✓ | défaut maintenant ; mise à jour à la validation d'une affectation | Date servant à la conservation (suppression à 2 ans, voir `/rgpd`) | |
| prevenu_le | TIMESTAMP | | NULL = pas encore prévenu ; remis à NULL par tout nouveau contact | Date de la prévenance de suppression | |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création | |
| supprime_le | TIMESTAMP | | NULL = actif | Date de suppression logique | |

## document_interimaire

Pièce reçue. **Conservée tant que la personne est inscrite à l'agence**, effacée avec le reste de ses données dès qu'elle ne l'est plus (suppression de la fiche par l'agence, « Me désinscrire » dans l'espace personnel, ou purge après 2 ans sans contact). Une pièce saisie par l'agence n'a que ses **métadonnées**. Une pièce **déposée par la personne** (espace personnel) a aussi son fichier, conservé **chiffré** dans la base (même clé que le RIB) : PDF, JPEG ou PNG, 3 Mo au plus.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_document | SERIAL | ✓ | PK | Identifiant |
| id_interimaire | INTEGER | ✓ | FK → interimaire, cascade | Intérimaire |
| type_document | VARCHAR(30) | ✓ | `piece_identite`, `justificatif_rib`, `attestation_secu`, `permis_conduire`, `visite_medicale`, `caces`, `habilitation_electrique` (les trois dernières : suivies par la veille de l'agent, non requises pour un dossier complet) | Type de pièce |
| date_reception | TIMESTAMP | ✓ | défaut maintenant | Date de réception |
| date_expiration | TIMESTAMP | | NULL = sans échéance ; pièce expirée = considérée comme à renouveler | Échéance |
| commentaire | TEXT | | note libre ; pour une pièce refusée, la raison montrée à la personne | Note |
| verification | VARCHAR(20) | ✓ | `verifie` (défaut), `a_verifier` (déposée par la personne), `refuse` (à redéposer) | Contrôle par l'agence |
| nom_fichier | VARCHAR(255) | | nom nettoyé, extension du vrai format | Nom du fichier déposé |
| type_mime | VARCHAR(100) | | `application/pdf`, `image/jpeg`, `image/png` (reconnu au contenu) | Type du fichier |
| taille | INTEGER | | octets | Taille du fichier |
| contenu | BYTEA | | chiffré (Fernet) ; jamais renvoyé dans une liste, seulement en téléchargement | Fichier |

## lot_message

Texte partagé d'un envoi groupé. Les messages du lot (`message.id_lot`) en sont la version rendue pour chaque
destinataire ; modifier le lot réécrit les messages pas encore partis.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_lot | SERIAL | ✓ | PK | Identifiant |
| objet | VARCHAR(200) | | peut contenir `{prenom}` et `{nom}` | Objet partagé |
| contenu | TEXT | ✓ | seuls `{prenom}` et `{nom}` restent à remplir | Texte partagé |
| modele | VARCHAR(50) | | NULL = texte libre | Modèle d'origine |
| id_mission | INTEGER | | FK → mission, `SET NULL` | Mission annoncée |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création |

## indisponibilite

Période pendant laquelle un intérimaire ne peut pas travailler (congés, autre emploi). Prise en compte par
l'agent, par la liste des disponibles et par les alertes de validation ; elle **n'annule pas** une
affectation déjà validée.

| Champ | Type | Obl. | Règle / valeurs | Description | Sensibilité |
|---|---|---|---|---|---|
| id_indisponibilite | SERIAL | ✓ | PK | Identifiant | |
| id_interimaire | INTEGER | ✓ | FK → interimaire, cascade | Intérimaire | |
| debut | TIMESTAMP | ✓ | | Début de la période | |
| fin | TIMESTAMP | ✓ | `fin > debut` | Fin de la période (exclue) | |
| motif | VARCHAR(200) | | court ; **ne pas y inscrire de donnée de santé** ; effacé avec la personne | Motif facultatif | ⚠ à surveiller |
| origine | VARCHAR(20) | ✓ | `agence` (défaut) ou `interimaire` (déclarée par la personne, qui peut la retirer) | Qui l'a déclarée | |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de saisie | |

## agent_poids

Poids d'un critère de classement de l'agent, ajusté par son apprentissage (`services/apprentissage.py`). Une ligne
n'existe qu'une fois le critère touché : sans ligne, le poids de départ du code s'applique.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| critere | VARCHAR(40) | ✓ | PK ; code d'un critère de classement (`ville`, `dossier`, `contact`, `canal`, `entreprise`, `metier`, `fiable`) ou d'un type de constat de la veille (`vigilance.<type>`, départ 0) | Critère |
| poids | FLOAT | ✓ | borné entre -40 et 100 | Poids actuel, en points |
| observations | INTEGER | ✓ | défaut 0 | Décisions où le critère était présent |
| mis_a_jour | TIMESTAMP | ✓ | défaut `now()` | Dernier ajustement |

## agent_apprentissage

Journal de ce que l'agent a appris : une décision n'est apprise qu'une fois, ce qui permet de rejouer l'historique sans
doublon. Aucune donnée personnelle (seulement le créneau et le type de décision).

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_apprentissage | SERIAL | ✓ | PK | Identifiant |
| id_affectation | INTEGER | ✓ | FK → affectation, cascade | Créneau concerné |
| evenement | VARCHAR(20) | ✓ | `validee`, `refusee`, `absence`, `reponse_acceptee`, `reponse_refusee` ; unique avec id_affectation | Décision apprise |
| appris_le | TIMESTAMP | ✓ | défaut `now()` | Date de l'apprentissage |

## agent_avis

Retour de l'humain sur un constat de la veille de l'agent (`services/vigilance.py`) : `utile` fait monter ce type de
constat, `inutile` le fait descendre et masque ce constat 30 jours. Aucune donnée personnelle : la clé décrit le constat.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_avis | SERIAL | ✓ | PK | Identifiant |
| cle | VARCHAR(120) | ✓ | indexée ; `type:cible:identifiant:précision` | Constat concerné |
| type_constat | VARCHAR(40) | ✓ | un type de `vigilance.TYPES` | Type de constat |
| avis | VARCHAR(10) | ✓ | `utile` ou `inutile` | Retour de l'humain |
| donne_le | TIMESTAMP | ✓ | défaut `now()` | Date du retour |
| jusqu_au | TIMESTAMP | | renseigné pour `inutile` | Fin du masquage |

## mission

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_mission | SERIAL | ✓ | PK | Identifiant |
| id_entreprise | INTEGER | ✓ | FK → entreprise_utilisatrice (sans cascade) | Client |
| id_perimetre | INTEGER | | FK → perimetre_recherche, `SET NULL` | Périmètre d'origine |
| metier | VARCHAR(120) | ✓ | | Métier recherché |
| localisation | VARCHAR(120) | ✓ | | Lieu de la mission |
| date_debut | TIMESTAMP | ✓ | | Début |
| date_fin | TIMESTAMP | ✓ | ≥ date_debut | Fin |
| nombre_postes | INTEGER | ✓ | ≥ 1, défaut 1 | Postes à pourvoir |
| statut | VARCHAR(20) | ✓ | `ajoutee` (défaut), `en_cours`, `finie`, `annulee` ; `finie` et `annulee` sont définitifs | Avancement |
| origine | VARCHAR(20) | ✓ | `agence` (défaut), `entreprise` (besoin exprimé depuis le portail) | Qui a demandé la mission |
| precisions | TEXT | | 1000 caractères au plus | Précisions de l'entreprise sur son besoin |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création |

Index : `ix_mission_statut_debut (statut, date_debut)`.

## affectation

Créneau d'un intérimaire sur une mission, donc le **planning**. Proposée par un humain ou par l'agent IA, puis validée par un clic humain ; seule une affectation `valide` occupe le planning.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_affectation | SERIAL | ✓ | PK | Identifiant |
| id_mission | INTEGER | ✓ | FK → mission, cascade ; UQ avec id_interimaire et debut | Mission |
| id_interimaire | INTEGER | ✓ | FK → interimaire (sans cascade) | Intérimaire |
| debut | TIMESTAMP | ✓ | dans les dates de la mission | Début du créneau |
| fin | TIMESTAMP | ✓ | > debut, dans les dates de la mission | Fin du créneau |
| statut | VARCHAR(20) | ✓ | `propose` (défaut), `valide`, `annule` | Avancement |
| origine | VARCHAR(20) | ✓ | `manuel` (défaut), `agent` | Qui a fait la proposition |
| valide_le | TIMESTAMP | | posé à la validation | Date du clic de validation |
| motif | TEXT | | renseigné pour une proposition de l'agent : points et raisons | Pourquoi cette proposition |
| motif_absence | TEXT | | renseigné quand l'intérimaire est déclaré absent ; la personne n'est alors pas reproposée sur cette mission | Motif de l'absence |
| reponse_interimaire | VARCHAR(20) | ✓ | `en_attente` (défaut), `accepte`, `refuse` | Avis de l'intérimaire depuis son espace personnel |
| reponse_le | TIMESTAMP | | posé à la réponse | Date de la réponse |
| reponse_motif | VARCHAR(200) | | pour un refus | Raison donnée par l'intérimaire |
| pause_minutes | INTEGER | ✓ | défaut 0, ≥ 0 (8 h au plus à la saisie) ; plus courte que le créneau | Pause non travaillée |
| note | TEXT | | 500 caractères au plus à la saisie | Remarque libre sur le créneau |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création |

Règle : un intérimaire n'a pas deux affectations `valide` qui se chevauchent. Index : `ix_affectation_interimaire_debut (id_interimaire, debut)`.

## obligation_contrat

Formalité liée à une affectation validée : DPAE, contrat de mission, contrat de mise à disposition. Seul le suivi est conservé, pas le document.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_obligation | SERIAL | ✓ | PK | Identifiant |
| id_affectation | INTEGER | ✓ | FK → affectation, cascade ; UQ avec type_obligation | Affectation concernée |
| type_obligation | VARCHAR(40) | ✓ | `dpae`, `contrat_mission`, `contrat_mise_a_disposition` | Formalité |
| echeance | TIMESTAMP | ✓ | DPAE : début de la mission ; contrats : fin du 2ᵉ jour ouvrable après le début | Date limite |
| statut | VARCHAR(20) | ✓ | `a_faire` (défaut), `valide`, `transmis`, `annule` | Avancement |
| valide_le | TIMESTAMP | | posé au clic de validation | Date de validation |
| valide_par | VARCHAR(254) | | email du compte valideur | Qui a validé |
| transmis_le | TIMESTAMP | | posé au marquage « transmis » | Date de transmission |
| reference | VARCHAR(120) | | accusé de réception, numéro de contrat | Référence de transmission |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création |

Index : `ix_obligation_statut_echeance (statut, echeance)`.

## releve_heures

Heures réellement faites sur un créneau validé. Un seul relevé par affectation ; les heures prévues restent sur l'affectation. Saisi par la personne (ou l'agence pour elle), validé ou contesté par l'entreprise (portail) ou l'agence. Seuls les relevés `valide` s'exportent (CSV pour la paie).

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_releve | SERIAL | ✓ | PK | Identifiant |
| id_affectation | INTEGER | ✓ | FK → affectation, cascade ; UQ | Créneau concerné |
| debut | TIMESTAMP | ✓ | | Début réel |
| fin | TIMESTAMP | ✓ | > debut | Fin réelle |
| pause_minutes | INTEGER | ✓ | défaut 0, ≥ 0 | Pause non travaillée |
| statut | VARCHAR(20) | ✓ | `saisi` (défaut), `valide`, `conteste` | Avancement |
| saisi_par | VARCHAR(20) | ✓ | `interimaire` (défaut), `agence` | Qui a saisi |
| saisi_le | TIMESTAMP | ✓ | défaut `now()` | Date de saisie |
| valide_par | VARCHAR(20) | | `entreprise`, `agence` | Qui a validé |
| valide_le | TIMESTAMP | | | Date de validation |
| motif_contestation | VARCHAR(200) | | effacé avec la personne | Pourquoi le relevé est contesté |

Index : `ix_releve_statut (statut)`.

## acces_entreprise

Lien d'accès secret d'une entreprise à son portail. Seule l'empreinte (sha256) du jeton est conservée : le lien n'est montré qu'à sa création.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_acces | SERIAL | ✓ | PK | Identifiant |
| id_entreprise | INTEGER | ✓ | FK → entreprise_utilisatrice, cascade | Entreprise |
| empreinte | VARCHAR(64) | ✓ | UQ | sha256 du jeton |
| libelle | VARCHAR(80) | | | Pour s'y retrouver (« Chef de rayon ») |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Création |
| expire_le | TIMESTAMP | ✓ | création + 90 jours | Fin de validité |
| revoque_le | TIMESTAMP | | | Révocation par l'agence |
| dernier_acces | TIMESTAMP | | | Dernière visite |

## contrat

Contrat de mission généré pour une formalité `contrat_mission` validée, signé par l'intérimaire avec un code reçu par mail. Signature électronique **simple**.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_contrat | SERIAL | ✓ | PK | Identifiant |
| id_obligation | INTEGER | ✓ | FK → obligation_contrat, cascade ; UQ | Formalité |
| statut | VARCHAR(20) | ✓ | `a_signer` (défaut), `signe`, `annule` | Avancement |
| contenu | TEXT | ✓ | figé après génération | Texte du contrat |
| empreinte | VARCHAR(64) | ✓ | sha256 du contenu, revérifiée à la signature | Preuve d'intégrité |
| code_hash | VARCHAR(64) | | HMAC du code ; effacé après signature | Code de signature en cours |
| code_envoye_le | TIMESTAMP | | renvoi au plus toutes les 60 s | Envoi du code |
| code_expire_le | TIMESTAMP | | 10 minutes | Fin de validité du code |
| tentatives | INTEGER | ✓ | défaut 0 ; 5 au plus | Essais du code |
| signe_le | TIMESTAMP | | | Date de signature |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Création |

## document_coffre

Document déposé par l'agence dans le coffre-fort d'une personne. Fichier chiffré (Fernet) ; PDF, JPEG ou PNG, 3 Mo au plus.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_document | SERIAL | ✓ | PK | Identifiant |
| id_interimaire | INTEGER | ✓ | FK → interimaire, cascade | Propriétaire |
| categorie | VARCHAR(20) | ✓ | `bulletin_paie`, `autre` | Nature |
| libelle | VARCHAR(120) | ✓ | | Intitulé |
| nom_fichier | VARCHAR(255) | ✓ | | Nom d'origine |
| type_mime | VARCHAR(100) | ✓ | lu sur le contenu | Type |
| taille | INTEGER | ✓ | octets | Taille |
| contenu | BYTEA | ✓ | chiffré | Fichier |
| depose_le | TIMESTAMP | ✓ | défaut `now()` | Dépôt |
| depose_par | VARCHAR(254) | ✓ | email du compte | Qui a déposé |

## demande_acompte

Demande d'acompte d'une personne. Seule la décision est enregistrée : aucun paiement n'est déclenché.

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_demande | SERIAL | ✓ | PK | Identifiant |
| id_interimaire | INTEGER | ✓ | FK → interimaire, cascade | Demandeur |
| montant_euros | INTEGER | ✓ | > 0, au plus `ACOMPTE_MAX_EUROS` (300 par défaut) ; une seule demande en attente | Montant en euros entiers |
| statut | VARCHAR(20) | ✓ | `en_attente` (défaut), `accordee`, `refusee` | Décision |
| demande_le | TIMESTAMP | ✓ | défaut `now()` | Date |
| traite_le | TIMESTAMP | | | Date de décision |
| traite_par | VARCHAR(254) | | | Qui a décidé |
| motif_refus | VARCHAR(200) | | | Raison montrée à la personne |

Index : `ix_acompte_statut (statut)`.

## message_agence

Message libre d'une personne à l'agence (10 en attente au plus, 1000 caractères).

| Champ | Type | Obl. | Règle / valeurs | Description |
|---|---|---|---|---|
| id_message | SERIAL | ✓ | PK | Identifiant |
| id_interimaire | INTEGER | ✓ | FK → interimaire, cascade | Auteur |
| contenu | TEXT | ✓ | | Message |
| envoye_le | TIMESTAMP | ✓ | défaut `now()` | Envoi |
| traite_le | TIMESTAMP | | | Marqué comme traité |
| traite_par | VARCHAR(254) | | | Qui l'a traité |

Index : `ix_message_agence_traite (traite_le)`.

## utilisateur

Compte de connexion à l'application. Un compte de l'**agence** (`admin`, `recruteur`, `lecteur`) n'est lié à personne ; un compte du **personnel** (`interimaire`, `candidat`) est lié à une fiche (`id_interimaire` ou `id_candidat`) et supprimé avec elle. Les comptes du personnel n'ont accès qu'à leur espace (`/moi`).

| Champ | Type | Obl. | Règle / valeurs | Description | Perso |
|---|---|---|---|---|---|
| id_utilisateur | SERIAL | ✓ | PK | Identifiant | |
| email | VARCHAR(254) | ✓ | UQ, en minuscules | Identifiant de connexion | ✓ |
| nom | VARCHAR(150) | ✓ | | Nom affiché | ✓ |
| mot_de_passe_hash | VARCHAR(255) | ✓ | `scrypt$sel$empreinte` ; jamais renvoyé par l'API | Mot de passe haché | ✓ sensible |
| role | VARCHAR(20) | ✓ | `admin`, `recruteur` (défaut), `lecteur`, `interimaire`, `candidat` | Droits | |
| actif | BOOLEAN | ✓ | défaut vrai ; faux = connexion et jeton refusés immédiatement | Compte actif | |
| cree_le | TIMESTAMP | ✓ | défaut `now()` | Date de création | |
| derniere_connexion | TIMESTAMP | | NULL = jamais connecté | Dernière connexion réussie | |
| id_interimaire | INTEGER | | FK → interimaire, cascade, UQ ; renseigné pour le rôle `interimaire` seulement | Fiche de l'intérimaire | |
| id_candidat | INTEGER | | FK → candidat, cascade, UQ ; renseigné pour le rôle `candidat` seulement | Fiche du candidat | |

## Valeurs de référence

| Domaine | Valeurs |
|---|---|
| Canal | `email`, `sms`, `whatsapp` |
| Statut d'envoi | `en_attente`, `envoye`, `lu`, `accepte`, `rejete` |
| Statut de formalité | `a_faire`, `valide`, `transmis`, `annule` |
| Type de formalité | `dpae`, `contrat_mission`, `contrat_mise_a_disposition` |
| Rôle | `admin`, `recruteur`, `lecteur` (agence) ; `interimaire`, `candidat` (personnel) |
| Statut de message | `a_valider`, `envoye`, `echec`, `refuse` |
| Type de destinataire | `candidat`, `interimaire`, `entreprise` |
| Statut de mission | `ajoutee`, `en_cours`, `finie`, `annulee` |
| Statut d'affectation | `propose`, `valide`, `annule` |
| Origine d'affectation | `manuel`, `agent` |
| Type de pièce | `piece_identite`, `justificatif_rib`, `attestation_secu`, `permis_conduire` |
| Niveau de score | ≥ 80 élevé · 60–79 moyen · < 60 insuffisant (seuil d'envoi `SEUIL_ENVOI`, 60) |
| Variables de modèle | selon le modèle ; `nom` et `prenom` sont remplis avec le destinataire (liste : `GET /messages/modeles`) |

## Données personnelles et conservation

| Table | Données | Règle actuelle |
|---|---|---|
| candidat | nom, prénom, email, téléphone, localisation, consentement | Anonymisées à la suppression ; le chiffrement des champs n'est pas implémenté |
| interimaire | identité, contact, permis, **RIB et numéro de sécu (chiffrés)** | Anonymisés ou effacés à la suppression ; chiffrement AES (Fernet) avec `WORK2000_ENCRYPTION_KEY`, sans rotation de clé pour l'instant. Suppression après 2 ans sans contact avec prévenance de 30 jours (`RGPD_RETENTION_JOURS`, `RGPD_PREAVIS_JOURS`) ; les envois tracés sont conservés sans identité, durée à définir |
| contrat, document_coffre, demande_acompte, message_agence, releve_heures | contrats, bulletins, demandes et messages de la personne | Effacés avec la personne, **sauf les contrats signés**, conservés (conservation légale : durée à confirmer par le juridique) ; les acomptes restent mais sans identité |
| entreprise_utilisatrice | email de contact | Conservé tant que l'entreprise existe |
| envoi_profil, message | traces d'envoi | Conservés après suppression du candidat. **Durée de conservation à définir** avant la production |
