<p align="center"><img src="brand/logo.png" alt="Work 2000, au coeur de l emploi" width="238"></p>

# Vyra — Talent Management & AI Matching 🚀

> **Vyra** est le nom du logiciel. **Work 2000** est son premier client : le logiciel est livré pour lui et affiche son nom à côté du sien. Une autre agence (RH, intérim, CDI, CDD) pourra l'utiliser sous la même marque, avec son propre nom (voir « Nom et marque » dans docs/ARCHITECTURE.md).

**Système de sourcing candidats intelligent avec IA intégrée pour l'intérim**

Version: 1.0 | Date: Octobre 2026 | Status: Phases 1 à 4 ✅ (voir l'état d'avancement)

---

## 📋 Vue d'ensemble

Vyra est une plateforme SaaS de gestion des talents conçue spécifiquement pour les agences d'intérim. Elle automatise et accélère le sourcing de candidats en utilisant :

- **IA de matching** : Scoring multi-critères pondéré (localisation, dispo, expérience, compétences, métier)
- **API CRUD complète** : Gestion des périmètres de recherche
- **Explainabilité** : Breakdown détaillé des scores (conforme AI Act)
- **Chaîne de matching** : De la création du périmètre à l'envoi de profils aux entreprises
- **Gestion de l'intérim au quotidien** (inspirée d'Armado) : relevés d'heures validés par l'entreprise ou l'agence, portail entreprise (lien secret, besoins, heures), contrats de mission signés en ligne par code reçu par mail, coffre-fort de documents, demandes d'acompte et messages à l'agence, planning avec itinéraire et export `.ics`
- **Agent de veille** : repère dossiers, contrats, RGPD, planning, heures et demandes en retard ; **prépare les rappels** (signature de contrat, heures à saisir ou à valider) que l'humain valide d'un clic
- **Tableau de bord** : ce qui attend l'agence aujourd'hui (propositions, messages, demandes, heures à valider, retards, échéances), blocs personnalisables

