# Charte graphique — Work 2000

Les valeurs de référence sont dans [brand/tokens.css](../brand/tokens.css) (variables CSS, thème clair et sombre). Les logos sont dans [brand/](../brand/).

## Positionnement

Work 2000 est un outil de travail quotidien pour des recruteurs d'agences d'intérim : l'interface doit être **claire, dense en information et rassurante**. La couleur sert à guider et à signaler un état, pas à décorer. Le ton est direct et professionnel, en français, sans jargon.

## Logo

| Fichier | Usage |
|---|---|
| [logo.svg](../brand/logo.svg) | logo complet (marque + nom) ; le texte s'adapte au thème clair ou sombre |
| [logo-mark.svg](../brand/logo-mark.svg) | marque seule : favicon, icône d'application, avatar |

La marque est un « W » formé d'un trait continu (le parcours d'un candidat) et d'un point turquoise (le match trouvé).

- Zone de protection : au moins la hauteur du point turquoise autour du logo.
- Taille minimale : 24 px de haut pour la marque, 120 px de large pour le logo complet.
- Ne pas déformer, recolorer, ajouter d'ombre ni placer sur un fond qui réduit le contraste.

## Couleurs

### Thème clair

| Rôle | Jeton | Hex | Contraste |
|---|---|---|---|
| Primaire (actions, liens, sélection) | `--w2k-primary` | `#4338CA` | 7,9:1 sur blanc |
| Texte sur primaire | `--w2k-on-primary` | `#FFFFFF` | 7,9:1 |
| Accent (match, mise en avant) | `--w2k-accent` | `#0F766E` | 5,5:1 sur blanc |
| Fond de page | `--w2k-bg` | `#F8FAFC` | — |
| Surface (cartes) | `--w2k-surface` | `#FFFFFF` | — |
| Bordure | `--w2k-border` | `#CBD5E1` | — |
| Texte | `--w2k-text` | `#0F172A` | 17,1:1 sur le fond |
| Texte secondaire | `--w2k-text-muted` | `#475569` | 7,2:1 sur le fond |
| Succès | `--w2k-success` | `#15803D` | 5,0:1 sur blanc |
| Alerte | `--w2k-warning` | `#B45309` | 5,0:1 sur blanc |
| Danger | `--w2k-danger` | `#B91C1C` | 6,5:1 sur blanc |
| Information | `--w2k-info` | `#1D4ED8` | 6,7:1 sur blanc |

### Thème sombre

Fond `#0B1020`, surface `#131A2E`, texte `#E2E8F0` (15,4:1), texte secondaire `#94A3B8` (7,4:1), primaire `#A5B4FC` (9,5:1), accent `#5EEAD4` (12,8:1), succès `#4ADE80`, alerte `#FBBF24`, danger `#F87171` (6,8:1), information `#93C5FD`. Le texte sur un bouton primaire passe en `#0B1020`.

Le thème suit la préférence du système ; l'attribut `data-theme="light"` ou `"dark"` sur `<html>` force un thème.

### Règles d'usage

- Une seule couleur primaire par écran pour l'action principale.
- **Ne jamais coder un état par la couleur seule** : ajouter une icône et un libellé (« Compétences manquantes », pas seulement une pastille rouge).
- Score de matching : **≥ 80** succès, **60 à 79** alerte, **< 60** danger (sous le seuil d'envoi de 60). Afficher toujours la valeur chiffrée.
- Un blocage (interdiction, refus, doublon, absence de consentement) s'affiche en danger avec sa raison en toutes lettres.

## Typographie

| Usage | Police | Repli |
|---|---|---|
| Interface | Inter (400, 500, 600, 700) | system-ui, Segoe UI, Roboto |
| Données (identifiants, codes ROME, scores) | JetBrains Mono (400, 500) | ui-monospace, Consolas |

Échelle : 12 / 14 / 16 (corps) / 20 / 24 / 32 px. Interligne 1,5 pour le texte, 1,25 pour les titres. Titres en 600 ou 700, jamais en majuscules continues. Chiffres tabulaires (`font-variant-numeric: tabular-nums`) dans les tableaux et les scores.

## Espacement, formes, élévation

- Grille de 4 px : 4, 8, 12, 16, 24, 32.
- Rayons : 6 px (champs, boutons), 10 px (cartes), 16 px (modales).
- Ombres légères et rares (`--w2k-shadow-sm` pour les cartes, `--w2k-shadow-md` pour les menus et modales) ; privilégier une bordure fine.

## Composants

| Composant | Règle |
|---|---|
| Bouton primaire | fond primaire, texte `on-primary`, rayon 6 px, hauteur 40 px (36 px en dense) ; zone cliquable ≥ 44 × 44 px sur mobile |
| Bouton secondaire | bordure primaire, fond transparent |
| Bouton destructeur | fond danger ; toujours précédé d'une confirmation (ex. supprimer un périmètre) |
| Champ de saisie | bordure `--w2k-border`, libellé visible au-dessus (pas de placeholder seul), message d'erreur sous le champ en danger avec icône |
| Carte candidat | surface, bordure fine, score en haut à droite, détail des critères dépliable |
| Détail du score | un critère par ligne : nom, poids, barre de progression, valeur, commentaire (exigence d'explicabilité de l'AI Act) |
| Badge de statut | `en_attente` neutre, `envoye` information, `lu` information, `accepte` succès, `rejete` danger |

## Accessibilité

- Tous les couples de couleurs du tableau respectent le ratio WCAG 2.1 AA (4,5:1 pour le texte).
- Focus clavier toujours visible (`--w2k-focus`), ordre de tabulation logique.
- Cibles tactiles d'au moins 44 px, mise en page utilisable dès 360 px de large.
- Respecter `prefers-reduced-motion` : pas d'animation essentielle ; transitions de 150 ms maximum.

## Ton rédactionnel

- Vouvoiement, phrases courtes, verbes d'action : « Créer un périmètre », « Envoyer le profil ».
- Messages d'erreur : dire ce qui s'est passé et quoi faire. Exemple : « Envoi impossible : ce profil a déjà été envoyé à cette entreprise. »
- Vocabulaire fixe : *périmètre*, *candidat*, *entreprise utilisatrice*, *envoi de profil*, *score de matching*.
