import { useState } from 'react'
import { actualiserScores, candidatsClasses } from '../../api/perimetres'
import type { CandidatClasse, Perimetre } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { ScoreBadge } from '../../components/ScoreBadge'
import { useAsync } from '../../hooks/useAsync'
import { EnvoyerProfilDialog } from '../envois/EnvoyerProfilDialog'

const SEUILS = [0, 50, 60, 70, 80]
const LIMITES = [10, 20, 50, 100]

/** Détail du score : un critère par ligne, avec poids, note et explication (exigence d'explicabilité). */
function DetailScore({ candidat }: { candidat: CandidatClasse }) {
  return (
    <div className="candidat-detail">
      <table>
        <thead>
          <tr>
            <th>Critère</th>
            <th>Poids</th>
            <th>
              <span className="sr-only">Barre</span>
            </th>
            <th>Note</th>
            <th>Commentaire</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(candidat.criteres).map(([nom, critere]) => (
            <tr key={nom}>
              <td>{nom}</td>
              <td>{critere.poids} %</td>
              <td>
                <span className="barre" aria-hidden="true">
                  <i style={{ width: `${critere.obtenu}%` }} />
                </span>
              </td>
              <td>{Math.round(critere.obtenu)}</td>
              <td className="muted">{critere.commentaire}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface CarteProps {
  candidat: CandidatClasse
  deplie: boolean
  onBasculer: () => void
  onEnvoyer: () => void
}

function CarteCandidat({ candidat, deplie, onBasculer, onEnvoyer }: CarteProps) {
  const competenceManquante = candidat.criteres['Compétences']?.obtenu === 0
  return (
    <article className="candidat">
      <div className="candidat-entete">
        <div className="identite">
          <b>
            {candidat.prenom} {candidat.nom}
          </b>
          <span className="small muted">
            {[candidat.titre_poste, candidat.localisation, candidat.statut_disponibilite].filter(Boolean).join(' · ')}
          </span>
        </div>
        {competenceManquante && <span className="badge ko">✖ Compétence obligatoire manquante</span>}
        <ScoreBadge score={candidat.score} />
        <button type="button" className="deplier" aria-expanded={deplie} onClick={onBasculer}>
          {deplie ? 'Masquer le détail' : 'Voir le détail'}
        </button>
        <button type="button" className="btn petit" onClick={onEnvoyer}>
          Envoyer le profil
        </button>
      </div>
      {deplie && <DetailScore candidat={candidat} />}
    </article>
  )
}

/** Candidats classés par score pour un périmètre, avec recalcul et envoi de profil. */
export function CandidatsClasses({ perimetre }: { perimetre: Perimetre }) {
  const [seuil, setSeuil] = useState(60)
  const [limite, setLimite] = useState(20)
  const { data: candidats, error, loading, reload } = useAsync(
    () => candidatsClasses(perimetre.id_perimetre, seuil, limite),
    [perimetre.id_perimetre, seuil, limite, perimetre.competences],
  )
  const [deplies, setDeplies] = useState<ReadonlySet<number>>(new Set())
  const [aEnvoyer, setAEnvoyer] = useState<CandidatClasse>()
  const [message, setMessage] = useState<string>()
  const [erreurAction, setErreurAction] = useState<Error>()

  function basculer(id: number) {
    const suivant = new Set(deplies)
    if (!suivant.delete(id)) suivant.add(id)
    setDeplies(suivant)
  }

  async function recalculer() {
    setErreurAction(undefined)
    try {
      const { nombre_matchings } = await actualiserScores(perimetre.id_perimetre)
      setMessage(`Scores recalculés pour ${nombre_matchings} candidat${nombre_matchings > 1 ? 's' : ''}.`)
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  return (
    <section aria-labelledby="titre-candidats">
      <div className="entete">
        <h2 id="titre-candidats">Candidats classés</h2>
        <button type="button" className="btn" onClick={recalculer}>
          ↻ Recalculer les scores
        </button>
      </div>

      <div className="filtres">
        <div className="champ">
          <label htmlFor="seuil">Score minimum</label>
          <select id="seuil" value={seuil} onChange={(e) => setSeuil(Number(e.target.value))}>
            {SEUILS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="champ">
          <label htmlFor="limite">Afficher</label>
          <select id="limite" value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
            {LIMITES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
        {candidats && (
          <p className="small muted">
            {candidats.length} candidat{candidats.length > 1 ? 's' : ''} au-dessus du seuil
          </p>
        )}
      </div>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {message && <div className="info">{message}</div>}
      {loading && !candidats && <p className="muted">Chargement…</p>}
      {candidats?.length === 0 && (
        <div className="card vide">Aucun candidat n'atteint ce score. Baissez le seuil ou complétez les fiches.</div>
      )}

      {candidats?.map((c) => (
        <CarteCandidat
          key={c.id_candidat}
          candidat={c}
          deplie={deplies.has(c.id_candidat)}
          onBasculer={() => basculer(c.id_candidat)}
          onEnvoyer={() => setAEnvoyer(c)}
        />
      ))}

      {aEnvoyer && (
        <EnvoyerProfilDialog
          candidat={aEnvoyer}
          perimetre={perimetre}
          onFermer={() => setAEnvoyer(undefined)}
          onEnvoye={(texte) => {
            setAEnvoyer(undefined)
            setMessage(texte)
          }}
        />
      )}
    </section>
  )
}
