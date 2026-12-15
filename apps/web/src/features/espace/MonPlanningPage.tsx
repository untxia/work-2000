import { useState } from 'react'
import { Link } from 'react-router-dom'
import { monPlanning, repondreAuCreneau, telechargerMonAgenda, type MonCreneau } from '../../api/moi'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, couvreJour, horaireDuJour, joursDeLaSemaine, lundiDe, memeJour, numeroSemaine, versIsoLocal } from '../../lib/calendrier'
import { AbsenceDialog } from './AbsenceDialog'
import { useEspace } from './EspaceContexte'

const jourComplet = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const plage = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

/** Réponse de la personne, en toutes lettres (jamais la seule couleur). */
function Reponse({ c }: { c: MonCreneau }) {
  if (c.reponse === 'accepte') return <span className="badge ok">✔ Vous avez confirmé</span>
  if (c.reponse === 'refuse') {
    return <span className="badge ko">✖ Vous avez dit ne pas pouvoir{c.reponse_motif ? ` (${c.reponse_motif})` : ''}</span>
  }
  return null
}

/** Fenêtre de refus : un motif facultatif, puis l'avis part à l'agence. */
function RefusDialog({ creneau, onFermer, onRefuser }: { creneau: MonCreneau; onFermer: () => void; onRefuser: (motif: string) => void }) {
  const [motif, setMotif] = useState('')
  return (
    <Modal titre="Vous ne pouvez pas venir ?" onFermer={onFermer}>
      <p>
        {creneau.metier} chez {creneau.entreprise}. Votre agence sera prévenue et décidera de la suite.
        {creneau.statut === 'valide' && <b> Cette mission est déjà validée : elle n'est pas annulée automatiquement.</b>}
      </p>
      <div className="champ">
        <label htmlFor="motif-refus">Pourquoi ? (facultatif)</label>
        <input id="motif-refus" type="text" maxLength={200} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" onClick={() => onRefuser(motif)}>
          Prévenir l'agence
        </button>
      </div>
    </Modal>
  )
}

/**
 * Mon planning : la semaine, jour par jour, avec mes missions (proposées ou validées) et mes absences. Pour chaque
 * mission, « Je suis là » ou « Je ne peux pas » : un avis que l'agence voit avant de valider.
 */
export function MonPlanningPage() {
  const { profil } = useEspace()
  const [lundi, setLundi] = useState(() => lundiDe(new Date()))
  const debut = versIsoLocal(lundi)
  const planning = useAsync(() => monPlanning(debut, versIsoLocal(ajouterJours(lundi, 7))), [debut])
  const [aRefuser, setARefuser] = useState<MonCreneau>()
  const [absenceLe, setAbsenceLe] = useState<Date>()
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)
  const semaine = planning.data
  const jours = joursDeLaSemaine(lundi)
  const aujourdhui = new Date()

  async function repondre(c: MonCreneau, reponse: 'accepte' | 'refuse', motif?: string) {
    setErreur(undefined)
    setEnCours(true)
    try {
      await repondreAuCreneau(c.id_affectation, reponse, motif)
      setARefuser(undefined)
      planning.reload()
    } catch (e) {
      setErreur(e as Error)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <>
      {profil.a_completer.length > 0 && (
        <div className="alerte" role="status">
          <span aria-hidden="true">⚠</span>
          <div>
            Il manque {profil.a_completer.length} élément{profil.a_completer.length > 1 ? 's' : ''} à votre dossier.{' '}
            <Link to="/mon-espace/pieces">Le compléter</Link>
          </div>
        </div>
      )}

      <div className="barre-semaine-perso">
        <div>
          <h1 style={{ margin: 0 }}>Semaine {numeroSemaine(lundi)}</h1>
          <span className="muted">
            du {plage.format(lundi)} au {plage.format(jours[6])}
          </span>
        </div>
        <div className="actions">
          <button type="button" className="btn secondaire petit" onClick={() => setLundi(ajouterJours(lundi, -7))}>
            ‹ Précédente
          </button>
          <button type="button" className="btn secondaire petit" onClick={() => setLundi(lundiDe(new Date()))}>
            Cette semaine
          </button>
          <button type="button" className="btn secondaire petit" onClick={() => setLundi(ajouterJours(lundi, 7))}>
            Suivante ›
          </button>
          <button
            type="button"
            className="btn secondaire petit"
            onClick={() => telechargerMonAgenda().catch((e: Error) => setErreur(e))}
          >
            Ajouter à mon calendrier
          </button>
        </div>
      </div>

      {planning.error && <ErrorBanner error={planning.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {planning.loading && !planning.data && <p className="muted">Chargement…</p>}

      {semaine && (
        <ol className="jours-perso">
          {jours.map((jour) => {
            const creneaux = semaine.creneaux.filter((c) => couvreJour(c.debut, c.fin, jour))
            const absences = semaine.absences.filter((x) => couvreJour(x.debut, x.fin, jour))
            return (
              <li key={jour.toISOString()} className={memeJour(jour, aujourdhui) ? 'jour-perso aujourdhui' : 'jour-perso'}>
                <header>
                  <h2>{majuscule(jourComplet.format(jour))}</h2>
                  <button type="button" className="lien-bouton" onClick={() => setAbsenceLe(jour)}>
                    + Absence
                  </button>
                </header>
                {creneaux.length === 0 && absences.length === 0 && <p className="muted small">Rien de prévu.</p>}
                {absences.map((x) => (
                  <p key={`a${x.id_indisponibilite}`} className="absence-perso">
                    <span aria-hidden="true">⛔</span> Absent{x.motif ? ` · ${x.motif}` : ''}
                    <span className="small muted"> ({x.origine === 'interimaire' ? 'déclarée par vous' : 'saisie par votre agence'})</span>
                  </p>
                ))}
                {creneaux.map((c) => (
                  <article key={c.id_affectation} className={`creneau-perso ${c.statut}`}>
                    <div className="creneau-perso-entete">
                      <b>{c.entreprise}</b>
                      <span className={c.statut === 'valide' ? 'badge ok' : 'badge warn'}>
                        {c.statut === 'valide' ? '✔ Validée' : '○ Proposée : en attente de validation'}
                      </span>
                    </div>
                    <div>
                      {c.metier} · {c.localisation}
                      {' · '}
                      <a href={c.itineraire} target="_blank" rel="noreferrer">
                        Itinéraire
                      </a>
                    </div>
                    <div className="muted small">
                      {horaireDuJour(c.debut, c.fin, jour)}
                      {c.pause_minutes > 0 && ` · pause ${c.pause_minutes} min`}
                    </div>
                    {c.note && <p className="small" style={{ margin: 0 }}>Note de l'agence : {c.note}</p>}
                    <Reponse c={c} />
                    {new Date(c.fin) >= aujourdhui && (
                      <div className="actions">
                        {c.reponse !== 'accepte' && (
                          <button type="button" className="btn petit" disabled={enCours} onClick={() => repondre(c, 'accepte')}>
                            Je suis là
                          </button>
                        )}
                        {c.reponse !== 'refuse' && (
                          <button type="button" className="btn secondaire petit" onClick={() => setARefuser(c)}>
                            Je ne peux pas
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </li>
            )
          })}
        </ol>
      )}

      {aRefuser && <RefusDialog creneau={aRefuser} onFermer={() => setARefuser(undefined)} onRefuser={(motif) => repondre(aRefuser, 'refuse', motif)} />}
      {absenceLe && <AbsenceDialog jour={absenceLe} onFermer={() => setAbsenceLe(undefined)} onDeclaree={planning.reload} />}
    </>
  )
}
