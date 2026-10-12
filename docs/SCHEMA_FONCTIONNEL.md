# Schéma fonctionnel — Logiciel intérim avec agent IA

Transcription du schéma « Logiciel intérim avec agent IA » (version du 12 octobre 2026, **à valider**), rapprochée de l'existant. Source : [schema_logiciel_interim_ia.pdf](schema_logiciel_interim_ia.pdf). Ce schéma sert de cible ; il est plus large que le Work 2000 actuel (sourcing et matching).

## Le schéma

```mermaid
flowchart TD
    LEGAL["Légal<br/>RGPD, délais"] --> NOUV["Nouveaux candidats<br/>et nouvelles sociétés"]
    NOUV --> TEMPO["Tempo<br/>Contrats, clients"]
    NOUV --> SUPP["Suppression auto<br/>2 ans après dernier contact<br/>Prévenance avant suppression"]
    INTER["Intérimaires<br/>Nom, RIB, sécu, permis"] -- "Pièce manquante ⚠" --> IA
    TEMPO -- "délègue" --> IA
    F11["F11<br/>Absence, annulation"] --> IA
    IA["Agent IA<br/>Regroupe et croise les données"]
    IA --> ENV["Envoyer<br/>SMS / WhatsApp"]
    IA --> DISPO["Qui est dispo<br/>dans le périmètre"]
    IA --> MISS["Mission ajoutée<br/>ou finie"]
    ENV --> PLAN
    DISPO --> PLAN
    MISS --> PLAN
    IA -- "F11 direct" --> PLAN["Planning intérimaires<br/>Missions, créneaux"]
    IA --> DPAE["DPAE et contrats<br/>Dans les délais légaux"]
    DPAE --> VALID["Clic de validation<br/>Contrôle humain"]
    PLAN -- "Mission validée :<br/>messages préparés" --> JOB
    IA --> JOB
    subgraph JOB["Job board messagerie · vers client ou intérimaire"]
        direction LR
        MSG["Message<br/>Pré-rempli auto"] --> DEST["Destinataire<br/>Tous ou nommés"] --> CANAL["Canal<br/>SMS, WhatsApp, mail"] --> CLIC["Clic pour valider<br/>Puis envoi auto"]
    end
```

Le schéma pose deux garde-fous: la **règle légale** (suppression 2 ans après le dernier contact avec prévenance, délais DPAE et contrats) et le **contrôle humain par un clic** avant les contrats et avant tout envoi.

## Ce qui existe déjà et ce qui manque

| Brique du schéma | Dans Work 2000 aujourd'hui | Écart |
|---|---|---|
| **Qui est dispo dans le périmètre** | Périmètres, scoring explicable, `candidats-match` : livré (API) | Aucun sur le principe ; la disponibilité est un texte libre, pas un calendrier |
| **Message pré-rempli** | 3 modèles de messages, aperçu à l'envoi : livré | Pas de modèle « mission validée » ni de message vers l'intérimaire |
| **Canal SMS / WhatsApp / mail** | `canal` choisi à chaque envoi (`email`, `sms`, `whatsapp`) | **Aucun fournisseur branché** : le message est enregistré, rien ne part |
| **Clic pour valider** | L'envoi est déclenché par une action explicite du recruteur | Pas d'étape « préparer puis valider » ; pas de file de messages en attente |
| **Destinataire : tous ou nommés** | Un envoi = un candidat vers une entreprise | Pas d'envoi groupé ni de choix de liste |
| **Agent IA** | Règles de scoring déterministes ; serveur MCP exposant 9 outils à un assistant | Pas d'agent qui regroupe et croise des sources, ni de décisions déléguées |
| **Suppression auto à 2 ans** | Suppression logique + anonymisation **sur demande** | Pas de date de dernier contact, pas de tâche planifiée, pas de prévenance |
| **Nouveaux candidats / sociétés + consentement** | Consentement candidat horodaté ; entreprise sans consentement | Pas de consentement côté société ; pas de contrôle « avant Tempo » |
| **Intérimaires : nom, RIB, sécu, permis** | Aucun de ces champs ; le chiffrement n'est pas implémenté | Modèle, chiffrement et droits d'accès à créer (données sensibles) |
| **Pièce manquante ⚠** | Rien | Gestion des documents et des alertes à créer |
| **Planning intérimaires (missions, créneaux)** | Aucune entité mission ni créneau | À créer ; c'est le cœur manquant |
| **DPAE et contrats dans les délais** | Rien | À créer, avec calcul d'échéances légales et validation humaine |
| **Tempo** | Rien | Branchement à cadrer (voir [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md), 5.3) |
| **F11 (absence, annulation)** | Rien | Nature à confirmer (voir ci-dessous) |

## Points à confirmer

Les trois questions du schéma lui-même, plus celles que le rapprochement soulève.

| # | Question | Pourquoi c'est important |
|---|---|---|
| 1 | « Légal » = RGPD (consentement des nouveaux candidats et sociétés avant Tempo) ? | Fixe où se place le contrôle de consentement dans le flux |
| 2 | Le texte de la bulle « Mission ajoutée ou finie » est-il le bon ? | Définit les événements qui alimentent le planning |
| 3 | Canal d'envoi : fixe par contact, ou choisi à chaque envoi ? | Aujourd'hui il est choisi à chaque envoi ; un canal préféré par contact serait un nouveau champ |
| 4 | Qu'est-ce que **F11** ? Un écran ou une fonction de Tempo, un module, autre chose ? Que veut dire « F11 direct » ? | Je ne l'ai pas interprété ; il apparaît trois fois dans le schéma |
| 5 | « Tempo délègue » à l'agent : quoi exactement, et l'agent peut-il écrire dans Tempo ? | Détermine le sens de l'échange et le niveau de risque |
| 6 | Ce schéma remplace-t-il Work 2000 ou l'étend-il ? Et où se place CVLink ? | Décide s'il faut un seul produit ou deux applications branchées à Tempo |
| 7 | « 2 ans après le dernier contact » : qu'est-ce qu'un contact (message, mission, appel) ? | Définit la date qui déclenche la suppression |
| 8 | La suppression à 2 ans s'applique-t-elle aussi aux envois et aux messages déjà tracés ? | Conflit possible avec la conservation des preuves d'envoi (voir DICTIONNAIRE_DONNEES.md) |

## Conséquences pour la suite

- **Ordre de construction proposé** (à valider) : 1) modèle intérimaire et documents manquants, 2) missions et planning, 3) règle de suppression et prévenance, 4) messagerie réelle avec file « à valider », 5) DPAE et contrats, 6) agent IA qui orchestre le tout, 7) branchement Tempo. L'agent vient après les briques qu'il doit orchestrer.
- **Données sensibles.** RIB et numéro de sécurité sociale imposent chiffrement, journal d'accès et rôles avant toute donnée réelle (US-F3 et US-G1/G2 deviennent bloquantes).
- **Contrôle humain.** Le schéma exige un clic avant les contrats et avant l'envoi : l'agent prépare, l'humain valide. À garder comme règle de conception, notamment pour l'AI Act.
- **Cohérence avec la charte.** La couleur d'alerte du schéma (pièce manquante) doit suivre la règle de la [charte](CHARTE_GRAPHIQUE.md): icône et libellé, jamais la couleur seule.

Aucune de ces briques n'est spécifiée en détail ni implémentée ; ce document sert à valider le périmètre avant de réécrire les user stories, le MCD et l'API.
