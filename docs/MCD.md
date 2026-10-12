# MCD — Modèle conceptuel de données

Notation Merise. Les cardinalités se lisent « une occurrence de A est liée à min..max occurrences de B ».
Le MLD correspondant est dans [MLD.md](MLD.md), le script SQL dans [schema.sql](schema.sql).

## Entités

| Entité | Identifiant | Propriétés |
|---|---|---|
| **CANDIDAT** | id_candidat | prénom, nom, email (unique), téléphone, localisation, statut de disponibilité, années d'expérience, métier, titre de poste, code ROME, consentement d'envoi, date de consentement, date de création, date de suppression (droit à l'oubli) |
| **COMPÉTENCE** | id_competence | nom (unique), description |
| **PÉRIMÈTRE DE RECHERCHE** | id_perimetre | métier, code ROME, localisation, rayon (km), expérience min, expérience max, description, date de création |
| **ENTREPRISE UTILISATRICE** | id_entreprise | nom, secteur, localisation, adresse, email de contact, accepte les profils, motif de refus, date de création |
| **MATCHING** | id_matching | score (0-100), date du matching |
| **CRITÈRE DE MATCHING** | id_critere | nom du critère, poids (%), score obtenu, commentaire |
| **INTERDICTION** | id_interdiction | raison, date de création |
| **ENVOI DE PROFIL** | id_envoi | canal, statut, score, date d'envoi, journal RGPD |
| **MESSAGE** | id_message | destinataire (candidat, intérimaire ou entreprise), modèle (ou texte libre), canal, objet, contenu, statut, raison d'échec, fournisseur, date de préparation, date d'envoi |
| **INTÉRIMAIRE** | id_interimaire | prénom, nom, email (unique), téléphone, localisation, canal habituel, consentement de contact, date de consentement, permis, RIB (chiffré), numéro de sécu (chiffré), date du dernier contact, date de création, date de suppression |
| **DOCUMENT** | id_document | type, date de réception, date d'expiration, commentaire |
| **MISSION** | id_mission | métier, localisation, début, fin, nombre de postes, statut, date de création |
| **OBLIGATION** | id_obligation | type (DPAE, contrat de mission, contrat de mise à disposition), échéance, statut, valideur et date de validation, date et référence de transmission |
| **AFFECTATION** | id_affectation | début, fin, statut, origine (manuel ou agent), date de validation, date de création |

## Associations et cardinalités

| Association | Entité A | Entité B | Cardinalités | Propriété portée |
|---|---|---|---|---|
| **MAÎTRISE** | CANDIDAT (0,N) | COMPÉTENCE (0,N) | un candidat maîtrise 0 à N compétences ; une compétence est maîtrisée par 0 à N candidats | — |
| **EXIGE** | PÉRIMÈTRE (0,N) | COMPÉTENCE (0,N) | un périmètre exige 0 à N compétences | `obligatoire` |
| **CONCERNE (candidat)** | MATCHING (1,1) | CANDIDAT (0,N) | un matching concerne exactement un candidat | — |
| **CONCERNE (périmètre)** | MATCHING (1,1) | PÉRIMÈTRE (0,N) | un matching concerne exactement un périmètre | — |
| **DÉTAILLE** | CRITÈRE (1,1) | MATCHING (0,N) | un matching est détaillé par 5 critères (un par axe de scoring) | — |
| **EST INTERDIT** | INTERDICTION (1,1) | CANDIDAT (0,N) | une interdiction vise un candidat | — |
| **CHEZ** | INTERDICTION (1,1) | ENTREPRISE (0,N) | une interdiction vise une entreprise | — |
| **PROPOSE** | ENVOI (1,1) | CANDIDAT (0,N) | un envoi propose un candidat | — |
| **À** | ENVOI (1,1) | ENTREPRISE (0,N) | un envoi est adressé à une entreprise | — |
| **ISSU DE** | ENVOI (0,1) | PÉRIMÈTRE (0,N) | un envoi provient d'un périmètre (conservé si le périmètre est supprimé) | — |
| **ACCOMPAGNE** | MESSAGE (1,1) | ENVOI (0,N) | un message est rattaché à un envoi | — |
| **EST** | INTÉRIMAIRE (0,1) | CANDIDAT (0,1) | un intérimaire peut provenir d'un candidat | — |
| **FOURNIT** | DOCUMENT (1,1) | INTÉRIMAIRE (0,N) | une pièce appartient à un intérimaire | — |
| **POUR** | MISSION (1,1) | ENTREPRISE (0,N) | une mission est faite pour une entreprise cliente | — |
| **DÉCOULE DE** | MISSION (0,1) | PÉRIMÈTRE (0,N) | une mission peut venir d'un périmètre | — |
| **PLANIFIE** | AFFECTATION (1,1) | MISSION (0,N) | un créneau appartient à une mission | — |
| **OCCUPE** | AFFECTATION (1,1) | INTÉRIMAIRE (0,N) | un créneau est occupé par un intérimaire | — |

Les associations de type (1,1)–(0,N) deviennent des clés étrangères dans le MLD ; les deux associations (0,N)–(0,N) (MAÎTRISE, EXIGE) deviennent des tables de jointure.

## Règles de gestion

- **RG1** — Un candidat et un périmètre ont au plus un matching ; le recalcul met à jour le score, il n'en crée pas un second.
- **RG2** — Un matching a un critère par axe : Localisation (20 %), Disponibilité (25 %), Expérience (20 %), Compétences (20 %), Métier (15 %). Le total des poids est 100.
- **RG3** — Une compétence obligatoire absente chez le candidat met le critère Compétences à 0.
- **RG4** — Un candidat est interdit au plus une fois par entreprise.
- **RG5** — Un envoi est impossible si : le candidat est interdit chez l'entreprise, l'entreprise refuse les profils, le profil a déjà été envoyé à cette entreprise, le candidat n'a pas consenti, ou le score est inférieur au seuil (60 par défaut).
- **RG6** — Un même triplet (candidat, entreprise, périmètre) ne peut être envoyé qu'une fois.
- **RG7** — Supprimer un candidat est logique : les données personnelles sont anonymisées, l'historique des envois est conservé.
- **RG8** — Le RIB et le numéro de sécu d'un intérimaire sont chiffrés et jamais renvoyés en clair par l'API.
- **RG9** — Une affectation est proposée (par un humain ou par l'agent IA) puis validée par un clic humain ; seule une affectation validée occupe le planning.
- **RG10** — Un intérimaire n'a pas deux affectations validées qui se chevauchent ; une mission n'accepte pas plus d'intérimaires validés que de postes.
- **RG11** — Une mission terminée ou annulée ne change plus de statut ; l'annulation libère tous ses créneaux.
- **RG12** — Supprimer un intérimaire est logique : identité, contact, RIB, numéro de sécu et pièces sont effacés ou anonymisés ; le planning reste, sans identité.
- **RG13** — Une personne (candidat ou intérimaire) sans contact depuis 2 ans est prévenue puis supprimée au moins 30 jours après la prévenance ; un nouveau contact annule la prévenance. Un intérimaire en mission en cours n'est jamais supprimé.
- **RG14** — La suppression par échéance est une anonymisation : l'historique des envois et du planning est conservé sans identité.
- **RG15** — Un message est préparé puis validé d'un clic avant envoi ; sans fournisseur configuré, la validation échoue avec une raison explicite et le message peut être renvoyé.
- **RG16** — Un intérimaire sans consentement de contact ne reçoit aucun message, sauf la prévenance de suppression (obligation légale).
- **RG17** — La validation d'une affectation crée ses trois formalités (DPAE, contrat de mission, contrat de mise à disposition) avec leur échéance ; une formalité est validée par un humain avant d'être marquée transmise.
- **RG18** — Annuler une affectation ou une mission annule ses formalités non transmises.

## Diagramme

```mermaid
erDiagram
    CANDIDAT ||--o{ CANDIDAT_COMPETENCE : "maîtrise"
    COMPETENCE ||--o{ CANDIDAT_COMPETENCE : ""
    PERIMETRE_RECHERCHE ||--o{ PERIMETRE_COMPETENCE : "exige"
    COMPETENCE ||--o{ PERIMETRE_COMPETENCE : ""
    CANDIDAT ||--o{ MATCHING : "est évalué"
    PERIMETRE_RECHERCHE ||--o{ MATCHING : "est évalué"
    MATCHING ||--|{ MATCHING_CRITERE : "détaille"
    CANDIDAT ||--o{ INTERDICTION : "est interdit"
    ENTREPRISE_UTILISATRICE ||--o{ INTERDICTION : "chez"
    CANDIDAT ||--o{ ENVOI_PROFIL : "est proposé"
    ENTREPRISE_UTILISATRICE ||--o{ ENVOI_PROFIL : "reçoit"
    PERIMETRE_RECHERCHE |o--o{ ENVOI_PROFIL : "est à l'origine"
    ENVOI_PROFIL ||--o{ MESSAGE : "accompagne"
    CANDIDAT |o--o| INTERIMAIRE : "devient"
    INTERIMAIRE ||--o{ DOCUMENT_INTERIMAIRE : "fournit"
    ENTREPRISE_UTILISATRICE ||--o{ MISSION : "commande"
    PERIMETRE_RECHERCHE |o--o{ MISSION : "est à l'origine"
    MISSION ||--o{ AFFECTATION : "planifie"
    AFFECTATION ||--o{ OBLIGATION : "impose"
    INTERIMAIRE ||--o{ AFFECTATION : "occupe"

    CANDIDAT {
        int id_candidat PK
        string prenom
        string nom
        string email UK
        string telephone
        string localisation
        string statut_disponibilite
        int experience_annees
        string metier
        string titre_poste
        string code_rome
        bool consentement_envoi
        datetime date_consentement
        datetime supprime_le
    }
    COMPETENCE {
        int id_competence PK
        string nom UK
        text description
    }
    PERIMETRE_RECHERCHE {
        int id_perimetre PK
        string metier
        string code_rome
        string localisation
        int rayon_km
        int experience_min
        int experience_max
        text description
    }
    PERIMETRE_COMPETENCE {
        int id_perimetre PK, FK
        int id_competence PK, FK
        bool obligatoire
    }
    CANDIDAT_COMPETENCE {
        int id_candidat PK, FK
        int id_competence PK, FK
    }
    MATCHING {
        int id_matching PK
        int id_candidat FK
        int id_perimetre FK
        float score
        datetime date_matching
    }
    MATCHING_CRITERE {
        int id_critere PK
        int id_matching FK
        string nom_critere
        int poids
        float score_obtenu
        text commentaire
    }
    ENTREPRISE_UTILISATRICE {
        int id_entreprise PK
        string nom
        string secteur
        string localisation
        string adresse
        string email_contact
        bool accepte_profils
        text motif_refus
    }
    INTERDICTION {
        int id_interdiction PK
        int id_candidat FK
        int id_entreprise FK
        text raison
        datetime date_creation
    }
    ENVOI_PROFIL {
        int id_envoi PK
        int id_candidat FK
        int id_entreprise FK
        int id_perimetre FK
        string canal
        string statut
        float score
        datetime date_envoi
        text log_rgpd
    }
    MESSAGE {
        int id_message PK
        int id_envoi FK
        string template_id
        string canal
        text contenu
        string statut
        datetime date_envoi
    }
```
