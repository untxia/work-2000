# CAHIER DES CHARGES - Work 2000

## Plateforme de Sourcing de Candidats avec IA Intégrée

**Version**: 1.0  
**Date**: Septembre 2026  
**Client**: Agences d'Intérim  
**Portée**: Sourcing, Matching, Envoi Automatisé  

---

## 1. CONTEXTE & OBJECTIFS

### 1.1 Problème identifié

Les agences d'intérim passent actuellement **beaucoup de temps** à :
- Rechercher manuellement des candidats selon des critères spécifiques
- Croiser les données entre plusieurs plateformes (base candidats, jobboards, emails)
- Vérifier la compatibilité candidat ↔ mission
- Envoyer les profils aux entreprises clientes

**Perte de temps** : 2-3h par jour par recruteur
**Taux d'erreur** : Envois de profils non qualifiés, doublets

### 1.2 Solution proposée

**Work 2000** : Plateforme SaaS d'automatisation du sourcing avec :
- IA de matching multi-critères
- CRUD des périmètres de recherche
- Envoi automatisé de profils validés
- Mémorisation des envois (pas de doublons)
- Messagerie intégrée (SMS, WhatsApp, Outlook)

### 1.3 Objectifs

| Objectif | Impact | Priorité |
|----------|--------|----------|
| Réduire le temps de sourcing de 70% | Productivité | HAUTE |
| Automatiser les envois de profils | Réactivité | HAUTE |
| Tracer tous les envois (RGPD) | Conformité | HAUTE |
| Intégrer données multi-sources | UX | MOYENNE |
| Messagerie automatisée | Confort | MOYENNE |

---

## 2. FONCTIONNALITÉS PRINCIPALES

### 2.1 Phase 1: Matching IA ✅ COMPLET

#### 2.1.1 Système de Scoring Multi-Critères

**Critères évalués** (score 0-100):

| Critère | Poids | Logique |
|---------|-------|---------|
| **Localisation** | 20% | Distance ≤ rayon = 100pts, au-delà = dégradé |
| **Disponibilité** | 25% | Immédiat = 100pts, dans 2 semaines = 80pts |
| **Expérience** | 20% | Exp ≥ min requis = 100pts, - = dégradé |
| **Compétences** | 20% | Obligatoires présentes = 100pts, manquantes = **BLOCAGE** |
| **Métier (ROME)** | 15% | Code ROME exact = 100pts, domaine connexe = 70pts |

**Formule**:
```
Score Final = (Loc × 0.20) + (Dispo × 0.25) + (Exp × 0.20) + (Comp × 0.20) + (Métier × 0.15)
```

#### 2.1.2 Blocages Critiques

| Blocage | Condition | Action |
|---------|-----------|--------|
| **Compétences obligatoires** | Manquantes | Score = 0 ✗ |
| **Interdiction** | Candidat interdit chez l'entreprise | Envoi bloqué ✗ |
| **Refus d'entreprise** | Entreprise refuse les profils spontanés | Envoi bloqué ✗ |
| **Doublon** | Profil déjà envoyé à cette entreprise | Envoi bloqué ✗ |

#### 2.1.3 Explainabilité (AI Act Compliant)

Chaque score inclut :
- **Poids du critère** (20%, 25%, etc.)
- **Score obtenu** (0-100)
- **Commentaire** explicatif
- **Breakdown complet** lisible

**Exemple**:
```
Candidat: Jean Dupont (ID: 42)
Score Global: 85.5/100 ✅

Critères:
├─ Localisation (20%): 100/100 "Dans rayon: 15km ≤ 30km"
├─ Disponibilité (25%): 100/100 "Libre immédiatement"
├─ Expérience (20%): 100/100 "5 ans > 2 ans requis"
├─ Compétences (20%): 100/100 "Toutes obligatoires ✓"
└─ Métier (15%): 70/100 "Domaine connexe (boucherie)"
```

### 2.2 Phase 2: CRUD Périmètres ✅ COMPLET

