# Wireframes — Work 2000

Schémas fonctionnels en basse fidélité : structure et contenu des écrans, sans style. La version visuelle (couleurs, typographie, composants de la [charte](CHARTE_GRAPHIQUE.md)) est dans les [maquettes](maquettes/index.html). Chaque écran renvoie aux [user stories](USER_STORIES.md).

> **Aucune interface n'existe encore.** Ces écrans sont une proposition. Les éléments marqués ◇ dépendent d'une route non implémentée ([ENDPOINTS.md](ENDPOINTS.md), « Routes prévues »).

## Plan de navigation

```
Work 2000
├─ Tableau de bord ◇                      (US-G3)
├─ Périmètres
│   ├─ Liste                              (US-A1, A2)
│   └─ Détail + candidats classés         (US-A3, B1, B2, B3)
│        └─ Dialogue « Envoyer le profil »(US-E1, E2)
├─ Candidats
│   ├─ Liste                              (US-C1)
│   └─ Fiche (consentement, interdictions)(US-C2 à C5)
├─ Entreprises                            (US-D1 à D3)
├─ Envois                                 (US-E4, E5, F1)
└─ Paramètres ◇ (messagerie, modèles, poids) (US-G4, G5, B5)
```

Barre latérale fixe sur écran large ; menu replié (icône ☰) sous 768 px.

## Gabarit commun

```
┌───────────────────────────────────────────────────────────────┐
│ [◆ logo]  WORK·2000        🔍 Rechercher…        🌓   Marie ▾ │
├──────────────┬────────────────────────────────────────────────┤
│ ▣ Tableau    │  Fil d'Ariane > Page                           │
│ ▣ Périmètres │  ┌────────────────────────────────────────┐    │
│ ▣ Candidats  │  │ Titre de page             [Action ▸]   │    │
│ ▣ Entreprises│  └────────────────────────────────────────┘    │
│ ▣ Envois     │                                                │
│ ▣ Paramètres │            contenu                             │
└──────────────┴────────────────────────────────────────────────┘
```

## W1 — Liste des périmètres (US-A1, A2)

```
Périmètres                                   [+ Créer un périmètre]
┌──────────────────────────────────────────────────────────────┐
│ Métier      ROME   Lieu     Rayon  Exp. min  Compétences      │
├──────────────────────────────────────────────────────────────┤
│ Boucher     D1104  Pau      30 km  2 ans     3 (2 oblig.)  ⋮ │
│ Serveur     G1803  Tarbes   20 km  1 an      2 (0 oblig.)  ⋮ │
└──────────────────────────────────────────────────────────────┘
⋮ = Ouvrir · Modifier · Supprimer (confirmation)       ‹ 1 2 3 ›
```

Création : dialogue avec les 7 champs du périmètre ; « Lieu » obligatoire. État vide : « Aucun périmètre. Créez-en un pour trouver des candidats. »

## W2 — Détail d'un périmètre et candidats classés (US-A3, B1, B2, B3)

```
← Périmètres   Boucher — Pau                    [Modifier] [Supprimer]
┌ Critères ────────────────────────────────────────────────────┐
│ ROME D1104 · Pau, 30 km · 2 à 5 ans d'expérience             │
│ Compétences : [Désossage ✱ ×] [Hygiène HACCP ✱ ×] [Caisse ×] │
│               [+ Ajouter une compétence]   ✱ = obligatoire   │
└──────────────────────────────────────────────────────────────┘

Candidats classés   Score minimum [60 ▾]  Afficher [20 ▾]
                                          [↻ Recalculer les scores]
┌──────────────────────────────────────────────────────────────┐
│ ▸ Jean Dupont — Boucher · Pau · Immédiat        ✔ 85,5 /100  │
│                                    [Envoyer le profil]       │
├──────────────────────────────────────────────────────────────┤
│ ▾ Sara Martin — Aide boucher · Tarbes            ⚠ 72,0 /100 │
│   Critère        Poids  Barre          Note  Commentaire     │
│   Localisation    20 %  ██████░░░░░     50   Tarbes vs Pau   │
│   Disponibilité   25 %  ██████████     100   Statut: immédiat│
│   Expérience      20 %  ██████████     100   3 ans (min: 2)  │
│   Compétences     20 %  ██████████     100   Obligatoires ✓  │
│   Métier          15 %  ███████░░░      70   ROME voisin     │
└──────────────────────────────────────────────────────────────┘
```

Candidat à score 0 par compétence manquante : ligne grisée « ✖ Compétence obligatoire manquante : Désossage ».

## W3 — Dialogue « Envoyer le profil » (US-E1, E2)