> Limites : signature électronique *simple* (pas eIDAS qualifiée), modèle de contrat à faire relire par un juriste, pas de rappel de signature côté entreprise (le contrat de mise à disposition n'est pas généré), envoi par Brevo testé avec de faux appels seulement. Détail dans `docs/ARCHITECTURE.md` (« Pièges connus »).

---

## ✅ Phases complétées

### Phase 1: Matching IA (CRITIQUE) ✅
**Fichier**: `matching_ia.py` (437 lignes)

**Fonctionnalités**:
- ✅ Classe `MatchingScore` — Scores et décomposition par critères
- ✅ 6 fonctions de scoring indépendantes
- ✅ `calcul_score_candidat()` — Orchestre tous les scores
- ✅ `lister_candidats_matching()` — Retourne top N candidats triés
- ✅ `actualiser_matchings()` — Persiste scores en DB avec critères
- ✅ `scorer_entreprise_pour_pai()` — Valide envoi profil (interdictions, refus, duplicatas)

**Algorithme de scoring (pondéré)**:
```
Score final = (20% Localisation + 25% Disponibilité + 20% Expérience + 20% Compétences + 15% Métier)

Plage: 0-100 points
```

**Blocages critiques**:
- Compétences obligatoires manquantes → Score 0 ✗
- Candidat interdit chez entreprise → Envoi bloqué ✗
- Entreprise refuse profils → Pas d'envoi ✗
- Profil déjà envoyé → Doublon détecté ✗

**Explainabilité (AI Act compliant)**:
Chaque candidat reçoit un breakdown détaillé :
```json
{
  "id_candidat": 42,
  "prenom": "Jean",
  "score": 85.5,
  "criteres": {
    "Localisation": {
      "poids": 20,
      "obtenu": 100,
      "commentaire": "Dans rayon: 15km ≤ 30km"
    },
    "Disponibilité": {
      "poids": 25,
      "obtenu": 100,
      "commentaire": "Libre immédiatement"
    },
    ...
  }
}
```

---

### Phase 2: CRUD Périmètres (IMPORTANT) ✅
**Fichier**: `perimetres.py` (341 lignes)

**8 Endpoints API**:

#### Périmètres (Gestion CRUD)
| Méthode | Path | Description | Status |
|---------|------|-------------|--------|
| `GET` | `/perimetres/` | Lister tous les périmètres | ✅ |
| `POST` | `/perimetres/` | Créer un nouveau périmètre | ✅ |
| `GET` | `/perimetres/{id}` | Détails d'un périmètre | ✅ |
| `PATCH` | `/perimetres/{id}` | Modifier un périmètre | ✅ |
| `DELETE` | `/perimetres/{id}` | Supprimer un périmètre | ✅ |

#### Compétences (Gestion des critères)
| Méthode | Path | Description | Status |
|---------|------|-------------|--------|
| `POST` | `/perimetres/{id}/competences` | Ajouter compétence (obligatoire/optionnelle) | ✅ |
| `DELETE` | `/perimetres/{id}/competences/{comp_id}` | Retirer compétence | ✅ |

#### Matching & Scoring
| Méthode | Path | Description | Status |
|---------|------|-------------|--------|
| `GET` | `/perimetres/{id}/candidats-match` | Lister candidats avec scores (seuil: 60, limite: 20) | ✅ |
| `POST` | `/perimetres/{id}/actualiser-scores` | Recalculer tous les scores (persiste en DB) | ✅ |

**Schemas Pydantic** (Validation stricte):
- `PerimetreCreateSchema` — Créer périmètre
- `PerimetreUpdateSchema` — Modifier périmètre
- `PerimetreResponseSchema` — Réponse avec compétences
- `PerimetreCompetenceSchema` — Compétence liée
- `CandidatMatchSchema` — Candidat + score + critères

**Gestion des erreurs**:
- `404` : Périmètre/Compétence non trouvé
- `409` : Conflit (compétence déjà liée)
- `500` : Erreur lors du recalcul

---

## 📁 Structure du projet

```
work-2000/
├── apps/
│   ├── api/                      API FastAPI
│   │   ├── app/
│   │   │   ├── main.py           application, sécurité, /health
│   │   │   ├── models.py         modèles SQLAlchemy (15 tables)
│   │   │   ├── matching_ia.py    scoring explicable et règles de blocage
│   │   │   ├── routers/          perimetres, candidats, competences, entreprises, envois, interimaires, missions
│   │   │   └── services/         dossier intérimaire, modèles de messages, messagerie
│   │   ├── migrations/           migrations Alembic
│   │   ├── tests/                tests pytest
│   │   └── Dockerfile
│   ├── web/                      interface (React + TypeScript + Vite)
│   └── mcp/                      serveur MCP (outils pour Claude)
├── brand/                        logo et design tokens CSS
├── docs/                         cahier des charges, MCD, MLD, schema.sql, charte graphique
├── docker-compose.yml            API + PostgreSQL
└── .github/workflows/ci.yml      lint, tests (API et web), migrations, build
```

---

## 🔧 Installation & Setup

### Développement local (SQLite)

```bash
cd apps/api
python -m venv .venv && source .venv/bin/activate     # Windows : .venv\Scripts\activate
pip install -r requirements-dev.txt

alembic upgrade head                                  # crée work2000.db
uvicorn app.main:app --reload                         # http://localhost:8000/docs
pytest                                                # tests
ruff check .                                          # lint
```

### Production (Docker + PostgreSQL)

```bash
cp .env.example .env        # puis renseigner POSTGRES_PASSWORD, WORK2000_JWT_SECRET et WORK2000_ENCRYPTION_KEY
docker compose up -d --build
curl http://127.0.0.1:8000/health
```

L'interface est servie sur `http://127.0.0.1:8080`. Guide complet (HTTPS, sauvegardes, tâches planifiées, mises à jour) : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

Les migrations s'appliquent au démarrage du conteneur. En `APP_ENV=production`, l'API refuse de démarrer sans `WORK2000_JWT_SECRET` ni `WORK2000_ENCRYPTION_KEY` (chiffrement du RIB et du numéro de sécu ; à sauvegarder à part de la base), et la documentation Swagger est désactivée. Toutes les routes (sauf `/health` et la connexion) exigent un compte (`Authorization: Bearer <jeton>`) ou la clé de service facultative `WORK2000_API_KEY`. Créez le premier administrateur : `docker compose exec api python -m app.services.comptes creer-admin --email vous@exemple.fr --nom "Votre Nom"`. La messagerie envoie des mails si `MESSAGERIE_FOURNISSEUR=smtp` (variables `SMTP_*`), ou des mails, SMS et WhatsApp avec `MESSAGERIE_FOURNISSEUR=brevo` (variables `BREVO_*`) ; par défaut (`aucun`), valider un message l'enregistre en échec avec la raison.

Le port est exposé uniquement sur `127.0.0.1` : placer un reverse proxy HTTPS (Caddy, Nginx, Traefik) devant.

### Interface web

Depuis `apps/web` (Node 20 ou plus) :

```bash
npm install
npm run dev          # http://127.0.0.1:5180, relaie /api vers l'API sur http://127.0.0.1:8000
npm test             # tests
npm run build        # compilation de production dans dist/
```

L'API doit tourner (voir ci-dessus). Si elle est protégée par une clé, l'interface la demande au premier refus et la garde le temps de la session. Voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) pour l'organisation du code.

