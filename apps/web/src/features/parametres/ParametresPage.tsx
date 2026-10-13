import { useState } from 'react'
import { CLIENT, PRODUIT } from '../../marque'
import {
  choisirPreference,
  lirePreference,
  type NomPreference,
  type ValeurPreference,
} from '../../session/accessibilite'
import { choisirRelief, reliefActif } from '../../session/relief'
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

/** Paramètres de l'application : apparence et accessibilité. Gardés dans le navigateur de cet appareil. */
export function ParametresPage() {
  const [theme, setTheme] = useState<Theme>(lireTheme)
  const [relief, setRelief] = useState(reliefActif)
  const [taille, setTaille] = useState(() => lirePreference('taille'))
  const [contraste, setContraste] = useState(() => lirePreference('contraste'))
  const [mouvement, setMouvement] = useState(() => lirePreference('mouvement'))
  const [espacement, setEspacement] = useState(() => lirePreference('espacement'))
  const [apercu, setApercu] = useState(() => lirePreference('apercu'))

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

      <section className="card" aria-labelledby="titre-apropos">
        <h2 id="titre-apropos">À propos</h2>
        <p style={{ margin: 0 }}>
          <b>{PRODUIT}</b> — déployé pour <b>{CLIENT}</b>.
        </p>
      </section>
    </>
  )
}
