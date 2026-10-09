# Référence de l'API — Work 2000

Documente les routes **telles qu'implémentées** dans [apps/api/app/routers/](../apps/api/app/routers/). En développement, la documentation interactive est servie sur `/docs` (désactivée en production).

## Conventions

| Sujet | Règle |
|---|---|
| Format | JSON, UTF-8 |
| Authentification | `Authorization: Bearer <WORK2000_API_KEY>` sur toutes les routes sauf `/health`. Sans clé configurée (développement), l'API est ouverte ; en production le démarrage échoue sans clé. OAuth2/JWT et rôles : à faire |
| Pagination | `skip` (≥ 0, défaut 0) et `limit` (voir tableaux) |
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
| 500 | Erreur interne (recalcul des scores) |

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
| GET | `/candidats/?skip&limit` | Liste des candidats non supprimés (`limit` 1–100, défaut 20) | 200 | 401 |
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
| GET | `/entreprises-utilisatrices/?skip&limit` | Liste (`limit` 1–100, défaut 20) | 200 | 401 |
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

> **Limite connue.** Aucun fournisseur d'envoi n'est branché ([services/messagerie.py](../apps/api/app/services/messagerie.py)) : le message est enregistré avec le statut `en_attente` mais rien ne part. Les routes de messagerie (lecture des messages, modèles, paramètres) n'existent pas encore.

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