### Serveur MCP

```bash
pip install -r apps/mcp/requirements.txt
```

[.mcp.json](.mcp.json) le déclare pour Claude Code. Variables : `WORK2000_API_URL` (défaut `http://localhost:8000`) et `WORK2000_API_KEY`.

---

## 📊 Flux complet Matching

```
1. Client crée périmètre
   POST /perimetres/
   → Périmètre stocké (métier, localisation, expérience, compétences)

2. Client ajoute compétences obligatoires
   POST /perimetres/{id}/competences
   → Compétences liées au périmètre

3. Client lance le matching
   POST /perimetres/{id}/actualiser-scores/
   → Boucle: Pour chaque candidat
      → Calculer score (6 critères pondérés)
      → Persister Matching + MatchingCritere en DB

4. Client récupère candidats
   GET /perimetres/{id}/candidats-match?seuil=60&limite=20
   → Retourne top 20 candidats (score ≥ 60)
   → Chacun avec score et décomposition critères

5. Client valide et envoie profils (Phase 4)
   POST /envois-profil/
   → Vérifie: consentement, interdictions, refus, doublons, score ≥ seuil
   → Crée EnvoiProfil + message + trace RGPD
```

---

## 🎯 Points clés d'architecture

### Séparation des responsabilités
- `matching_ia.py` : logique de scoring et règles de blocage (testable, réutilisable)
- `routers/` : couche API FastAPI (routage, validation, persistance)
- `services/` : messages et messagerie

### Type Safety
- Tous les inputs validés avec Pydantic
- Réponses structurées (schemas définis)
- Erreurs explicites (HTTP codes appropriés)

### Performance
- Scoring optimisé (pas de requêtes N+1)
- Pagination sur les listes (`skip`, `limit`)
- Indices DB sur `id_candidat`, `id_perimetre`

### Compliance AI Act
- Explainabilité obligatoire (breakdown par critère)
- Traçabilité des scores (MatchingCritere table)
- Pas de "boîte noire" dans le scoring

---

## 📝 État d'avancement

| Phase | État |
|---|---|
| 1. Matching IA explicable | ✅ |
| 2. CRUD périmètres et compétences | ✅ |
| 3. Interdictions (`/candidats/{id}/interdictions`) | ✅ |
| 4. Entreprises utilisatrices et envois de profils (`/entreprises-utilisatrices`, `/envois-profil`) | ✅ — l'envoi est enregistré avec son message et sa trace RGPD, mais **aucun fournisseur d'email/SMS/WhatsApp n'est branché** : les envois restent « en_attente » |
| Dashboard / statistiques | ⏳ à faire |
| Authentification OAuth2/JWT, rôles | ⏳ à faire (aujourd'hui : clé API unique) |
| Chiffrement des données sensibles, table d'audit RGPD | ⏳ à faire |
| Intégrations LinkedIn, Indeed, Twilio, Outlook | ⏳ à faire |
| Calcul de distance géographique réel (localisation) | ⏳ à faire : aujourd'hui, comparaison de texte |

---

## 🔗 Écosystème prévu : Tempo et CVLink

- **Tempo** : Work 2000 sera branché à Tempo. Le périmètre exact de l'échange (données, sens, mode d'intégration) reste à définir.
- **CVLink** : autre application en cours de développement, dirigée par IA. Elle sera aussi branchée à Tempo, en parallèle de Work 2000.
- **À terme** : rapprocher Work 2000, CVLink et Tempo. La forme du rapprochement (intégration, socle commun ou produit unique) est à décider une fois les trois bien avancés.

