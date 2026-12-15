import { useState } from 'react'
import { mesReleves, saisirMesHeures, type MonReleveCreneau, type StatutReleve } from '../../api/moi'
import { ErrorBanner } from '../../components/ErrorBanner'
import { EtatVide } from '../../components/EtatVide'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'

export const ETATS_RELEVE: Record<StatutReleve, { classe: string; icone: string; libelle: string }> = {
  saisi: { classe: 'warn', icone: '○', libelle: 'Envoyées, en attente de validation' },
  valide: { classe: 'ok', icone: '✔', libelle: 'Validées' },
  conteste: { classe: 'ko', icone: '✖', libelle: 'Contestées : à corriger' },
}

const heureDeChamp = (iso: string) => iso.slice(0, 16)

function SaisieDialog({ creneau, onFermer, onFait }: { creneau: MonReleveCreneau; onFermer: () => void; onFait: () => void }) {
  const base = creneau.releve ?? creneau
  const [debut, setDebut] = useState(heureDeChamp(base.debut))
  const [fin, setFin] = useState(heureDeChamp(base.fin))
  const [pause, setPause] = useState(String(base.pause_minutes))
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<Error>()

  async function envoyer() {
    if (fin <= debut) return setErreur(new Error('La fin doit être après le début.'))
    setEnCours(true)
    setErreur(undefined)
    try {
      await saisirMesHeures(creneau.id_affectation, {
        debut: `${debut}:00`,
        fin: `${fin}:00`,
        pause_minutes: Number(pause) || 0,
      })
      onFait()
    } catch (e) {
      setErreur(e as Error)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <Modal titre="Mes heures travaillées" onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      <p>
        {creneau.metier} chez {creneau.entreprise} · prévu {formatPeriode(creneau.debut, creneau.fin)}
      </p>
      {creneau.releve?.statut === 'conteste' && creneau.releve.motif_contestation && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">✖</span>
          <div>Contesté : {creneau.releve.motif_contestation}</div>
        </div>
      )}
      <div className="grille2">
        <div className="champ">
          <label htmlFor="heures-debut">Début</label>
          <input id="heures-debut" type="datetime-local" value={debut} onChange={(e) => setDebut(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="heures-fin">Fin</label>
          <input id="heures-fin" type="datetime-local" value={fin} onChange={(e) => setFin(e.target.value)} />
        </div>
      </div>
      <div className="champ">
        <label htmlFor="heures-pause">Pause (minutes)</label>
        <input id="heures-pause" type="number" min={0} value={pause} onChange={(e) => setPause(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" disabled={enCours} onClick={envoyer}>
          {enCours ? 'Envoi…' : 'Envoyer mes heures'}
        </button>
      </div>
    </Modal>
  )
}

/** Mes heures : pour chaque mission terminée (ou en cours), je saisis les heures réellement faites ; l'entreprise ou l'agence les valide. */
export function MesHeuresPage() {
  const releves = useAsync(mesReleves, [])
  const [saisie, setSaisie] = useState<MonReleveCreneau>()

  return (
    <>
      <div className="entete">
        <h1>Mes heures</h1>
      </div>
      <p className="muted">Indiquez les heures réellement travaillées. Elles servent à la paie une fois validées.</p>
      {releves.error && <ErrorBanner error={releves.error} />}
      {releves.data?.length === 0 && <EtatVide texte="Aucune mission à déclarer pour le moment." />}
      {releves.data && releves.data.length > 0 && (
        <ul className="liste-absences">
          {releves.data.map((c) => {
            const etat = c.releve ? ETATS_RELEVE[c.releve.statut] : undefined
            return (
              <li key={c.id_affectation}>
                <div>
                  <b>
                    {c.metier} · {c.entreprise}
                  </b>
                  <div className="small muted">
                    {c.releve ? formatPeriode(c.releve.debut, c.releve.fin) : formatPeriode(c.debut, c.fin)}
                  </div>
                  {c.releve?.statut === 'conteste' && c.releve.motif_contestation && (
                    <div className="small">Motif : {c.releve.motif_contestation}</div>
                  )}
                  {etat ? (
                    <span className={`badge ${etat.classe}`}>
                      <span aria-hidden="true">{etat.icone}</span> {etat.libelle}
                    </span>
                  ) : (
                    <span className="badge neutre">
                      <span aria-hidden="true">○</span> À saisir
                    </span>
                  )}
                </div>
                {c.releve?.statut !== 'valide' && (
                  <button type="button" className="btn petit" onClick={() => setSaisie(c)}>
                    {c.releve ? 'Corriger' : 'Saisir mes heures'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {saisie && (
        <SaisieDialog
          creneau={saisie}
          onFermer={() => setSaisie(undefined)}
          onFait={() => {
            setSaisie(undefined)
            releves.reload()
          }}
        />
      )}
    </>
  )
}
