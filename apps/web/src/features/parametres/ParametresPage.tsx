import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CLIENT, PRODUIT } from '../../marque'
import { ApprentissageAgent } from './ApprentissageAgent'
import {
  choisirPreference,
  lirePreference,
  type NomPreference,
  type ValeurPreference,
} from '../../session/accessibilite'
import { ErreurPhoto, choisirFond, enregistrerPhoto, lireModeFond, lirePhoto, supprimerPhoto, type ModeFond } from '../../session/fond'
import { LIBELLES_SAISON, type ChoixSaison } from '../../lib/saisons'
import { choisirRelief, reliefActif } from '../../session/relief'
import { choisirSaison, lireChoixSaison } from '../../session/saison'
import { choisirTheme, lireTheme, type Theme } from '../../session/theme'

interface Choix<V extends string> {
  valeur: V
  libelle: string
  aide?: string
}

/** Groupe de boutons radio : un seul choix, annoncé comme un groupe par les lecteurs d'écran. */
function Groupe<V extends string>({
  nom,
  titre,
  aide,
  valeur,
  choix,
  onChange,
}: {
  nom: string
  titre: string
  aide?: string
  valeur: V
  choix: Choix<V>[]
  onChange: (v: V) => void
}) {
  return (
    <fieldset className="reglage">
      <legend>{titre}</legend>
      {aide && <p className="small muted">{aide}</p>}
      <div className="choix-ligne">
        {choix.map((c) => (
          <label key={c.valeur} className="choix">
            <input type="radio" name={nom} checked={valeur === c.valeur} onChange={() => onChange(c.valeur)} />
            <span>
              {c.libelle}
              {c.aide && <span className="small muted"> — {c.aide}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Fichiers de la marque (apps/web/public/marque/) : logo complet, une couleur, marque seule. */
const FICHIERS_MARQUE = [
  { fichier: 'logo-horizontal.svg', libelle: 'Logo, couleur (fond clair)' },
  { fichier: 'logo-horizontal-fond-sombre.svg', libelle: 'Logo, couleur (fond sombre)', sombre: true },
  { fichier: 'logo-noir.svg', libelle: 'Logo, noir' },
  { fichier: 'logo-blanc.svg', libelle: 'Logo, blanc', sombre: true },
  { fichier: 'marque-couleur.svg', libelle: 'Marque seule, couleur' },
  { fichier: 'marque-noir.svg', libelle: 'Marque seule, noir' },
  { fichier: 'marque-blanc.svg', libelle: 'Marque seule, blanc', sombre: true },
]

/** Paramètres de l'application : apparence et accessibilité. Gardés dans le navigateur de cet appareil. */
export function ParametresPage() {
  const [theme, setTheme] = useState<Theme>(lireTheme)
  const [relief, setRelief] = useState(reliefActif)
  const [saison, setSaison] = useState<ChoixSaison>(lireChoixSaison)
  const [taille, setTaille] = useState(() => lirePreference('taille'))
  const [contraste, setContraste] = useState(() => lirePreference('contraste'))
  const [mouvement, setMouvement] = useState(() => lirePreference('mouvement'))
  const [espacement, setEspacement] = useState(() => lirePreference('espacement'))
  const [apercu, setApercu] = useState(() => lirePreference('apercu'))
  const [fond, setFond] = useState<ModeFond>(lireModeFond)
  const [flou, setFlou] = useState(() => lirePreference('flou'))
  const [intensite, setIntensite] = useState(() => lirePreference('intensiteFond'))
  const [erreurPhoto, setErreurPhoto] = useState<string>()
  const champPhoto = useRef<HTMLInputElement>(null)

  async function choisirPhoto(fichier: File | undefined) {
    if (!fichier) return
    setErreurPhoto(undefined)
    try {
      await enregistrerPhoto(fichier)
      setFond('photo')
    } catch (e) {
      setErreurPhoto(e instanceof ErreurPhoto ? e.message : "Impossible d'utiliser cette image.")
    }
  }

  function preference<N extends NomPreference>(
    nom: N,
    changer: (v: ValeurPreference<N>) => void,
  ): (v: ValeurPreference<N>) => void {
    return (valeur) => {
      choisirPreference(nom, valeur)
      changer(valeur)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Paramètres</h1>
      </div>
      <p className="muted">
        Ces réglages sont propres à cet appareil et à ce navigateur : ils sont gardés ici et ne changent rien pour les
        autres utilisateurs.
      </p>

      <section className="card" aria-labelledby="titre-apparence">
        <h2 id="titre-apparence">Apparence</h2>
        <Groupe<Theme>
          nom="theme"
          titre="Thème"
          valeur={theme}
          onChange={(v) => {
            choisirTheme(v)
            setTheme(v)
          }}
          choix={[
            { valeur: 'systeme', libelle: 'Comme mon appareil' },
            { valeur: 'clair', libelle: 'Clair' },
            { valeur: 'sombre', libelle: 'Sombre' },
          ]}
        />
        <Groupe<'oui' | 'non'>
          nom="relief"
          titre="Effet relief"
          aide="Profondeur, ombres, cartes qui s'inclinent sous le pointeur. À couper sur un appareil lent."
          valeur={relief ? 'oui' : 'non'}
          onChange={(v) => {
            choisirRelief(v === 'oui')
            setRelief(v === 'oui')
          }}
          choix={[
            { valeur: 'oui', libelle: 'Activé' },
            { valeur: 'non', libelle: 'Désactivé' },
          ]}
        />
        <div className="champ">
          <label htmlFor="decor-saison">Décor de l'en-tête</label>
          <p className="small muted">
            Il change avec le calendrier (bonne année, Pâques, vacances, octobre rose, Noël…). Choisissez un mois pour le voir
            tout de suite.
          </p>
          <select
            id="decor-saison"
            value={saison}
            onChange={(e) => {
              choisirSaison(e.target.value as ChoixSaison)
              setSaison(e.target.value as ChoixSaison)
            }}
          >
            <option value="auto">Automatique (selon la date)</option>
            <option value="aucun">Aucun</option>
            {Object.entries(LIBELLES_SAISON).map(([cle, libelle]) => (
              <option key={cle} value={cle}>
                {libelle}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="card" aria-labelledby="titre-fond">
        <h2 id="titre-fond">Image de fond</h2>
        <p className="small muted">
          L'image apparaît nette dans l'en-tête et floutée derrière le contenu. Une photo reste sur cet appareil.
        </p>
        <Groupe<ModeFond>
          nom="fond"
          titre="Image"
          valeur={fond}
          onChange={(v) => {
            choisirFond(v)
            setFond(lireModeFond())
          }}
          choix={[
            { valeur: 'illustration', libelle: 'Illustration Vyra', aide: 'une équipe au travail' },
            { valeur: 'photo', libelle: 'Ma photo', aide: lirePhoto() ? 'celle que vous avez choisie' : 'à choisir ci-dessous' },
            { valeur: 'aucun', libelle: 'Aucune image' },
          ]}
        />
        <div className="champ">
          <label htmlFor="photo-fond">Choisir une photo (JPEG, PNG, WebP)</label>
          <input
            id="photo-fond"
            ref={champPhoto}
            type="file"
            accept="image/*"
            onChange={(e) => {
              void choisirPhoto(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {erreurPhoto && (
            <p className="erreur" role="alert">
              {erreurPhoto}
            </p>
          )}
        </div>
        {lirePhoto() && (
          <button
            type="button"
            className="btn secondaire petit"
            onClick={() => {
              supprimerPhoto()
              setFond('illustration')
            }}
          >
            Supprimer ma photo
          </button>
        )}
        <Groupe<ValeurPreference<'intensiteFond'>>
          nom="intensite-fond"
          titre="Visibilité de l'image derrière le contenu"
          aide="L'en-tête garde toujours l'image nette."
          valeur={intensite}
          onChange={preference('intensiteFond', setIntensite)}
          choix={[
            { valeur: 'discrete', libelle: 'Discrète' },
            { valeur: 'moyenne', libelle: 'Moyenne' },
            { valeur: 'marquee', libelle: 'Marquée' },
          ]}
        />
        <Groupe<ValeurPreference<'flou'>>
          nom="flou"
          titre="Flou derrière le contenu"
          valeur={flou}
          onChange={preference('flou', setFlou)}
          choix={[
            { valeur: 'leger', libelle: 'Léger' },
            { valeur: 'moyen', libelle: 'Moyen' },
            { valeur: 'fort', libelle: 'Fort' },
          ]}
        />
      </section>

      <section className="card" aria-labelledby="titre-listes">
        <h2 id="titre-listes">Listes</h2>
        <Groupe<ValeurPreference<'apercu'>>
          nom="apercu"
          titre="Aperçu au survol"
          aide="Passer sur la carte d'un intérimaire, d'un candidat ou d'une entreprise en montre le détail en grand. Cliquer ouvre la fiche complète."
          valeur={apercu}
          onChange={preference('apercu', setApercu)}
          choix={[
            { valeur: 'oui', libelle: 'Activé' },
            { valeur: 'non', libelle: 'Désactivé' },
          ]}
        />
      </section>

      <section className="card" aria-labelledby="titre-accessibilite">
        <h2 id="titre-accessibilite">Accessibilité</h2>
        <Groupe<ValeurPreference<'taille'>>
          nom="taille"
          titre="Taille du texte"
          valeur={taille}
          onChange={preference('taille', setTaille)}
          choix={[
            { valeur: 'normale', libelle: 'Normale' },
            { valeur: 'grande', libelle: 'Grande' },
            { valeur: 'tres-grande', libelle: 'Très grande' },
          ]}
        />
        <Groupe<ValeurPreference<'contraste'>>
          nom="contraste"
          titre="Contraste"
          valeur={contraste}
          onChange={preference('contraste', setContraste)}
          choix={[
            { valeur: 'normal', libelle: 'Normal' },
            { valeur: 'eleve', libelle: 'Renforcé', aide: 'texte et contours plus marqués' },
          ]}
        />
        <Groupe<ValeurPreference<'mouvement'>>
          nom="mouvement"
          titre="Animations"
          aide="Coupe les transitions, la montée des blocs 3D et l'inclinaison des cartes."
          valeur={mouvement}
          onChange={preference('mouvement', setMouvement)}
          choix={[
            { valeur: 'systeme', libelle: 'Selon mon appareil' },
            { valeur: 'reduit', libelle: 'Réduites' },
          ]}
        />
        <Groupe<ValeurPreference<'espacement'>>
          nom="espacement"
          titre="Espacement du texte"
          aide="Plus d'air entre les lignes et entre les éléments, pour faciliter la lecture."
          valeur={espacement}
          onChange={preference('espacement', setEspacement)}
          choix={[
            { valeur: 'normal', libelle: 'Normal' },
            { valeur: 'large', libelle: 'Aéré' },
          ]}
        />
        <p className="small muted">
          Toute l'interface se pilote au clavier ; les états ne sont jamais indiqués par la couleur seule. D'autres
          réglages d'accessibilité viendront ici.
        </p>
      </section>

      <ApprentissageAgent />

      <section className="card" aria-labelledby="titre-marque">
        <h2 id="titre-marque">Marque Vyra</h2>
        <p>
          <Link to="/experience">Voir le logo en 3D et en réalité virtuelle</Link>
        </p>
        <p className="small muted">Fichiers du logo, à télécharger (SVG, sans perte de qualité) :</p>
        <ul className="logos">
          {FICHIERS_MARQUE.map((f) => (
            <li key={f.fichier} className={f.sombre ? 'sombre' : undefined}>
              <img src={`/marque/${f.fichier}`} alt="" height={44} />
              <a href={`/marque/${f.fichier}`} download>
                {f.libelle}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="titre-apropos">
        <h2 id="titre-apropos">À propos</h2>
        <p style={{ margin: 0 }}>
          <b>{PRODUIT}</b> — déployé pour <b>{CLIENT}</b>.
        </p>
        <p>
          <Link to="/planning?visite=1">Revoir la visite guidée</Link>
        </p>
      </section>
    </>
  )
}
