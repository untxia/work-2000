import { useState, type FormEvent } from 'react'
import { declarerIndisponibilite, listerIndisponibilites, supprimerIndisponibilite } from '../../api/planning'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, versIsoLocal } from '../../lib/calendrier'
import { formatDate } from '../../lib/format'

/** Dernier jour inclus d'une période dont la fin est exclue (minuit pile = la veille). */
function dernierJour(fin: string): string {
  return versIsoLocal(new Date(new Date(fin).getTime() - 1))
}

/** Congés, autre emploi : les périodes où la personne ne peut pas travailler. */
export function IndisponibilitesInterimaire({ idInterimaire }: { idInterimaire: number }) {
  const indisponibilites = useAsync(() => listerIndisponibilites(idInterimaire), [idInterimaire])
  const [du, setDu] = useState('')
  const [au, setAu] = useState('')
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    setEnCours(true)
    try {
      const [a, m, j] = au.split('-').map(Number)
      await declarerIndisponibilite(idInterimaire, {
        debut: `${du}T00:00:00`,
        // « jusqu'au » est inclus : la période finit à minuit le jour suivant
        fin: versIsoLocal(ajouterJours(new Date(a, m - 1, j), 1)),
        motif: motif.trim() || null,
      })
      setDu('')
      setAu('')
      setMotif('')
      indisponibilites.reload()
    } catch (err) {
      setErreur(err as Error)
    } finally {
      setEnCours(false)
    }
  }

  async function retirer(id: number) {
    setErreur(undefined)
    try {
      await supprimerIndisponibilite(idInterimaire, id)
      indisponibilites.reload()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <section className="card" aria-labelledby="titre-indisponibilites">
      <h2 id="titre-indisponibilites">Indisponibilités</h2>
      <p className="small muted">
        L'agent ne propose pas la personne sur ces périodes. Une affectation déjà validée n'est pas annulée : utilisez
        « Absence » sur la mission.
      </p>
      {indisponibilites.error && <ErrorBanner error={indisponibilites.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {indisponibilites.data?.length === 0 && <p className="muted">Aucune indisponibilité déclarée.</p>}
      {indisponibilites.data && indisponibilites.data.length > 0 && (
        <ul className="liste-simple">
          {indisponibilites.data.map((x) => (
            <li key={x.id_indisponibilite}>
              Du {formatDate(x.debut)} au {formatDate(dernierJour(x.fin))}
              {x.motif && <span className="muted"> · {x.motif}</span>}{' '}
              <button type="button" className="btn secondaire petit" onClick={() => retirer(x.id_indisponibilite)}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={ajouter} className="filtres">
        <div className="champ">
          <label htmlFor="indispo-du">Du</label>
          <input id="indispo-du" type="date" required value={du} onChange={(e) => setDu(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="indispo-au">Au (inclus)</label>
          <input id="indispo-au" type="date" required min={du} value={au} onChange={(e) => setAu(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="indispo-motif">Motif (facultatif)</label>
          <input
            id="indispo-motif"
            type="text"
            maxLength={200}
            placeholder="Congés, autre emploi…"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        </div>
        <button type="submit" className="btn" disabled={enCours}>
          Déclarer
        </button>
      </form>
      <p className="small muted">Ne notez pas de motif de santé.</p>
    </section>
  )
}
