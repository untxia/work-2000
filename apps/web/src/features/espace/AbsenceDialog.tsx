import { useState } from 'react'
import { declarerMonAbsence, type AbsenceCreee } from '../../api/moi'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { versIsoLocal } from '../../lib/calendrier'
import { formatPeriode } from '../../lib/format'
import { bornesAbsence } from '../planning/creneaux'

/** Raisons courantes, proposées d'un clic ; la personne peut écrire la sienne. */
const MOTIFS = ['Congés', 'Vacances', 'Formation', 'Autre emploi', 'Rendez-vous']

const enChamp = (jour: Date) => versIsoLocal(jour).slice(0, 10)
const dateDeChamp = (valeur: string) => {
  const [a, m, j] = valeur.split('-').map(Number)
  return new Date(a, m - 1, j)
}

interface Props {
  /** Jour proposé au départ (la case touchée dans le planning). */
  jour?: Date
  onFermer: () => void
  /** Appelé après une absence déclarée : l'écran recharge ses données. */
  onDeclaree: () => void
}

/**
 * Déclarer une absence : du jour au jour, en journées entières ou à certaines heures, avec un motif court. Si une
 * mission déjà validée tombe dans la période, elle n'est pas annulée : on le dit à la personne (et l'agence est
 * prévenue de son côté).
 */
export function AbsenceDialog({ jour = new Date(), onFermer, onDeclaree }: Props) {
  const [du, setDu] = useState(enChamp(jour))
  const [au, setAu] = useState(enChamp(jour))
  const [entiere, setEntiere] = useState(true)
  const [heureDebut, setHeureDebut] = useState('08:00')
  const [heureFin, setHeureFin] = useState('17:00')
  const [motif, setMotif] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<Error>()
  const [resultat, setResultat] = useState<AbsenceCreee>()

  async function declarer() {
    const { debut, fin } = bornesAbsence(dateDeChamp(du), dateDeChamp(au), entiere, heureDebut, heureFin)
    if (fin <= debut) return setErreur(new Error('L’absence doit finir après son début.'))
    setEnCours(true)
    setErreur(undefined)
    try {
      setResultat(await declarerMonAbsence({ debut, fin, motif: motif.trim() || null }))
      onDeclaree()
    } catch (e) {
      setErreur(e as Error)
    } finally {
      setEnCours(false)
    }
  }

  if (resultat) {
    const concernes = resultat.creneaux_concernes
    return (
      <Modal titre="Absence enregistrée" onFermer={onFermer}>
        <p>✔ Votre absence du {formatPeriode(resultat.absence.debut, resultat.absence.fin)} est enregistrée.</p>
        {concernes.length > 0 ? (
          <div className="alerte" role="alert">
            <span aria-hidden="true">⚠</span>
            <div>
              <b>Vous avez déjà une mission validée sur cette période</b> : elle n'est pas annulée, mais votre agence est
              prévenue et vous recontactera.
              <ul className="liste-simple">
                {concernes.map((c) => (
                  <li key={c.id_affectation}>
                    {c.metier} chez {c.entreprise} · {formatPeriode(c.debut, c.fin)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="muted small">Votre agence ne vous proposera pas de mission sur cette période.</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal titre="Déclarer une absence" onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      <div className="grille2">
        <div className="champ">
          <label htmlFor="absence-du">Du</label>
          <input id="absence-du" type="date" required value={du} onChange={(e) => { setDu(e.target.value); if (e.target.value > au) setAu(e.target.value) }} />
        </div>
        <div className="champ">
          <label htmlFor="absence-au">Au (inclus)</label>
          <input id="absence-au" type="date" required min={du} value={au} onChange={(e) => setAu(e.target.value)} />
        </div>
      </div>
      <label className="choix">
        <input type="checkbox" checked={entiere} onChange={(e) => setEntiere(e.target.checked)} />
        Journées entières
      </label>
      {!entiere && (
        <div className="grille2">
          <div className="champ">
            <label htmlFor="absence-debut">De</label>
            <input id="absence-debut" type="time" value={heureDebut} onChange={(e) => setHeureDebut(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="absence-fin">À</label>
            <input id="absence-fin" type="time" value={heureFin} onChange={(e) => setHeureFin(e.target.value)} />
          </div>
        </div>
      )}
      <div className="champ">
        <label htmlFor="absence-motif">Motif (facultatif)</label>
        <input id="absence-motif" type="text" maxLength={200} value={motif} onChange={(e) => setMotif(e.target.value)} />
        <div className="puces-motifs">
          {MOTIFS.map((m) => (
            <button key={m} type="button" className="puce-jour" onClick={() => setMotif(m)}>
              {m}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          N'inscrivez aucune information de santé.
        </p>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" disabled={enCours} onClick={declarer}>
          {enCours ? 'Enregistrement…' : 'Déclarer l’absence'}
        </button>
      </div>
    </Modal>
  )
}
