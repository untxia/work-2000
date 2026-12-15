# Cahier de bord — Vyra (livré pour Work 2000)

Journal de ce qui est fait, décidé et reste à faire. **Règle de tenue :** à chaque lot de travail, ajouter une entrée en haut (la plus récente d'abord) avec la date, ce qui a été fait, les décisions prises, ce qui reste ouvert, et les commits concernés. L'entrée se rédige avant le commit.

## État actuel (15 décembre 2026)

| Domaine | État |
|---|---|
| Sourcing et matching (périmètres, scoring explicable, envois de profils) | Livré (API) |
| Intérimaires, pièces, missions, planning | Livré (API) ; 71 tests API au total |
| Interface web | **Livrée pour tous les domaines actuels** : à valider, messages, missions, intérimaires, candidats, entreprises, périmètres, envois, conformité, comptes, échéances, planning (80 tests) ; **recherche et pagination** sur candidats, intérimaires, entreprises et missions ; les autres listes restent limitées à 100 |
| Messagerie (SMS, WhatsApp, mail) | **File à valider livrée** (API et écran Messages), **envoi à plusieurs en un clic avec suggestions de l'agent** ; **mails (SMTP) et mails, SMS, WhatsApp par Brevo** (testé avec de faux appels, pas encore avec un vrai compte) ; pas de réponses reçues |
| Suppression à 2 ans avec prévenance | **Livré** (API, écran Conformité, commande) ; prévenance à envoyer à la main, entreprises non couvertes, purge à planifier |
| DPAE et contrats | **Suivi livré** (échéances, validation humaine, transmission) ; **contrat de mission généré et signé en ligne** (voir « Contrats signés ») ; DPAE et contrat de mise à disposition non générés, rien n’est transmis automatiquement |
| Agent IA | **Première version à règles livrée** (propositions classées et expliquées, validation humaine) ; pas de modèle de langage |
| Agent IA : apprentissage | **Livré** : il ajuste seul ses critères d'après les décisions humaines, sans API ni jeton ; écran « Ce que l'agent a appris » ; pas de lecture de texte libre |
| Agent IA : veille | **Livré** : dossiers (dont visite médicale, CACES, habilitation électrique), contrats et formalités, RGPD, planning (absences, postes, repos 11 h, 48 h, période d'essai) ; apprend de « utile / pas pertinent » ; mail des urgences (fournisseur de mail à brancher) |
| **Espace personnel** (intérimaires, candidats) | **Livré** (API et interface) : invitation par lien, connexion, planning de la semaine avec « Je suis là / Je ne peux pas », déclaration et retrait des absences, dépôt de pièces (RIB, numéro de sécu, fichiers chiffrés) contrôlées par l'agence, profil et consentement ; **Signalements** côté agence ; pas encore essayé par de vraies personnes |
| **Relevés d'heures** | **Livré** (API et interface) : saisie par l'intérimaire (ou l'agence), validation ou contestation par l'entreprise (portail) ou l'agence, heures manquantes, export CSV des heures validées |
| **Portail entreprise** | **Livré** : lien secret révocable (90 jours, sans compte), expression des besoins (mission `origine=entreprise`, l'agent propose des profils), validation des heures |
| **Contrats signés** | **Livré** : contrat de mission généré par modèle fixe depuis une formalité validée, signature par code à 6 chiffres reçu par mail (signature simple, pas qualifiée) ; texte, pas PDF ; modèle à faire valider par un juriste |
| **Coffre-fort, acomptes, messages, agenda** | **Livré** : bulletins et documents chiffrés, demandes d'acompte (décision seulement, pas de paiement), messages à l'agence, itinéraire et export `.ics` du planning |
| Agent : demandes et contrats | **Branché** : catégorie « Demandes et heures » dans la veille, effacement RGPD étendu (contrats signés gardés) |
| Agent : rappels | **Livré** : prépare les rappels (contrat à signer, heures à saisir ou à valider), l'humain valide ; à planifier par cron ; pas de rappel de signature côté entreprise |
| Tableau de bord | **Mis à jour** : demandes, heures à valider, bloc « Heures et contrats en retard » |
| Branchement Tempo | À cadrer |
| CVLink | Mis de côté |

## Questions ouvertes

- Où stocker les fichiers des pièces quand le volume montera (aujourd'hui chiffrés en base, 3 Mo, 20 par personne) ?
- Un candidat doit-il voir autre chose que son profil (offres, suivi de candidature) ?
- Parmi les idées inspirées de Skello (pointage et relevé d'heures validé par le client, compteurs d'heures et alertes légales, congés avec validation, échange de créneaux, export paie), lesquelles en premier ?
- Le doublon d'envoi doit-il être détecté par entreprise (comportement actuel) ou par entreprise et périmètre (ce que la base impose) ?
- Faut-il calculer la distance réelle entre villes pour la localisation et le rayon (aujourd'hui : comparaison de noms) ?
- Une compétence obligatoire manquante doit-elle exclure le candidat (score global à 0) ou seulement baisser le critère ?
- Qu'est-ce qu'un « dernier contact » pour le délai de 2 ans (message, mission, appel) ?
- La suppression à 2 ans touche-t-elle aussi les envois et messages déjà tracés ?
- Un message peut-il partir sur plusieurs canaux à la fois, ou toujours sur un seul (aujourd'hui : un seul) ?
- Compte Brevo à ouvrir (clé d'API, expéditeur SMS, WhatsApp Business) ; faut-il garder Brevo pour WhatsApp en production ?
- Que « délègue » exactement Tempo à l'agent ?
- Mission de dernière minute : faut-il aussi générer les documents (DPAE, contrat) tout de suite, et sous quel délai ?
- **Contrats signés** : combien de temps garder les contrats signés et les bulletins après la demande d'effacement d'une personne (aujourd'hui : contrats signés conservés) ? À faire confirmer par le juridique.
- **Signature** : la signature simple par code mail suffit-elle, ou faut-il un prestataire de signature qualifiée (eIDAS) ?
- **Contrat** : le modèle de texte doit être relu par un juriste ; faut-il aussi générer le contrat de mise à disposition et la DPAE, et sortir un PDF ?
- **Acomptes** : plafond (300 € par défaut) et circuit de versement à confirmer avec la paie.
- **Portail** : un lien par entreprise suffit-il, ou faut-il des comptes par personne ?
- Durée de conservation des envois après suppression d'un candidat.

---

## 2026-12-15 (suite) — Rappels automatiques, tableau de bord, README

Demande de Chris : rappel automatique des signatures de contrat (intérimaires et clients) et des relevés d'heures à remplir ou à valider par le client, **gérés par l'agent**.

**Fait**
- `services/rappels.py` : l'agent regroupe les constats de la veille par personne ou entreprise et **prépare** des messages à valider (modèles `rappel_signature_contrat`, `rappel_heures_a_saisir`, `rappel_heures_a_corriger`, `rappel_validation_heures`). Anti-spam : un rappel tous les 2 jours, 3 au plus en 14 jours, rien si un rappel attend déjà validation, rien sans consentement ni coordonnées, rien pour un point jugé « inutile ».
- `POST /agent/rappels`, commande planifiable `python -m app.services.rappels`, bouton « Préparer les rappels de l'agent » dans Messages.
- Tableau de bord : compteurs « demandes » et « relevés d'heures à valider », nouveau bloc « Heures et contrats en retard ».
- README : fonctionnalités du lot Armado, de l'agent et limites.
- Tests : API 436, interface 331 ; `ruff`, `typecheck`, `lint`, `build` passent.

**Décisions**
- L'agent ne fait que préparer : un humain valide chaque envoi (« il propose, un humain valide »).
- Pas de rappel de signature côté entreprise : le contrat de mise à disposition n'est pas généré par Vyra ; les rappels client portent sur les heures.
- Le lien du portail n'est jamais renvoyé (stocké haché) : le rappel invite à le réutiliser ou à répondre.

**Ouvert** : planifier la commande (cron sur le serveur) ; générer ou non le contrat de mise à disposition pour pouvoir relancer sa signature.

**Commits** : branche `feat/lot-armado` (lot Armado + rappels).

---

## 2026-12-15 — Lot « Armado » : heures, portail entreprise, contrats signés, coffre-fort, demandes

Demande de Chris : reprendre ce que fait Armado (plateforme de dématérialisation de l'intérim) dans Vyra, **branché sur l'agent** pour le RGPD, les demandes des entreprises et les contrats.

**Fait**
- **Relevés d'heures** (`releve_heures`) : saisis par l'intérimaire ou l'agence, validés ou contestés par l'entreprise ou l'agence ; `/releves` (liste, manquants, export CSV des heures validées) ; écran « Relevés d'heures ».
- **Portail entreprise** (`acces_entreprise`, `/portail`) : lien secret (empreinte sha256, 90 jours, révocable, jeton dans le fragment `#acces=`) ; l'entreprise exprime un besoin (crée une mission `origine=entreprise`, 20 ouverts au plus, l'agent propose des profils si `AGENT_PROPOSITION_AUTO`), suit ses missions, valide ou conteste les heures. Carte « Portail entreprise » sur la fiche entreprise.
- **Contrats signés** (`contrat`) : texte généré par un **modèle fixe** (jamais par l'IA) depuis une formalité `contrat_mission` validée par un humain ; signature par **code à 6 chiffres envoyé par mail** (haché, 10 min, 5 essais, renvoi toutes les 60 s) ; empreinte sha256 ; à la signature la formalité passe à `transmis`. Bouton « Générer le contrat » dans Échéances ; « Lire et signer » dans l'espace personnel.
- **Coffre-fort** (`document_coffre`) : bulletins et documents déposés par l'agence, chiffrés ; l'intérimaire les retrouve dans « Documents ».
- **Demandes** (`demande_acompte`, `message_agence`) : acompte en euros entiers (plafond `ACOMPTE_MAX_EUROS`, une seule demande en attente, décision seulement), message libre à l'agence ; écran « Demandes » côté agence avec compteur dans le menu et les notifications. **Itinéraire** et **export `.ics`** du planning.
- **Agent** : veille « Demandes et heures » (relevé manquant ou contesté, relevé non validé depuis plus de 3 jours, besoin d'entreprise, contrat non signé non masquable, acompte et message en attente) ; effacement RGPD étendu (coffre, messages, motifs, contrats non signés ; contrats signés gardés).
- Base : migrations 0018 à 0021 (vérifiées en montée, `alembic check`, descente et remontée) ; `docs/schema.sql` régénéré depuis les modèles (il avait pris du retard) ; dictionnaire, MLD, endpoints, architecture mis à jour.
- Interface : espace personnel (Heures, Documents, Demandes, itinéraire, agenda), agence (Relevés, Demandes, contrat, coffre, portail), page `/portail`.
- Tests : API 422, interface 330 ; `ruff`, `typecheck`, `lint` et `build` passent.

**Décisions**
- Signature électronique **simple** (pas eIDAS qualifiée) ; contrat en **texte** ; modèle à faire valider par un juriste.
- Acompte : on enregistre la décision, Vyra ne verse rien.
- Contrats signés **conservés** après effacement d'une personne (conservation légale), en attendant l'avis du juridique.
- « Disponibilités » d'Armado = les absences déjà présentes ; le portail n'a pas de comptes, seulement un lien secret.

**Ouvert** : voir « Questions ouvertes » (conservation des contrats, signature qualifiée, relecture du modèle, plafond d'acompte, comptes du portail). Brevo toujours pas essayé sur un vrai compte (le code de signature part par mail) ; branchement Tempo toujours à cadrer.

**Commits** : aucun pour l'instant (travail non commité).

## 2026-12-14 — Mode test sans connexion, heure de Paris, désinscription

**Fait**
- **Mode test** : la démonstration s'ouvre sans formulaire de connexion, en administrateur (`VYRA_MODE_TEST=1` dans `vercel.json`), pour la faire tester ; un bandeau le rappelle sur chaque page. Retirer la section `env` de `vercel.json` pour remettre la connexion.
- **Heure de Paris** partout : une seule fonction `heure.maintenant()` remplace les 55 appels à l'heure du serveur (UTC chez Vercel) ; les dates créées par l'API aussi. Dépendance `tzdata` ajoutée (Windows n'a pas la base des fuseaux) ; CI à l'heure de Paris.
- **RGPD, pièces d'identité** : gardées tant que la personne est inscrite, effacées avec tout le reste quand elle ne l'est plus. La personne peut maintenant **se désinscrire elle-même** depuis son espace (« Me désinscrire », avec confirmation) : tout est effacé et le compte fermé, sauf si une mission validée est en cours ou à venir.
- Tests : API 293, interface 317.

**Décisions** : fuseau de Paris ; pièces conservées le temps de l'inscription.

## 2026-12-05 — Relecture et audit de sécurité du dernier lot, corrections

**Fait** (équipe Buruzagi : relecteur et sécurité, en lecture seule, puis corrections)
- **Pièces** : une seule règle pour l'agence, l'espace personnel et la veille (`dossier.dernier_depot`, `etat_piece`) ; le dernier dépôt décide (une pièce remplacée ne compte plus) ; **un dossier n'est complet qu'avec des pièces vérifiées** par l'agence (avant, un dépôt non contrôlé suffisait et faisait gagner des points au classement).
- **Veille** : fin de période d'essai calculée par contrat (mission et intérimaire) et non par créneau ; les 48 h comptent aussi les créneaux déjà faits de la semaine ; un même point n'apprend qu'une fois (plusieurs clics ne poussent plus un type) ; **les obligations légales** (DPAE, contrats, suppression RGPD) **ne peuvent plus être masquées** ; l'urgence est calculée par l'API ; le **mail des urgences ne contient plus ni nom ni détail** (un motif d'absence peut contenir une donnée de santé).
- **Apprentissage** : le rejeu n'apprend plus de « refus » pour un créneau validé puis annulé ; un double clic ne provoque plus d'erreur.
- **Sécurité** : la simulation d'envoi n'écrit plus le lien ni l'adresse dans les journaux ; production reconnue sur Vercel même sans `APP_ENV` ; `openapi.json` masqué en production ; clé de service comparée sans erreur 500 ; téléchargement des pièces réservé aux administrateurs et recruteurs, et tracé ; noms de fichiers en écriture non latine retéléchargeables ; lien d'invitation non rendu pour un compte déjà utilisé ; en-têtes de sécurité dans `vercel.json`.
- **RGPD** : le droit à l'oubli efface aussi le compte d'espace personnel, les messages adressés à la personne, le texte libre de ses créneaux et les avis de la veille qui la visent ; l'activité dans l'espace personnel compte comme un contact ; avis de la veille effacés après 90 jours.
- **Interface** : « Sans préférence » efface vraiment le canal ; boutons désactivés pendant l'envoi ; vrai nom de fichier au téléchargement.
- Tests : API 290, interface 313.

**Reste à décider** (proposé, non fait) : mettre en base les compteurs d'échecs de connexion (migration) ; mettre à jour `react-router` (2 vulnérabilités « high », sans effet réel ici : pas de rendu serveur) ; invalider les jetons de connexion à un changement de mot de passe ; écrire une CSP ; confirmer les fuseaux horaires ; durée de conservation propre aux pièces d'identité et information au dépôt ; planifier la purge RGPD.

## 2026-11-21 — Veille : visite médicale, habilitations, 48 heures, période d'essai, mail des urgences

**Fait**
- Trois nouvelles pièces du dossier, avec date d'expiration : **visite médicale**, **CACES**, **habilitation électrique** (migration 0017). Elles ne comptent pas pour un dossier complet : c'est la veille qui les suit.
- Nouveaux contrôles de la veille :
  - visite médicale ou habilitation **périmée avant la fin d'une mission** (urgent) ;
  - **visite médicale non enregistrée** alors qu'une mission arrive ;
  - **plus de 48 heures** de créneaux dans une semaine (pauses déduites) ;
  - **fin de période d'essai** dans les 48 heures (2, 3 ou 5 jours travaillés selon la durée de la mission) : faire le point avec l'entreprise.
- **Récapitulatif des urgences par mail** aux administrateurs : bouton « Envoyer les urgences par mail » (écran Veille) et commande pour une tâche planifiée chaque matin (`python -m app.services.vigilance`, voir DEPLOIEMENT.md). Sans fournisseur de mail, l'écran dit pourquoi rien n'est parti.
- Tests : API 272, interface 312.

**À faire confirmer** : la durée de période d'essai retenue (règle générale de l'intérim), et le rythme du suivi médical des intérimaires (visite d'information et de prévention).

## 2026-11-21 — Veille de l'agent : il surveille tout le logiciel

**Fait**
- Nouvel écran **« Veille de l'agent »** (menu, compteur, cloche et tableau de bord) : l'agent passe tout Vyra en revue et liste ce qui demande une action, du plus urgent au moins urgent, avec **sa proposition** et le lien vers la fiche.
  - **Dossiers** : pièces ou données manquantes avant une mission validée, pièces qui expirent dans les 30 jours, dossiers incomplets, consentement absent alors qu'une mission arrive.
  - **Contrats et formalités** (les « dossiers pas signés ») : DPAE et contrats en retard ou à faire bientôt, DPAE bloquée faute de numéro de sécu.
  - **RGPD** : personnes à prévenir avant suppression, personnes à supprimer.
  - **Planning et vacances** : absence ou congés sur une mission validée, mission qui commence bientôt sans tout son monde, repos de 11 h non respecté.
- Il **apprend de vos retours**, sans API ni jeton : « Utile » fait monter ce type de point, « Pas pertinent » le fait descendre et le masque 30 jours. Il ne recopie aucune règle : il interroge les modules qui les portent.
- Migration 0016 (`agent_avis`) ; dictionnaire, MLD, `schema.sql`, endpoints, architecture à jour. Tests : API 266, interface 311.

**Limites** : voir « Pièges connus » (recalcul à chaque appel, durée hebdomadaire non contrôlée).

**Questions ouvertes** : quels autres contrôles l'agence attend (visite médicale, habilitations, CACES, fin de période d'essai) ? Faut-il prévenir par mail un responsable quand un point urgent apparaît ?

## 2026-11-21 — L'en-tête séparé de l'image de fond

**Fait**
- L'image de fond (illustration ou photo) **n'est plus reprise dans l'en-tête** : elle reste floutée derrière le contenu, et l'en-tête garde son propre habillage. Le décor de saison (avion et banderole, passants…) y redevient bien visible ; avant, la grande illustration de l'en-tête le couvrait.
- Textes des Paramètres et documentation mis à jour.

## 2026-11-21 — Décor de saison refait : de vraies scènes animées

**Fait**
- Les emojis sont remplacés par des **scènes illustrées** (dessins SVG animés) : un **avion à hélice tire une banderole** avec le message du mois (le **traîneau du Père Noël et ses rennes** en décembre) ; des **passants marchent** (jambes et bras qui balancent) avec les accessoires du mois ; véhicules et météo selon la saison.
- Par mois : janvier feux d'artifice, confettis et chapeaux de fête ; février cœurs et ballon en cœur ; mars fleurs qui poussent et oiseaux ; Pâques lapin qui saute et œufs ; avril giboulées, parapluies et papillons ; mai soleil, vélo et muguet ; juin fin d'école (cartables, toque de diplômé) ; juillet mer, vagues, voilier, planche de surf ; août montagnes et randonneur ; septembre bus scolaire, enfants et feuilles ; octobre rose (rubans et ballons roses, passants en rose) ; **Movember (passants moustachus, banderole « Movember : agissons pour la santé des hommes » avec une moustache)** ; décembre (dès le 1er) neige, guirlande, sapins, bonnets et cadeaux.
- Couleurs du décor en variables `--saison-*` (`styles/vyra.css`) ; « animations réduites » ne garde que la phrase du mois.
- Tests : interface 308.

**Note** : dans le terminal Bash de cette machine, l'outil qui condense les sorties fait échouer Vitest (« failed to find the runner ») ; `npm test` lancé depuis PowerShell ou un terminal normal passe.

## 2026-11-21 — L'agent apprend tout seul ; décor de saison dans l'en-tête

**Fait**
- **Apprentissage de l'agent, sans API ni jeton.** L'agent classait avec 4 poids fixes. Il en a maintenant 7 (même ville, dossier complet, contact récent, canal connu, déjà venu chez cette entreprise, a déjà fait ce métier, aucune absence) et **ajuste ces poids tout seul** : valider une proposition ou un « je suis là » est un exemple positif ; refuser une proposition, une absence ou un « je ne peux pas » est un exemple négatif. C'est une régression logistique en ligne, quelques additions : zéro jeton, résultat immédiat, rien ne sort du serveur.
- Les nouveaux critères démarrent à 0 : tant que rien n'est appris, le classement est exactement celui d'avant. Le motif d'une proposition reste en mots, sans chiffres (explicabilité).
- **Rejeu de l'historique** : l'agent apprend tout de suite de ce qui existe déjà (bouton « Apprendre de l'historique »), sans jamais apprendre deux fois la même décision.
- Écran **« Ce que l'agent a appris »** dans les Paramètres : poids de départ et actuels, évolution en toutes lettres, décisions apprises ; « Tout oublier » pour les administrateurs.
- Migration 0015 (`agent_poids`, `agent_apprentissage`) ; dictionnaire, MLD, `schema.sql`, endpoints et architecture à jour.
- **Décor de saison dans l'en-tête** : un décor animé par mois (bonne année, amour, beaux jours, **Pâques calculé**, printemps, beau temps, fin d'école, plage, mer et montagne, rentrée, octobre rose, Movember, Noël) avec un message court. Réglage dans Paramètres : Automatique, Aucun, ou un mois pour le voir tout de suite. Coupé par « animations réduites ».
- Tests : API 254, interface 307.

**Décisions**
- Apprendre **en continu, localement** plutôt que brancher un modèle de langage : pas de coût par jeton, pas de donnée personnelle envoyée à un tiers. Un modèle de langage reste possible plus tard (`agent.classer` est le point de remplacement).
- Pas de RAG sur du texte pour l'instant : les décisions portent sur des critères structurés ; un moteur de recherche de texte (TF-IDF, sans API) pourra servir aux messages et aux fiches de poste.

**Limites** : voir « Pièges connus » (préférences de l'agence, texte libre non compris).

**Questions ouvertes** : faut-il faire apprendre l'agent aussi des messages (réponses des intérimaires, délais de réponse) ? Quelles dates de fête ajouter (Mardi gras, Saint-Valentin précise, 14 juillet, Halloween) ?

## 2026-10-21 — Couleurs des sociétés : bien différentes les unes des autres

**Fait**
- Les couleurs par thème de société étaient trop proches (mêmes saturation et luminosité, teintes espacées de 25 à 35°). Chaque thème a maintenant une **couleur écrite à la main** qui varie aussi en luminosité et en saturation : rouge, orange, jaune vif, brun sombre, vert, vert canard, bleu ciel, bleu, violet, gris ardoise, magenta, vert citron. Une société sans secteur est un gris clair.
- Un test exige un écart de couleur minimal entre tous les thèmes. Ajouter un thème = une ligne dans `THEMES` (`lib/couleurs.ts`).

**Limite** : un secteur inconnu prend toujours une teinte calculée sur son nom, qui peut ressembler à un thème existant.

**Commits** : voir l'historique.

## 2026-10-21 — Espace personnel des intérimaires et des candidats

**Fait**
- **Comptes du personnel** : l'agence invite une personne depuis sa fiche (carte « Espace personnel »). Un lien de 7 jours lui permet de créer son mot de passe (par mail si elle a consenti et qu'un fournisseur est configuré, sinon l'agence copie le lien). L'agence peut couper et rétablir l'accès sans rien supprimer.
- **Isolement strict** : un compte du personnel ne voit que sa propre fiche (l'identité vient du compte, jamais de l'adresse) et l'API de l'agence lui est fermée (403) ; à l'inverse l'agence n'entre pas dans `/mon-espace` (redirection par rôle).
- **Pour l'intérimaire** : planning de la semaine (missions proposées ou validées), « Je suis là » / « Je ne peux pas » avec motif, déclaration d'absence (journées entières ou heures, motif, avertissement si une mission validée est touchée) et retrait de ses propres absences, dépôt de pièces (PDF, JPEG, PNG, 3 Mo) avec état en toutes lettres et raison d'un refus, saisie du RIB et du numéro de sécu (jamais réaffichés en clair), profil, consentement et mot de passe. Un **candidat** n'a que son profil.
- **Pour l'agence** : l'avis de la personne apparaît dans « À valider » et sur la mission ; les pièces déposées se contrôlent dans le Dossier (ouvrir, valider, refuser avec raison) ; nouvel écran **Signalements** (pièces à vérifier, empêchements sur mission validée, absences touchant une mission validée) avec compteur dans le menu, la cloche et le tableau de bord. Rien n'est annulé ou validé automatiquement.
- Migrations 0013 (comptes du personnel) et 0014 (espace personnel), déjà appliquées à Supabase ; documentation des données, endpoints et architecture mise à jour.
- Tests : API 243, interface 296.

**Décisions**
- Fichiers chiffrés **en base** (pas de service de stockage en plus pour l'instant) ; limites 3 Mo et 20 pièces par personne.
- Un avis de la personne est un **avis** : l'agence décide.

**Questions ouvertes** : stockage des fichiers quand le volume montera ; espace du candidat limité au profil ; idées inspirées de Skello à prioriser (voir « Questions ouvertes » en tête).

**Commits** : 60787d8 (API) et le commit de l'interface qui suit.

## 2026-10-21 — Menu de gauche : il suit la lecture et se range

**Fait**
- Le menu de gauche **reste en vue quand on fait défiler la page** (collant). Quand l'en-tête reste en haut (mode relief), le menu se cale juste dessous (`--hauteur-entete`, mesurée automatiquement) ; il défile seul s'il est plus haut que l'écran.
- Un bouton rond avec une **flèche qui pivote** (plus de texte « Ranger le menu », retiré à la demande) en haut du menu : il ne garde que les **icônes** (compteurs conservés, noms en info-bulle et lus par les lecteurs d'écran) ; le même bouton redonne les noms. Le choix est retenu dans le navigateur.
- Sur téléphone, le menu reste la barre horizontale d'avant (pas de rangement).
- 5 tests (menu, bouton, mémorisation du choix).

**Limite** : le choix est personnel, non partagé entre utilisateurs (voir « Pièges connus »).

## 2026-10-21 — « À valider » : une seule ligne par personne

**Fait**
- La liste des propositions tient sur **une ligne par personne** : intérimaire, mission · société, période courte (« 06/10 07:00 → 10/10 09:00 »), proposé par, **Valider** et **Refuser** côte à côte. Interlignes réduits, texte long coupé par « … », écran en pleine largeur pour que tout tienne sans défiler.
- Ce qui manque au dossier et le motif de la proposition ne sont plus écrits dans la ligne : un repère **⚠ N** (nombre de points à régulariser) à côté du nom, et **un clic sur la personne ou sur le repère** ouvre une petite carte avec le motif, ce qui manque, le lien vers la fiche, et Valider / Refuser.
- Le mode « Cartes » est inchangé. L'option est générique (`<Tableau uneLigne>`) : elle peut servir aux autres listes.

**Décisions**
- La période s'écrit sans l'année quand elle est dans l'année en cours.

**Question ouverte**
- Même présentation sur une seule ligne pour les Échéances (la description de chaque formalité y est encore sur une seconde ligne) ?

## 2026-10-21 — Aperçu au survol : fiche complète lisible

**Problème** : l'aperçu agrandi d'une personne (au survol d'une ligne) était coupé en bas, et la molette faisait défiler la page derrière, donc on changeait de personne au lieu de lire.

**Fait**
- L'aperçu est **plus large** (jusqu'à 1040 px, quatre colonnes) et plus compact : la plupart des fiches tiennent sans défiler.
- Quand la fiche reste plus longue que l'écran, l'aperçu **défile** : barre de défilement, et **molette** (même pointeur sur la ligne), sans faire défiler la page.
- On peut **passer le pointeur sur l'aperçu** sans le fermer (utile pour la barre de défilement) ; il se ferme en le quittant. Si la fiche tient dans l'écran, la molette referme l'aperçu et la page reprend la main.
- 4 tests ajoutés (molette, page non défilée, passage du pointeur sur l'aperçu).

**Limite** : au clavier, l'aperçu n'est pas défilable (il est caché aux lecteurs d'écran, la fiche complète reste accessible par le lien de la ligne).

## 2026-10-21 — Le « + » du planning devient un vrai formulaire (Créneau / Absence)

**Fait**
- À la place de la simple liste de missions, le « + » ouvre un **formulaire à deux onglets**, d'après le modèle fourni, traduit en français : **Créneau** et **Absence**.
  - **Créneau** : horaires de début et de fin, **pause (min.)**, **durée** calculée (« 8 h 30 »), **poste** (les missions ouvertes ce jour-là) avec **Créer un poste**, **notes**, **+ Ajouter un autre créneau**, **Répéter le créneau** sur les jours de la semaine (Lu…Di, « Tout sélectionner » ; les jours hors des dates du poste sont grisés), et « Valider tout de suite » (sinon le créneau est proposé et se valide dans « À valider »).
  - **Absence** : période (du / au), journée entière ou heures, motif ; elle crée une indisponibilité de la personne.
- **Données** : deux champs en plus sur un créneau, `pause_minutes` et `note` (migration 0012, appliquée aussi à la base de la démonstration en ligne ; dictionnaire, MLD et `schema.sql` à jour). L'API refuse une pause aussi longue que le créneau.
- Un créneau de nuit (fin avant le début) est compris comme finissant le lendemain.

**Décisions**
- « Poste » désigne la mission, comme dans le modèle ; « Créer un poste » ouvre le formulaire de mission.
- Le formulaire propose, il ne valide pas d'office : l'agent propose, un humain valide, y compris quand l'humain saisit lui-même.

**Limites**
- **Pas de « Fichiers »** (photos, documents) : il faut un espace de stockage de fichiers, avec ses règles RGPD, à décider avant.
- Le « + » n'existe que dans la semaine, pas encore dans le calendrier du mois.

**Questions ouvertes**
- Où stocker les fichiers joints (et lesquels : photos, plans, consignes) ?
- Faut-il que « Valider tout de suite » soit coché par défaut pour un recruteur ?

## 2026-10-21 — Liste par défaut, tout valider en un clic, planning en colonnes avec « + »

**Fait**
- **Liste par défaut** (au lieu des cartes) sur Missions, Intérimaires, Candidats, Entreprises et À valider ; la bascule « Cartes / Liste » reste, retenue écran par écran.
- **Tout cocher / Valider la sélection** avec une seule confirmation sur **À valider** (propositions), en plus des Échéances ; sur **Messages**, « Tout cocher » remplace le bouton seul. Composant partagé `BarreToutCocher`. API : `POST /affectations/valider-lot` (la règle de validation est factorisée : `_valider`, utilisée seule ou en lot).
- **Planning de la semaine** : de vraies **colonnes** (un trait entre les jours, cases délimitées) et un **« + »** dans chaque case d'un intérimaire : il ouvre les missions ouvertes ce jour-là, on **propose** la personne (toute la mission, ou seulement ce jour). Elle apparaît « proposée » dans le planning et dans « À valider ».

**Décisions**
- Le « + » ne fait que proposer : la validation reste un acte humain dans « À valider ».
- Les contrôles (indisponibilité, chevauchement) restent ceux de l'API, affichés tels quels.

**Questions ouvertes**
- Le « + » pour le calendrier du mois et pour les sociétés (assigner quelqu'un à une société sans intérimaire) ?
- Proposer plusieurs intérimaires d'un coup sur une mission ?

## 2026-10-21 — Cartes ou liste, au choix, sur les écrans de liste

**Fait**
- Sur **Missions, Intérimaires, Candidats et Entreprises**, une bascule **« Cartes / Liste »** à côté du bouton de création. « Cartes » est l'affichage actuel ; « Liste » est un tableau serré, une ligne par élément (défilement horizontal sur téléphone). Le choix est retenu **écran par écran** dans le navigateur.
- Composants partagés : `usePresentation`, `ChoixPresentation`, `Tableau`. Les échéances utilisent la même classe de liste serrée.

**Décisions**
- Par défaut : cartes à l'origine, puis **liste** (voir l'entrée suivante).
- Choix personnel, non partagé entre utilisateurs (voir « Pièges connus »).

**Questions ouvertes**
- Faut-il un choix par défaut commun dans les Paramètres (« Mes listes : cartes ou liste ») ?
- Le même choix pour Envois, Messages, Périmètres et Utilisateurs ?

## 2026-10-21 — Échéances en liste, validation en lot

**Fait**
- L'écran Échéances s'affichait en cartes (le relief transforme chaque ligne de tableau en carte) : c'est maintenant une **vraie liste**, une ligne par formalité, lisible d'un coup d'œil (classe `defilante`).
- **Cases à cocher** sur les formalités à valider, **« Tout cocher »** et **« Valider la sélection (N) »** : une seule confirmation (« Vous confirmez avoir vérifié N formalités… ») au lieu d'un clic par ligne.
- API : `POST /obligations/valider-lot` (200 formalités au plus). Chaque formalité est jugée seule : celles qui ne peuvent pas partir (DPAE sans numéro de sécurité sociale, déjà validée) reviennent avec leur raison et sont affichées sous la liste, sans bloquer les autres. 3 tests API, 4 tests interface.

**Décisions**
- La validation reste un acte humain : le lot passe par une confirmation qui rappelle le nombre, le valideur est conservé comme pour une validation seule.
- Pas d'annulation après coup (il n'existe pas de « dévalider ») : d'où la confirmation plutôt que le délai d'annulation des autres écrans.

**Questions ouvertes**
- Faut-il aussi « Tout cocher » pour **marquer comme transmis** (une référence commune pour plusieurs DPAE) ?

## 2026-10-21 — Couleurs du planning : une par thème de société

**Fait**
- La couleur suit le **secteur** de la société, plus la société : « Boucherie », « Charcuterie » et « Alimentaire » partagent la même couleur, comme « Maçonnerie » et « BTP ». Douze thèmes courants ont une teinte fixe bien séparée (boucherie, maçonnerie, électricité, charpente et menuiserie, agriculture, santé et services, plomberie, automobile, transport, industrie, peinture, restauration) ; un autre secteur prend une teinte calculée sur son nom ; sans secteur, la société est grise.
- La légende liste les **thèmes** présents (plus les sociétés). L'API renvoie le `secteur` de chaque créneau du calendrier et `entreprise_secteur` de chaque mission.
- Le choix d'une couleur par société (fiche société) est **retiré** : il contredisait la règle. Les données de démonstration reçoivent des secteurs plus fins.

**Décisions**
- Le « thème » est le champ `secteur` de la société (texte libre) : pour séparer des métiers que le thème regroupe, saisir un secteur plus précis (« Charpente », « Menuiserie »).
- Pas de couleur choisie à la main pour l'instant.

**Questions ouvertes**
- Faut-il une liste fermée de secteurs (menu déroulant) à la place du texte libre, pour éviter les fautes de frappe ?
- Faut-il pouvoir changer la couleur d'un thème (réglages) ?

## 2026-10-21 — Planning : « non assignés » et recherche par type

**Fait**
- Ligne **« non assignés »** au-dessus du planning (semaine, mois, toutes les vues) : les intérimaires sans aucun créneau validé sur la période, et les sociétés dont une mission ouverte n'a aucun intérimaire validé. Une proposition en attente est signalée (« ○ proposé »), une indisponibilité aussi (⛔). Au-delà de 12 pastilles, « Voir tout ». Un clic ouvre la fiche ou la mission.
- Recherche de la semaine : menu **« Chercher dans »** (Tout, Intérimaires, Candidats, Sociétés) à côté du champ ; le groupe sans rapport avec le choix est masqué.
- Règle de calcul dans `nonAssignes.ts` avec ses tests (3), plus 2 tests de page.

**Décisions**
- « Non assigné » = pas de créneau validé (une proposition n'assigne pas) ; les candidats ne figurent pas dans la ligne.
- « Contacts » du menu de recherche compris comme les candidats du vivier.

**Questions ouvertes**
- Faut-il aussi lister les sociétés qui n'ont aucune mission sur la période ?
- La recherche par type doit-elle aussi exister sur les vues du mois ?

## 2026-10-21 — Œil du mot de passe et « Mot de passe oublié »

**Fait**
- Composant `ChampMotDePasse` (œil pour afficher ou masquer, libellé et `aria-pressed`) utilisé à la connexion, à la réinitialisation et dans la gestion des comptes.
- « Mot de passe oublié ? » sous le formulaire de connexion : page de demande (`/mot-de-passe-oublie`) et page du lien (`/reinitialiser?jeton=`, avec confirmation du mot de passe).
- API : `POST /auth/mot-de-passe-oublie` (202, toujours la même réponse) et `POST /auth/reinitialiser` (204). Lien d'une heure à usage unique (lié à l'empreinte du mot de passe), clé distincte de celle des jetons de connexion, 3 demandes par heure et par mail, compte bloqué libéré par la réinitialisation. 8 tests API, 7 tests interface.

**Décisions**
- Aucun indice sur l'existence d'un compte : même réponse, même écran.
- Le lien part par le fournisseur d'envoi en place (Brevo ou SMTP), vers `APP_URL_PUBLIQUE`.

**Limites**
- Tant qu'aucun vrai fournisseur de mails n'est configuré (c'est le cas de la démonstration en ligne, en simulation), aucun mail n'est reçu : un administrateur définit alors un nouveau mot de passe dans l'écran Utilisateurs.
- Compteur de demandes en mémoire d'un seul processus.

## 2026-10-21 — Démonstration en ligne (Vercel + Supabase)

**Fait**
- Projet Vercel `vyra-demo` relié à GitHub : interface et API sous la même adresse (`/api`), fonction à Paris. Point d'entrée `api/index.py`, `vercel.json`, `requirements.txt` à la racine.
- Base Supabase `vyra-demo` (Paris) : schéma de `schema.sql`, rôle dédié `vyra_api`, sécurité par ligne activée. Un compte administrateur créé ; 30 entreprises, 50 intérimaires, 50 candidats et 80 missions fictifs.
- `database.py` : options du moteur selon la base (pas de requêtes préparées derrière le pooler, pas de pool en hébergement sans état) ; tests ajoutés.

**Décisions**
- Démonstration seulement, données fictives : l'hébergeur de production reste à choisir plus tard.
- Pour libérer une place gratuite chez Supabase, le projet « untxia's Project » a été mis en pause (à la demande de l'utilisateur) ; il peut être relancé depuis le tableau de bord.

**Limites**
- Les migrations ne se jouent pas au démarrage : à appliquer à la main avant un déploiement qui change le schéma.
- Les messages restent en simulation ; pas de purge RGPD planifiée.

## 2026-10-20 — Fournisseur Brevo : mails, SMS et WhatsApp

**Fait**
- `FournisseurBrevo` (`MESSAGERIE_FOURNISSEUR=brevo`) : mails (`/smtp/email`), SMS (`/transactionalSMS/send`) et WhatsApp (`/whatsapp/sendMessage`) avec une seule clé d'API. Un canal n'est proposé que si son réglage est rempli ; les numéros français sont convertis au format international.
- Une seule règle pour la liste des canaux offerts (`canaux_disponibles()`), utilisée par `GET /messages/configuration`.
- Variables `BREVO_*` dans `.env.example` et `docker-compose.yml` ; 8 nouveaux tests avec de faux appels HTTP (mail, SMS, WhatsApp texte ou modèle, canal non configuré, refus de Brevo, clé refusée sans jamais l'afficher, Brevo injoignable).

**Décisions**
- Aucune dépendance ajoutée (appels HTTP avec la bibliothèque standard).
- Un refus de Brevo n'est jamais silencieux : le message passe en échec avec la raison.

**Limites**
- Pas encore essayé contre un vrai compte Brevo. Le point d'envoi WhatsApp est le moins documenté : à vérifier dès que le compte et le numéro sont prêts.
- WhatsApp : le premier message à un contact doit passer par un modèle approuvé par Meta (`BREVO_MODELE_WHATSAPP`) ; avec un modèle, le texte du modèle part, pas le contenu écrit dans Vyra.
- Les réponses reçues ne sont pas lues.

**Questions ouvertes**
- Les messages d'annonce de mission sont-ils « transactionnels » ou « marketing » pour Brevo et pour la réglementation (désinscription) ? Réglage `BREVO_TYPE_SMS`.
- Règles d'expéditeur SMS en France (nom d'expéditeur autorisé) à vérifier à l'ouverture du compte.

## 2026-10-13 — Les douze améliorations de confort, salutation avec la date

**Fait**
- Salutation replacée avec la date et l'heure (« Bonjour » le matin, « Bon après-midi », « Bonsoir », « Bonne nuit » selon l'heure), avec le prénom.
- **Recherche globale** (Ctrl+K ou « / ») : écrans, intérimaires, candidats, entreprises, missions. **Raccourcis** « g » puis une lettre (p planning, d tableau de bord, v à valider, m messages…), listés dans `lib/navigation.ts`.
- **Annulation** : valider une proposition ou envoyer un message laisse 6 s pour annuler (bandeau en bas à droite).
- **Cloche de notifications** dans l'en-tête et **tableau de bord personnalisable** (blocs masqués ou réordonnés).
- **Suivi des réponses** : colonne `message.reponse_le` (migration 0011), `POST /messages/{id}/reponse`, filtre « À relancer » après 3 jours.
- **Planning** : export Excel (CSV), impression PDF, glisser-déposer d'une mission dans le calendrier du mois, couleur d'une entreprise au choix.
- **Listes** : vues enregistrées, sélection groupée avec export et envoi de message, états vides illustrés, squelettes de chargement.
- **Visite guidée** à la première ouverture (« Revoir la visite guidée » dans Paramètres).
- Correction : le panneau de la cloche était coupé par l'en-tête (`overflow: hidden`) ; il est maintenant rendu dans le `body`, placé sous la cloche.

**Décisions**
- Réglages personnels (vues, blocs, couleur choisie) gardés dans le navigateur plutôt qu'en base : simple, mais non partagés (voir « Pièges connus »).
- Réponse aux messages saisie à la main tant qu'aucun fournisseur de messagerie n'est choisi (sujet toujours reporté).

**Questions ouvertes**
- Faut-il partager les vues et les couleurs entre utilisateurs (table en base) ?
- Après combien de jours relancer ? 3 jours pour l'instant (`RELANCE_APRES_JOURS`).

## 2026-10-13 — Date et heure de l'en-tête, couleurs par personne, base de démonstration

**Fait**
- En-tête : l'ancienne horloge est remplacée par `DateHeure` — tuile calendrier (mois, jour, jour de la semaine), heure en grand avec deux-points clignotants et secondes, moment de la journée (matin, après-midi, soirée, nuit) avec soleil ou lune, numéro de semaine. Masqué sous 1250 px de large.
- Couleurs : chaque intérimaire et chaque candidat a sa teinte (`couleurPersonne`, angle d'or, deux points de départ distincts) ; avatar coloré dans les listes et le planning ; pastille de couleur devant chaque entreprise.
- Script `apps/api/scripts/peupler_demo.py` : 30 entreprises, 50 intérimaires, 50 candidats, 70 missions, affectations et indisponibilités. Relançable sans doublon (une graine par section).

**Décisions**
- Le script passe par l'API (pas d'accès direct à la base) pour respecter les règles métier ; il n'est pas lancé en production.

**À savoir**
- Un état reste signalé par le libellé et l'icône, jamais par la couleur seule.

## 2026-10-13 — Semaine du planning : menu déroulant des personnes, recherche, sociétés par jour

**Demande** : un menu déroulant pour toutes les personnes de l'agence (ou de Tempo), intérimaires et candidats ;
« Semaine 42 » avec une recherche à côté (par nom ou par société) ; les jours en haut, en dessous ; dans chaque jour,
la société où la personne travaille.

**Fait**
- **Barre « Semaine 42 »** (numéro ISO) avec les dates, et à droite la **recherche** : par nom ou prénom, ou par
  société (les personnes qui y travaillent cette semaine) ; insensible à la casse et aux accents.
- **Les jours de la semaine** sous cette barre, le jour courant mis en avant.
- **À gauche, toutes les personnes** de l'agence, en **deux menus déroulants** (« Intérimaires », « Candidats ») qui
  se replient d'un clic, avec leur nombre ; le choix est mémorisé. Chaque personne a sa pastille, son lien vers sa
  fiche et un détail (ville, ou métier et disponibilité pour un candidat).
- **Dans chaque jour : la société** (en couleur, en gras), le métier (lien vers la mission), l'horaire et l'état.
- Les personnes sans créneau cette semaine restent listées (cases vides).
- 184 tests web (9 nouveaux), dont le numéro de semaine ISO.

**Décisions**
- **Tempo** : la liaison n'existe pas encore ; la liste vient de la base de Vyra. Les personnes de Tempo y
  apparaîtront quand la liaison sera faite (cadrage Tempo toujours ouvert).
- Les candidats n'ont pas de créneau (le planning concerne les intérimaires) : ils sont listés avec leur
  disponibilité pour les retrouver et les proposer.
- Le mois et la 3D gardent leur forme actuelle (personnes ayant des créneaux).

**Limites**
- Les 100 premières personnes de chaque liste sont chargées (la recherche s'applique à celles-ci) ; au-delà, il
  faudra une recherche côté serveur.
- La recherche par société ne trouve que les personnes qui y travaillent la semaine affichée.

**Commits** : ce lot.

---

## 2026-10-13 — Calendrier du mois : cases détaillées et détail du jour

**Demande** : on ne voyait pas bien le détail de chaque case du planning au mois ; détailler davantage, cases plus
grandes, plus voyant.

**Fait**
- **Cases plus grandes** (170 px au minimum) et plus aérées ; le contenu n'est **plus tronqué** : nom complet,
  métier, entreprise et passage à la ligne quand c'est long.
- **Chaque créneau détaille** : pastille de la personne, nom, **métier**, **entreprise**, **horaire du jour**
  (« 08:00 – 17:00 », « dès 08:00 », « toute la journée », « jusqu'à 17:00 ») et état (✔, ○).
- **Détail du jour** : cliquer le numéro d'un jour, sa case ou « + n autres » ouvre une fenêtre avec tout : validés,
  proposés, indisponibles, avec l'entreprise, l'horaire, l'origine (recruteur ou agent) et les liens vers la mission
  et la personne.
- Jusqu'à 5 créneaux par case avant « + n autres ».
- 178 tests web (3 nouveaux).

**Limites**
- Les cases très chargées s'allongent ; sur un petit écran, le calendrier garde ses cases compactes.
- L'horaire affiché est celui du créneau, pas un pointage des heures réellement faites.

**Commits** : ce lot.

---

## 2026-10-13 — Couleurs du planning : une par entreprise, une par personne

**Demande** : une couleur pour chaque case du planning, par rapport aux personnes et aux sociétés, différente à
chaque fois.

**Fait**
- **Une couleur par entreprise**, stable (calculée sur son identifiant, l'« angle d'or » sépare bien les teintes de
  deux entreprises voisines) : elle teinte les créneaux de la semaine, les cases du calendrier du mois, les cases de la
  vue par personne et les blocs de la 3D.
- **Une couleur par personne** : la pastille d'initiales et le liseré gauche de chaque ligne du calendrier.
- **Légende** sous les boutons du planning : une pastille par entreprise présente et la signification des états.
- **L'état reste lisible sans la couleur** : validé = trait plein et ✔, proposé = pointillé et ○ (plus clair en 3D),
  indisponible = hachuré et ⛔.
- L'API du calendrier renvoie `id_entreprise` pour chaque créneau. 175 tests web, 170 tests API.

**Décisions**
- La première couleur d'entreprise n'est pas verte : le vert reste celui de « validé » (coche).
- Le métier et l'entreprise sont écrits sous le prénom dans les cases du mois.

**Limites**
- Au-delà d'une douzaine d'entreprises sur une même période, deux couleurs peuvent se ressembler : la légende et
  l'infobulle donnent le nom.
- La couleur d'une entreprise ne se choisit pas encore à la main.

**Commits** : ce lot.

---

## 2026-10-13 — Planning du mois : calendrier en grand, pleine largeur

**Demande** : le tableau du mois pourrait être plus sympa, montrer plus de choses, avec de plus grandes cases,
prendre toute la page et ne pas obliger à défiler vers la droite ou la gauche.

**Fait**
- **Calendrier du mois** (nouvelle présentation par défaut) : sept colonnes, une grande case par jour, avec dedans
  **qui travaille et sur quel métier** (pastille d'initiales, prénom, métier, état ✔ ou ○), les indisponibilités en
  hachures, les totaux du jour (✔, ○, ⛔), le jour courant entouré ; au-delà de 4 lignes, « + n autres ». Un
  clic sur un créneau ouvre la mission.
- **Pleine largeur** : sur cet écran le contenu n'est plus limité à 1100 px.
- **« Par personne »** (l'ancienne grille, un jour par colonne) garde sa place via une bascule **Calendrier / Par
  personne**, et **tient maintenant dans la largeur** de l'écran sur ordinateur, sans défilement.
- Sur téléphone : cases compactes (jour et totaux seulement) pour le calendrier ; la grille par personne défile.
- 169 tests web (2 nouveaux).

**Décisions**
- Les jours du mois précédent et suivant qui complètent les semaines sont affichés atténués et vides, pour garder
  un calendrier régulier (leurs créneaux sont visibles en changeant de mois).

**Limites**
- Une case très chargée (plus de quatre personnes) se résume ; le détail est dans la vue semaine.
- La vue 3D du mois reste une vue par personne (elle ne reprend pas le calendrier).

**Commits** : ce lot.

---

## 2026-10-13 — Planning en grille : du relief et du mouvement

**Demande** : le planning en grille (pas la 3D) était trop plat par rapport au reste du logiciel : pas assez de
mouvement ni de relief.

**Fait**
- **Semaine** : lignes en bandes surélevées avec ombre ; en-têtes de jours en dégradé, **colonne du jour** mise en
  avant (en-tête plein, liserés, point) ; week-ends grisés ; survol d'une ligne qui la souligne ; **pastille
  d'initiales colorée** pour chaque personne.
- **Créneaux en volume** : un bloc par état (vert validé, orange proposé, hachuré indisponible) avec dégradé,
  reflet, arête et ombre ; ils **se soulèvent et s'inclinent au survol** et **apparaissent en cascade** (ligne par
  ligne, colonne par colonne).
- **Mois** : cases en petites tuiles en relief (couleur par état, hachures pour l'indisponibilité), jour courant
  entouré, survol qui agrandit, **barres de totaux par jour** qui montent à l'ouverture.
- Mouvements coupés avec « Animations réduites » (Paramètres ou système).
- 168 tests web (2 nouveaux).

**Limites**
- La colonne du jour n'est mise en avant que sur la semaine ou le mois en cours.
- Les animations d'apparition rejouent à chaque changement de semaine ou de mois.

**Commits** : ce lot.

---

## 2026-10-13 — Image de fond plus discrète

**Demande** : montrer un peu moins la photo sur le fond.

**Fait**
- L'image derrière le contenu est **beaucoup plus discrète par défaut** (environ deux fois moins visible).
- Nouveau réglage **Paramètres › Image de fond › Visibilité** : discrète (défaut), moyenne (l'ancien rendu) ou
  marquée. L'en-tête garde toujours l'image nette.
- 166 tests web.

**Commits** : ce lot.

---

## 2026-10-13 — Logo de l'en-tête en volume, qui tourne à 360°

**Demande** : le logo à côté du nom dans l'en-tête doit être le logo **en volume**, et tourner à 360° sur lui-même
en continu quand le logiciel est ouvert, comme la version 3D des paramètres.

**Fait**
- Le logo de l'en-tête est maintenant le **logo 3D** (pièces extrudées, étincelle et anneau) : il **tourne sur lui-même
  en continu, un tour complet en 7 secondes**, à vitesse constante. Il est éclairé aussi de dos pour rester lisible
  pendant la rotation.
- Le logo plat s'affiche le temps que la 3D se charge, ou si l'appareil n'a pas de WebGL ; avec les animations
  réduites, le logo reste fixe, légèrement tourné.
- La version des paramètres (oscillation et suivi du pointeur, bouton VR) est inchangée.
- 165 tests web (2 nouveaux).

**Limites**
- Un petit rendu 3D tourne en permanence : légère consommation de batterie sur téléphone ; couper les animations
  dans Paramètres le fige.
- Vérifié par captures à plusieurs instants (le logo change d'orientation) ; pas mesuré sur un vrai téléphone.

**Commits** : ce lot.

---

## 2026-10-13 — En-tête plus grand avec heure, icônes 3D colorées, image de fond

**Demande**
- En-tête : garder le décor (apprécié), le faire mieux, y ajouter l'heure, le rendre un peu plus grand.
- Indicateurs (À valider, Messages, Échéances) et engrenage : plus jolis ; icônes du menu en 3D et en couleur.
- Une image (personnes qui travaillent) qui couvre l'en-tête **et** le fond du logiciel ; **floue** derrière le
  contenu, **nette** dans l'en-tête.

**Fait**
- **En-tête** plus haut (112 px) : « Bonjour » (ou « Bonsoir »), la date et **l'heure en direct** (à la seconde) ;
  le décor de créneaux est conservé et se fond dans l'image.
- **Tuiles d'indicateurs** : icône 3D, grand nombre, libellé ; engrenage 3D.
- **13 icônes 3D en couleur** (calendrier, coche verte, bulle, horloge, mallette, silhouettes, plus, immeubles,
  cible, avion en papier, bouclier, clé, engrenage) : dégradé, reflet et ombre portée ; elles réagissent au survol.
- **Image de fond** : nette dans l'en-tête, floue derrière le reste. Par défaut, une **illustration** d'équipe au
  travail dessinée pour Vyra. **Paramètres › Image de fond** : illustration, **ma photo** (choisie sur l'appareil,
  réduite à 1600 px puis gardée dans le navigateur), ou aucune ; réglage du flou (léger, moyen, fort).
- 163 tests web (12 nouveaux).

**Décisions**
- **Pas de photo tierce embarquée** : une photo de personnes demande une licence et, si ce sont des personnes
  reconnaissables, leur accord. Le logiciel est prêt à en recevoir une (Paramètres ou fichier dans
  `apps/web/public/fond/` + `IMAGE_PAR_DEFAUT` dans `session/fond.ts`). Sources libres de droits courantes :
  Unsplash, Pexels (à vérifier : licence, personnes identifiables).
- La photo reste sur l'appareil de l'utilisateur (pas envoyée au serveur) : chacun peut avoir la sienne.

**Limites**
- Une photo choisie n'est pas partagée entre appareils ni entre utilisateurs.
- Le navigateur limite l'espace de stockage : une photo très lourde est refusée avec un message.
- L'illustration est un dessin simple ; une vraie photo donnera un meilleur rendu.

**Commits** : ce lot.

---

## 2026-10-13 — Profils proposés aux entreprises : anonymes

**Demande** : quand on envoie à une société un message pour lui proposer un intérimaire ou un candidat, il ne doit
indiquer ni le nom, ni le numéro de téléphone, ni rien d'autre qui identifie la personne.

**Fait**
- **Modèle anonyme** : le message contient une **référence** `P-nnnnn` (celle de l'envoi, sans lien avec l'identifiant
  du candidat), le métier, l'expérience, la disponibilité et les compétences. Plus de nom, plus de score.
  L'objet est « Proposition de profil P-nnnnn ».
- **Contrôle à l'envoi** : si le texte a été retouché avec le nom, le prénom, l'email ou le téléphone du candidat
  (casse, espaces et points ignorés pour le téléphone), l'envoi est refusé avec la raison, le message passe « en
  échec » et peut être corrigé puis renvoyé.
- **Rappel dans l'écran** quand on écrit un message libre à une entreprise.
- 170 tests API (9 nouveaux).

**Décisions**
- L'entreprise répond avec la référence ; le recruteur retrouve la personne dans « Envois ».
- La ville n'est pas communiquée (elle peut suffire à reconnaître quelqu'un dans une petite commune) ; à rediscuter
  si l'entreprise a besoin de la zone.

**Limites**
- Le contrôle cherche les données connues (nom, prénom, email, téléphone) ; il ne détecte pas une description qui
  permettrait de reconnaître la personne autrement.
- Un message libre à une entreprise, sans envoi de profil associé, n'est pas contrôlé : seule la mise en garde
  s'affiche.
- Les messages déjà envoyés avant ce changement ne sont pas modifiés.
- À valider avec le service juridique : moment où l'identité est révélée (après accord de la personne ?).

**Commits** : ce lot.

---

## 2026-10-13 — En-tête plus riche

**Demande** : l'en-tête faisait trop vide et trop petit ; mettre une image ou autre chose pour le rendre plus sympa.

**Fait**
- **En-tête plus haut** (84 px) avec le logo et le nom plus grands, le logo du client à côté.
- **Accueil** : « Bonjour » (ou « Bonsoir » après 18 h) suivi du prénom quand on est connecté, et la date du jour.
- **Indicateurs cliquables** : À valider, Messages, Échéances, avec leur nombre (le contour se colore quand il y a
  quelque chose à traiter).
- **Décor** : un motif de créneaux inclinés aux couleurs du logo, qui dérive lentement (coupé si les animations
  sont réduites), sur un fond en dégradé léger.
- **Engrenage** vers les Paramètres, à côté du compte.
- Téléphone : le message d'accueil disparaît, les indicateurs gardent leur nombre sans libellé.
- 151 tests web.

**Limites**
- Le motif est décoratif (aucune information) ; sur un petit écran il est atténué.
- Le prénom est tiré du nom du compte (premier mot) : à vérifier si les noms sont saisis « Nom Prénom ».

**Commits** : ce lot.

---

## 2026-10-13 — Marque Vyra : logo horizontal, une couleur, lancement animé, VR

**Demande** : les trois propositions sur le logo (version horizontale, versions une couleur, écran de lancement
animé), « dans la réalité animée », avec la réalité virtuelle.

**Fait**
- **Logo horizontal** (marque + nom en lettres tracées, sans dépendance à une police) : fonds clairs et fonds sombres.
- **Versions une couleur** : logo et marque seule, en noir et en blanc (tampons, impressions, fonds chargés).
  Fichiers SVG dans `apps/web/public/marque/`, téléchargeables depuis **Paramètres › Marque Vyra**.
- **Nom « VYRA » en lettres tracées** dans la barre du haut (composant `NomVyra`), à la place du texte.
- **Écran de lancement animé** : le logo se construit en perspective (quatre pièces qui arrivent de profondeurs
  différentes), l'étincelle apparaît et son anneau tourne, les lettres du nom se tracent, puis fondu vers
  l'application. Une fois par session ; un clic ou une touche le passe ; absent si les animations sont réduites.
  « Revoir l'animation de lancement » dans la page 3D.
- **Page « Vyra en 3D et en réalité virtuelle »** (Paramètres › Marque Vyra) : le logo en volume, avec le bouton
  « Entrer en VR » quand un casque WebXR est détecté.
- 151 tests web (10 nouveaux).

**Décisions**
- Le lancement est en SVG et CSS 3D (immédiat, léger) ; Three.js n'est chargé que sur la page 3D et la connexion.
- Lettres du nom dessinées en tracés : le logo ne dépend d'aucune police et reste net à toutes les tailles.

**Limites**
- **La réalité virtuelle n'est pas testée en casque** (pas de matériel) ; le code suit la norme WebXR.
- **WebXR exige une connexion sécurisée (HTTPS)** : sur l'adresse du réseau local en http, le bouton « Entrer en VR »
  n'apparaît pas, même avec un casque. La page l'indique. Il faudra un HTTPS (voir docs/DEPLOIEMENT.md).
- Pas de version imprimable CMJN ni de charte d'usage détaillée (zone de protection, tailles minimales).
- Le nom en lettres tracées est une interprétation graphique du nom, à valider à l'œil.

**Commits** : ce lot.

---

## 2026-10-13 — Carte flottante sur les noms (planning et autres écrans)

**Demande** : depuis le planning, passer sur le nom et le prénom d'une personne affiche, en carte flottante par-dessus
la page et sans cliquer, ce qu'il y a de plus important à savoir (pas le descriptif complet).

**Fait**
- **Carte flottante** : après 0,25 s de survol d'un nom, une petite carte s'ouvre sous le nom (ou au-dessus s'il
  manque de la place) : titre, pastilles (dossier complet, consentement), coordonnées utiles (téléphone, ville, canal,
  email), puis les points d'attention : pièces manquantes, **prochaine mission**, indisponibilité en cours. Pour un
  candidat : métier, expérience, disponibilité, compétences principales.
- **Où** : grille de la semaine et du mois du planning, écran « À valider », missions (intérimaires sur la mission et
  disponibles). Les listes en cartes (intérimaires, candidats, entreprises) gardent leur aperçu agrandi : pas de
  doublon.
- Aucune donnée sensible (RIB, numéro de sécurité sociale), même masquée, dans la carte flottante.
- Le réglage « Aperçu au survol » (Paramètres) la coupe aussi ; Échap la ferme ; le focus clavier l'ouvre.
- 141 tests web (10 nouveaux).

**Décisions**
- Même chargement et même cache que l'aperçu agrandi : survoler un nom puis sa carte ne recharge rien.
- Sur le planning 3D, les noms sont des libellés dans la scène : le détail d'un bloc s'affiche déjà dans sa bulle.

**Limites**
- Pas de carte flottante au toucher (pas de survol) : toucher le nom ouvre la fiche.
- Le planning 3D n'a pas la carte flottante sur les noms de lignes.

**Commits** : ce lot.

---

## 2026-10-13 — Les scores ne sont plus affichés

**Demande** : supprimer les scores. **Précision obtenue** : ne plus les afficher (le classement et le seuil
d'envoi continuent de fonctionner en coulisses).

**Fait**
- **Plus aucun chiffre de score ni de points** dans l'interface : fiche candidat et liste des envois (colonne
  retirée), fenêtre d'envoi d'un profil, candidats classés d'un périmètre, propositions de l'agent, suggestions
  d'envoi groupé.
- **Candidats classés** : ordre du mieux au moins adapté, bouton « Pourquoi ce classement ? » qui explique chaque
  critère **en mots et en symboles** (✔ correspond, ○ en partie, ✖ ne correspond pas), sans poids ni note. Le seuil
  chiffré est remplacé par « Les candidats adaptés / Tous les candidats ».
- **Agent** : le motif d'une proposition n'a plus de « (100 points) » ni de « (+40) » : « Proposé par l'agent :
  habite Pau comme la mission ; dossier complet ; contact récent ; canal habituel connu ». Les suggestions de
  l'API ne renvoient plus les points.
- Composants et fonctions devenus inutiles supprimés (`ScoreBadge`, `lib/score`, `formatScore`).
- 131 tests web, 161 tests API.

**Décisions**
- Le calcul reste en coulisses : il sert à ordonner les candidats, à appliquer le seuil d'envoi et à classer les
  propositions de l'agent. L'explication en mots reste disponible, ce qui préserve l'exigence d'explicabilité.
- Les API de matching (`/perimetres/{id}/candidats-match`, envois) renvoient toujours le score : l'interface ne
  l'affiche plus, et un outil tiers (assistant MCP) peut encore le lire.

**Limites**
- Si le score doit **disparaître du produit** (calcul, seuil, base de données), c'est un chantier à part, à
  valider avec le service juridique (explicabilité AI Act) : ordre des candidats, blocage sous un seuil, tests et
  migration à reprendre.
- La documentation de conception (cahier des charges, user stories, maquettes) parle encore de « score ».

**Commits** : ce lot.

---

## 2026-10-13 — Aperçu agrandi au survol des cartes, fiche entreprise

**Demande** : sur les cartes des intérimaires, candidats et entreprises, passer dessus (sans cliquer) affiche le
détail complet de la carte en grand à l'écran ; cliquer ouvre la fiche avec tous les détails, depuis la carte
cliquée.

**Fait**
- **Aperçu au survol** : après un court délai (0,4 s, pour ne pas clignoter en traversant une liste), le détail
  complet s'agrandit au centre de l'écran, depuis la carte survolée, sur un fond flouté. Intérimaire : coordonnées,
  consentement, données sensibles **masquées**, dossier (manques), missions à venir, indisponibilités. Candidat :
  coordonnées, profil, compétences. Entreprise : coordonnées, réception des profils, missions. Se referme quand le
  pointeur quitte la carte.
- **Clic sur la carte** (hors lien ou bouton) : ouvre la fiche, avec la transition « la carte devient le titre ».
- **Clavier** : mettre le focus sur le lien d'une carte montre aussi l'aperçu ; Échap le ferme.
- **Fiche entreprise** (nouvelle) : coordonnées, missions, profils reçus, modifier, refuser ou réactiver.
- **Réglage** « Aperçu au survol » (Paramètres, section Listes) pour le couper.
- 132 tests web (6 nouveaux).

**Décisions**
- Pas d'aperçu au toucher : sur téléphone, toucher une carte ouvre directement la fiche.
- L'aperçu n'affiche jamais RIB ni numéro de sécurité en clair (versions masquées de l'API).
- Les données de l'aperçu sont gardées 30 s pour ne pas recharger à chaque survol.

**Limites**
- L'aperçu ne capte pas le pointeur (il reste sur la carte) : on ne peut donc pas cliquer dans le panneau agrandi.
- Chaque survol déclenche 2 à 4 appels à l'API (une seule fois par fiche et par 30 s).
- Vérifié par tests ; l'effet visuel au survol n'a pas pu être capturé en image automatiquement.

**Commits** : ce lot.

---

## 2026-10-13 — Envoi groupé en une seule carte, paramètres, look plus vif

**Demande**
- Messages : on choisissait les personnes une par une ; il faut **une liste de toutes les personnes** et **un
  message regroupé** (ou personnel s'il n'y a qu'une personne).
- Toutes les listes (planning, utilisateurs, conformité, envois, périmètres, entreprises, candidats, intérimaires,
  missions, échéances, messages à valider) en « réalité active ».
- Logiciel terne : plus de couleur, plus sympa.
- Thème clair/sombre et relief dans les **paramètres**, qui accueilleront d'autres réglages (accessibilité).

**Fait**
- **Envoi groupé** (migration `0010`, table `lot_message`) : à partir de deux destinataires, les messages forment un
  lot au texte partagé (`{prenom}` devient le prénom de chacun). Dans « À valider », une seule carte : texte écrit une
  fois, canal pour tout le monde, liste des personnes à cocher, **« Valider et envoyer à N personnes »**. Modifier le
  texte réécrit tous les messages pas encore partis ; ceux déjà envoyés restent tels quels. Une seule personne :
  carte personnelle comme avant. L'annonce d'une mission à plusieurs est aussi un lot.
- **Paramètres** (menu, dernière entrée) : thème (système, clair, sombre), relief, et **accessibilité** : taille du
  texte (3 niveaux), contraste renforcé, animations réduites, texte aéré. Le thème et le relief quittent la barre du
  haut. Les préférences sont dans `session/accessibilite.ts` : en ajouter une = une ligne, son style, son réglage.
- **Listes en cartes** : avec le relief, chaque ligne de tous les tableaux (candidats, intérimaires, entreprises,
  missions, envois, périmètres, échéances, conformité, utilisateurs, etc.) devient une carte qui se soulève et
  s'incline sous le pointeur ; le planning garde sa forme de grille.
- **Look** : palette Vyra plus vive (violet, bleu, cyan, rose), titres en dégradé, filet coloré sous la barre du haut,
  icônes dans le menu, boutons en dégradé, liserés de couleur, compteurs colorés. Clair et sombre.
- 121 tests web (9 nouveaux), 161 tests API (6 nouveaux).

**Décisions**
- Le motif des messages d'un lot est un modèle (`{prenom}`, `{nom}`) : un texte libre qui n'en contient pas part
  identique pour tous.
- La palette Vyra surcharge les valeurs de la charte dans un fichier à part (`vyra.css`), sans toucher à
  `brand/tokens.css` (partagé avec les maquettes de Work 2000).

**Limites**
- Les préférences sont par navigateur, pas par compte : elles ne suivent pas l'utilisateur d'un appareil à l'autre.
- L'accessibilité n'a pas été auditée par un lecteur d'écran réel ; les options couvrent la taille, le contraste, les
  animations et l'espacement. D'autres (daltonisme, police pour dyslexie, navigation vocale) restent à faire.
- Le contraste renforcé n'a pas été mesuré outil en main sur chaque écran.
- Changer « Animations réduites » prend pleinement effet au prochain chargement pour l'inclinaison au pointeur.

**Commits** : ce lot.

---

## 2026-10-13 — Logo Vyra, planning au mois, 3D plus performante

**Demande**
- Un logo pour Vyra : joli, futuriste, avant-gardiste, lié à ce que fait le logiciel, avec un mouvement en 3D et la
  réalité virtuelle.
- Planning à la semaine **et au mois**, avec les mois précédents pour caler les gens.
- Vue 3D plus performante (Three.js ou autre).

**Fait**
- **Logo** : un V dont la branche droite est faite de créneaux qui montent (le planning) et une étincelle en orbite
  dans l'ouverture (le rapprochement entre une personne et une mission). Dégradé violet → bleu → cyan, sur une base
  marine. Fichiers : `public/vyra-mark.svg`, `favicon.svg`, icônes 192 et 512 px, `apple-touch-icon.png`,
  `favicon.ico` ; composant `LogoVyra` ; l'ancienne icône 256 px (Work 2000) est retirée.
- **Logo 3D animé** (page de connexion, `Logo3D.tsx`) : le logo en volume tourne doucement, flotte, suit le pointeur,
  l'étincelle orbite. **WebXR** : si un casque compatible est détecté, un bouton « Entrer en VR » pose le logo à
  1,5 m devant soi. Sans WebGL : logo plat ; si les animations sont réduites : pose fixe.
- **Planning au mois** : bouton Semaine / Mois ; grille du mois (une ligne par intérimaire, un jour par colonne,
  ✔ validé, ○ proposé, ⛔ indisponible, week-ends grisés, aujourd'hui entouré) avec une ligne « Personnes validées »
  par jour pour voir où il manque du monde ; navigation mois précédent / suivant / ce mois-ci et sélecteur
  « Aller au mois » ; adresse `?periode=mois`. La 3D couvre aussi le mois.
- **3D plus performante** : on reste sur Three.js (le choix le plus solide aujourd'hui ; WebGPU n'est pas encore
  disponible partout), mais on l'utilise mieux : tous les blocs en **une seule instance** (un appel de dessin), rendu
  **à la demande** (plus de dessin continu), ombre recalculée seulement pendant la montée des blocs, définition
  plafonnée, caméra cadrée sur la zone réelle.
- 112 tests web (7 nouveaux).

**Décisions**
- Pas de bibliothèque 3D alternative : Babylon.js est plus lourd, WebGL brut ne vaut pas l'effort, WebGPU est trop
  récent. Le gain vient de la manière de dessiner.
- Les tableaux larges (mois) défilent horizontalement dans leur bloc, sans les transformer en cartes sur téléphone.

**Limites**
- **La réalité virtuelle n'a pas pu être testée** : aucun casque ici. Le code suit l'API standard WebXR (bouton
  affiché seulement si le navigateur annonce un casque), mais son rendu en casque reste à vérifier.
- Le gain de performance n'a pas été mesuré sur un vrai téléphone (pas de banc d'essai) ; il vient de la conception.
- Le mois n'a pas de vue « jour par jour détaillée » : le détail d'un créneau est dans l'infobulle et sur la mission.
- Le logo est un premier jet à valider visuellement ; pas de version imprimable (CMJN) ni de charte d'usage.

**Commits** : ce lot.

---

## 2026-10-13 — Nom Vyra, vue 3D du planning, transitions de page

**Demande**
- Le logiciel s'appelle **Vyra** ; **Work 2000** doit figurer quelque part : le logiciel est vendu pour Work 2000
  pour l'instant, puis pourra l'être pour un autre service RH (intérim, CDI, CDD).
- Tableau de bord 3D (point 1) et transitions plus poussées, comme une carte qui s'ouvre (point 2). La vraie
  réalité augmentée avec la caméra (point 3) est reportée.

**Fait**
- **Nom** : Vyra partout où l'on parle du logiciel (barre du haut, connexion, onglet, ajout à l'écran d'accueil,
  titre de l'API). Work 2000 reste affiché à côté, avec son logo. Le client est un réglage de construction
  (`VITE_CLIENT_NOM`), pas du code en dur.
- **Planning en 3D** : bascule « Grille / 3D » sur l'écran Planning. Un bloc par créneau (hauteur : validé haut,
  proposé plus bas, indisponibilité à plat), une ligne par intérimaire, un jour par colonne. On tourne, on zoome, on
  survole pour le détail, on clique un bloc pour ouvrir la mission. Les blocs « montent » à l'ouverture. Couleurs de
  la charte, thème clair ou sombre suivi. Chargé à la demande (Three.js ~130 Ko compressé).
- **Transitions de page** : fondu et glissement entre pages, et le lien d'une liste vers une fiche s'agrandit en
  titre de la fiche. Coupées si le système demande moins d'animations ; sans effet dans un navigateur qui ne gère
  pas les transitions de vue.
- 105 tests web (11 nouveaux).

**Décisions**
- La grille reste la vue de référence (clavier, lecteurs d'écran) ; la 3D est un plus, avec retour automatique à la
  grille si l'appareil n'a pas de WebGL.
- Orthographe retenue : **Vyra**. À corriger dans `marque.ts` si c'est une autre graphie.
- Aucun renommage technique (dépôt, variables `WORK2000_*`, paquets) : voir « Nom et marque » dans l'architecture.

**Limites**
- Les signatures des messages envoyés restent « Work 2000 » (au nom de l'agence cliente).
- La 3D n'a pas été vue sur un vrai téléphone ; sur de très vieux appareils, rester sur la grille.
- Le planning 3D se limite à la semaine ; pas de pointage ni d'édition dans la scène.
- Pas de logo Vyra image : le nom est affiché en texte.

**Commits** : ce lot.

---

## 2026-10-13 — Interface « relief » (rendu plus réel)

**Demande** : donner à l'interface elle-même (cartes, affichage) un rendu « réalité augmentée », beaucoup plus réel.

**Interprétation** : pas de caméra ni d'objets 3D posés dans la pièce, mais une interface qui a de la profondeur et
réagit comme un objet : c'est ce qui se fait dans un navigateur sans application à installer.

**Fait**
- **Couche relief** (`styles/relief.css`, activée par `data-relief="on"`) : ombres à plusieurs niveaux, reflets,
  barre du haut et menu en verre dépoli, fond à halos de la couleur de la marque, boutons qui s'enfoncent au clic,
  fenêtres qui arrivent par le dessus, blocs qui montent à l'ouverture d'une page.
- **Cartes qui suivent le pointeur** (`hooks/useInclinaison.ts`) : elles s'inclinent de quelques degrés et un reflet
  suit la souris. Une seule écoute sur la zone, pas sur écran tactile.
- **Interrupteur « Relief »** dans la barre du haut, mémorisé dans le navigateur ; actif par défaut.
- Aucune couleur nouvelle : tout vient des variables de la charte (mélanges `color-mix`) ; thèmes clair et sombre.
- 94 tests web (7 nouveaux).

**Limites**
- C'est de la profondeur visuelle, pas de la réalité augmentée au sens strict (caméra du téléphone).
- Les mouvements sont coupés si le système demande moins d'animations ; les ombres restent.
- Vérifié en capture d'écran (clair et sombre) ; l'inclinaison au pointeur n'est pas testable en capture.
- Le verre dépoli (`backdrop-filter`) peut peser sur de très vieux téléphones : l'interrupteur le coupe.

**Commits** : ce lot.

---

## 2026-10-13 — Suppression : double validation

**Demande** : pour supprimer un intérimaire (par exemple sans travail depuis deux ans), une fenêtre de confirmation
doit demander si l'on veut vraiment supprimer.

**Fait**
- **Double validation** : « Supprimer… » ouvre une fenêtre qui rappelle les conséquences (et le dernier contact),
  puis le bouton rouge reste bloqué tant que la case « Je confirme la suppression définitive… » n'est pas cochée.
  Appliqué aux intérimaires, aux candidats et à la suppression groupée de l'écran Conformité.
- **Garde-fou serveur** : un intérimaire qui a une mission validée en cours ou à venir ne peut pas être supprimé
  (409 avec la raison) ; il faut d'abord annuler sa mission (Absence). Le planning passé ne bloque pas.
- 155 tests API (2 nouveaux) et 87 tests web (2 nouveaux).

**Limites**
- La suppression reste une anonymisation (le planning passé et l'historique d'envois sont conservés sans identité).
- Pas de suppression depuis la liste : elle se fait sur la fiche, ou par lot dans Conformité.

**Commits** : ce lot.

---

## 2026-10-13 — Envoi simplifié à plusieurs personnes ; planning en page d'accueil

**Demande**
- Simplifier l'envoi de messages (mails, WhatsApp, SMS) : choisir une ou plusieurs personnes, automatisé par l'IA,
  et envoyer directement à plusieurs.
- Mettre le planning en tout premier : c'est la première chose vue à l'ouverture du logiciel.

**Fait**
- **Fenêtre « Envoyer un message »** (écran Messages) : on choisit quoi (annoncer une mission, ou un autre
  message), à qui (une ou plusieurs personnes), on voit l'aperçu, puis un clic sur « Envoyer à N personnes ».
  - **Annonce de mission** : l'agent suggère les personnes (disponibles, joignables, classées, avec les raisons) ;
    on décoche celles qu'on ne veut pas.
  - **Autre message** : liste du type choisi avec recherche et « Tous ».
  - **Aperçu** du message du premier destinataire avant envoi.
  - **« Préparer pour relecture »** garde l'ancien parcours (file « à valider »).
- **API** : `valider` et `id_mission` sur la préparation, `POST /messages/apercu`, `GET /messages/suggestions`.
- **Planning en première entrée du menu et page d'ouverture** (y compris à l'ajout à l'écran d'accueil du téléphone).
- 153 tests API (10 nouveaux) et 85 tests web (5 nouveaux).

**Décisions**
- Le clic sur « Envoyer à N personnes » **est** la validation humaine : il suit l'aperçu et la liste affichée.
  Rien ne part sans lui, et l'agent ne déclenche jamais d'envoi seul.
- Les personnes sans consentement ne sont pas cochables : elles sont signalées et ne reçoivent rien.
- Le canal reste celui de chaque personne (ou un canal imposé) ; seuls les mails partent réellement tant que le
  fournisseur SMS et WhatsApp n'est pas choisi (inchangé).

**Limites**
- La rédaction « par l'IA » se limite aux modèles et au choix des destinataires : le texte libre n'est pas
  généré par un modèle de langage.
- L'envoi à plusieurs est limité à 200 personnes par demande.
- Pas de planification d'envoi à une heure donnée.

**Commits** : ce lot.

---

## 2026-10-13 — Planning : indisponibilités, calendrier, modification d'une mission

**Demande** : « et pour le planning ? », puis « fais ce qu'il y a à faire » (vue calendrier, modification de
mission, disponibilités).

**Fait (API)**
- **Indisponibilités** (migration `0009`, table `indisponibilite`) : période par intérimaire, motif court
  facultatif. L'agent ne propose pas une personne indisponible, la liste des disponibles les exclut, et une
  proposition manuelle sur une indisponibilité reçoit une **alerte** (non bloquante). Effacées avec la personne.
- **Calendrier** `GET /planning/` : créneaux et indisponibilités sur une période (93 jours au plus), filtrable par
  personne.
- **Modification d'une mission** : refus en entier avec la liste de ce qui bloque (créneau partiel hors des
  nouvelles dates, personne déjà prise ailleurs, postes sous le nombre de validés) ; les créneaux qui couvraient
  toute la mission la suivent ; échéances DPAE et contrats recalculées ; mission finie ou annulée non modifiable.
- 143 tests API (19 nouveaux).

**Fait (interface)**
- **Écran Planning** (menu, entre « Échéances » et « Missions ») : calendrier de la semaine, une ligne par
  intérimaire, un jour par colonne, créneaux avec leur statut (✔ validée, ○ proposée) et indisponibilités ;
  navigation semaine précédente, courante, suivante. Sur téléphone, chaque personne devient une carte.
- **Fiche intérimaire** : carte « Indisponibilités » (du / au inclus / motif facultatif, retrait).
- **Fiche mission** : bouton « Modifier » (métier, lieu, dates, postes) ; le refus du planning s'affiche tel quel.
- 80 tests web (15 nouveaux).

**Décisions**
- Une indisponibilité déclarée **n'annule pas** une affectation validée : c'est à un humain de traiter
  (absence). Elle sert aux propositions à venir et aux alertes.
- Le motif d'indisponibilité est court et ne doit pas contenir de donnée de santé (rappel dans le dictionnaire).
- Une formalité **déjà transmise** n'est pas recalculée en cas de décalage : elle est à corriger à la main.

**Limites**
- Pas de récurrence (tous les lundis), pas de repos légal entre deux missions, pas de passage automatique en
  « en cours » ou « finie ».
- Le calendrier se limite à la semaine : pas de vue mensuelle, pas de filtre par entreprise ou par métier, pas de
  glisser-déposer.
- La modification d'un créneau individuel (hors mission entière) n'existe pas : annuler puis reproposer.

**Commits** : ce lot.

---

## 2026-10-12 — Version mobile

**Demande** : « est-ce qu'il y a la version mobile du logiciel ? », puis « sinon créer la version pour mobile en même temps ».

**Décision** : pas d'application native séparée (deux bases de code à maintenir, publication sur les magasins) ; une seule interface web, adaptée au téléphone et ajoutable à l'écran d'accueil.

**Fait**
- **Tableaux en cartes** sur écran étroit (moins de 768 px) : une carte par ligne, chaque valeur sous son intitulé. Les intitulés viennent de `hooks/useEtiquettesTableaux.ts`, qui les recopie automatiquement depuis l'en-tête : aucun écran à modifier, les futurs tableaux en profitent.
- **Menu** : la bande de navigation ne s'étire plus sur la hauteur de l'écran ; l'en-tête passe à la ligne au lieu de déborder.
- **Champ de recherche** : style de l'application (il reprenait celui du navigateur).
- **Ajout à l'écran d'accueil** : manifeste, icône et couleur de barre (`public/manifest.webmanifest`, `index.html`), ouverture directe sur « À valider ».
- 65 tests web (2 nouveaux).

**Limites**
- Vérifié seulement dans un navigateur réduit à environ 390 px, pas sur un vrai téléphone.
- Pas de mode hors ligne ni de notifications : il n'y a pas de service worker ; l'application a besoin du réseau.
- Icônes de 180 et 256 px seulement ; certaines versions d'Android préfèrent 192 et 512 px.
- Les formulaires (fenêtres modales) n'ont pas été retravaillés pour le clavier du téléphone.

**Commits** : ce lot.

---

## 2026-10-12 — Recherche et pagination des listes

**Demande** : continuer la construction (reste à faire de l'état des lieux : listes sans recherche ni pagination).

**Fait**
- **API** : paramètre `recherche` sur candidats, intérimaires, entreprises et missions (`app/recherche.py`) : chaque mot saisi doit se retrouver dans au moins un champ, sans tenir compte de la casse ; les jokers `%` et `_` sont cherchés tels quels. Missions : métier, ville ou nom de l'entreprise, combinable avec le statut.
- **Interface** : champ de recherche (lancé 300 ms après la dernière frappe) et bouton « Charger plus » par pages de 20 sur les quatre écrans ; message dédié quand la recherche ne trouve rien.
- 124 tests API (9 nouveaux) et 63 tests web (6 nouveaux).

**Décisions**
- Pagination par « Charger plus » plutôt que par numéros de page : plus simple à lire sur téléphone et suffisant tant que les volumes restent modestes.
- Les listes déroulantes (choix d'une entreprise dans un formulaire, par exemple) gardent leur comportement : les 100 premiers éléments.

**Limites**
- Pas de compteur total (l'API ne renvoie pas le nombre de résultats) ; pas de tri choisi.
- Sur SQLite (tests et démonstration), la casse n'est ignorée que pour les lettres sans accent ; PostgreSQL la gère aussi.
- Pas de recherche sur périmètres, envois ni messages.

**Commits** : ce lot.

---

## 2026-10-12 — Schéma fonctionnel, version 2 : annonce, absence, dernière minute

**Demande** : intégrer la nouvelle version du schéma (PDF remplacé dans `docs/`).

**Ce qui a changé dans le schéma**
- L'agent « crée des annonces et envoie après clic de validation » (nouvelle flèche vers la messagerie).
- Le lien agent ↔ planning (« F11 direct ») est à double sens.
- Une mission de dernière minute envoie directement vers DPAE et contrats.
- Nouvelle question : générer DPAE et contrat tout de suite depuis le planning, avec clic de validation ?

**Fait**
- **Annonce** : « Préparer l'annonce » crée un message par intérimaire proposable (modèle `annonce_mission`), à valider dans Messages ; pas d'annonce en double ; messages rattachés à la mission.
- **Absence** : « Signaler une absence » libère le créneau, annule les formalités non transmises et fait proposer un remplaçant par l'agent, à valider ; l'absent n'est pas reproposé.
- **Dernière minute** : formalités créées à la validation (donc tout de suite), badge « dernière minute » quand la mission commence dans moins de 48 h.
- Migration `0008`, 115 tests API et 57 tests web.

**Décisions**
- La question 4 du schéma est traitée par le comportement existant : les formalités se créent dès la validation de l'affectation, avec clic de validation humain. À confirmer ; les documents ne sont toujours pas générés.
- L'absence est saisie à la main : F11 n'étant pas défini, aucun lien avec le système des RH n'est supposé.

**Limites**
- L'annonce passe par la messagerie : seuls les mails peuvent partir tant qu'un fournisseur SMS et WhatsApp n'est pas choisi.
- Les réponses « intéressé » ne sont pas suivies ; pas de publication sur un site d'offres.
- L'agent ne réagit pas seul à une absence : il faut la signaler.

**Commits** : ce lot.

---

## 2026-10-12 — Sélecteur de thème

- Sélecteur « Thème du système / Clair / Sombre » dans la barre du haut ; choix mémorisé dans le navigateur ; `?theme=clair` ou `?theme=sombre` dans l'adresse l'impose. Le thème clair, jusque-là jamais vu à l'écran, a été vérifié sur plusieurs pages.
- 52 tests web.

---

## 2026-10-12 — Déploiement : l'interface est servie, guide d'exploitation

**Fait**
- Image `web` (`apps/web/Dockerfile`) : compilation avec Node puis service par nginx sans privilèges ; `nginx.conf` relaie `/api` vers l'API (même origine, pas de CORS), application monopage, en-têtes de sécurité de base.
- `docker-compose.yml` : nouveau service `web` sur `127.0.0.1:8080` ; la CI construit aussi cette image.
- `docs/DEPLOIEMENT.md` : services, réglages obligatoires, première mise en service, HTTPS, sauvegardes (dont la clé de chiffrement à part), tâches planifiées (purge RGPD), mises à jour, surveillance, liste de contrôle avant de vraies données.

**Limites**
- L'image web n'a **pas pu être construite en local** (le démon Docker n'était pas démarré) : sa validation repose sur la CI.
- HTTPS, sauvegardes et tâches planifiées sont documentés mais pas automatisés ; rien n'est installé sur un serveur.
- Aucune supervision (alertes) au-delà de `/health` et des journaux.

**Commits** : ce lot.

---

## 2026-10-12 — Agent de proposition (première version, à règles)

**Demande** : continuer ; brique « Agent IA » du schéma (regroupe et croise les données, propose, le planning est validé par un humain).

**Fait**
- `services/agent.py` : pour une mission, classe les intérimaires **proposables** (actifs, contactables, libres sur la période, pas déjà sur la mission) et crée des propositions `origine = agent`, jamais validées.
- Classement par points cumulés, ajustables en tête de fichier : même ville (40), dossier complet (30), contact récent (20), canal habituel connu (10).
- **Explicabilité** : chaque proposition garde son `motif` (points et raisons), affiché dans « À valider » et sur la mission. Colonne `affectation.motif`, migration `0007`.
- API `POST /missions/{id}/propositions-automatiques` ; bouton « Faire proposer par l'agent » sur la mission ; réglage `AGENT_PROPOSITION_AUTO` (désactivé par défaut) pour proposer dès la création d'une mission.
- 106 tests API et 46 tests web.

**Décisions**
- Première version **à règles, sans modèle de langage externe** : rien n'est envoyé à un tiers (RGPD) et chaque choix est explicable (AI Act). Le point d'extension est documenté (`classer`).
- L'agent **propose seulement** ; un humain valide toujours (et l'agent n'écrit jamais dans Tempo).
- Les personnes sans consentement de contact ne sont pas proposées.

**Limites**
- Ce n'est pas un modèle d'IA : le nom « agent IA » vient du schéma. Brancher un modèle de langage suppose de décider du fournisseur, du coût et de ce qui peut lui être transmis.
- Le classement ne tient pas compte du métier, des compétences ni du permis d'un intérimaire (non modélisés côté intérimaire) ni de la distance réelle.
- Pas encore d'événement « mission terminée » qui déclenche quoi que ce soit.

**Commits** : ce lot.

---

## 2026-10-12 — DPAE et contrats : suivi des échéances légales

**Demande** : continuer ; brique « DPAE et contrats dans les délais légaux » avec clic de validation du schéma.

**Fait**
- À la validation d'une affectation, trois formalités sont créées : DPAE, contrat de mission, contrat de mise à disposition, chacune avec son échéance.
- Échéances : DPAE avant le début de la mission ; contrats à la fin du 2ᵉ jour ouvrable après le début (week-ends exclus). Tous les délais sont regroupés dans `services/obligations.py`.
- Cycle : à faire → **validée par un humain** (valideur et date conservés) → transmise (date et référence). La DPAE est refusée si le numéro de sécurité sociale manque.
- Annuler une affectation ou une mission annule les formalités non transmises.
- API `/obligations`, écran **Échéances** avec délai en toutes lettres (en retard, bientôt, dans les délais) et compteur dans le menu.
- Migration `0006`, 97 tests API et 45 tests web.

**Décisions**
- L'application **suit** les formalités, elle ne les **génère** ni ne les **transmet** : il manque des données pour une vraie DPAE (date et lieu de naissance, nationalité…) et l'accès aux services officiels n'existe pas.
- Un humain valide toujours avant qu'une formalité soit considérée prête, comme dans le schéma.

**Limites**
- Les délais légaux sont des **repères** à faire confirmer par le service juridique ; les jours fériés ne sont pas pris en compte.
- Pas de génération de PDF ni de modèle de contrat ; pas de rappel automatique à l'approche de l'échéance (le compteur et le délai sont affichés dans l'application).
- Une formalité déjà transmise n'est pas défaite automatiquement en cas d'annulation.

**Commits** : ce lot.

---

## 2026-10-12 — Écrans candidats et entreprises ; CI de nouveau verte

**Fait**
- **Candidats** : liste, création, modification, suppression (anonymisation) ; fiche avec identité, consentement, compétences (ajout et retrait), interdictions (créer et lever par entreprise) et envois reçus.
- **Entreprises** : liste, création, modification, refus des profils avec motif, réactivation.
- Menu : Candidats et Entreprises ajoutés ; le message « Nouveau message » reprend la liste complète des candidats.
- CI : de nouveau **verte** sur les cinq tâches (API, migrations montées et descendues sur PostgreSQL, web, MCP, Docker). Elle était en échec depuis l'ajout des intérimaires à cause de `cryptography` absent de `requirements.txt`, corrigé dans le commit des comptes.
- 41 tests web.

**Limites**
- Les listes sont limitées à 100 éléments sans pagination ni recherche. (Corrigé le 2026-10-12 pour candidats, intérimaires, entreprises et missions.)
- La fiche candidat ne montre pas les messages envoyés.
- Pas de rattachement d'un candidat à un intérimaire dans l'interface (l'API le permet : `id_candidat`).

**Commits** : ce lot.

---

## 2026-10-12 — Comptes utilisateurs et rôles

**Demande** : continuer ; la clé API partagée était le principal blocage avant une mise en service.

**Fait**
- Comptes : table `utilisateur`, connexion par email et mot de passe, jeton JWT (8 heures), mots de passe hachés (scrypt), blocage de 15 minutes après 5 échecs.
- Rôles : administrateur (tout, comptes, suppression définitive), recruteur (lecture et écriture), lecture seule (consultation). Appliqués sur toutes les routes.
- Clé de service `WORK2000_API_KEY` conservée, facultative, pour le serveur MCP et les automatismes (droits de recruteur).
- Accès ouvert uniquement en développement, tant qu'aucune clé ni aucun compte n'existe ; jamais en production.
- Le journal RGPD des envois nomme maintenant l'auteur de chaque action.
- Écrans : connexion, déconnexion, nom et rôle dans la barre du haut, gestion des comptes (créer, changer le rôle, désactiver, nouveau mot de passe). La suppression définitive n'est proposée qu'aux administrateurs.
- Migration `0005`, commande `python -m app.services.comptes creer-admin`, 86 tests API et 36 tests web.
- `SECURITY.md` réécrit pour refléter l'état réel.

**Corrigé en route**
- `cryptography` manquait dans `requirements.txt` alors que le code l'importe : la CI et l'image Docker auraient échoué. Ajouté, avec `pyjwt`.

**Décisions**
- En production, `WORK2000_JWT_SECRET` est obligatoire (comme la clé de chiffrement) ; `WORK2000_API_KEY` ne l'est plus.
- Pas de création de compte publique : le premier administrateur se crée en ligne de commande, les suivants depuis l'écran Utilisateurs.
- Un compte ne peut pas se désactiver ni se rétrograder lui-même.

**Limites**
- Pas de double authentification ni de réinitialisation par mail (un administrateur définit un nouveau mot de passe).
- Le blocage après échecs est en mémoire d'un seul processus.
- Un jeton reste valable jusqu'à expiration, sauf désactivation du compte (immédiate).
- Le serveur MCP et l'interface n'ont pas de jeton de rafraîchissement.

**Reste à faire** : voir « État actuel ».

**Commits** : ce lot.

---

## 2026-10-12 — Messagerie : file à valider, envoi derrière une interface

**Demande** : continuer la construction ; suite recommandée = la messagerie (job board du schéma : message pré-rempli, destinataires tous ou nommés, canal, clic pour valider, envoi).

**Fait**
- File de messages : préparer (modèle ou texte libre), retoucher, valider d'un clic ou par lot, refuser ; un échec garde sa raison et peut être renvoyé.
- Destinataires : candidats, intérimaires, entreprises, un ou plusieurs (« tous » ou nommés) ; canal habituel du destinataire proposé par défaut, modifiable.
- Fournisseurs derrière une interface (`services/fournisseurs.py`) : `aucun` (défaut, l'envoi échoue avec une raison claire), `journal` (simulation) et `smtp` (vrais mails). SMS et WhatsApp : à brancher.
- Les envois de profil créent désormais un message à valider adressé à l'entreprise ; une fois parti, l'envoi passe à « envoyé » et le journal RGPD le note.
- La prévenance de suppression devient un message : « Préparer le message » dans Conformité, puis validation ; l'envoi enregistre la prévenance. Elle part même sans consentement de contact (obligation légale).
- Modèles ajoutés : mission confirmée à un intérimaire, prévenance de suppression.
- Écran **Messages** (file, filtre, retouche, validation, validation par lot, nouveau message) et compteur dans le menu.
- Migration `0004` (reprend les messages existants), 71 tests API et 32 tests web.

**Décisions**
- Rien ne part sans clic de validation, comme dans le schéma.
- L'adresse est lue sur la fiche au moment de l'envoi, pas copiée.
- Sans fournisseur configuré, valider échoue de façon explicite plutôt que de faire croire à un envoi.
- Un intérimaire sans consentement de contact ne reçoit rien, sauf la prévenance.

**Constaté en route**
- Un test a montré que le nom affiché d'un destinataire n'était que son nom de famille ; corrigé.
- La migration de retour arrière échouait (mise à jour avant la suppression de la contrainte) ; corrigé et vérifié avec des données.
- Le serveur de développement ne détecte pas toujours une modification faite par `sed -i` ; le redémarrer.

**Limites**
- Aucun fournisseur de **SMS ni de WhatsApp** n'est écrit : seuls les mails (SMTP) peuvent réellement partir. Le choix du fournisseur reste à faire.
- SMTP non testé contre un vrai serveur (testé avec un faux).
- Pas de réponse des destinataires (confirmation de disponibilité, accusé de lecture) : l'envoi est à sens unique.
- Les candidats n'ont pas de consentement de contact distinct : seuls les intérimaires sont contrôlés.
- Pas de planification ni de relance automatique.

**Reste à faire** : choisir et brancher SMS et WhatsApp ; réception des réponses ; comptes et rôles ; écrans candidats et entreprises ; DPAE et contrats ; agent IA ; Tempo.

**Commits** : ce lot.

---

## 2026-10-12 — Conservation des données : prévenance puis suppression à 2 ans

**Demande** : continuer la construction ; étape recommandée = la règle RGPD du schéma (suppression 2 ans après le dernier contact, avec prévenance).

**Fait**
- Service `services/rgpd.py` : échéances (qui prévenir, qui supprimer), enregistrement de la prévenance, purge (simulation par défaut), anonymisation partagée avec la suppression à la demande.
- Règle : rétention 730 jours, préavis 30 jours (`RGPD_RETENTION_JOURS`, `RGPD_PREAVIS_JOURS`) ; un nouveau contact remet la prévenance à zéro ; un intérimaire avec une affectation validée non terminée n'est jamais purgé.
- API `/rgpd/echeances`, `/rgpd/prevenances`, `/rgpd/purge` ; commande `python -m app.services.rgpd` pour une tâche planifiée.
- Modèle : `date_dernier_contact` (candidat) et `prevenu_le` (candidat, intérimaire), migration `0003` ; les candidats existants reçoivent la date du jour.
- Écran **Conformité** : à prévenir (marquer comme prévenu), à supprimer (suppression confirmée).
- 8 tests API et 3 tests web ; 59 tests API et 25 tests web au total.

**Décisions (par défaut, à confirmer)**
- « Dernier contact » = création de la fiche, consentement donné, envoi de son profil, validation d'une affectation. Défini en un seul endroit (`enregistrer_contact`), donc modifiable.
- La suppression est une anonymisation : l'historique des envois et du planning est conservé sans identité.
- La purge ne s'exécute jamais seule : simulation par défaut, action explicite et confirmation à l'écran.
- Fiches existantes : date du jour comme dernier contact, pour éviter toute suppression immédiate.

**Limites**
- La prévenance doit être envoyée à la main puis enregistrée : aucun fournisseur de messagerie n'est branché.
- Les entreprises ne sont pas couvertes (pas de suppression logique à ce jour).
- Rien ne lance la purge automatiquement : il faut une tâche planifiée appelant la commande.
- Les messages et envois déjà tracés restent (conservés sans identité) ; durée de conservation à décider.

**Questions ouvertes** : confirmer la définition de « contact » ; trancher le sort des envois tracés ; durée de conservation des traces.

**Commits** : ce lot.

---

## 2026-10-12 — Interface web, tranche 2 : À valider, missions, intérimaires

**Demande** : continuer avec la suite après la tranche 1.

**Fait**
- Écran **À valider** (page d'accueil) : file des propositions de planning, avec leur origine (recruteur ou agent IA), les points à régulariser et les boutons Valider et Refuser. Le menu affiche le nombre de propositions en attente.
- **Missions** : liste filtrable par statut, création, détail avec créneaux, postes pourvus, passage de statut (démarrer, terminer, annuler), intérimaires disponibles et bouton Proposer.
- **Intérimaires** : liste, création, modification, suppression avec confirmation ; fiche avec identité (RIB et numéro de sécu masqués), dossier (données et pièces manquantes ou expirées), pièces reçues et planning.
- API : `GET /affectations/?statut=` pour la file À valider ; noms d'entreprise, d'intérimaire et de mission dans les réponses ; alertes de dossier en libellés lisibles.
- Corrigé : un intérimaire déjà proposé sur une mission ne figurait plus comme proposable mais apparaissait encore « disponible » (la proposition donnait une erreur).
- Qualité : 22 tests web (dont la validation d'un clic et l'affichage d'un refus), 51 tests API, linter et compilation OK.

**Décisions**
- Les alertes de dossier n'empêchent pas la validation : elles sont affichées, la responsabilité reste à l'utilisateur.
- Proposer ne réserve pas : seul le clic de validation occupe le planning.
- Les écrans ont été construits directement dans l'application plutôt que maquettés d'abord ; ils font office de maquettes et évolueront.

**Limites** : pas de comptes, listes limitées à 100, pas d'écrans candidats ni entreprises, pas de modification d'une mission, pas d'envoi réel de messages. Écrans vérifiés en thème sombre seulement.

**Reste à faire** : suppression automatique à 2 ans avec prévenance ; messagerie réelle avec file « à valider » ; comptes et rôles ; écrans candidats et entreprises ; DPAE et contrats ; agent IA ; Tempo.

**Commits** : ce lot.

---

## 2026-10-12 — Interface web, tranche 1 : périmètres, candidats classés, envois

**Demande** : commencer l'application par le parcours « décrire un besoin, voir les meilleurs profils, comprendre leur score, envoyer ».

**Fait**
- `apps/web` : application React + TypeScript + Vite, couleurs et thème clair/sombre pris dans `brand/tokens.css`.
- Écrans : liste des périmètres (créer, supprimer avec confirmation) ; détail d'un périmètre (modifier, compétences obligatoires ou souhaitées, référentiel) ; candidats classés avec seuil, limite, recalcul et détail du score déplié ; dialogue d'envoi de profil avec vérifications en toutes lettres ; suivi des envois (filtre, statut, journal RGPD).
- Accès : clé API demandée au premier refus (401) et gardée le temps de la session ; en développement `/api` est relayé vers l'API.
- API : les envois renvoient maintenant `candidat_nom` et `entreprise_nom` pour l'affichage.
- Qualité : typage strict, linter, 18 tests (client HTTP, logique de score, liste, dialogue d'envoi et ses blocages), compilation ; job `web` ajouté à la CI.
- Documentation : section « Interface web » dans `ARCHITECTURE.md`, démarrage dans le README, règles dans `CLAUDE.md`.

**Décisions**
- Aucune règle métier dans l'interface : elle affiche les messages de l'API tels quels.
- Les vérifications du dialogue d'envoi se limitent à ce qui est connu à l'avance (consentement, interdiction, refus) ; doublon et seuil sont contrôlés par l'API à l'envoi.
- Port dédié 5180 (`strictPort`) : un autre projet Vite de la machine occupait déjà 5173.

**Constaté**
- L'écran montre la limite connue du scoring : un candidat sans compétence obligatoire est signalé « Compétence obligatoire manquante » tout en affichant 80 « Excellent ». À arbitrer (voir questions ouvertes).

**Limites** : pas de comptes (clé partagée), listes limitées à 100 sans pagination, pas d'écrans candidats, entreprises, intérimaires ni missions, pas d'aperçu du message, thème sombre vérifié seulement.

**Reste à faire (tranche 2)** : écrans intérimaires, missions et « À valider » (maquettes à dessiner d'abord) ; comptes et rôles.

**Commits** : ce lot.

---

## 2026-10-12 — Passe de propreté et guide de reprise

**Demande** : un code très propre, compréhensible et modifiable par quelqu'un qui reprend le projet, même si le workflow change.

**Fait**
- Audit du code existant, puis corrections à comportement constant (43 tests, linter, migrations et `schema.sql` inchangés).
- `matching_ia.py` réécrit : poids regroupés dans `POIDS`, vérifications `hasattr` inutiles supprimées, règles de chaque critère documentées, documentation de module corrigée (elle annonçait des blocages et des notes partielles qui n'existaient pas).
- `valeurs.py` : source unique des canaux, statuts et types ; types de l'API et contraintes CHECK des modèles en découlent (avant : copiés dans cinq fichiers). Test dédié.
- `routers/perimetres.py` allégé (recherche factorisée, style Pydantic v2 aligné sur les autres routeurs).
- `docs/ARCHITECTURE.md` : carte du code, où vivent les règles, recettes pour les changements courants (champ, route, statut, scoring, messagerie, Tempo, workflow), conventions, commandes, pièges connus.
- `CLAUDE.md` : standards de qualité à respecter à chaque modification.

**Constaté (non corrigé, consigné)**
- La localisation compare des noms de ville : distance et rayon ne sont pas calculés.
- Doublon d'envoi par entreprise dans le code, par triplet dans la base et le MCD (RG5 et RG6 se contredisent).
- Un candidat sans compétence obligatoire garde un score global non nul ; seul le critère passe à 0.
- Deux fonctions de suppression avec anonymisation (candidat, intérimaire) se ressemblent : à factoriser quand un troisième cas apparaîtra.

**Décisions à prendre** : voir « Questions ouvertes » (doublon, distance).

**Commits** : ce lot.

---

## 2026-10-12 — Socle intérimaires, missions et planning

**Fait**
- Intérimaire : fiche, RIB et numéro de sécu chiffrés en base (clé `WORK2000_ENCRYPTION_KEY`, obligatoire en production) et masqués dans les réponses ; IBAN et numéro de sécu contrôlés.
- Pièces reçues avec échéance ; route « dossier » qui liste données et pièces manquantes ou expirées.
- Missions (statuts ajoutée, en cours, finie, annulée) et affectations : proposées par un humain ou par l'agent, validées d'un clic ; refus en cas de chevauchement, de postes pourvus ou de mission terminée ; annulation d'une mission = créneaux libérés.
- « Qui est dispo » pour une mission ; planning d'un intérimaire.
- Canal habituel (`canal_prefere`) sur candidats, entreprises et intérimaires.
- Migration `0002`, 26 tests, `schema.sql`, MCD, MLD, dictionnaire, endpoints et user stories (épic I) mis à jour.
- Schéma fonctionnel « Logiciel intérim avec agent IA » ajouté avec son PDF, rapproché de l'existant (`SCHEMA_FONCTIONNEL.md`).

**Décisions**
- Le schéma fonctionnel ne remplace pas Work 2000 : il décrit ce que fera le logiciel en cours de création.
- L'agent n'écrit pas directement dans Tempo : il crée et propose, l'utilisateur valide.
- « Légal » = RGPD ; la bulle « Mission ajoutée ou finie » est confirmée (l'IA s'en charge et alimente le planning).
- Les trois canaux sont SMS, WhatsApp et mail. Choix retenu (laissé à l'appréciation) : canal habituel sur la fiche, modifiable à chaque envoi.
- Chiffrement du RIB et du numéro de sécu dès maintenant, même si ces données vivront aussi dans Tempo.
- Ordre : socle côté serveur d'abord, puis interface à partir des maquettes (qui évolueront).
- CVLink est mis de côté.

**Constaté en route**
- Un test a révélé qu'une clé de chiffrement absente donnait une erreur 500 au lieu d'un 503 clair ; corrigé.
- La migration n'a été testée en local que sur SQLite ; le test PostgreSQL est celui de la CI.

**Reste à faire** : suppression automatique avec prévenance, messagerie réelle avec file « à valider », DPAE et contrats, agent IA, interface, Tempo.

**Commits** : `516a45c` (socle), `8db324f` et `dfda96b` (schéma fonctionnel).

---

## 2026-10-09 — Documentation, maquettes et écosystème

**Fait**
- Documentation : user stories, référence de l'API, dictionnaire de données, wireframes (`c845981`).
- Maquettes HTML (8 écrans) aux couleurs de la charte, exportées en un PDF (`docs/maquettes/maquettes.pdf`).
- Maquettes dans Figma (7 écrans, composants, variables de couleur clair et sombre) : https://www.figma.com/design/NZRB4KpDY08a4x0UKTxeRJ
- Branchement prévu à Tempo et projet CVLink consignés dans le cahier des charges (5.3), le README et l'épic H des user stories (`692259a`).

**Décisions**
- Tempo : branchement prévu, périmètre à cadrer. CVLink : application distincte, rapprochement à décider plus tard.

**Limites connues**
- Figma : un seul mode par collection sur le plan Starter, donc deux collections de couleurs ; logo redessiné à la main (pas le PNG) ; pas d'écran en thème sombre.
- Le PDF des maquettes est produit depuis le HTML, pas depuis Figma.

---

## 2026-10-09 (plus tôt) — API, identité visuelle, industrialisation

Reconstitué d'après l'historique git, sans détail supplémentaire.

- API : modèles, base, authentification par clé, routes candidats, entreprises et envois, migrations Alembic, tests (`a4fbca7`).
- Documentation : MCD, MLD, script SQL, charte graphique avec jetons de design (`6c6f603`).
- Docker Compose, CI, politique de sécurité (`4d1e3fb`).
- Serveur MCP exposant périmètres et matching (`e7abd56`).
- Identité visuelle : vrai logo, palette alignée, version sur fond sombre, icônes, propositions 3D (`9e8ab25`, `de93621`, `60ce6f2`).
- README et cahier des charges (`fac860d`, `fa6a4c7`).

---

## 2026-10-08 — Démarrage

- Phases 1 (matching IA) et 2 (CRUD des périmètres) : mise en place initiale (`1718476`).
