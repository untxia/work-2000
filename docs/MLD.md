# MLD — Modèle logique de données

Dérivé du [MCD](MCD.md). Notation : **clé primaire** en gras, #clé étrangère, `UQ` unicité, `CK` contrainte de validité.
Le script SQL PostgreSQL complet est dans [schema.sql](schema.sql) ; en production, le schéma est appliqué par les migrations Alembic (`apps/api/migrations`).

## Tables

**candidat** (**id_candidat**, prenom, nom, email `UQ`, telephone, localisation, statut_disponibilite, experience_annees, metier, titre_poste, code_rome, consentement_envoi, date_consentement, canal_prefere, date_dernier_contact, prevenu_le, cree_le, supprime_le)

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

**entreprise_utilisatrice** (**id_entreprise**, nom, secteur, localisation, adresse, email_contact, accepte_profils, motif_refus, canal_prefere, cree_le)

**interdiction** (**id_interdiction**, #id_candidat, #id_entreprise, raison, date_creation)
- `UQ` (id_candidat, id_entreprise)
- id_candidat → candidat (cascade) ; id_entreprise → entreprise_utilisatrice (cascade)

**envoi_profil** (**id_envoi**, #id_candidat, #id_entreprise, #id_perimetre, canal, statut, score, date_envoi, log_rgpd)
- `UQ` (id_candidat, id_entreprise, id_perimetre)
- `CK` canal ∈ {email, sms, whatsapp} ; statut ∈ {en_attente, envoye, lu, accepte, rejete}
- id_perimetre → perimetre_recherche (mis à NULL si le périmètre est supprimé : l'historique reste)
- pas de cascade sur candidat et entreprise : un envoi est une trace légale

**message** (**id_message**, #id_envoi, #id_mission, #id_lot, destinataire_type, destinataire_id, template_id, canal, objet, contenu, statut, erreur, fournisseur, cree_le, envoye_le, reponse_le)
- `CK` canal ∈ {email, sms, whatsapp} ; statut ∈ {a_valider, envoye, echec, refuse} ; destinataire_type ∈ {candidat, interimaire, entreprise}
- id_envoi → envoi_profil (cascade), peut être NULL (prévenance, message libre) ; template_id NULL = texte libre
- destinataire_id désigne une ligne de candidat, interimaire ou entreprise_utilisatrice selon destinataire_type : pas de clé étrangère


**obligation_contrat** (**id_obligation**, #id_affectation, type_obligation, echeance, statut, valide_le, valide_par, transmis_le, reference, cree_le)
- `UQ` (id_affectation, type_obligation) ; `CK` type_obligation ∈ {dpae, contrat_mission, contrat_mise_a_disposition} ; statut ∈ {a_faire, valide, transmis, annule}
- id_affectation → affectation (cascade)

**interimaire** (**id_interimaire**, #id_candidat, prenom, nom, email `UQ`, telephone, localisation, canal_prefere, consentement_contact, date_consentement, permis_conduire, rib, numero_secu, date_dernier_contact, prevenu_le, cree_le, supprime_le)
- `UQ` id_candidat ; id_candidat → candidat (mis à NULL si le candidat disparaît)
- `CK` canal_prefere ∈ {email, sms, whatsapp} ou NULL
- rib et numero_secu : **chiffrés** par l'application, la base ne voit que des jetons

**document_interimaire** (**id_document**, #id_interimaire, type_document, date_reception, date_expiration, commentaire, verification, nom_fichier, type_mime, taille, contenu)
- `CK` type_document ∈ {piece_identite, justificatif_rib, attestation_secu, permis_conduire, visite_medicale, caces, habilitation_electrique}
- id_interimaire → interimaire (cascade)

**lot_message** (**id_lot**, objet, contenu, modele, #id_mission, cree_le)
- id_mission → mission (`SET NULL`)

**indisponibilite** (**id_indisponibilite**, #id_interimaire, debut, fin, motif, origine, cree_le)
- `CK` fin > debut
- id_interimaire → interimaire (cascade) ; index (id_interimaire, debut)

**agent_poids** (**critere**, poids, observations, mis_a_jour)

**agent_apprentissage** (**id_apprentissage**, #id_affectation, evenement, appris_le)
- `CK` evenement ∈ {validee, refusee, absence, reponse_acceptee, reponse_refusee} ; unique (id_affectation, evenement)
- id_affectation → affectation (cascade)

**agent_avis** (**id_avis**, cle, type_constat, avis, donne_le, jusqu_au)
- `CK` avis ∈ {utile, inutile} ; index (cle)

**mission** (**id_mission**, #id_entreprise, #id_perimetre, metier, localisation, date_debut, date_fin, nombre_postes, statut, origine, precisions, cree_le)
- `CK` date_fin ≥ date_debut ; nombre_postes ≥ 1 ; statut ∈ {ajoutee, en_cours, finie, annulee} ; origine ∈ {agence, entreprise}
- id_entreprise → entreprise_utilisatrice (pas de cascade) ; id_perimetre → perimetre_recherche (mis à NULL)

**affectation** (**id_affectation**, #id_mission, #id_interimaire, debut, fin, statut, origine, valide_le, motif, motif_absence, pause_minutes, note, reponse_interimaire, reponse_le, reponse_motif, cree_le)
- `UQ` (id_mission, id_interimaire, debut)
- `CK` fin > debut ; statut ∈ {propose, valide, annule} ; origine ∈ {manuel, agent}
- id_mission → mission (cascade) ; id_interimaire → interimaire (pas de cascade : le planning garde sa trace)
- Règle applicative : pas deux affectations `valide` qui se chevauchent pour un même intérimaire

**releve_heures** (**id_releve**, #id_affectation, debut, fin, pause_minutes, statut, saisi_par, saisi_le, valide_par, valide_le, motif_contestation)
- `UQ` id_affectation ; `CK` fin > debut ; pause_minutes ≥ 0 ; statut ∈ {saisi, valide, conteste} ; saisi_par ∈ {interimaire, agence} ; valide_par ∈ {entreprise, agence}
- id_affectation → affectation (cascade) ; index (statut)

**acces_entreprise** (**id_acces**, #id_entreprise, empreinte, libelle, cree_le, expire_le, revoque_le, dernier_acces)
- `UQ` empreinte ; id_entreprise → entreprise_utilisatrice (cascade)

**contrat** (**id_contrat**, #id_obligation, statut, contenu, empreinte, code_hash, code_envoye_le, code_expire_le, tentatives, signe_le, cree_le)
- `UQ` id_obligation ; `CK` statut ∈ {a_signer, signe, annule} ; id_obligation → obligation_contrat (cascade)

**document_coffre** (**id_document**, #id_interimaire, categorie, libelle, nom_fichier, type_mime, taille, contenu, depose_le, depose_par)
- `CK` categorie ∈ {bulletin_paie, autre} ; id_interimaire → interimaire (cascade)

**demande_acompte** (**id_demande**, #id_interimaire, montant_euros, statut, demande_le, traite_le, traite_par, motif_refus)
- `CK` montant_euros > 0 ; statut ∈ {en_attente, accordee, refusee} ; id_interimaire → interimaire (cascade) ; index (statut)

**message_agence** (**id_message**, #id_interimaire, contenu, envoye_le, traite_le, traite_par)
- id_interimaire → interimaire (cascade) ; index (traite_le)

## Index

| Index | Colonnes | Usage |
|---|---|---|
| ix_matching_perimetre_score | matching(id_perimetre, score) | tri des meilleurs candidats d'un périmètre |
| ix_envoi_candidat_entreprise | envoi_profil(id_candidat, id_entreprise) | détection des doublons |
| ix_candidat_localisation_exp | candidat(localisation, experience_annees) | recherche de candidats |
| ix_mission_statut_debut | mission(statut, date_debut) | liste des missions par statut |
| ix_affectation_interimaire_debut | affectation(id_interimaire, debut) | planning d'un intérimaire et détection des chevauchements |
| ix_releve_statut | releve_heures(statut) | relevés à valider |
| ix_acompte_statut | demande_acompte(statut) | acomptes en attente |
| ix_message_agence_traite | message_agence(traite_le) | messages à traiter |

Les clés primaires et contraintes `UQ` créent leurs propres index.

## Passage MCD → MLD

| Règle | Application |
|---|---|
| Entité → table | chaque entité devient une table, son identifiant devient la clé primaire |
| Association (0,N)–(0,N) → table de jointure | MAÎTRISE → `candidat_competence` ; EXIGE → `perimetre_competence` (porte `obligatoire`) |
| Association (1,1)–(0,N) → clé étrangère côté (1,1) | matching, matching_critere, interdiction, envoi_profil, message |
| Cardinalité (0,1) → clé étrangère nullable | `envoi_profil.id_perimetre` |

## Écarts connus avec le cahier des charges

- **Chiffrement.** RIB et numéro de sécu des intérimaires sont chiffrés par colonne (Fernet, clé `WORK2000_ENCRYPTION_KEY`). Email et téléphone des candidats et intérimaires ne le sont pas : à traiter (chiffrement du volume ou par colonne) avant la mise en production avec de vraies données. Pas de rotation de clé pour l'instant.
- Le journal d'audit RGPD est un champ texte (`envoi_profil.log_rgpd`), pas une table d'audit dédiée.