Rien de cela n'est implémenté ni spécifié techniquement à ce jour. Voir [docs/CAHIER_DES_CHARGES.md](docs/CAHIER_DES_CHARGES.md), section 5.2, et les stories US-H1 à US-H4 de [docs/USER_STORIES.md](docs/USER_STORIES.md).

## 🛠️ Technologies utilisées

| Composant | Tech |
|-----------|------|
| Framework Web | FastAPI |
| ORM / migrations | SQLAlchemy 2 / Alembic |
| Validation | Pydantic 2 |
| Base de données | PostgreSQL (production), SQLite (développement et tests) |
| Serveur | Uvicorn |
| Langage | Python 3.12 |
| Conteneurs / CI | Docker Compose / GitHub Actions |

---

## 📚 Documentation

- [docs/CAHIER_DES_CHARGES.md](docs/CAHIER_DES_CHARGES.md) — spécification produit
- [docs/MCD.md](docs/MCD.md) — modèle conceptuel de données (Merise) et règles de gestion
- [docs/MLD.md](docs/MLD.md) — modèle logique, contraintes, index
- [docs/schema.sql](docs/schema.sql) — script SQL PostgreSQL
- [docs/CHARTE_GRAPHIQUE.md](docs/CHARTE_GRAPHIQUE.md) — identité visuelle, couleurs, typographie, accessibilité
- [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) — mise en service, HTTPS, sauvegardes, tâches planifiées, mises à jour
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — guide de reprise : organisation du code, où vivent les règles, recettes de modification
- [docs/CAHIER_DE_BORD.md](docs/CAHIER_DE_BORD.md) — journal de ce qui est fait, décidé et reste à faire
- [docs/SCHEMA_FONCTIONNEL.md](docs/SCHEMA_FONCTIONNEL.md) — schéma cible « logiciel intérim avec agent IA » comparé à l'existant, questions à valider
- [docs/USER_STORIES.md](docs/USER_STORIES.md) — user stories par épic, avec statut (livré / à faire)
- [docs/ENDPOINTS.md](docs/ENDPOINTS.md) — référence de l'API telle qu'implémentée
- [docs/DICTIONNAIRE_DONNEES.md](docs/DICTIONNAIRE_DONNEES.md) — champs, types, règles, données personnelles
- [docs/WIREFRAMES.md](docs/WIREFRAMES.md) — schémas fonctionnels des écrans
- [docs/maquettes/maquettes.pdf](docs/maquettes/maquettes.pdf) — les 8 maquettes en PDF (sources HTML : [docs/maquettes/index.html](docs/maquettes/index.html))
- [Maquettes Figma](https://www.figma.com/design/NZRB4KpDY08a4x0UKTxeRJ) — les 7 écrans, composants et variables de couleur (clair et sombre)
- [SECURITY.md](SECURITY.md) — signalement de vulnérabilités et durcissement
- `/docs` (Swagger) — API interactive, hors production

---

## 🤝 Contribution

Les contributions sont bienvenues ! Pour modifier le code :

1. Créer une branche : `git checkout -b feature/xxx`
2. Committer : `git commit -m "Add xxx"`
3. Pousser : `git push origin feature/xxx`
4. Ouvrir une PR

---

## 📞 Support

Pour les questions ou bugs :
- Ouvrir une issue sur GitHub
- Contacter : chrisdach64@gmail.com

---

## 📄 Licence

Propriétaire - Work 2000 (2026). Aucune licence open source n'est accordée.

---

**Créé avec ❤️ par Claude Haiku 4.5**
Date: Octobre 2026
