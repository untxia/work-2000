# User stories — Work 2000

Statut : **Livré** = l'API le permet aujourd'hui (voir [ENDPOINTS.md](ENDPOINTS.md)) ; **À faire** = rien n'existe encore. Il n'y a pas d'interface web à ce jour : « Livré » signifie « faisable via l'API ». Priorité MoSCoW : **M** indispensable, **S** important, **C** souhaitable.

## Acteurs

| Acteur | Rôle |
|---|---|
| **Recruteur** | Utilisateur quotidien de l'agence : crée des périmètres, choisit et envoie des profils |
| **Responsable d'agence** | Pilote l'activité, administre les paramètres, répond aux demandes RGPD |
| **Candidat** | Personne sourcée ; n'utilise pas l'outil mais a des droits (consentement, oubli) |
| **Entreprise utilisatrice** | Client qui reçoit les profils ; n'utilise pas l'outil |

## Épic A — Périmètres de recherche

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-A1 | En tant que **recruteur**, je veux créer un périmètre (métier, code ROME, lieu, rayon, expérience) afin de décrire une mission à pourvoir. | La localisation est obligatoire. Le périmètre apparaît dans la liste. | M | Livré |
| US-A2 | En tant que **recruteur**, je veux modifier ou supprimer un périmètre afin de corriger un besoin qui évolue. | Seuls les champs envoyés sont modifiés. La suppression demande une confirmation et conserve l'historique des envois. | M | Livré |
| US-A3 | En tant que **recruteur**, je veux lier des compétences obligatoires ou optionnelles à un périmètre afin d'écarter les profils inadaptés. | Une compétence ne se lie qu'une fois. Une compétence obligatoire manquante met le score à 0. | M | Livré |
| US-A4 | En tant que **recruteur**, je veux créer une compétence dans le référentiel afin de pouvoir l'utiliser. | Le nom est unique (doublon refusé). | S | Livré |

## Épic B — Matching explicable

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-B1 | En tant que **recruteur**, je veux voir les meilleurs candidats d'un périmètre, triés par score, afin de gagner du temps. | Seuil réglable (60 par défaut), limite réglable (20 par défaut). Score affiché en chiffres avec couleur **et** libellé. | M | Livré |
| US-B2 | En tant que **recruteur**, je veux déplier le détail du score afin de comprendre pourquoi un candidat est bien ou mal classé. | 5 lignes : critère, poids, valeur, commentaire. Le total est la somme pondérée. | M | Livré |
| US-B3 | En tant que **recruteur**, je veux recalculer les scores d'un périmètre afin de tenir compte des nouveaux candidats. | Le nombre de matchings recalculés est affiché ; un second calcul met à jour, ne duplique pas. | M | Livré |
| US-B4 | En tant que **candidat**, je veux qu'on puisse m'expliquer mon score afin d'exercer mon droit à explication (AI Act). | Le détail par critère est consultable pour tout matching. | M | Livré |
| US-B5 | En tant que **responsable**, je veux ajuster les poids des critères sans toucher au code afin d'adapter le scoring à mon agence. | Poids modifiables, somme = 100 %, historique des changements. | C | À faire |

## Épic C — Candidats, consentement et interdictions

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-C1 | En tant que **recruteur**, je veux créer et modifier une fiche candidat afin de constituer mon vivier. | Email unique (409 si doublon). Disponibilité « indisponible » par défaut. | M | Livré |
| US-C2 | En tant que **recruteur**, je veux enregistrer le consentement du candidat afin de pouvoir envoyer son profil. | Date de consentement horodatée automatiquement. Sans consentement, l'envoi est refusé (403). | M | Livré |
| US-C3 | En tant que **candidat**, je veux être supprimé sur demande afin d'exercer mon droit à l'oubli. | Nom, email et téléphone sont anonymisés ; le candidat disparaît des listes ; l'historique des envois reste. | M | Livré |
| US-C4 | En tant que **recruteur**, je veux interdire un candidat chez une entreprise afin d'éviter un conflit ou un refus connu. | Une seule interdiction par couple candidat/entreprise. Toute tentative d'envoi est bloquée avec la raison. | M | Livré |
| US-C5 | En tant que **recruteur**, je veux lever une interdiction afin de rétablir un candidat. | L'envoi redevient possible. | S | Livré |
| US-C6 | En tant que **recruteur**, je veux importer des CV depuis LinkedIn afin de ne pas ressaisir. | Import avec dédoublonnage par email. | C | À faire |