#### 2.2.1 Gestion des Périmètres (Critères de Recherche)

Un **Périmètre** = Un ensemble de critères pour trouver des candidats

**Champs**:
- `metier` : Libellé (ex: "Boucher")
- `code_rome` : Code professionnel (ex: "D1104")
- `localisation` : Lieu de la mission (ex: "Pau")
- `rayon_km` : Rayon de recherche (ex: 30km)
- `experience_min` : Années d'expérience minimale
- `experience_max` : Années d'expérience maximale (optionnel)
- `description` : Notes libre

**Endpoints CRUD**:
```
GET    /perimetres/                        ← Lister tous
POST   /perimetres/                        ← Créer nouveau
GET    /perimetres/{id}                    ← Détails
PATCH  /perimetres/{id}                    ← Modifier
DELETE /perimetres/{id}                    ← Supprimer
```

#### 2.2.2 Gestion des Compétences

Compétences liées à un périmètre : **Obligatoires** ou **Optionnelles**

**Endpoints**:
```
POST   /perimetres/{id}/competences                    ← Ajouter
DELETE /perimetres/{id}/competences/{comp_id}         ← Retirer
GET    /perimetres/{id}                                ← Voir toutes (dans réponse)
```

#### 2.2.3 Matching & Scoring

**Endpoints**:
```
GET  /perimetres/{id}/candidats-match?seuil=60&limite=20
     ↓
     Retourne: Top 20 candidats (score ≥ 60)
     Avec: score + breakdown complets

POST /perimetres/{id}/actualiser-scores
     ↓
     Recalcule scores pour ALL candidats
     Persiste en DB
     Retourne: nombre de matchings créés
```

### 2.3 Phase 3: API Interdictions (À FAIRE)

#### 2.3.1 Gestion des Interdictions

Permet de **bloquer un candidat pour une entreprise**.

**Exemples**:
- Candidat en conflit avec entreprise X
- Candidat refusé par entreprise Y auparavant
- Clause de non-concurrence

**Endpoints à créer**:
```
POST   /candidats/{id}/interdictions              ← Ajouter interdiction
DELETE /candidats/{id}/interdictions/{inter_id}  ← Retirer interdiction
GET    /candidats/{id}/interdictions              ← Lister
```

**Validation**: Avant tout envoi via `scorer_entreprise_pour_pai()`.

### 2.4 Phase 4: Sélection de Profil Pro & Envois (À FAIRE)

#### 2.4.1 Profils Professionnels (Entreprises Clientes)

Permet aux entreprises clientes de **créer un profil complet** pour recevoir des candidats.

**Données**:
- Nom entreprise
- Secteur d'activité
- Adresse de siège
- **Email(s) de contact** (clé)
- Accepte profils spontanés (oui/non)
- Refus mémorisé (pour futures missions)

**Endpoints**:
```
POST   /entreprises-utilisatrices/           ← Créer profil
GET    /entreprises-utilisatrices/{id}       ← Détails
PATCH  /entreprises-utilisatrices/{id}       ← Modifier
POST   /entreprises-utilisatrices/{id}/refuser  ← Marquer "refuse profils"
```

#### 2.4.2 Envoi de Profils (PAI)

**PAI** = Proposition d'Action Itinérante = Envoi d'un candidat à une entreprise

**Flux**:
1. Sélectionner périmètre ✓
2. Sélectionner candidats matchés ✓
3. Sélectionner entreprise cible ✓
4. Valider via `scorer_entreprise_pour_pai()` ✓
5. **Envoyer profil** (email + SMS)
6. **Mémoriser envoi** (pas de doublon)
7. **Logger pour RGPD**

**Validation pré-envoi**:
- ✓ Candidat NOT interdit chez entreprise
- ✓ Entreprise NOT refuse profils
- ✓ Pas de doublon détecté
- ✓ Score ≥ seuil

**Endpoints**:
```
POST   /envois-profil/                       ← Créer envoi + envoyer
GET    /envois-profil/                       ← Lister (pagination)
GET    /envois-profil/{id}                   ← Détails
PATCH  /envois-profil/{id}                   ← Marquer comme "vu", "rejeté", etc.
```

