import { useState } from 'react'
import { actualiserScores, candidatsClasses } from '../../api/perimetres'
import type { CandidatClasse, Perimetre } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { EnvoyerProfilDialog } from '../envois/EnvoyerProfilDialog'

/**
 * Niveau de correspondance demandé à l'API (seuil interne, jamais affiché) : par défaut les candidats
 * adaptés ; « tous » montre aussi les moins adaptés.
 */
const SEUIL_ADAPTES = 60
const SEUIL_TOUS = 0
const LIMITES = [10, 20, 50, 100]

/** Appréciation d'un critère en mots et en symbole (jamais en chiffres, jamais par la couleur seule). */
function appreciation(obtenu: number): { icone: string; libelle: string } {
  if (obtenu >= 80) return { icone: '✔', libelle: 'Correspond' }
  if (obtenu >= 40) return { icone: '○', libelle: 'En partie' }
  return { icone: '✖', libelle: 'Ne correspond pas' }
}

/** Pourquoi ce candidat est classé ainsi : un critère par ligne, expliqué en mots (explicabilité). */
function Explication({ candidat }: { candidat: CandidatClasse }) {
  return (
    <div className="candidat-detail">
      <ul className="verifs">
        {Object.entries(candidat.criteres).map(([nom, critere]) => {
          const { icone, libelle } = appreciation(critere.obtenu)
          return (
            <li key={nom}>
              <span aria-hidden="true">{icone}</span>
              <span>
                <b>{nom}</b> — {libelle}
                {critere.commentaire && <span className="muted"> : {critere.commentaire}</span>}
              </span>
            </li>
          )
        })}
      </ul>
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
        <button type="button" className="deplier" aria-expanded={deplie} onClick={onBasculer}>
          {deplie ? 'Masquer le détail' : 'Pourquoi ce classement ?'}
        </button>
        <button type="button" className="btn petit" onClick={onEnvoyer}>
          Envoyer le profil
        </button>
      </div>
      {deplie && <Explication candidat={candidat} />}
    </article>
  )
}

/** Candidats classés pour un périmètre (du mieux adapté au moins adapté), avec envoi de profil. */
export function CandidatsClasses({ perimetre }: { perimetre: Perimetre }) {
  const [tous, setTous] = useState(false)
  const [limite, setLimite] = useState(20)
  const { data: candidats, error, loading, reload } = useAsync(
    () => candidatsClasses(perimetre.id_perimetre, tous ? SEUIL_TOUS : SEUIL_ADAPTES, limite),
    [perimetre.id_perimetre, tous, limite, perimetre.competences],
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

  async function actualiser() {
    setErreurAction(undefined)
    try {
      const { nombre_matchings } = await actualiserScores(perimetre.id_perimetre)
      setMessage(`Classement actualisé pour ${nombre_matchings} candidat${nombre_matchings > 1 ? 's' : ''}.`)
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  return (
    <section aria-labelledby="titre-candidats">
      <div className="entete">
        <h2 id="titre-candidats">Candidats classés</h2>
        <button type="button" className="btn" onClick={actualiser}>
          ↻ Actualiser le classement
        </button>
      </div>

      <div className="filtres">
        <div className="champ">
          <label htmlFor="correspondance">Candidats montrés</label>
          <select id="correspondance" value={tous ? 'tous' : 'adaptes'} onChange={(e) => setTous(e.target.value === 'tous')}>
            <option value="adaptes">Les candidats adaptés</option>
            <option value="tous">Tous les candidats</option>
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
            {candidats.length} candidat{candidats.length > 1 ? 's' : ''}, du mieux adapté au moins adapté
          </p>
        )}
      </div>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {message && <div className="info">{message}</div>}
      {loading && !candidats && <p className="muted">Chargement…</p>}
      {candidats?.length === 0 && (
        <div className="card vide">
          Aucun candidat adapté pour ce périmètre. Affichez tous les candidats ou complétez les fiches.
        </div>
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