## Épic D — Entreprises utilisatrices

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-D1 | En tant que **recruteur**, je veux créer et modifier une entreprise cliente (contact, secteur, adresse) afin de lui adresser des profils. | L'email de contact est obligatoire et valide. | M | Livré |
| US-D2 | En tant que **recruteur**, je veux marquer une entreprise comme « refuse les profils » avec un motif afin de ne plus lui en envoyer. | Tout envoi vers elle est bloqué et affiche le motif. | M | Livré |
| US-D3 | En tant que **recruteur**, je veux réactiver une entreprise afin de reprendre les envois. | `accepte_profils` repasse à vrai ; le motif reste visible dans l'historique. | S | Livré (via modification) |

## Épic E — Envoi de profils

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-E1 | En tant que **recruteur**, je veux envoyer un profil à une entreprise pour un périmètre afin de répondre à sa demande. | Envoi créé seulement si consentement, aucun blocage et score ≥ seuil (60). Le message est généré depuis le modèle. | M | Livré |
| US-E2 | En tant que **recruteur**, je veux être prévenu **avant** l'envoi si celui-ci est bloqué, avec la raison en toutes lettres, afin de ne pas perdre de temps. | Raisons possibles : interdiction, refus de l'entreprise, doublon, consentement absent, score insuffisant. | M | Livré (côté API) |
| US-E3 | En tant que **recruteur**, je veux qu'un même profil ne parte jamais deux fois chez la même entreprise pour le même périmètre afin d'éviter les doublons. | Le deuxième envoi est refusé (409). | M | Livré |
| US-E4 | En tant que **recruteur**, je veux suivre le statut des envois (en attente, envoyé, lu, accepté, rejeté) afin de relancer au bon moment. | Filtre par statut, tri du plus récent au plus ancien, pagination. | M | Livré |
| US-E5 | En tant que **recruteur**, je veux mettre à jour le statut d'un envoi afin de refléter la réponse de l'entreprise. | Chaque changement s'ajoute au journal RGPD avec la date. | M | Livré |
| US-E6 | En tant que **recruteur**, je veux que le message parte réellement par email, SMS ou WhatsApp afin de ne rien envoyer à la main. | Message préparé, relu, validé d'un clic (ou par lot) ; statut et raison d'échec conservés ; l'envoi de profil passe à « envoyé ». **Seuls les mails (SMTP) partent réellement** : SMS et WhatsApp attendent le choix d'un fournisseur. | M | Livré pour les mails, à faire pour SMS et WhatsApp |
| US-E7 | En tant que **recruteur**, je veux envoyer à la volée une demande de disponibilité au candidat afin de le confirmer avant de le proposer. | Modèle « confirmation_candidat » envoyé depuis Messages (livré) ; réponse tracée (à faire : l'envoi est à sens unique). | S | Partiel |
| US-E8 | En tant que **recruteur**, je veux prévenir une entreprise qu'aucun candidat n'a été trouvé afin de rester réactif. | Modèle « aucun_candidat » disponible dans Messages. | C | Livré |

## Épic F — Conformité et traçabilité

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-F1 | En tant que **responsable**, je veux relire pour chaque envoi qui, quoi, quand et sur quelle base de consentement afin de répondre à un contrôle. | Journal consultable par envoi. | M | Livré (champ texte) |
| US-F2 | En tant que **responsable**, je veux une table d'audit dédiée et non modifiable afin de prouver l'intégrité du journal. | Table d'audit en ajout seul. | S | À faire |
| US-F3 | En tant que **responsable**, je veux que email et téléphone soient chiffrés afin de protéger les données sensibles. | Chiffrement au repos. | S | À faire |

## Épic G — Accès, pilotage et administration

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-G1 | En tant que **recruteur**, je veux me connecter avec mon compte afin que mes actions soient attribuées. | Connexion par email et mot de passe, jeton de durée limitée, déconnexion, blocage après échecs répétés. Clé de service conservée pour les automatismes. | M | Livré |
| US-G2 | En tant que **responsable**, je veux des rôles (admin, recruteur, lecteur) afin de limiter les droits. | Administrateur, recruteur et lecture seule ; un lecteur ne peut rien écrire (403) ; gestion des comptes réservée aux administrateurs. | S | Livré |
| US-G3 | En tant que **responsable**, je veux un tableau de bord (envois du mois, taux d'acceptation, temps gagné) afin de piloter. | Chiffres + export CSV/PDF. | S | À faire |
| US-G4 | En tant que **responsable**, je veux configurer les canaux de messagerie et tester l'envoi afin d'activer l'automatisation. | Écran Paramètres → Messagerie avec bouton « Tester ». | S | À faire |
| US-G5 | En tant que **responsable**, je veux modifier les modèles de messages afin de coller à mon ton. | Variables validées avant enregistrement. | C | À faire |

## Épic H — Écosystème Tempo et CVLink

Tout est **À faire** et **à cadrer** : le périmètre de l'échange avec Tempo n'est pas défini, CVLink est un projet distinct en cours.

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-H1 | En tant que **recruteur**, je veux que Work 2000 échange avec Tempo afin de ne pas ressaisir mes données. | Données, sens et fréquence de l'échange définis avec l'équipe Tempo ; erreurs d'échange visibles. | M | À faire (à cadrer) |
| US-H2 | En tant que **recruteur**, je veux retrouver dans Work 2000 le statut d'un candidat ou d'un envoi mis à jour depuis Tempo afin d'avoir une vue unique. | Statut synchronisé, date de dernière synchronisation affichée. | S | À faire (à cadrer) |
| US-H3 | En tant que **recruteur**, je veux que les candidats issus de CVLink arrivent dans Work 2000 sans doublon afin de les proposer aux entreprises. | Dédoublonnage par email ; consentement repris ou redemandé. | S | À faire (à cadrer) |
| US-H4 | En tant que **responsable**, je veux, à terme, une vue commune Work 2000, CVLink et Tempo afin de piloter sans changer d'outil. | Forme du rapprochement décidée (intégration, socle commun ou produit unique). | C | À faire (à décider) |

## Épic I — Intérimaires, pièces et planning

Socle côté serveur du [schéma fonctionnel](SCHEMA_FONCTIONNEL.md). « Livré » = faisable via l'API ; l'interface reste à construire à partir des maquettes.

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-I1 | En tant que **recruteur**, je veux créer la fiche d'un intérimaire (identité, contact, permis, RIB, numéro de sécu) afin de constituer son dossier. | Email unique ; IBAN et numéro de sécu contrôlés avant enregistrement ; lien facultatif avec un candidat. | M | Livré |
| US-I2 | En tant que **responsable**, je veux que RIB et numéro de sécu soient chiffrés et jamais affichés en clair afin de protéger ces données. | Valeurs illisibles en base ; l'API ne renvoie qu'une version masquée ; sans clé de chiffrement, accès refusé (503) plutôt qu'écriture en clair. | M | Livré |
| US-I3 | En tant que **recruteur**, je veux enregistrer les pièces reçues avec leur échéance afin de savoir ce qui manque. | Types de pièce contrôlés ; le permis n'est exigé que s'il est déclaré. Le fichier lui-même n'est pas stocké. | M | Livré |
| US-I4 | En tant que **recruteur**, je veux voir les données et pièces manquantes ou expirées d'un intérimaire afin de relancer (alerte « pièce manquante »). | Liste des données, pièces manquantes et pièces expirées ; indicateur « dossier complet ». | M | Livré |
| US-I5 | En tant que **recruteur**, je veux créer une mission (client, métier, lieu, dates, postes) et suivre son statut afin de gérer les besoins. | Dates cohérentes ; statuts ajoutée, en cours, finie, annulée ; une mission finie ou annulée ne change plus. | M | Livré |
| US-I6 | En tant que **recruteur**, je veux voir qui est disponible pour une mission afin de proposer les bons intérimaires. | Exclut les intérimaires déjà pris sur un créneau validé qui chevauche ; indique dossier complet et consentement. | M | Livré |
| US-I7 | En tant que **recruteur**, je veux proposer un intérimaire sur une mission puis le valider d'un clic afin de garder le contrôle. | Proposition sans effet sur le planning ; validation refusée en cas de chevauchement ou de postes pourvus ; alertes de dossier affichées sans bloquer. | M | Livré |
| US-I8 | En tant que **recruteur**, je veux consulter le planning d'un intérimaire afin de connaître ses missions et créneaux. | Créneaux proposés et validés, filtrables par période, du plus proche au plus lointain. | M | Livré |
| US-I9 | En tant que **recruteur**, je veux qu'annuler une mission libère tous ses créneaux afin que le planning reste juste. | Toutes les affectations passent à « annulée ». | S | Livré |
| US-I10 | En tant que **recruteur**, je veux un canal habituel pour chaque contact, modifiable à chaque envoi afin de gagner du temps. | Champ sur candidat, entreprise et intérimaire ; valeurs email, SMS, WhatsApp. **L'envoi réel n'est pas encore branché.** | S | Livré (champ seulement) |
| US-I11 | En tant que **responsable**, je veux que les personnes sans contact depuis 2 ans soient prévenues puis supprimées afin de respecter le RGPD. | Liste des personnes à prévenir et à supprimer ; prévenance enregistrée puis préavis de 30 jours ; un nouveau contact annule la prévenance ; un intérimaire en mission n'est jamais supprimé ; suppression confirmée et irréversible. L'envoi automatique du message de prévenance dépend de la messagerie (non branchée). | M | Livré (prévenance saisie à la main) |

## Épic J — DPAE et contrats

Suivi des échéances avec validation humaine. Les documents ne sont ni générés ni transmis par l'application.

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-J1 | En tant que **recruteur**, je veux que la DPAE et les contrats d'une mission apparaissent avec leur échéance dès que j'ai validé l'intérimaire afin de ne rien oublier. | Trois formalités créées une seule fois par affectation ; échéance calculée ; délai affiché en toutes lettres (en retard, bientôt, dans les délais). | M | Livré |
| US-J2 | En tant que **responsable**, je veux qu'un humain valide chaque formalité avant qu'elle soit considérée prête afin de garder le contrôle. | Valideur et date conservés ; DPAE refusée sans numéro de sécurité sociale ; transmission possible seulement après validation. | M | Livré |
| US-J3 | En tant que **recruteur**, je veux noter qu'un document est parti, avec sa référence, afin de garder la preuve. | Date et référence (accusé de réception, numéro de contrat) enregistrées. | S | Livré |
| US-J4 | En tant que **recruteur**, je veux que le contrat soit généré à partir de la mission afin de gagner du temps. | Modèle de contrat rempli, relu avant envoi. | S | À faire |
| US-J5 | En tant que **recruteur**, je veux que la DPAE soit transmise directement afin de ne pas la ressaisir. | Données complètes (naissance, nationalité) et accès au service officiel. | C | À faire |
| US-J6 | En tant que **responsable**, je veux être prévenu avant une échéance afin d'éviter un retard. | Rappel par message ou notification, jours fériés pris en compte. | S | À faire |

## Épic K — Annonces, absences et dernière minute

Évolutions du schéma fonctionnel (version 2 du 12 octobre 2026).

| ID | Histoire | Critères d'acceptation | Prio | Statut |
|---|---|---|---|---|
| US-K1 | En tant que **recruteur**, je veux que l'agent prépare l'annonce d'une mission pour les bons intérimaires afin de les prévenir vite. | Un message par personne proposable, pré-rempli ; rien ne part sans clic de validation ; personne n'est annoncé deux fois. | M | Livré |
| US-K2 | En tant que **recruteur**, je veux signaler l'absence d'un intérimaire afin que le créneau soit libéré et remplacé. | Créneau libéré, formalités non transmises annulées, remplaçant proposé (à valider), l'absent n'est pas reproposé. | M | Livré |
| US-K3 | En tant que **recruteur**, je veux repérer les missions de dernière minute afin de traiter tout de suite DPAE et contrats. | Badge « dernière minute » quand la mission commence dans moins de 48 h ; validation humaine maintenue. | M | Livré |
| US-K4 | En tant que **recruteur**, je veux que l'absence vienne directement du système des RH afin de ne pas la ressaisir. | Lien avec la source « F11 » ; définition de F11 à écrire. | S | À faire |
| US-K5 | En tant que **recruteur**, je veux savoir qui a répondu « intéressé » à une annonce afin de composer le planning. | Réponses reçues et rattachées à la mission. | S | À faire |

## Parcours principal (bout en bout)

1. Le recruteur crée un **périmètre** « Boucher, Pau, 30 km, 2 ans ».
2. Il lie les compétences obligatoires (US-A3) et affiche les **candidats classés** (US-B1).
3. Il ouvre le **détail du score** du meilleur profil (US-B2).
4. Il choisit l'**entreprise** cible ; l'outil vérifie les blocages (US-E2).
5. Il clique sur **Envoyer le profil** (US-E1) ; l'envoi et son journal sont enregistrés.
6. Il **suit le statut** jusqu'à la réponse de l'entreprise (US-E4, US-E5).
