# MLD — Modèle logique de données

Dérivé du [MCD](MCD.md). Notation : **clé primaire** en gras, #clé étrangère, `UQ` unicité, `CK` contrainte de validité.
Le script SQL PostgreSQL complet est dans [schema.sql](schema.sql) ; en production, le schéma est appliqué par les migrations Alembic (`apps/api/migrations`).

## Tables

**candidat** (**id_candidat**, prenom, nom, email `UQ`, telephone, localisation, statut_disponibilite, experience_annees, metier, titre_poste, code_rome, consentement_envoi, date_consentement, cree_le, supprime_le)

**competence** (**id_competence**, nom `UQ`, description)

**candidat_competence** (**#id_candidat**, **#id_competence**)
- id_candidat → candidat (suppression en cascade)
- id_competence → competence (suppression en cascade)

**perimetre_recherche** (**id_perimetre**, metier, code_rome, localisation, rayon_km, experience_min, experience_max, description, cree_le)

**perimetre_competence** (**#id_perimetre**, **#id_competence**, obligatoire)
- id_perimetre → perimetre_recherche (cascade)
- id_competence → competence (cascade)

**matching** (**id_matching**, #id_candidat, #id_perimetre, score, date_matching)
- `UQ` (id_candidat, id_perimetre)
- `CK` 0 ≤ score ≤ 100
- id_candidat → candidat (cascade) ; id_perimetre → perimetre_recherche (cascade)

**matching_critere** (**id_critere**, #id_matching, nom_critere, poids, score_obtenu, commentaire)
- `UQ` (id_matching, nom_critere)
- id_matching → matching (cascade)

**entreprise_utilisatrice** (**id_entreprise**, nom, secteur, localisation, adresse, email_contact, accepte_profils, motif_refus, cree_le)

**interdiction** (**id_interdiction**, #id_candidat, #id_entreprise, raison, date_creation)
- `UQ` (id_candidat, id_entreprise)
- id_candidat → candidat (cascade) ; id_entreprise → entreprise_utilisatrice (cascade)

**envoi_profil** (**id_envoi**, #id_candidat, #id_entreprise, #id_perimetre, canal, statut, score, date_envoi, log_rgpd)
- `UQ` (id_candidat, id_entreprise, id_perimetre)
- `CK` canal ∈ {email, sms, whatsapp} ; statut ∈ {en_attente, envoye, lu, accepte, rejete}
- id_perimetre → perimetre_recherche (mis à NULL si le périmètre est supprimé : l'historique reste)
- pas de cascade sur candidat et entreprise : un envoi est une trace légale

**message** (**id_message**, #id_envoi, template_id, canal, contenu, statut, date_envoi)
- `CK` canal ∈ {email, sms, whatsapp}
- id_envoi → envoi_profil (cascade) ; template_id NULL = texte libre

## Index

| Index | Colonnes | Usage |
|---|---|---|
| ix_matching_perimetre_score | matching(id_perimetre, score) | tri des meilleurs candidats d'un périmètre |
| ix_envoi_candidat_entreprise | envoi_profil(id_candidat, id_entreprise) | détection des doublons |
| ix_candidat_localisation_exp | candidat(localisation, experience_annees) | recherche de candidats |

Les clés primaires et contraintes `UQ` créent leurs propres index.

## Passage MCD → MLD

| Règle | Application |
|---|---|
| Entité → table | chaque entité devient une table, son identifiant devient la clé primaire |
| Association (0,N)–(0,N) → table de jointure | MAÎTRISE → `candidat_competence` ; EXIGE → `perimetre_competence` (porte `obligatoire`) |
| Association (1,1)–(0,N) → clé étrangère côté (1,1) | matching, matching_critere, interdiction, envoi_profil, message |
| Cardinalité (0,1) → clé étrangère nullable | `envoi_profil.id_perimetre` |

## Écarts connus avec le cahier des charges

- Le chiffrement des champs sensibles (email, téléphone) n'est pas implémenté : à traiter au niveau de la base (chiffrement du volume) ou par colonne avant la mise en production avec de vraies données.
- Le journal d'audit RGPD est un champ texte (`envoi_profil.log_rgpd`), pas une table d'audit dédiée.