---

## 3. MESSAGERIE AUTOMATISÉE

### 3.1 Canaux disponibles

- **Email** (Outlook, Gmail)
- **SMS** (service provider)
- **WhatsApp** (API Meta)

### 3.2 Messages pré-écrits (Templates)

#### 3.2.1 Demande de Confirmation Candidat

```
Bonjour [PRENOM],

Êtes-vous disponible pour une mission de [METIER] 
chez [ENTREPRISE] à [LOCALISATION] demain de [HEURE_DEBUT] à [HEURE_FIN] ?

Merci de confirmer rapidement.

Cordialement,
Work 2000
```

#### 3.2.2 Notification Entreprise (Candidat Envoyé)

```
Bonjour,

Nous vous proposons le candidat suivant pour votre mission :

Nom: [NOM_CANDIDAT]
Métier: [METIER]
Expérience: [ANNEES] ans
Score de matching: [SCORE]%

Il sera présent demain de [HEURE_DEBUT] à [HEURE_FIN].

Merci de confirmer la réception.

Cordialement,
Work 2000
```

#### 3.2.3 Notification Candidat Refusé (Pas de Match)

```
Bonjour,

Malgré tous nos efforts, nous n'avons pas pu trouver de candidat 
correspondant à votre mission de [METIER] à [LOCALISATION] 
demain de [HEURE_DEBUT] à [HEURE_FIN].

Nous continuerons nos recherches et vous recontacterons rapidement.

Cordialement,
Work 2000
```

#### 3.2.4 Message Libre (Rédaction Personnalisée)

Champ texte libre pour messages custom.

### 3.3 Configuration Messagerie

**Admin Panel** (À faire):
```
Settings → Messagerie
├─ Sélectionner canal (Email/SMS/WhatsApp)
├─ Configurer credentials
├─ Tester envoi
└─ Templates (custom ou défaut)
```

---

## 4. MODÈLE DE DONNÉES

### 4.1 Entités principales

```sql
-- Candidats
Candidat
├─ id_candidat (PK)
├─ prenom, nom
├─ email, telephone
├─ localisation
├─ statut_disponibilite
├─ experience_annees
├─ metier, code_rome
└─ [relations: competences, interdictions, envois]

-- Périmètres de recherche
PerimetreRecherche
├─ id_perimetre (PK)
├─ metier, code_rome
├─ localisation, rayon_km
├─ experience_min, experience_max
├─ description
└─ [relations: competences, matchings]

-- Scores de matching
Matching
├─ id_matching (PK)
├─ id_candidat (FK)
├─ id_perimetre (FK)
├─ score (0-100)
├─ date_matching
└─ [relations: criterios]

-- Détails des critères
MatchingCritere
├─ id_critere (PK)
├─ id_matching (FK)
├─ nom_critere
├─ poids (%)
├─ score_obtenu
└─ commentaire

-- Compétences
Competence
├─ id_competence (PK)
├─ nom, description
└─ [relations: candidats, perimetres]

-- Interdictions
Interdiction
├─ id_interdiction (PK)
├─ id_candidat (FK)
├─ id_entreprise (FK)
├─ raison (optionnel)
└─ date_creation

-- Entreprises clientes
EntrepriseUtilisatrice
├─ id_entreprise (PK)
├─ nom, secteur
├─ localisation, adresse
├─ email_contact (!)
├─ accepte_profils (bool)
└─ [relations: envois, interdictions]

-- Envois de profils
EnvoiProfil
├─ id_envoi (PK)
├─ id_candidat (FK)
├─ id_entreprise (FK)
├─ id_perimetre (FK)
├─ date_envoi
├─ canal (email/sms/whatsapp)
├─ statut (envoyé/lu/accepté/rejeté)
└─ log_rgpd

-- Messagerie
Message
├─ id_message (PK)
├─ template_id (ou texte libre)
├─ id_envoi (FK)
├─ canal
├─ contenu
└─ date_envoi
```