```
┌ Envoyer le profil ───────────────────────────────── ✕ ┐
│ Candidat    Jean Dupont — score 85,5 ✔                │
│ Périmètre   Boucher — Pau                             │
│ Entreprise  [Boucherie Lafont ▾]                      │
│ Canal       (•) Email  ( ) SMS  ( ) WhatsApp          │
│                                                       │
│ Vérifications                                         │
│  ✔ Consentement du candidat (12/09/2026)              │
│  ✔ Aucune interdiction chez cette entreprise          │
│  ✔ L'entreprise accepte les profils                   │
│  ✔ Profil jamais envoyé pour ce périmètre             │
│  ✔ Score 85,5 ≥ seuil 60                              │
│                                                       │
│ Aperçu du message                                     │
│ ┌───────────────────────────────────────────────────┐ │
│ │ Bonjour, nous vous proposons le candidat…         │ │
│ └───────────────────────────────────────────────────┘ │
│                         [Annuler]  [Envoyer le profil]│
└───────────────────────────────────────────────────────┘
```

Si une vérification échoue : ligne ✖ en rouge avec sa raison (« Envoi impossible : ce profil a déjà été envoyé à cette entreprise. ») et bouton « Envoyer » désactivé. Les vérifications se font à l'ouverture ; l'API les refait à l'envoi.

## W4 — Fiche candidat (US-C1 à C5)

```
← Candidats   Jean Dupont                     [Modifier] [Supprimer…]
┌ Identité ──────────────┐ ┌ Consentement ────────────────────────┐
│ jean@exemple.fr        │ │ ☑ Accepte d'être proposé (12/09/26) │
│ 06 00 00 00 00         │ └──────────────────────────────────────┘
│ Pau · Immédiat · 5 ans │ ┌ Interdictions ───────────────────────┐
│ Boucher (D1104)        │ │ Boucherie Dubois · « conflit »   [✕] │
├ Compétences ───────────┤ │ [+ Interdire chez une entreprise]    │
│ [Désossage ×] [HACCP ×]│ └──────────────────────────────────────┘
│ [+ Ajouter]            │ ┌ Envois reçus ────────────────────────┐
└────────────────────────┘ │ Lafont · 02/10 · Accepté             │
                           └──────────────────────────────────────┘
```

« Supprimer » ouvre une confirmation : « Les données personnelles seront anonymisées. L'historique des envois est conservé. Action irréversible. »

## W5 — Entreprises (US-D1 à D3)

```
Entreprises                                   [+ Créer une entreprise]
┌──────────────────────────────────────────────────────────────┐
│ Nom             Secteur     Contact            Profils        │
├──────────────────────────────────────────────────────────────┤
│ Boucherie Lafont Boucherie  rh@lafont.fr       ✔ Acceptés   ⋮ │
│ Resto Dubois     Restauration rh@dubois.fr     ✖ Refusés    ⋮ │
│                                 Motif : « pas de profils spontanés »
└──────────────────────────────────────────────────────────────┘
⋮ = Modifier · Refuser les profils (motif) · Réactiver
```

## W6 — Suivi des envois (US-E4, E5, F1)

```
Envois     Statut [Tous ▾]                                  ‹ 1 2 ›
┌──────────────────────────────────────────────────────────────┐
│ Date   Candidat     Entreprise   Canal  Score  Statut        │
├──────────────────────────────────────────────────────────────┤
│ 02/10  J. Dupont    Lafont       Email  85,5   ● Accepté     │
│ 01/10  S. Martin    Lafont       SMS    72,0   ● Envoyé      │
└──────────────────────────────────────────────────────────────┘
Détail (panneau latéral) :
  Statut [Lu ▾] [Enregistrer]
  Message envoyé … (statut du message : en attente ◇)
  Journal RGPD
   2026-10-02T09:14 envoi du candidat #42 à l'entreprise #5 (…)
   2026-10-03T16:02 statut -> accepte
```

## W7 — Tableau de bord ◇ (US-G3)

```
Tableau de bord                                    Période [30 j ▾]
┌ Envois ┐ ┌ Acceptés ┐ ┌ Délai moyen ┐ ┌ Candidats actifs ┐
│   48   │ │ 31 (65%) │ │   1,2 j     │ │       214        │
└────────┘ └──────────┘ └─────────────┘ └──────────────────┘
Envois par semaine (barres)        Périmètres sans envoi (liste)
                                                [Exporter CSV]
```

## W8 — Paramètres de messagerie ◇ (US-G4, G5)

```
Paramètres › Messagerie
Canal      [Email ▾]   Fournisseur [SMTP ▾]
Serveur    [__________]  Identifiant [________]  Mot de passe [•••••]
                                          [Tester l'envoi]
Modèles    ▸ Confirmation candidat   ▸ Notification entreprise
           ▸ Aucun candidat          ▸ Message libre
                                                    [Enregistrer]
```

## États à prévoir pour chaque écran

| État | Comportement |
|---|---|
| Chargement | Squelette de lignes, pas de spinner plein écran |
| Vide | Phrase d'explication + bouton d'action principal |
| Erreur API | Bandeau avec le `detail` renvoyé et une action (« Réessayer ») |
| 401 | Redirection vers la connexion (`Clé API invalide ou absente` tant que l'authentification n'est pas faite) |
| Mobile (≥ 360 px) | Tableaux en cartes empilées, dialogues plein écran, cibles ≥ 44 px |
