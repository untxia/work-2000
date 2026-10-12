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
| **F11 (absence, annulation)** | Rien | Terme utilisé par les RH de la société ; sens exact à documenter (voir glossaire ci-dessous) |

## Points à confirmer

Les trois questions du schéma lui-même, plus celles que le rapprochement soulève. Colonne « Réponse » : ce que vous avez indiqué le 12 octobre 2026.

| # | Question | Réponse | Pourquoi c'est important |
|---|---|---|---|
| 1 | « Légal » = RGPD (consentement des nouveaux candidats et sociétés avant Tempo) ? | **Ouvert** | Fixe où se place le contrôle de consentement dans le flux |
| 2 | Le texte de la bulle « Mission ajoutée ou finie » est-il le bon ? | **Ouvert** | Définit les événements qui alimentent le planning |
| 3 | Canal d'envoi : fixe par contact, ou choisi à chaque envoi ? | **Ouvert** | Aujourd'hui il est choisi à chaque envoi ; un canal préféré par contact serait un nouveau champ |
| 4 | Qu'est-ce que **F11** ? | **Terme utilisé par les RH dans la société.** Définition précise à écrire (glossaire ci-dessous) | Il apparaît trois fois dans le schéma ; ne pas l'interpréter au-delà |
| 5 | « Tempo délègue » à l'agent : quoi exactement, et l'agent peut-il écrire dans Tempo ? | **L'agent n'écrit pas directement dans Tempo** : il crée et propose, l'utilisateur du logiciel valide. Ce que Tempo « délègue » exactement reste à préciser | Sens de l'échange : Tempo vers l'agent, puis proposition validée par un humain |
| 6 | Ce schéma remplace-t-il Work 2000 ? | **Non.** Il sert à définir ce que fera exactement le logiciel en cours de création. La place de CVLink reste ouverte | Un seul produit, ou plusieurs applications branchées à Tempo |
| 7 | « 2 ans après le dernier contact » : qu'est-ce qu'un contact (message, mission, appel) ? | **À voir plus tard** | Définit la date qui déclenche la suppression |
| 8 | La suppression à 2 ans s'applique-t-elle aussi aux envois et aux messages déjà tracés ? | **À voir plus tard** | Conflit possible avec la conservation des preuves d'envoi (voir DICTIONNAIRE_DONNEES.md) |

### Glossaire à compléter

| Terme | Définition connue | À préciser |
|---|---|---|
| **F11** | Terme utilisé par les RH de la société. Dans le schéma : source d'« absence, annulation », et « F11 direct » = chemin de l'agent vers le planning | Signification exacte (formulaire, procédure, événement ?) et où l'information est saisie |

## Conséquences pour la suite

- **Ordre de construction proposé** (à valider) : 1) modèle intérimaire et documents manquants, 2) missions et planning, 3) règle de suppression et prévenance, 4) messagerie réelle avec file « à valider », 5) DPAE et contrats, 6) agent IA qui orchestre le tout, 7) branchement Tempo. L'agent vient après les briques qu'il doit orchestrer.
- **Données sensibles.** RIB et numéro de sécurité sociale imposent chiffrement, journal d'accès et rôles avant toute donnée réelle (US-F3 et US-G1/G2 deviennent bloquantes).
- **Contrôle humain.** Le schéma exige un clic avant les contrats et avant l'envoi : l'agent prépare, l'humain valide. Confirmé pour Tempo : l'agent n'y écrit pas directement, il propose et l'utilisateur valide. À garder comme règle de conception, notamment pour l'AI Act.
- **Périmètre.** Ce schéma décrit ce que fera le logiciel et ne remplace pas Work 2000 ; les documents existants (cahier des charges, MCD, API) restent la base et seront étendus.
- **Cohérence avec la charte.** La couleur d'alerte du schéma (pièce manquante) doit suivre la règle de la [charte](CHARTE_GRAPHIQUE.md): icône et libellé, jamais la couleur seule.

Aucune de ces briques n'est spécifiée en détail ni implémentée ; ce document sert à valider le périmètre avant de réécrire les user stories, le MCD et l'API.
