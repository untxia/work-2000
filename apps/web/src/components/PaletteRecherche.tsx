import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listerCandidats } from '../api/candidats'
import { listerEntreprises } from '../api/entreprises'
import { listerInterimaires } from '../api/interimaires'
import { listerMissions } from '../api/missions'
import { useAsync } from '../hooks/useAsync'
import { ENTREES } from '../lib/navigation'
import { Modal } from './Modal'

/** Nombre de résultats gardés par type de fiche. */
const PAR_TYPE = 5
const MIN_CARACTERES = 2
const DELAI_FRAPPE_MS = 250

interface Resultat {
  cle: string
  groupe: string
  libelle: string
  detail?: string
  vers: string
}

const sansEchec = <T,>(promesse: Promise<T[]>) => promesse.catch(() => [] as T[])

/** Les fiches qui correspondent au texte : une recherche par type, un échec d'un type n'empêche pas les autres. */
async function chercherFiches(texte: string): Promise<Resultat[]> {
  const liste = { recherche: texte, limit: PAR_TYPE }
  const [interimaires, candidats, entreprises, missions] = await Promise.all([
    sansEchec(listerInterimaires(liste)),
    sansEchec(listerCandidats(liste)),
    sansEchec(listerEntreprises(liste)),
    sansEchec(listerMissions(undefined, liste)),
  ])
  const minuscule = texte.toLowerCase()
  return [
    ...interimaires.map((i) => ({
      cle: `interimaire:${i.id_interimaire}`,
      groupe: 'Intérimaires',
      libelle: `${i.prenom} ${i.nom}`,
      detail: i.localisation ?? undefined,
      vers: `/interimaires/${i.id_interimaire}`,
    })),
    ...candidats.map((c) => ({
      cle: `candidat:${c.id_candidat}`,
      groupe: 'Candidats',
      libelle: `${c.prenom} ${c.nom}`,
      detail: c.metier ?? c.titre_poste ?? undefined,
      vers: `/candidats/${c.id_candidat}`,
    })),
    ...entreprises.map((e) => ({
      cle: `entreprise:${e.id_entreprise}`,
      groupe: 'Entreprises',
      libelle: e.nom,
      detail: e.secteur ?? undefined,
      vers: `/entreprises/${e.id_entreprise}`,
    })),
    // l'API ne filtre pas toujours les missions : on garde celles qui contiennent le texte
    ...missions
      .filter((x) => `${x.metier} ${x.entreprise_nom}`.toLowerCase().includes(minuscule))
      .slice(0, PAR_TYPE)
      .map((x) => ({
        cle: `mission:${x.id_mission}`,
        groupe: 'Missions',
        libelle: x.metier,
        detail: x.entreprise_nom,
        vers: `/missions/${x.id_mission}`,
      })),
  ]
}

/**
 * Recherche globale (Ctrl+K ou « / ») : va à un écran ou à une fiche (intérimaire, candidat, entreprise,
 * mission) en tapant quelques lettres. Flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.
 */
export function PaletteRecherche({ admin, onFermer }: { admin: boolean; onFermer: () => void }) {
  const navigate = useNavigate()
  const [saisie, setSaisie] = useState('')
  const [terme, setTerme] = useState('')
  const [actif, setActif] = useState(0)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(minuteur.current), [])

  const fiches = useAsync(
    () => (terme.length >= MIN_CARACTERES ? chercherFiches(terme) : Promise.resolve([])),
    [terme],
  )

  const resultats = useMemo<Resultat[]>(() => {
    const minuscule = saisie.trim().toLowerCase()
    const ecrans = ENTREES.filter((e) => admin || !e.admin)
      .filter((e) => minuscule === '' || e.libelle.toLowerCase().includes(minuscule))
      .map((e) => ({
        cle: `ecran:${e.vers}`,
        groupe: 'Aller à',
        libelle: e.libelle,
        detail: `g puis ${e.raccourci}`,
        vers: e.vers,
      }))
    return [...ecrans, ...(terme.length >= MIN_CARACTERES ? (fiches.data ?? []) : [])]
  }, [saisie, terme, fiches.data, admin])

  function saisir(texte: string) {
    setSaisie(texte)
    setActif(0)
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(() => setTerme(texte.trim()), DELAI_FRAPPE_MS)
  }

  function ouvrir(resultat: Resultat | undefined) {
    if (!resultat) return
    onFermer()
    navigate(resultat.vers)
  }

  function surTouche(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActif((a) => Math.min(a + 1, resultats.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActif((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      ouvrir(resultats[actif])
    }
  }

  let groupePrecedent = ''
  return (
    <Modal titre="Rechercher" onFermer={onFermer}>
      <div className="palette">
        <input
          type="search"
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-resultats"
          aria-activedescendant={resultats[actif] ? `palette-${resultats[actif].cle}` : undefined}
          aria-label="Rechercher un écran, une personne, une entreprise ou une mission"
          placeholder="Un nom, une entreprise, une mission, un écran…"
          value={saisie}
          onChange={(e) => saisir(e.target.value)}
          onKeyDown={surTouche}
        />
        <ul id="palette-resultats" role="listbox" aria-label="Résultats">
          {resultats.map((r, i) => {
            const entete = r.groupe !== groupePrecedent
            groupePrecedent = r.groupe
            return (
              <li key={r.cle} role="presentation">
                {entete && <div className="palette-groupe">{r.groupe}</div>}
                <button
                  type="button"
                  id={`palette-${r.cle}`}
                  role="option"
                  aria-selected={i === actif}
                  className={i === actif ? 'palette-ligne actif' : 'palette-ligne'}
                  onMouseEnter={() => setActif(i)}
                  onClick={() => ouvrir(r)}
                >
                  <span>{r.libelle}</span>
                  {r.detail && <span className="muted small">{r.detail}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        {terme.length >= MIN_CARACTERES && fiches.loading && <p className="muted small">Recherche…</p>}
        {terme.length >= MIN_CARACTERES && !fiches.loading && resultats.length === 0 && (
          <p className="muted small">Rien ne correspond à « {terme} ».</p>
        )}
        <p className="muted small palette-aide">
          ↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer · « g » puis une lettre pour aller à un écran
        </p>
      </div>
    </Modal>
  )
}
