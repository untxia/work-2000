# Dictionnaire de données — Work 2000

Décrit chaque champ des 10 tables, d'après [schema.sql](schema.sql) et [apps/api/app/models.py](../apps/api/app/models.py). Voir aussi le [MCD](MCD.md) et le [MLD](MLD.md).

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

| Champ | Type | Obl. | Règle | Description |
|---|---|---|---|---|
| id_message | SERIAL | ✓ | PK | Identifiant |
| id_envoi | INTEGER | ✓ | FK → envoi_profil, cascade | Envoi concerné |
| template_id | VARCHAR(50) | | NULL = texte libre ; `confirmation_candidat`, `notification_entreprise`, `aucun_candidat` | Modèle utilisé |
| canal | VARCHAR(20) | ✓ | `email`, `sms`, `whatsapp` | Canal |
| contenu | TEXT | ✓ | | Texte final envoyé |
| statut | VARCHAR(20) | ✓ | défaut `en_attente` ; `envoye` quand un fournisseur est branché | Avancement |
| date_envoi | TIMESTAMP | ✓ | défaut `now()` | Date |

## Valeurs de référence

| Domaine | Valeurs |
|---|---|
| Canal | `email`, `sms`, `whatsapp` |
| Statut d'envoi | `en_attente`, `envoye`, `lu`, `accepte`, `rejete` |
| Niveau de score | ≥ 80 élevé · 60–79 moyen · < 60 insuffisant (seuil d'envoi `SEUIL_ENVOI`, 60) |
| Variables de modèle | `prenom`, `nom_candidat`, `metier`, `entreprise`, `localisation`, `experience`, `score` |

## Données personnelles et conservation

| Table | Données | Règle actuelle |
|---|---|---|
| candidat | nom, prénom, email, téléphone, localisation, consentement | Anonymisées à la suppression ; le chiffrement des champs n'est pas implémenté |
| entreprise_utilisatrice | email de contact | Conservé tant que l'entreprise existe |
| envoi_profil, message | traces d'envoi | Conservés après suppression du candidat. **Durée de conservation à définir** avant la production |
