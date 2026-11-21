import type { ReactNode } from 'react'
import type { CleSaison } from '../../lib/saisons'
import { FeuxArtifice, Fleurs, Guirlande, LapinEtOeufs, Mer, Montagnes, Particules, Sapin, Soleil, Volants } from './Ambiance'
import { Passant } from './Personnage'
import { AvionBanderole, Roulant, TraineauBanderole, type Embleme } from './Vehicules'

interface Props {
  cle: CleSaison
  texte: string
  embleme?: Embleme
}

/**
 * La scène de chaque mois : qui passe (passants, véhicules), ce qui tombe ou monte, et qui porte la banderole. Les
 * passants ont chacun leur rythme ; durées et décalages sont écrits ici pour que la scène reste vivante sans se répéter.
 */
export function Scene({ cle, texte, embleme }: Props) {
  const avion = <AvionBanderole texte={texte} embleme={embleme} />
  const scenes: Record<CleSaison, ReactNode> = {
    janvier: (
      <>
        <FeuxArtifice />
        <Particules type="confettis" nombre={16} />
        {avion}
        <Passant duree={30} delai={4} haut="--saison-violet" accessoires={['chapeau-fete', 'echarpe']} />
        <Passant duree={34} delai={19} peau={2} haut="--saison-rouge" accessoires={['chapeau-fete']} />
      </>
    ),
    fevrier: (
      <>
        <Particules type="coeurs" nombre={14} />
        {avion}
        <Passant duree={32} delai={3} haut="--saison-rouge" accessoires={['ballon-coeur']} />
        <Passant duree={32} delai={1.6} peau={2} cheveux="clair" haut="--saison-rose" bas="--saison-noir" />
        <Passant duree={38} delai={20} peau={3} haut="--saison-bleu" accessoires={['echarpe']} />
      </>
    ),
    mars: (
      <>
        <Fleurs />
        <Volants type="oiseaux" />
        {avion}
        <Passant duree={31} delai={6} haut="--saison-vert" />
        <Passant duree={36} delai={21} peau={2} cheveux="clair" haut="--saison-jaune" bas="--saison-gris" />
      </>
    ),
    paques: (
      <>
        <Fleurs nombre={8} />
        <LapinEtOeufs />
        {avion}
        <Passant duree={34} delai={12} peau={2} haut="--saison-jaune" accessoires={['panier']} />
        <Passant duree={34} delai={14} enfant haut="--saison-rose" accessoires={['panier']} />
      </>
    ),
    avril: (
      <>
        <Particules type="pluie" nombre={22} />
        <Particules type="petales" nombre={10} />
        <Volants type="papillons" nombre={3} />
        {avion}
        <Passant duree={30} delai={2} haut="--saison-orange" accessoires={['parapluie']} />
        <Passant duree={35} delai={17} peau={3} haut="--saison-vert" accessoires={['parapluie', 'echarpe']} />
      </>
    ),
    mai: (
      <>
        <Soleil />
        <Fleurs nombre={7} />
        <Volants type="papillons" />
        {avion}
        <Roulant type="velo" duree={16} delai={5} />
        <Passant duree={33} delai={10} haut="--saison-vert-clair" accessoires={['muguet']} />
        <Passant duree={37} delai={26} peau={2} haut="--saison-rose" accessoires={['panier', 'lunettes']} />
      </>
    ),
    juin: (
      <>
        <Soleil />
        <Particules type="confettis" nombre={10} />
        {avion}
        <Passant duree={22} delai={3} enfant haut="--saison-rouge" accessoires={['cartable', 'casquette']} />
        <Passant duree={24} delai={12} enfant peau={2} haut="--saison-mer" accessoires={['cartable']} />
        <Passant duree={34} delai={20} peau={3} haut="--saison-noir" accessoires={['toque']} />
      </>
    ),
    juillet: (
      <>
        <Soleil x="40%" />
        <Mer />
        <Roulant type="voilier" duree={40} delai={8} />
        {avion}
        <Passant duree={30} delai={5} haut="--saison-orange" accessoires={['lunettes', 'planche']} />
        <Passant duree={36} delai={20} peau={2} cheveux="clair" haut="--saison-rose" accessoires={['lunettes']} />
      </>
    ),
    aout: (
      <>
        <Montagnes />
        <Soleil x="30%" />
        <Volants type="oiseaux" nombre={3} />
        {avion}
        <Passant duree={34} delai={4} haut="--saison-vert" bas="--saison-bois" accessoires={['sac-a-dos', 'casquette']} />
        <Passant duree={36} delai={21} peau={3} haut="--saison-mer" accessoires={['lunettes', 'planche']} />
      </>
    ),
    septembre: (
      <>
        <Particules type="feuilles" nombre={12} />
        <Roulant type="bus" duree={20} delai={2} />
        {avion}
        <Passant duree={24} delai={9} enfant haut="--saison-bleu" accessoires={['cartable']} />
        <Passant duree={26} delai={10.5} enfant peau={2} cheveux="clair" haut="--saison-rose" accessoires={['cartable']} />
        <Passant duree={34} delai={24} peau={3} haut="--saison-gris" accessoires={['sac-a-dos']} />
      </>
    ),
    octobre: (
      <>
        <Particules type="rubans" nombre={10} />
        <Particules type="feuilles" nombre={10} />
        {avion}
        <Passant duree={30} delai={3} haut="--saison-rose" accessoires={['ruban-rose', 'ballon-rose']} />
        <Passant duree={32} delai={14} peau={2} cheveux="clair" haut="--saison-rose" bas="--saison-noir" accessoires={['ruban-rose']} />
        <Passant duree={36} delai={25} peau={3} haut="--saison-blanc" accessoires={['ruban-rose', 'ballon-rose']} />
      </>
    ),
    novembre: (
      <>
        <Particules type="feuilles" nombre={14} />
        {avion}
        <Passant duree={30} delai={2} haut="--saison-bleu" accessoires={['moustache']} />
        <Passant duree={34} delai={13} peau={2} haut="--saison-gris" bas="--saison-noir" accessoires={['moustache', 'echarpe']} />
        <Passant duree={37} delai={24} peau={3} cheveux="clair" haut="--saison-bleu-fonce" accessoires={['moustache', 'casquette']} />
      </>
    ),
    decembre: (
      <>
        <Guirlande />
        <Particules type="neige" nombre={26} />
        <Sapin x="34%" />
        <Sapin x="81%" />
        <TraineauBanderole texte={texte} embleme={embleme} />
        <Passant duree={31} delai={5} haut="--saison-rouge" accessoires={['bonnet-noel', 'cadeau']} />
        <Passant duree={36} delai={20} peau={2} haut="--saison-vert" accessoires={['echarpe', 'cadeau']} />
      </>
    ),
  }
  return scenes[cle]
}
