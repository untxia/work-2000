# Schéma fonctionnel — Logiciel intérim avec agent IA

Transcription du schéma « Logiciel intérim avec agent IA » (version 2 du 12 octobre 2026, **à valider** ; la première version est dans l'historique git), rapprochée de l'existant. Source : [schema_logiciel_interim_ia.pdf](schema_logiciel_interim_ia.pdf). Ce schéma sert de cible ; il est plus large que le Work 2000 actuel (sourcing et matching).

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
    IA <-- "F11 direct" --> PLAN["Planning intérimaires<br/>Missions, créneaux"]
    IA --> DPAE["DPAE et contrats<br/>Dans les délais légaux"]
    PLAN -. "Mission de dernière minute" .-> DPAE
    DPAE --> VALID["Clic de validation<br/>Contrôle humain"]
    PLAN -- "Mission validée :<br/>messages préparés" --> JOB
    IA -- "Création d'annonce auto<br/>et envois auto après clic validation" --> JOB
    subgraph JOB["Job board messagerie · vers client ou intérimaire"]
        direction LR
        MSG["Message<br/>Pré-rempli auto"] --> DEST["Destinataire<br/>Tous ou nommés"] --> CANAL["Canal<br/>SMS, WhatsApp, mail"] --> CLIC["Clic pour valider<br/>Puis envoi auto"]
    end
```

Le schéma pose deux garde-fous: la **règle légale** (suppression 2 ans après le dernier contact avec prévenance, délais DPAE et contrats) et le **contrôle humain par un clic** avant les contrats et avant tout envoi.

## Ce qui existe déjà et ce qui manque

| Brique du schéma | Dans Work 2000 aujourd'hui | Écart |
|---|---|---|
| **Qui est dispo dans le périmètre** | Scoring de matching (candidats) et **disponibilité par créneau** (intérimaires) : livrés (API) | Pas de calendrier de disponibilité déclaré par l'intérimaire |
| **Message pré-rempli** | **Livré** : 5 modèles (dont mission confirmée et prévenance de suppression), texte libre, retouche avant envoi | Variables de modèle saisies à la main (pas encore tirées de la mission) |
| **Canal SMS / WhatsApp / mail** | **Livré côté application** : canal habituel par contact, modifiable à chaque message ; fournisseurs derrière une interface (`aucun`, `journal`, `smtp`) | **Seuls les mails (SMTP) peuvent réellement partir** : fournisseur SMS et WhatsApp à choisir et brancher |
| **Clic pour valider** | **Livré** : file « à valider » (écran Messages), validation unitaire ou par lot, refus, échec avec raison et renvoi | Aucune planification ni relance automatique |
| **Destinataire : tous ou nommés** | **Livré** : un ou plusieurs candidats, intérimaires ou entreprises, « Tous » ou une sélection | Pas de listes enregistrées ni de ciblage par critère |
| **Agent IA** | **Première version à règles livrée** : classe et propose des intérimaires, explique chaque proposition, un humain valide ; serveur MCP exposant 9 outils à un assistant | Pas de modèle de langage ; ne regroupe pas encore les événements (mission terminée, absence F11) ni les données de Tempo |
| **Suppression auto à 2 ans** | **Livré (API et écran Conformité)** : échéances, prévenance enregistrée, préavis de 30 jours, purge simulée ou réelle, commande planifiable | L'envoi du message de prévenance est manuel tant que la messagerie n'est pas branchée ; entreprises non couvertes ; définition de « contact » à confirmer |
| **Nouveaux candidats / sociétés + consentement** | Consentement candidat horodaté ; entreprise sans consentement | Pas de consentement côté société ; pas de contrôle « avant Tempo » |
| **Intérimaires : nom, RIB, sécu, permis** | **Livré (API)** : fiche, RIB et numéro de sécu chiffrés et masqués, contrôle de validité | Interface ; rotation de clé de chiffrement ; stockage des fichiers de pièces |
| **Pièce manquante ⚠** | **Livré (API)** : route dossier (données, pièces manquantes et expirées) | Alerte à l'écran ; relance automatique |
| **Planning intérimaires (missions, créneaux)** | **Livré (API)** : missions, affectations proposées puis validées, détection des chevauchements, qui est dispo | Interface ; événements « mission ajoutée ou finie » à brancher sur l'agent IA |
| **DPAE et contrats dans les délais** | **Suivi livré** : échéances calculées à la validation d'une affectation, alerte de retard, validation humaine puis transmission tracée | Documents non générés ni transmis ; données manquantes pour une vraie DPAE ; délais à confirmer ; jours fériés ignorés |
| **Tempo** | Rien | Branchement à cadrer (voir [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md), 5.3) |
| **F11 (absence, annulation)** | **Traité sans le nom F11** : « Signaler une absence » libère le créneau, annule les formalités non transmises et fait proposer un remplaçant à valider | Définition exacte de F11 à écrire ; l'absence se saisit à la main (pas de lien direct avec le système des RH) |
| **Création d'annonce auto et envois auto après clic** | **Livré** : « Préparer l'annonce » crée un message par personne proposable (modèle « annonce de mission »), à valider dans Messages ; pas d'annonce en double | Pas de publication sur un site d'offres ; pas de réponse « intéressé » suivie |
| **Planning ↔ agent à double sens (F11 direct)** | **Livré** dans les deux sens : l'agent propose vers le planning, une absence ou une annulation revient vers l'agent qui propose un remplaçant | L'agent ne réagit pas seul : il faut déclencher |
| **Mission de dernière minute** | **Livré** : formalités créées à la validation, badge « dernière minute » sous 48 h | Pas de génération des documents (question 9) |

## Points à confirmer

Les trois questions du schéma lui-même, plus celles que le rapprochement soulève. Colonne « Réponse » : ce que vous avez indiqué le 12 octobre 2026.

| # | Question | Réponse | Pourquoi c'est important |
|---|---|---|---|
| 1 | « Légal » = RGPD (consentement des nouveaux candidats et sociétés avant Tempo) ? | **Oui, c'est le RGPD** | Fixe où se place le contrôle de consentement dans le flux |
| 2 | Le texte de la bulle « Mission ajoutée ou finie » est-il le bon ? | **Oui.** C'est l'IA qui s'en charge et qui renvoie vers le planning des intérimaires, quand une mission est ajoutée (nouvelle ou déjà existante) ou terminée | Définit les événements qui alimentent le planning |
| 3 | Canal d'envoi : fixe par contact, ou choisi à chaque envoi ? | **Les trois canaux sont bien SMS, WhatsApp et mail.** Reste ouvert : comment le canal est choisi (fixe par contact, à chaque envoi, ou les deux), et si un message peut partir sur plusieurs canaux à la fois | Aujourd'hui il est choisi à chaque envoi ; un canal préféré par contact serait un nouveau champ |
| 4 | Qu'est-ce que **F11** ? | **Terme utilisé par les RH dans la société.** Définition précise à écrire (glossaire ci-dessous) | Il apparaît trois fois dans le schéma ; ne pas l'interpréter au-delà |
| 5 | « Tempo délègue » à l'agent : quoi exactement, et l'agent peut-il écrire dans Tempo ? | **L'agent n'écrit pas directement dans Tempo** : il crée et propose, l'utilisateur du logiciel valide. Ce que Tempo « délègue » exactement reste à préciser | Sens de l'échange : Tempo vers l'agent, puis proposition validée par un humain |
| 6 | Ce schéma remplace-t-il Work 2000 ? | **Non.** Il sert à définir ce que fera exactement le logiciel en cours de création. CVLink est mis de côté et sera peut-être mis en place plus tard | Un seul produit, ou plusieurs applications branchées à Tempo |
| 7 | « 2 ans après le dernier contact » : qu'est-ce qu'un contact (message, mission, appel) ? | **À voir plus tard** | Définit la date qui déclenche la suppression |
| 8 | La suppression à 2 ans s'applique-t-elle aussi aux envois et aux messages déjà tracés ? | **À voir plus tard** | Conflit possible avec la conservation des preuves d'envoi (voir DICTIONNAIRE_DONNEES.md) |
| 9 | **Mission de dernière minute** : DPAE et contrat générés tout de suite depuis le planning, avec clic de validation ? | **À confirmer.** Aujourd'hui les formalités sont créées dès la validation de l'affectation (donc tout de suite) et signalées « dernière minute » quand la mission commence dans moins de 48 h ; la validation humaine est maintenue. Les documents ne sont pas générés | Détermine si l'on génère aussi les documents et sous quel délai |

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
