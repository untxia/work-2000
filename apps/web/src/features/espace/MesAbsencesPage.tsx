import { useState } from 'react'
import { mesAbsences, retirerMonAbsence, type MonAbsence } from '../../api/moi'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EtatVide } from '../../components/EtatVide'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'
import { AbsenceDialog } from './AbsenceDialog'

/** Mes absences en cours ou à venir : je les déclare, et je peux retirer celles que j'ai déclarées. */
export function MesAbsencesPage() {
  const absences = useAsync(mesAbsences, [])
  const [declaration, setDeclaration] = useState(false)
  const [aRetirer, setARetirer] = useState<MonAbsence>()
  const [erreur, setErreur] = useState<Error>()

  async function retirer(x: MonAbsence) {
    setARetirer(undefined)
    setErreur(undefined)
    try {
      await retirerMonAbsence(x.id_indisponibilite)
      absences.reload()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Mes absences</h1>
        <button type="button" className="btn" onClick={() => setDeclaration(true)}>
          + Déclarer une absence
        </button>
      </div>
      <p className="muted">
        Vacances, autre emploi, formation… Pendant une absence, votre agence ne vous propose pas de mission.
      </p>

      {absences.error && <ErrorBanner error={absences.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {absences.data?.length === 0 && (
        <EtatVide texte="Aucune absence à venir." action={{ libelle: '+ Déclarer une absence', onClick: () => setDeclaration(true) }} />
      )}

      {absences.data && absences.data.length > 0 && (
        <ul className="liste-absences">
          {absences.data.map((x) => (
            <li key={x.id_indisponibilite}>
              <div>
                <b>{formatPeriode(x.debut, x.fin)}</b>
                <div className="small muted">
                  {x.motif ?? 'Sans motif'} · {x.origine === 'interimaire' ? 'déclarée par vous' : 'saisie par votre agence'}
                </div>
              </div>
              {x.retirable ? (
                <button type="button" className="btn secondaire petit" onClick={() => setARetirer(x)}>
                  Retirer
                </button>
              ) : (
                <span className="small muted">Contactez votre agence pour la modifier</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {declaration && <AbsenceDialog onFermer={() => setDeclaration(false)} onDeclaree={absences.reload} />}
      {aRetirer && (
        <ConfirmDialog
          titre="Retirer cette absence ?"
          message={`Vous redeviendrez disponible du ${formatPeriode(aRetirer.debut, aRetirer.fin)} : votre agence pourra vous proposer des missions sur cette période.`}
          libelleConfirmer="Retirer l'absence"
          onConfirmer={() => retirer(aRetirer)}
          onAnnuler={() => setARetirer(undefined)}
        />
      )}
    </>
  )
}
