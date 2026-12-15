# Référence de l'API — Work 2000

Documente les routes **telles qu'implémentées** dans [apps/api/app/routers/](../apps/api/app/routers/). En développement, la documentation interactive est servie sur `/docs` (désactivée en production).

## Conventions

| Sujet | Règle |
|---|---|
| Format | JSON, UTF-8 |
| Authentification | `Authorization: Bearer <jeton>` (voir « Comptes ») ou clé de service ; toutes les routes sauf `/health`, `/auth/connexion` et le mot de passe oublié |
| Pagination | `skip` (≥ 0, défaut 0) et `limit` (voir tableaux) |
| Recherche texte | `recherche` (100 caractères au plus) sur les listes candidats, intérimaires, entreprises et missions : chaque mot doit se retrouver, sans tenir compte de la casse, dans au moins un des champs cités ; les jokers `%` et `_` sont cherchés tels quels. Sur SQLite, la casse n'est ignorée que sans accent |
| Erreurs | `{"detail": "message en français"}` |
| Suppression | `204` sans corps |

### Codes d'erreur

| Code | Sens |
|---|---|
| 401 | Clé API invalide ou absente |
| 403 | Candidat sans consentement d'envoi |
| 404 | Ressource inexistante (ou candidat supprimé) |
| 409 | Conflit : doublon ou envoi bloqué (interdiction, refus d'entreprise, profil déjà envoyé) |
| 422 | Données invalides, ou score inférieur au seuil d'envoi |
| 500 | Erreur interne (recalcul des scores) ou donnée chiffrée illisible (clé de chiffrement changée) |
| 503 | Clé de chiffrement non configurée : RIB et numéro de sécu inaccessibles |

## Comptes — `/auth`, `/utilisateurs`

Trois façons d'accéder à l'API : un **jeton de connexion** (`POST /auth/connexion`), la **clé de service** `WORK2000_API_KEY` (automatismes, droits de recruteur) ou, **en développement seulement et tant qu'aucun compte n'existe**, aucun en-tête (accès ouvert). Rôles : `admin` (tout, comptes, suppression définitive), `recruteur` (lecture et écriture), `lecteur` (lecture seule : `403` sur toute écriture).

| Méthode | Route | Description | Accès | Succès | Erreurs |
|---|---|---|---|---|---|
| POST | `/auth/connexion` | `{"email", "mot_de_passe"}` → `{"jeton", "nom", "email", "role"}` | public | 200 | 401, 429 (trop d'échecs) |
| POST | `/auth/mot-de-passe-oublie` | `{"email"}` : envoie par mail un lien de réinitialisation (valable 1 h, un seul usage) ; **même réponse que le compte existe ou non** ; 3 demandes par heure et par mail au plus | public | 202 | — |
| POST | `/auth/reinitialiser` | `{"jeton", "mot_de_passe"}` : choisit un nouveau mot de passe avec le jeton du lien ; libère un compte bloqué par des échecs | public | 204 | 400 (lien invalide ou expiré), 422 (mot de passe trop faible, le lien reste utilisable) |
| GET | `/auth/moi` | Compte courant : `email`, `nom`, `role`, `via` (`jeton`, `cle_service`, `acces_ouvert`) | connecté | 200 | 401 |
| POST | `/auth/mot-de-passe` | `{"ancien", "nouveau"}` : change son propre mot de passe | compte | 204 | 400, 403, 422 |
| GET | `/utilisateurs/` | Liste des comptes (sans mot de passe) | admin | 200 | 401, 403 |
| POST | `/utilisateurs/` | `{"email", "nom", "mot_de_passe", "role"}` (10 caractères minimum) | admin | 201 | 409, 422 |
| PATCH | `/utilisateurs/{id}` | `nom`, `role`, `actif`, `mot_de_passe` ; un compte ne peut pas se désactiver ni se rétrograder lui-même | admin | 200 | 404, 409, 422 |

Le jeton se transmet par `Authorization: Bearer <jeton>`. Premier administrateur : `python -m app.services.comptes creer-admin --email ... --nom "..."`.

## Système

| Méthode | Route | Description | Réponse |
|---|---|---|---|
| GET | `/health` | Vérifie l'API et la connexion à la base. Sans authentification | `200 {"status":"ok"}` |

## Périmètres — `/perimetres`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/perimetres/?skip&limit` | Liste (`limit` 1–100, défaut 10) | 200 | 401 |
| POST | `/perimetres/` | Crée un périmètre | 201 | 401, 422 |
| GET | `/perimetres/{id}` | Détail avec compétences | 200 | 404 |
| PATCH | `/perimetres/{id}` | Modifie les champs fournis | 200 | 404, 422 |
| DELETE | `/perimetres/{id}` | Supprime (les envois gardent leur trace, périmètre mis à NULL) | 204 | 404 |
| POST | `/perimetres/{id}/competences` | Lie une compétence | 201 | 404, 409 |
| DELETE | `/perimetres/{id}/competences/{id_competence}` | Retire le lien | 204 | 404 |
| GET | `/perimetres/{id}/candidats-match?seuil=60&limite=20` | Candidats classés avec détail des critères (`seuil` 0–100, `limite` 1–100) | 200 | 404 |
| POST | `/perimetres/{id}/actualiser-scores` | Recalcule et enregistre tous les scores | 202 | 404, 500 |

**Corps de création** : `localisation` (obligatoire), `metier`, `code_rome`, `rayon_km`, `experience_min`, `experience_max`, `description`.

**Lier une compétence** : `{"id_competence": 3, "obligatoire": true}`.

**Réponse de `candidats-match`** (un élément) :

```json
{
  "id_candidat": 42,
  "prenom": "Jean",
  "nom": "Dupont",
  "titre_poste": "Boucher",
  "localisation": "Pau",
  "statut_disponibilite": "immédiat",
  "score": 85.5,
  "criteres": {
    "Localisation":  {"poids": 20, "obtenu": 100, "commentaire": "Distance: Pau vs Pau"},
    "Disponibilité": {"poids": 25, "obtenu": 100, "commentaire": "Statut: immédiat"},
    "Expérience":    {"poids": 20, "obtenu": 100, "commentaire": "Expérience: 5 ans (min: 2)"},
    "Compétences":   {"poids": 20, "obtenu": 100, "commentaire": "Compétences obligatoires présentes"},
    "Métier":        {"poids": 15, "obtenu": 70,  "commentaire": "Métier: Boucher (ROME: D1104)"}
  }
}
```

**Réponse de `actualiser-scores`** : `{"nombre_matchings": 12, "perimetre_id": 1, "message": "Scores recalculés pour 12 candidats"}`.

## Candidats — `/candidats`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/candidats/?recherche&skip&limit` | Liste des candidats non supprimés (`limit` 1–100, défaut 20) ; recherche sur prénom, nom, email, métier, ville | 200 | 401 |
| POST | `/candidats/` | Crée un candidat | 201 | 409 (email déjà pris), 422 |
| GET | `/candidats/{id}` | Fiche avec ids des compétences | 200 | 404 |
| PATCH | `/candidats/{id}` | Modifie les champs fournis ; passer le consentement à vrai horodate la date | 200 | 404 |
| DELETE | `/candidats/{id}` | **Suppression logique** : anonymise nom, email, téléphone | 204 | 404 |
| POST | `/candidats/{id}/competences/{id_competence}` | Ajoute une compétence | 201 | 404, 409 |
| DELETE | `/candidats/{id}/competences/{id_competence}` | Retire une compétence | 204 | 404 |
| GET | `/candidats/{id}/interdictions` | Liste les interdictions | 200 | 404 |
| POST | `/candidats/{id}/interdictions` | `{"id_entreprise": 5, "raison": "..."}` | 201 | 404, 409 |
| DELETE | `/candidats/{id}/interdictions/{id_interdiction}` | Lève l'interdiction | 204 | 404 |

**Corps de création** : `prenom`, `nom`, `email`, `localisation` (obligatoires) ; `telephone`, `statut_disponibilite` (défaut `indisponible`), `experience_annees`, `metier`, `titre_poste`, `code_rome`, `consentement_envoi` (défaut `false`).

## Compétences — `/competences`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/competences/?skip&limit` | Liste triée par nom (`limit` 1–200, défaut 50) | 200 | 401 |
| POST | `/competences/` | `{"nom": "...", "description": "..."}` | 201 | 409 (nom déjà pris) |

Pas de modification ni de suppression de compétence à ce jour.

## Entreprises utilisatrices — `/entreprises-utilisatrices`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/entreprises-utilisatrices/?recherche&skip&limit` | Liste (`limit` 1–100, défaut 20) ; recherche sur nom, secteur, ville, email | 200 | 401 |
| POST | `/entreprises-utilisatrices/` | Crée une entreprise | 201 | 422 |
| GET | `/entreprises-utilisatrices/{id}` | Détail | 200 | 404 |
| PATCH | `/entreprises-utilisatrices/{id}` | Modifie les champs fournis (y compris `accepte_profils`) | 200 | 404 |
| POST | `/entreprises-utilisatrices/{id}/refuser` | `{"motif": "..."}` : passe `accepte_profils` à faux | 200 | 404 |

**Corps de création** : `nom`, `email_contact` (obligatoires) ; `secteur`, `localisation`, `adresse`, `accepte_profils` (défaut `true`).

## Envois de profil — `/envois-profil`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| POST | `/envois-profil/` | Valide, crée l'envoi, enregistre le message | 201 | 403, 404, 409, 422 |
| GET | `/envois-profil/?skip&limit&statut` | Liste, plus récents d'abord (`limit` 1–100, défaut 20) | 200 | 401, 422 |
| GET | `/envois-profil/{id}` | Détail avec journal RGPD | 200 | 404 |
| PATCH | `/envois-profil/{id}` | `{"statut": "lu"}` ; ajoute une ligne au journal | 200 | 404, 422 |

**Création** : `{"id_candidat": 42, "id_entreprise": 5, "id_perimetre": 1, "canal": "email"}`. `canal` ∈ `email`, `sms`, `whatsapp` (défaut `email`).

**Ordre des contrôles** (le premier échec arrête) :

| # | Contrôle | Code | Message |
|---|---|---|---|
| 1 | Candidat, entreprise, périmètre existent | 404 | « … non trouvé(e) » |
| 2 | Le candidat a donné son consentement | 403 | « Le candidat n'a pas donné son consentement » |
| 3 | Aucun blocage | 409 | raisons séparées par « ; » : « Candidat interdit chez cette entreprise », « L'entreprise refuse les profils », « Profil déjà envoyé à cette entreprise » |
| 4 | Score ≥ seuil (`SEUIL_ENVOI`, 60 par défaut) | 422 | « Score insuffisant: 54.0 < seuil 60 » |

**Statuts** : `en_attente` (défaut en base), `envoye`, `lu`, `accepte`, `rejete`.

**Réponse** : en plus des identifiants, `candidat_nom` et `entreprise_nom` sont renvoyés pour l'affichage.

> **Messagerie.** L'envoi crée un message à valider adressé à l'entreprise (voir `/messages`) ; l'envoi passe à `envoye` quand ce message part.

## Intérimaires — `/interimaires`

RIB et numéro de sécurité sociale sont **chiffrés en base** et **jamais renvoyés en clair** : les réponses ne contiennent que `rib_masque` et `numero_secu_masque` (`**** 1234`). Sans `WORK2000_ENCRYPTION_KEY`, toute lecture ou écriture de ces champs répond `503`.

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/interimaires/?recherche&skip&limit` | Liste des intérimaires non supprimés (`limit` 1–100, défaut 20) ; recherche sur prénom, nom, email, ville | 200 | 401 |
| POST | `/interimaires/` | Crée un intérimaire | 201 | 404 (candidat), 409 (email ou candidat déjà lié), 422 (RIB ou numéro invalide), 503 |
| GET | `/interimaires/{id}` | Fiche (valeurs sensibles masquées) | 200 | 404 |
| PATCH | `/interimaires/{id}` | Modifie les champs fournis | 200 | 404, 422, 503 |
| DELETE | `/interimaires/{id}` | **Suppression logique** : anonymise identité, contact, RIB, numéro de sécu et efface les pièces ; refusée si une mission validée est en cours ou à venir | 204 | 404, 409 |
| GET | `/interimaires/{id}/documents` | Pièces reçues | 200 | 404 |
| POST | `/interimaires/{id}/documents` | Enregistre une pièce reçue (métadonnées, pas le fichier) | 201 | 404, 422 |
| DELETE | `/interimaires/{id}/documents/{id_document}` | Retire une pièce | 204 | 404 |
| GET | `/interimaires/{id}/dossier` | Données et pièces manquantes ou expirées (alerte « pièce manquante ») | 200 | 404 |
| GET | `/interimaires/{id}/planning?du&au` | Créneaux proposés ou validés, du plus proche au plus lointain | 200 | 404 |
| GET | `/interimaires/{id}/indisponibilites` | Indisponibilités, de la plus proche à la plus lointaine | 200 | 404 |
| POST | `/interimaires/{id}/indisponibilites` | `{debut, fin, motif?}` : déclare une période d'indisponibilité (n'annule pas une affectation validée) | 201 | 404, 422 |
| DELETE | `/interimaires/{id}/indisponibilites/{id_indisponibilite}` | Supprime l'indisponibilité | 204 | 404 |

**Corps de création** : `prenom`, `nom`, `email` (obligatoires) ; `telephone`, `localisation`, `canal_prefere` (`email`, `sms`, `whatsapp`), `consentement_contact` (défaut `false`), `permis_conduire`, `rib` (IBAN contrôlé), `numero_secu` (15 caractères, clé contrôlée), `id_candidat`.

**Pièces** : `type_document` ∈ `piece_identite`, `justificatif_rib`, `attestation_secu`, `permis_conduire` ; `date_expiration` facultative. Le permis n'est exigé que si `permis_conduire` est renseigné.

## Missions et planning — `/missions`, `/affectations`

Une affectation est **proposée** (par un humain ou par l'agent IA, champ `origine`) puis **validée par un clic humain**. Seule une affectation validée occupe le planning.

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/missions/?statut&recherche&skip&limit` | Liste, par date de début ; recherche sur métier, ville, nom de l'entreprise | 200 | 422 |
| POST | `/missions/` | Crée une mission (`origine` et `precisions` sont renvoyés ; `origine` vaut `entreprise` pour un besoin venu du portail ; `id_entreprise`, `metier`, `localisation`, `date_debut`, `date_fin` obligatoires ; `nombre_postes` défaut 1, `id_perimetre`) | 201 | 404, 422 |
| GET | `/missions/{id}` | Détail | 200 | 404 |
| PATCH | `/missions/{id}` | Modifie ; `statut` suit `ajoutee` → `en_cours` → `finie`, ou `annulee` | 200 | 404, 409 (transition), 422 |
| GET | `/missions/{id}/interimaires-disponibles` | Intérimaires proposables : sans créneau validé qui chevauche la mission et pas déjà proposés ou validés dessus | 200 | 404 |
| POST | `/missions/{id}/propositions-automatiques` | **L'agent propose** des intérimaires pour les postes à pourvoir (`{"nombre": 2}` facultatif) ; propositions `origine=agent` avec leur `motif`, jamais validées | 201 | 404 |
| POST | `/missions/{id}/annonce` | **L'agent prépare l'annonce** de la mission (`{"nombre": 20}` facultatif) : un message par personne proposable, à valider dans Messages ; personne n'est annoncé deux fois | 201 | 404 |
| GET | `/missions/{id}/affectations` | Créneaux de la mission | 200 | 404 |
| POST | `/missions/{id}/affectations` | Propose un intérimaire (`id_interimaire`, `debut` et `fin` facultatifs = toute la mission, `origine`, `pause_minutes` 0–480 plus courte que le créneau, `note` 500 caractères) | 201 | 404, 409, 422 |
| GET | `/affectations/?statut&skip&limit` | Affectations de toutes les missions, par exemple `statut=propose` pour la file « À valider » (`limit` 1–100, défaut 50) | 200 | 422 |
| GET | `/affectations/{id}` | Détail avec alertes de dossier | 200 | 404 |
| POST | `/affectations/{id}/valider` | **Clic de validation** : occupe le planning, met à jour la date de dernier contact | 200 | 404, 409 |
| POST | `/affectations/valider-lot` | `{"ids": [1, 2]}` (200 au plus) : valide plusieurs propositions d'un clic avec la même règle que la validation seule ; chacune est jugée seule, les refusées reviennent avec leur raison (`{"validees": [...], "refusees": [{"id_affectation", "raison"}]}`) | 200 | 422 |
| POST | `/affectations/{id}/signaler-absence` | `{"motif": "...", "remplacer": true}` : libère le créneau, annule les formalités non transmises et fait **proposer** un remplaçant par l'agent (à valider). Renvoie `absente` et `remplacement` | 200 | 404, 409 |
| POST | `/affectations/{id}/annuler` | Libère le créneau | 200 | 404, 409 |

**Règles de validation** (409) : affectation déjà traitée, mission finie ou annulée, intérimaire déjà pris sur un créneau qui chevauche, tous les postes pourvus. Les **alertes de dossier** (consentement de contact absent, donnée ou pièce manquante ou expirée) sont renvoyées dans `alertes` sans bloquer.

**Annulation d'une mission** : tous ses créneaux passent à `annule`.

**Réponses** : une mission renvoie `entreprise_nom` et `entreprise_secteur` ; une affectation renvoie `interimaire_nom`, `mission_metier`, `mission_debut`, `mission_fin`, `entreprise_nom` et ses `alertes` (phrases lisibles, par exemple « Pièce manquante : pièce d'identité »), pour l'affichage.

## Calendrier — `/planning`

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/planning/?du&au&id_interimaire` | **Calendrier** : créneaux (proposés ou validés, hors annulés, avec `id_entreprise` et `secteur` : la couleur est celle du secteur, pas de la société) et indisponibilités des intérimaires actifs qui chevauchent [du, au[ ; 93 jours au plus ; `id_interimaire` limite à une personne | 200 | 401, 422 |

**Modification d'une mission** (`PATCH /missions/{id}`) : les dates et le nombre de postes sont contrôlés contre le
planning. La modification est refusée **en entier** (409, avec la liste de ce qui bloque) si un créneau partiel
sortirait des nouvelles dates, si une personne validée se retrouverait sur un créneau déjà pris, ou si le nombre de
postes descendait sous le nombre de personnes validées. Les créneaux qui couvraient toute la mission la suivent, et les
échéances de DPAE et de contrats non transmis sont recalculées. Une mission terminée ou annulée ne se modifie plus.

## Canal habituel

`canal_prefere` (`email`, `sms`, `whatsapp`, facultatif) existe sur les candidats, les entreprises et les intérimaires. C'est le canal proposé par défaut ; il reste modifiable à chaque envoi.

## Espace personnel — `/moi` et `/invitations`

Les intérimaires et les candidats ont leur **propre compte** (rôles `interimaire` et `candidat`) et un espace où ils font eux-mêmes ce qui les concerne. **Cloisonnement strict** : un compte du personnel est refusé (403) sur toutes les routes de l'agence ; les routes `/moi` refusent l'agence, et ne servent que les données de la personne connectée (l'identifiant vient du compte, jamais de l'adresse).

**Invitation (agence)** — la personne reçoit un lien de 7 jours pour choisir son mot de passe (`POST /auth/reinitialiser`) :

| Méthode | Route | Rôle | Codes |
|---|---|---|---|
| GET | `/invitations/{interimaires\|candidats}/{id}` | État de l'espace : `existe`, `actif`, `derniere_connexion`, `email` | 200, 404 |
| POST | `/invitations/{interimaires\|candidats}/{id}` | Crée le compte si besoin et renvoie `lien`, `mail_envoye`, `raison_mail` (le mail part si le consentement et un fournisseur le permettent ; sinon l'agent transmet le lien) | 201, 404, 409 (email déjà pris par un compte de l'agence) |
| PATCH | `/invitations/{interimaires\|candidats}/{id}` | `{"actif": false}` coupe l'accès, `true` le rétablit | 200, 404 |

**Espace de la personne** (compte du personnel) :

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET | `/moi` | Mon profil (RIB et numéro de sécu masqués) et `a_completer` : ce qui manque à mon dossier | 200, 401, 403 |
| PATCH | `/moi/profil` | Coordonnées, consentement, canal ; intérimaires : `rib`, `numero_secu`, `permis_conduire` ; candidats : `statut_disponibilite` | 200, 422 |
| GET | `/moi/planning?du&au` | **Mes** créneaux (proposés ou validés) et absences sur la période (93 jours au plus) — intérimaires | 200, 422 |
| POST | `/moi/creneaux/{id}/reponse` | `{"reponse": "accepte" \| "refuse", "motif"?}` : « je suis là » ou « je ne peux pas ». C'est un avis : l'agence valide ; un refus sur un créneau validé n'annule rien, il la prévient | 200, 404, 409, 422 |
| GET | `/moi/absences` | Mes absences en cours ou à venir | 200 |
| POST | `/moi/absences` | Déclare une absence (366 jours au plus) ; renvoie aussi `creneaux_concernes` (missions validées sur la période, non annulées) | 201, 422 |
| DELETE | `/moi/absences/{id}` | Retire une absence que j'ai déclarée (pas celles de l'agence) | 204, 404, 409 |
| GET | `/moi/documents` | `requis` (pièces demandées et leur état : `manquant`, `a_verifier`, `verifie`, `refuse`, `expire`) et `documents` déposés | 200 |
| POST | `/moi/documents` | Dépose une pièce : `{type_document, nom_fichier, contenu (base64), date_expiration?}`. PDF, JPEG ou PNG reconnus à leur contenu, 3 Mo, 20 pièces au plus ; conservée **chiffrée** et « à vérifier » | 201, 409, 422 |
| GET | `/moi/documents/{id}/fichier` | Retélécharge ma pièce (téléchargement seulement) | 200, 404 |
| DELETE | `/moi/documents/{id}` | Retire une pièce pas encore validée | 204, 404, 409 |
| POST | `/moi/desinscription` | Je quitte l'agence : identité, coordonnées, RIB, sécu, pièces, absences et messages effacés, compte fermé ; refusé si une mission validée est en cours ou à venir | 204, 409 |

**Côté agence**, pour ce que la personne dépose : `GET /interimaires/{id}/documents/{doc}/fichier` (téléchargement), `PATCH /interimaires/{id}/documents/{doc}/verification` (`{"verification": "verifie" | "refuse", "commentaire"}` ; un refus s'explique), et `reponse_interimaire`, `reponse_le`, `reponse_motif` sur les affectations ; les absences du calendrier portent `origine` (`agence` ou `interimaire`).

## Relevés d'heures — `/releves`

Heures réellement faites sur un créneau validé : un relevé par affectation (`saisi` → `valide` ou `conteste`). Agence : administrateurs et recruteurs ; lecture seule pour les lecteurs.

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET | `/releves?statut&id_mission&id_interimaire&du&au&skip&limit` | Liste | 200 |
| GET | `/releves/manquants` | Créneaux terminés depuis plus de 24 h (30 jours) sans relevé | 200 |
| PUT | `/releves/affectation/{id}` | `{debut, fin, pause_minutes}` : saisit ou corrige pour la personne | 200, 404, 409 (déjà validé), 422 |
| POST | `/releves/{id}/valider` | Valide (rouvre un relevé contesté) | 200, 404 |
| POST | `/releves/{id}/contester` | `{motif}` | 200, 404, 409 |
| GET | `/releves/export.csv?du&au` | Heures **validées** de la période (`du` et `au` obligatoires) | 200, 422 |

La personne passe par `GET /moi/releves` (ses créneaux avec leur relevé) et `PUT /moi/releves/{id_affectation}`.

## Portail entreprise — `/portail`

Pas de compte : le **lien secret** donné par l'agence (jeton en `Authorization: Bearer`, empreinte stockée, 90 jours, révocable) n'ouvre que les données de son entreprise. Création et révocation côté agence : `GET/POST /entreprises-utilisatrices/{id}/acces` (`{libelle, envoyer}` ; la réponse de création contient `lien`, montré une seule fois) et `POST /entreprises-utilisatrices/{id}/acces/{id_acces}/revoquer`.

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET | `/portail/moi` | Entreprise et fin de validité du lien | 200, 401 |
| GET | `/portail/missions` | Ses missions, avec les intérimaires confirmés | 200 |
| POST | `/portail/besoins` | Exprime un besoin : crée une mission `origine=entreprise` (20 besoins ouverts au plus) ; l'agent propose des profils si `AGENT_PROPOSITION_AUTO` | 201, 409, 422 |
| POST | `/portail/besoins/{id}/annuler` | Annule un besoin non encore traité | 200, 404, 409 |
| GET | `/portail/releves?statut` | Heures à valider | 200 |
| POST | `/portail/releves/{id}/valider` | Valide | 200, 404 |
| POST | `/portail/releves/{id}/contester` | `{motif}` | 200, 404, 409 |

## Contrats signés — `/contrats`, `/moi/contrats`, coffre-fort

Le texte du contrat de mission vient d'un **modèle fixe** (`services/contrats.py`), jamais d'un modèle de langage, et seulement d'une formalité `contrat_mission` **validée par un humain**. La personne signe avec un **code à 6 chiffres envoyé par mail** (10 minutes, 5 essais, renvoi toutes les 60 s) : signature électronique **simple**, pas qualifiée (eIDAS). Texte, pas PDF.

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET | `/contrats?statut&skip&limit` | Liste | 200 |
| GET | `/contrats/{id}` | Détail avec texte et empreinte | 200, 404 |
| PUT | `/contrats/obligation/{id_obligation}` | `{motif_recours, salarie_remplace, qualification, remuneration_horaire}` : génère (ou remplace un contrat non signé) | 200, 404, 409, 422 |
| POST | `/contrats/{id}/annuler` | Annule un contrat non signé | 200, 404, 409 |
| GET | `/moi/contrats`, `/moi/contrats/{id}` | Contrats de la personne | 200, 404 |
| POST | `/moi/contrats/{id}/code` | Envoie le code par mail (409 si déjà signé ou renvoi trop rapproché, 503 si le mail ne part pas) | 204, 404, 409, 503 |
| POST | `/moi/contrats/{id}/signer` | `{code}` : signe | 200, 409, 422 |
| GET | `/moi/contrats/{id}/telecharger` | Texte du contrat | 200 |
| GET/POST | `/interimaires/{id}/coffre` | Liste ; dépose `{categorie, libelle, nom_fichier, contenu}` (base64, PDF, JPEG ou PNG, 3 Mo) | 200, 201, 422 |
| GET/DELETE | `/interimaires/{id}/coffre/{doc}[/fichier]` | Télécharge ; retire | 200, 204, 404 |
| GET | `/moi/coffre`, `/moi/coffre/{doc}/fichier` | Coffre-fort de la personne | 200, 404 |

## Demandes des personnes — `/acomptes`, `/messages-recus`, `/moi`

| Méthode | Route | Description | Codes |
|---|---|---|---|
| GET/POST | `/moi/acomptes` | Mes demandes ; demande `{montant_euros}` (entier, au plus `ACOMPTE_MAX_EUROS`, une seule en attente) | 200, 201, 409, 422 |
| GET/POST | `/moi/messages-agence` | Mes messages ; écrit `{contenu}` (1000 caractères, 10 en attente) | 200, 201, 409, 422 |
| GET | `/moi/planning.ics` | Mon planning à venir au format agenda | 200 |
| GET | `/acomptes?statut` | Agence : demandes d'acompte | 200 |
| POST | `/acomptes/{id}/accorder` · `/refuser` | Décision (`{motif}` obligatoire au refus) ; **aucun paiement** | 200, 404, 409 |
| GET | `/messages-recus?traites` | Agence : messages reçus | 200 |
| POST | `/messages-recus/{id}/traiter` | Marque comme traité | 200, 404 |

`GET /moi/planning` renvoie aussi, pour chaque créneau, `adresse` et `itineraire` (lien de carte).

## Messages — `/messages`

Un message est **préparé**, relu, puis **validé d'un clic** pour partir. Cycle : `a_valider` → `envoye`, `refuse` ou `echec` ; un message en échec peut être renvoyé. L'envoi réel passe par un fournisseur choisi par `MESSAGERIE_FOURNISSEUR` (`aucun` par défaut, `journal` = simulation, `smtp` = mails, `brevo` = mails, SMS et WhatsApp). Règles : [services/messagerie.py](../apps/api/app/services/messagerie.py).

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/messages/configuration` | Fournisseur actif et canaux qu'il sait envoyer (indique si valider enverra, simulera ou échouera) | 200 | 401 |
| GET | `/messages/modeles` | Modèles disponibles et variables à fournir (hors nom et prénom, remplis automatiquement) | 200 | 401 |
| GET | `/messages/?statut&skip&limit` | Liste, plus récents d'abord (`limit` 1–100, défaut 50) | 200 | 422 |
| POST | `/messages/` | Prépare un message par destinataire (200 au plus, sans doublon) ; **à partir de deux destinataires, ils forment un lot** : un texte partagé, `id_lot` renseigné et `lot_contenu` renvoyé. `id_mission` remplit le modèle avec la mission et y rattache le message ; `valider: true` les envoie aussitôt (chaque envoi est indépendant : un échec est enregistré avec sa raison) | 201 | 404, 422 |
| PATCH | `/messages/lots/{id_lot}` | Retouche le texte (`contenu`, avec `{prenom}` et `{nom}`), l'objet ou le canal d'un **envoi groupé** : tous les messages pas encore partis sont réécrits pour chaque destinataire ; ceux déjà envoyés ou refusés ne changent pas | 200 | 404 |
| POST | `/messages/refuser-lot` | `{ids}` : refuse plusieurs messages d'un coup | 200 | 422 |
| POST | `/messages/apercu` | Même corps que la préparation : renvoie le message du premier destinataire et la liste des **non joignables** (consentement absent). N'écrit rien | 200 | 404, 422 |
| GET | `/messages/suggestions?id_mission&nombre` | **L'agent suggère à qui annoncer la mission** : intérimaires proposables classés du mieux au moins adapté, avec leurs raisons en mots (aucun chiffre) ; à relire | 200 | 404 |
| GET | `/messages/{id}` | Détail | 200 | 404 |
| PATCH | `/messages/{id}` | Retouche `contenu`, `objet`, `canal` tant que le message n'est pas envoyé | 200 | 404, 409 |
| POST | `/messages/{id}/valider` | **Clic de validation** : envoie. Le résultat est enregistré, succès ou échec (avec sa raison) | 200 | 404, 409 |
| POST | `/messages/{id}/reponse?recue=true` | Marque la réponse du destinataire à un message **envoyé** (`recue=false` pour la retirer) ; saisie manuelle, sert à repérer qui relancer | 200 | 404, 409 |
| POST | `/messages/{id}/refuser` | Abandonne le message | 200 | 404, 409 |
| POST | `/messages/valider-lot` | `{"ids": [1, 2]}` : valide plusieurs messages ; un échec n'arrête pas les autres | 200 | 422 |

**Préparation** : `{"destinataires": [{"type": "interimaire", "id": 3}], "modele": "mission_validee", "variables": {...}, "canal": "sms"}` ou, en texte libre, `{"destinataires": [...], "contenu": "...", "objet": "..."}`. Destinataires : `candidat`, `interimaire` ou `entreprise`, un ou plusieurs (« tous » ou nommés). Sans `canal`, le canal habituel du destinataire est utilisé, sinon le mail.

**Règles d'envoi** : l'adresse est lue sur la fiche au moment de l'envoi ; un intérimaire sans consentement de contact ne reçoit rien (sauf la prévenance de suppression, obligation légale) ; un message lié à un envoi de profil fait passer l'envoi à `envoye` ; une prévenance envoyée enregistre la prévenance de suppression.

**Statuts** : `a_valider`, `envoye`, `echec`, `refuse`. **Profil proposé à une entreprise** : le message (`notification_entreprise`) est **anonyme** : référence `P-nnnnn` (sans lien avec l'identifiant du candidat), métier, expérience, disponibilité et compétences ; jamais de nom, prénom, email ni téléphone. À l'envoi, un contrôle refuse (statut `echec`, avec la raison) tout message lié à un envoi de profil qui contiendrait ces informations.

**Modèles** : `confirmation_candidat`, `notification_entreprise`, `aucun_candidat`, `mission_validee`, `annonce_mission`, `prevenance_suppression`.

## Échéances légales — `/obligations`

Quand une affectation est **validée**, trois formalités sont créées : la **DPAE**, le **contrat de mission** et le **contrat de mise à disposition**. L'application suit leur échéance et la validation humaine ; elle **ne transmet pas** les documents. Le **contrat de mission** peut être généré depuis la formalité validée (voir « Contrats signés » plus bas) ; la DPAE et le contrat de mise à disposition ne sont pas générés. Délais retenus (à faire confirmer par votre service juridique, jours fériés non pris en compte) : DPAE avant le début de la mission ; contrats sous 2 jours ouvrables après le début. Règles : [services/obligations.py](../apps/api/app/services/obligations.py).

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/obligations/?statut&skip&limit` | Formalités par échéance croissante (`limit` 1–200, défaut 100) | 200 | 422 |
| POST | `/obligations/{id}/valider` | **Clic de validation** ; le valideur et la date sont conservés. La DPAE exige le numéro de sécurité sociale de l'intérimaire | 200 | 404, 409 |
| POST | `/obligations/valider-lot` | `{"ids": [1, 2]}` (200 au plus) : valide plusieurs formalités d'un clic ; chacune est jugée seule, les refusées reviennent avec leur raison (`{"validees": [...], "refusees": [{"id_obligation", "raison"}]}`) | 200 | 422 |
| POST | `/obligations/{id}/transmettre` | `{"reference": "..."}` : enregistre que le document est parti (la formalité doit être validée) | 200 | 404, 409 |

**Statuts** : `a_faire`, `valide`, `transmis`, `annule`. **Délai** (calculé) : `traite`, `en_retard`, `bientot` (sous 2 jours), `dans_les_delais`. `derniere_minute` est vrai quand la formalité est créée moins de 48 h avant le début de la mission.

`ObligationOut` porte aussi `contrat_statut` (`a_signer`, `signe`, `annule`, ou `null`) et `id_contrat`.

**Annulation** : annuler une affectation ou une mission annule ses formalités non transmises ; une formalité déjà transmise reste et est à défaire à la main.

## Conservation des données — `/rgpd`

Règle : une personne sans contact depuis `RGPD_RETENTION_JOURS` (730) est supprimée, après une prévenance envoyée au moins `RGPD_PREAVIS_JOURS` (30) avant. Concerne les candidats et les intérimaires ; les intérimaires en relation en cours (affectation validée non terminée) ne sont jamais proposés. Définition du « dernier contact » et limites : [services/rgpd.py](../apps/api/app/services/rgpd.py).

| Méthode | Route | Description | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/rgpd/echeances` | Personnes à prévenir et personnes dont la suppression est possible | 200 | 401 |
| POST | `/rgpd/prevenances/preparer` | `{"type": "candidat", "id": 12}` : prépare le message de prévenance, à valider dans Messages ; l'envoi enregistre la prévenance | 201 | 404, 409 |
| POST | `/rgpd/prevenances` | `{"type": "candidat", "id": 12}` : enregistre que la personne a été prévenue ; démarre le préavis | 200 | 404, 409 (pas à prévenir) |
| POST | `/rgpd/purge?simuler=true` | Anonymise les personnes dont la prévenance est échue. **Simulation par défaut** : `simuler=false` agit, de façon irréversible | 200 | 401 |

En ligne de commande, pour une tâche planifiée : `python -m app.services.rgpd` (simulation) ou `python -m app.services.rgpd --executer`.

## Outils MCP (assistant IA)

Le serveur [apps/mcp/server.py](../apps/mcp/server.py) expose au client IA : `lister_perimetres`, `obtenir_perimetre`, `creer_perimetre`, `modifier_perimetre`, `supprimer_perimetre`, `ajouter_competence`, `retirer_competence`, `candidats_match`, `actualiser_scores`. Il appelle l'API ci-dessus.

## Routes prévues (non implémentées)

| Route envisagée | Besoin | Story |
|---|---|---|
| `GET /envois-profil/{id}/messages` | Lire les messages d'un envoi | US-E6 |
| `POST /envois-profil/{id}/relance`, `/messagerie/confirmation-candidat` | Demande de disponibilité | US-E7 |
| `GET/PUT /parametres/messagerie`, `POST /parametres/messagerie/test` | Configuration des canaux | US-G4 |
| `GET /statistiques` | Tableau de bord | US-G3 |
| `POST /auth/token` | Connexion OAuth2/JWT | US-G1 |
| `PATCH /competences/{id}`, `DELETE /competences/{id}` | Gérer le référentiel | — |

## Apprentissage de l'agent — `/agent`

L'agent ajuste seul les poids de ses critères d'après les décisions humaines (voir `services/apprentissage.py`) : aucun
modèle externe, aucune clé d'API, aucun jeton.

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/agent/apprentissage` | agence | Poids actuels et de départ de chaque critère, décisions apprises par type |
| POST | `/agent/apprentissage/rejouer` | admin | L'agent apprend de tout l'historique existant (sans doublon) |
| POST | `/agent/apprentissage/reinitialiser` | admin | L'agent oublie tout et revient aux poids de départ |

Ce qui fait apprendre : valider une proposition, refuser une proposition (annuler avant validation), signaler une absence,
et la réponse « je suis là » ou « je ne peux pas » de l'intérimaire.
| GET | `/agent/vigilance` | agence | Veille de l'agent : constats (dossiers, contrats, RGPD, planning) du plus urgent au moins urgent, avec la proposition d'action, comptes par catégorie |
| POST | `/agent/vigilance/avis` | agence | `{"cle", "type", "avis": "utile" \| "inutile"}` : l'agent ajuste l'importance de ce type de constat ; « inutile » masque le constat 30 jours (204) |
| POST | `/agent/rappels` | agence | L'agent **prépare** (n'envoie jamais) les rappels : contrat à signer, heures à saisir ou à corriger (personne), heures à valider (entreprise). Messages `a_valider` → `{prepares, ids_messages, ignores}` ; `ignores` compte, par raison, ceux non relancés (sans consentement, sans coordonnées, déjà relancé, 3 rappels en 14 jours) |
| POST | `/agent/vigilance/recapitulatif` | admin | Envoie tout de suite aux administrateurs actifs, par mail, les points urgents de la veille → `{points, destinataires, envoye, raison}` (`raison` : rien d'urgent, aucun administrateur, envoi impossible) |
