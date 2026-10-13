import { useState } from 'react'
import { modifierLot, refuserLot, validerLot, type Message } from '../../api/messages'
import type { Canal } from '../../api/types'
import { formatDateHeure } from '../../lib/format'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

const LIBELLES_TYPE = { candidat: 'candidats', interimaire: 'intérimaires', entreprise: 'entreprises' } as const

interface Props {
  /** Messages du lot, tous dans le même statut (celui de la liste affichée). */
  messages: Message[]
  onTraite: (texte: string) => void
  onErreur: (e: Error) => void
}

const aTraiter = (m: Message) => m.statut === 'a_valider' || m.statut === 'echec'

/**
 * Un envoi groupé : le texte est écrit une fois pour tout le monde (`{prenom}` devient le prénom de chacun),
 * la liste des personnes est cochée à l'écran, et un seul clic envoie à toutes les personnes cochées.
 */
export function CarteLot({ messages, onTraite, onErreur }: Props) {
  const premier = messages[0]
  const modifiable = messages.some(aTraiter)
  const [objet, setObjet] = useState(premier.lot_objet ?? '')
  const [contenu, setContenu] = useState(premier.lot_contenu ?? premier.contenu)
  const [canal, setCanal] = useState<Canal>(premier.canal)
  const [retires, setRetires] = useState<ReadonlySet<number>>(new Set())
  const [enCours, setEnCours] = useState(false)

  const modifie =
    objet !== (premier.lot_objet ?? '') || contenu !== (premier.lot_contenu ?? premier.contenu) || canal !== premier.canal
  const choisis = messages.filter((m) => aTraiter(m) && !retires.has(m.id_message))
  const pluriel = choisis.length > 1 ? 's' : ''

  function basculer(id: number) {
    const suivant = new Set(retires)
    if (!suivant.delete(id)) suivant.add(id)
    setRetires(suivant)
  }

  async function agir(action: () => Promise<string>) {
    setEnCours(true)
    try {
      onTraite(await action())
    } catch (e) {
      onErreur(e as Error)
    } finally {
      setEnCours(false)
    }
  }

  const envoyer = () =>
    agir(async () => {
      if (modifie && premier.id_lot !== null) await modifierLot(premier.id_lot, { objet, contenu, canal })
      const resultats = await validerLot(choisis.map((m) => m.id_message))
      const envoyes = resultats.filter((r) => r.statut === 'envoye').length
      const echecs = resultats.length - envoyes
      const simulation = resultats.some((r) => r.fournisseur === 'journal') ? ' (simulation : rien n’est réellement parti)' : ''
      return `${envoyes} message${envoyes > 1 ? 's' : ''} envoyé${envoyes > 1 ? 's' : ''}${simulation}${
        echecs > 0 ? `, ${echecs} en échec (voir « En échec »)` : ''
      }.`
    })

  const refuser = () =>
    agir(async () => {
      await refuserLot(choisis.map((m) => m.id_message))
      return `${choisis.length} message${pluriel} refusé${pluriel}.`
    })

  return (
    <article className="candidat lot">
      <div className="candidat-entete">
        <div className="identite">
          <b>
            Message groupé · {messages.length} personne{messages.length > 1 ? 's' : ''}
          </b>
          <span className="small muted">
            {LIBELLES_TYPE[premier.destinataire_type]} · préparé le {formatDateHeure(premier.cree_le)}
          </span>
        </div>
      </div>

      <div className="candidat-detail">
        <div className="grille2">
          <div className="champ">
            <label htmlFor={`canal-lot-${premier.id_lot}`}>Canal pour tout le monde</label>
            <select
              id={`canal-lot-${premier.id_lot}`}
              value={canal}
              disabled={!modifiable}
              onChange={(e) => setCanal(e.target.value as Canal)}
            >
              {CANAUX.map((c) => (
                <option key={c} value={c}>
                  {LIBELLES_CANAL[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="champ">
            <label htmlFor={`objet-lot-${premier.id_lot}`}>Objet</label>
            <input
              id={`objet-lot-${premier.id_lot}`}
              type="text"
              value={objet}
              disabled={!modifiable}
              onChange={(e) => setObjet(e.target.value)}
            />
          </div>
        </div>
        <div className="champ">
          <label htmlFor={`contenu-lot-${premier.id_lot}`}>Message</label>
          <textarea
            id={`contenu-lot-${premier.id_lot}`}
            rows={6}
            value={contenu}
            disabled={!modifiable}
            onChange={(e) => setContenu(e.target.value)}
          />
          <p className="small muted">
            <code>{'{prenom}'}</code> devient le prénom de chaque personne.
          </p>
        </div>

        <fieldset className="champ liste-destinataires">
          <legend className="libelle">
            Destinataires ({modifiable ? `${choisis.length} sur ${messages.length} cochés` : messages.length})
          </legend>
          {messages.map((m) => (
            <label key={m.id_message} className="choix">
              {aTraiter(m) && (
                <input
                  type="checkbox"
                  checked={!retires.has(m.id_message)}
                  onChange={() => basculer(m.id_message)}
                />
              )}
              <span>
                {m.destinataire_nom} <span className="small muted">· {LIBELLES_CANAL[m.canal]}</span>
                {m.statut === 'envoye' && <span className="badge ok"> ✔ Envoyé</span>}
                {m.statut === 'refuse' && <span className="badge neutre"> ✖ Refusé</span>}
                {m.statut === 'echec' && (
                  <span className="badge ko">
                    {' '}
                    ✖ Échec{m.erreur ? ` : ${m.erreur}` : ''}
                  </span>
                )}
              </span>
            </label>
          ))}
        </fieldset>

        {modifiable && (
          <div className="actions">
            <button type="button" className="btn" disabled={enCours || choisis.length === 0} onClick={envoyer}>
              Valider et envoyer à {choisis.length} personne{pluriel}
            </button>{' '}
            {messages.some((m) => m.statut === 'a_valider') && (
              <button type="button" className="btn secondaire" disabled={enCours || choisis.length === 0} onClick={refuser}>
                Refuser ces {choisis.length} message{pluriel}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
