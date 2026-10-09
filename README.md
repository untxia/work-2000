# Work 2000 - Talent Management & AI Matching 🚀

**Système de sourcing candidats intelligent avec IA intégrée pour l'intérim**

Version: 1.0 | Date: Octobre 2026 | Status: Phase 1 & 2 ✅

---

## 📋 Vue d'ensemble

Work 2000 est une plateforme SaaS de gestion des talents conçue spécifiquement pour les agences d'intérim. Elle automatise et accélère le sourcing de candidats en utilisant :

- **IA de matching** : Scoring multi-critères pondéré (localisation, dispo, expérience, compétences, métier)
- **API CRUD complète** : Gestion des périmètres de recherche
- **Explainabilité** : Breakdown détaillé des scores (conforme AI Act)
- **Chaîne de matching** : De la création du périmètre à l'envoi de profils aux entreprises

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
│   └── api/
│       └── app/
│           ├── __init__.py
│           ├── matching_ia.py              # Phase 1: Logique IA scoring
│           └── routers/
│               ├── __init__.py
│               └── perimetres.py           # Phase 2: CRUD périmètres
├── docs/
│   ├── PHASE_1_2_COMPLET.md
│   └── CAHIER_DES_CHARGES.md              # Spec complète du projet
├── README.md
└── .gitignore
```

---

## 🔧 Installation & Setup

### Prérequis
- Python 3.9+
- FastAPI 0.104+
- SQLAlchemy 2.0+
- Pydantic 2.0+

### Installation locale

```bash
# Cloner le repo
git clone https://github.com/untxia/work-2000.git
cd work-2000

# Créer venv
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Installer dépendances
pip install fastapi sqlalchemy pydantic python-multipart

# Lancer l'API
uvicorn app.main:app --reload --port 8000
```

### Tests

```bash
# Voir les endpoints disponibles
curl http://localhost:8000/docs

# Créer un périmètre
curl -X POST http://localhost:8000/perimetres/ \
  -H "Content-Type: application/json" \
  -d '{
    "metier": "Boucher",
    "code_rome": "D1104",
    "localisation": "Pau",
    "rayon_km": 30,
    "experience_min": 2
  }'

# Lister candidats matchés
curl http://localhost:8000/perimetres/1/candidats-match?seuil=60&limite=20
```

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

5. Client valide et envoie profils (Phase 3)
   POST /envois-profil/
   → Vérifie scorer_entreprise_pour_pai()
   → Vérify: interdictions, refus, doublons
   → Crée EnvoiProfil + trace RGPD
```

---

## 🎯 Points clés d'architecture

### Séparation des responsabilités
- `matching_ia.py` : Pure logique de scoring (testable, réutilisable)
- `perimetres.py` : Couche API FastAPI (routage, validation, persistance)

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

## 📝 Phases restantes

### Phase 3: API Interdictions (1h estimée)
**Endpoints à implémenter**:
- `POST /candidats/{id}/interdictions` — Ajouter interdiction
- `DELETE /candidats/{id}/interdictions/{id}` — Retirer interdiction
- `GET /candidats/{id}/interdictions` — Lister interdictions

**Description**: Permet de bloquer un candidat pour une entreprise donnée.

### Phase 4: Dashboard/Reporting (optionnel, 2h)
**Endpoints à implémenter**:
- `GET /stats/matching` — % acceptation par périmètre
- `GET /stats/envois-profil` — Taux réponse entreprises
- `GET /stats/matchings/{periode}` — Efficacité par période

**Description**: Reporting et analytics pour les agences intérim.

---

## 🛠️ Technologies utilisées

| Composant | Tech | Version |
|-----------|------|---------|
| Framework Web | FastAPI | 0.104+ |
| ORM | SQLAlchemy | 2.0+ |
| Validation | Pydantic | 2.0+ |
| Base de données | PostgreSQL/SQLite | - |
| Serveur | Uvicorn | 0.24+ |
| Langage | Python | 3.9+ |

---

## 📚 Documentation supplémentaire

- `docs/PHASE_1_2_COMPLET.md` — Détails complets Phase 1 & 2
- `docs/CAHIER_DES_CHARGES.md` — Spécification produit complète
- `/docs` (Swagger) — Documentation interactive de l'API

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

Propriétaire - Work 2000 (2026)

---

**Créé avec ❤️ par Claude Haiku 4.5**
Date: Octobre 2026