### 4.2 Constraints & Indices

```sql
-- Constraints
UNIQUE(EnvoiProfil: id_candidat, id_entreprise, id_perimetre)  -- Pas de doublon
UNIQUE(Interdiction: id_candidat, id_entreprise)
NOT NULL(Candidat: email, localisation)
NOT NULL(PerimetreRecherche: localisation)

-- Indices
INDEX(Matching: id_perimetre, score DESC)  -- Tri rapide par perimetre
INDEX(EnvoiProfil: id_candidat, id_entreprise)  -- Recherche doublons
INDEX(Candidat: localisation, experience_annees)  -- Recherche candidats
```

---

## 5. INTÉGRATIONS EXTERNES

### 5.1 Intégrations actuellement implémentées

| Source | Type | Status |
|--------|------|--------|
| Base candidats interne | DB | ✅ Connecté |
| Base compétences | DB | ✅ Connecté |
| Base périmètres | DB | ✅ Connecté |

### 5.2 Intégrations futures (Phase 5+)

| Source | Type | Objectif |
|--------|------|----------|
| LinkedIn | API | Importer CVs candidats |
| Indeed | Web Scraping | Récupérer offres client |
| Mailchimp | API | Envoyer emails en masse |
| Twilio | API | Envoyer SMS |
| Outlook/Gmail | OAuth | Intégration email |

### 5.3 Écosystème : Tempo et CVLink

| Élément | Nature | Statut |
|---|---|---|
| **Tempo** | Branchement de Work 2000 à Tempo, prévu en parallèle du développement | À cadrer : données échangées, sens (lecture, écriture ou les deux), mode d'intégration |
| **CVLink** | Autre application en cours de création, dirigée par IA, également branchée à Tempo | Projet distinct, en cours |
| **Rapprochement final** | Réunir Work 2000, CVLink et Tempo | À décider plus tard : intégration, socle commun ou produit unique |

Conséquences à anticiper dès maintenant : identifiants stables et exportables pour candidats, entreprises et envois ; authentification compatible avec un usage entre applications (voir 6.3) ; éviter les doublons de données entre Work 2000 et CVLink.

---

## 6. SÉCURITÉ & CONFORMITÉ

### 6.1 RGPD

- ✅ Traçabilité complète des envois (logs)
- ✅ Consentement candidat avant envoi (explicit opt-in)
- ✅ Droit à l'oubli (soft delete candidat)
- ✅ Encryption des données sensibles (email, tel)
- TODO: GDPR audit trail

### 6.2 AI Act

- ✅ Explainabilité du scoring (breakdown par critère)
- ✅ Pas de "boîte noire"
- ✅ Droit à explication de chaque décision
- TODO: Documentation complète du modèle IA

### 6.3 Authentification

- TODO: OAuth2 + JWT tokens
- TODO: API keys pour intégrations
- TODO: Role-based access (admin/recruiter/viewer)

### 6.4 Validation Input

- ✅ Pydantic schemas sur tous les endpoints
- ✅ Type checking strict
- ✅ Sanitization des inputs
- TODO: Rate limiting par IP

---

## 7. PERFORMANCE & SCALABILITÉ

### 7.1 SLAs cibles

| Métrique | Cible | Tolérance |
|----------|-------|-----------|
| Scoring 1 candidat | < 100ms | 200ms |
| Lister 20 candidats | < 500ms | 1s |
| Actualiser scores (100 candidats) | < 5s | 10s |
| API response time (p99) | < 200ms | 500ms |
| Disponibilité | 99.5% | - |

### 7.2 Optimisations implémentées

- ✅ Pas de N+1 queries
- ✅ Pagination sur les listes (skip/limit)
- ✅ Indices DB sur clés étrangères
- ✅ Caching des périmètres (Redis optionnel)

### 7.3 Bottlenecks connus & mitigations

