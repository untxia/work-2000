# Logo Work 2000 — versions 3D (propositions)

Variantes du logo d'origine (`../logo.png`) : mêmes éléments (losange bleu avec « W » italique, nom WORK·2000 avec point orange, signature « au cœur de l'emploi »), avec du volume. Deux versions sont conservées :

| Dossier | Style |
|---|---|
| `futuriste/` | version la plus récente : verre bleu électrique, liseré néon cyan, halo lumineux, filets techniques autour de la signature |
| `profond/` | version précédente : relief marqué (tranche épaisse, lettres extrudées), sans effet néon |

Chaque dossier contient les mêmes fichiers :

| Fichier | Usage |
|---|---|
| `logo-3d.svg` / `.png` | logo complet, fond clair (PNG transparent, 1360 × 800) |
| `logo-3d-on-navy.svg` / `.png` | logo complet en blanc sur fond marine `#263163` |
| `logo-3d-mark.svg` / `.png` | losange seul (PNG transparent, 600 × 615) |
| `build_logo.py` | script qui génère les SVG de cette version |

Les SVG sont entièrement vectoriels : aucune police n'est nécessaire à l'affichage (les lettres sont des tracés).

## Régénérer

`build_logo.py` lit deux polices libres (licence SIL OFL) à placer dans le dossier courant :
Libre Baskerville Italic (« W », fichier `LibreBaskervilleItalic.ttf`) et Jura (signature, `Jura.ttf`), disponibles sur Google Fonts. Les lettres du nom sont dessinées dans le script.

```bash
pip install fonttools
python build_logo.py .
```

## Limites

- Le nom WORK·2000 est une **reconstruction** à traits arrondis, pas la police d'origine du logo : à comparer avec le fichier source officiel avant tout usage définitif.
- Le « W » utilise Libre Baskerville Italic Bold, proche mais pas identique au « W » d'origine.
- Le cyan des effets lumineux n'existe pas dans le logo d'origine.
- Les PNG sont des exports ; les SVG font foi.