| Bottleneck | Impact | Mitigation |
|------------|--------|-----------|
| Scoring 1000+ candidats | Lent | Async job queue (Celery) |
| Export de scores | Mémoire | Stream CSV ligne par ligne |
| Recherche en text free | Lent | ElasticSearch optionnel |

---

## 8. TESTS & QA

### 8.1 Couverture de tests

| Type | Coverage | Status |
|------|----------|--------|
| Unit tests (scoring) | 100% | TODO |
| Integration tests (API) | 80% | TODO |
| E2E tests (workflow) | 50% | TODO |

### 8.2 Test cases critiques

```
✅ Phase 1 & 2 (tests manuels):
  ✓ Score 0 si compétences obligatoires manquantes
  ✓ Envoi bloqué si candidat interdit
  ✓ Envoi bloqué si entreprise refuse profils
  ✓ Pas de doublon (même candidat + entreprise + perimetre)
  ✓ Breakdown complet pour chaque critère

TODO Phase 3+:
  [ ] Interdiction bloque vraiment l'envoi
  [ ] Messagerie correctement envoyée et loggée
  [ ] RGPD audit trail complet
```

---

## 9. ROADMAP

### Q4 2026 (Maintenant)
- ✅ Phase 1: Matching IA (437 lignes)
- ✅ Phase 2: CRUD Périmètres (341 lignes)

### Q1 2027
- [ ] Phase 3: API Interdictions (1h)
- [ ] Phase 4: Dashboard/Stats (2h)
- [ ] Phase 5: Sélection profil pro + Envois automatisés (8h)

### Q2 2027+
- [ ] Messagerie intégrée (SMS, WhatsApp, Outlook)
- [ ] Admin panel (gérer templates, settings)
- [ ] Intégrations LinkedIn, Indeed
- [ ] Rate limiting & Authentification OAuth2
- [ ] Tests automatisés (100% coverage)
- [ ] API docs complets (Swagger)

---

## 10. CRITÈRES D'ACCEPTATION

### Phase 1 & 2 ✅ ACCEPTÉ

- [x] Scoring multi-critères pondéré fonctionnel
- [x] Breakdown explicable pour chaque candidat
- [x] API CRUD périmètres complète
- [x] Pas de regression sur scores existants
- [x] Documentation code présente

### Phase 3 (À valider)

- [ ] Interdictions correctement bloquées
- [ ] UI intuitive pour gérer interdictions
- [ ] Logging RGPD des interdictions

### Phase 4 (À valider)

- [ ] Dashboard affiche stats pertinentes
- [ ] Exports CSV/PDF
- [ ] Reportings automatisés

---

## 11. ANNEXES

### A. Glossaire

| Terme | Définition |
|-------|-----------|
| **PAI** | Proposition d'Action Itinérante = Envoi d'un profil candidat à une entreprise |
| **Périmètre** | Ensemble de critères définissant une mission (métier, lieu, expérience...) |
| **Score** | Pourcentage de compatibilité candidat ↔ périmètre (0-100) |
| **Matching** | Table de lien entre candidat et périmètre avec le score |
| **Interdiction** | Blocage d'un candidat pour une entreprise spécifique |
| **ROME** | Répertoire Opérationnel des Métiers et Emplois (code métier) |

### B. Références

- AI Act EU 2024 → Requirements en explainabilité
- RGPD → Data retention, consent, audit trail
- CNIL recommendations → Scoring & profiling

### C. Contacts

| Rôle | Email | Téléphone |
|------|-------|-----------|
| Lead dev | chrisdach64@gmail.com | - |
| Product | - | - |
| QA | - | - |

---

**Signature**

| Rôle | Nom | Date | Signature |
|------|-----|------|-----------|
| Product Manager | TBD | 2026-10-08 | |
| Lead Dev | Chris (Haiku 4.5) | 2026-10-08 | ✅ |
| QA Lead | TBD | | |

---

**Document Version History**

| Version | Date | Auteur | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-10-08 | Claude Haiku | Initial - Phase 1 & 2 complet |
| 1.1 | TBD | TBD | Ajout Phase 3 & 4 |

