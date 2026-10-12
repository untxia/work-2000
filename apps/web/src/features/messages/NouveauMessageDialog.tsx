import { useState, type FormEvent } from 'react'
import { listerCandidats } from '../../api/candidats'
import { listerEntreprises } from '../../api/entreprises'
import { listerInterimaires } from '../../api/interimaires'
import { listerModeles, preparerMessages, type TypeDestinataire } from '../../api/messages'
import type { Canal } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

interface Option {
  id: number
  nom: string
}

const LIBELLES_TYPE: Record<TypeDestinataire, string> = {
  candidat: 'Candidats',
  interimaire: 'Intérimaires',
  entreprise: 'Entreprises',
}

async function chargerOptions(type: TypeDestinataire): Promise<Option[]> {
  if (type === 'candidat') {
    return (await listerCandidats()).map((c) => ({ id: c.id_candidat, nom: `${c.prenom} ${c.nom}` }))
  }
  if (type === 'interimaire') {
    return (await listerInterimaires()).map((i) => ({ id: i.id_interimaire, nom: `${i.prenom} ${i.nom}` }))
  }
  return (await listerEntreprises()).map((e) => ({ id: e.id_entreprise, nom: e.nom }))
}

interface Props {
  onFermer: () => void
  /** Reçoit le nombre de messages préparés. */
  onPrepare: (nombre: number) => void
}

/**
 * Prépare un ou plusieurs messages : destinataires (tous ou nommés), modèle ou texte libre, canal.
 * Rien n'est envoyé ici : les messages arrivent dans la file « à valider ».
 */
export function NouveauMessageDialog({ onFermer, onPrepare }: Props) {
  const [type, setType] = useState<TypeDestinataire>('interimaire')
  const options = useAsync(() => chargerOptions(type), [type])
  const modeles = useAsync(listerModeles, [])
  const [choisis, setChoisis] = useState<ReadonlySet<number>>(new Set())
  const [modeleId, setModeleId] = useState('')
  const [variables, setVariables] = useState<Record<string, string>>({})
  const [objet, setObjet] = useState('')
  const [contenu, setContenu] = useState('')
  const [canal, setCanal] = useState<Canal | ''>('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  const modele = modeles.data?.find((m) => m.id === modeleId)
  const liste = options.data ?? []
  const tousChoisis = liste.length > 0 && liste.every((o) => choisis.has(o.id))

  function changerType(suivant: TypeDestinataire) {
    setType(suivant)
    setChoisis(new Set())
  }

  function basculer(id: number) {
    const suivant = new Set(choisis)
    if (!suivant.delete(id)) suivant.add(id)
    setChoisis(suivant)
  }

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      const messages = await preparerMessages({
        destinataires: [...choisis].map((id) => ({ type, id })),
        ...(modeleId ? { modele: modeleId, variables } : { contenu, objet: objet || undefined }),
        canal: canal === '' ? undefined : canal,
      })
      onPrepare(messages.length)
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  const complet = choisis.size > 0 && (modeleId ? (modele?.variables ?? []).every((v) => variables[v]) : contenu.trim() !== '')

  return (
    <Modal titre="Nouveau message" onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        {options.error && <ErrorBanner error={options.error} />}

        <div className="champ">
          <label htmlFor="type-destinataire">Destinataires</label>
          <select
            id="type-destinataire"
            value={type}
            onChange={(e) => changerType(e.target.value as TypeDestinataire)}
          >
            {(Object.keys(LIBELLES_TYPE) as TypeDestinataire[]).map((t) => (
              <option key={t} value={t}>
                {LIBELLES_TYPE[t]}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="champ" style={{ maxHeight: 180, overflowY: 'auto' }}>
          <legend className="libelle">
            Choisir ({choisis.size} sélectionné{choisis.size > 1 ? 's' : ''})
          </legend>
          {liste.length === 0 && <p className="muted small">Aucun destinataire de ce type.</p>}
          {liste.length > 0 && (
            <label className="choix">
              <input
                type="checkbox"
                checked={tousChoisis}
                onChange={() => setChoisis(tousChoisis ? new Set() : new Set(liste.map((o) => o.id)))}
              />
              Tous
            </label>
          )}
          {liste.map((o) => (
            <label key={o.id} className="choix">
              <input type="checkbox" checked={choisis.has(o.id)} onChange={() => basculer(o.id)} />
              {o.nom}
            </label>
          ))}
        </fieldset>

        <div className="champ">
          <label htmlFor="modele">Modèle</label>
          <select id="modele" value={modeleId} onChange={(e) => setModeleId(e.target.value)}>
            <option value="">Message libre</option>
            {modeles.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.libelle}
              </option>
            ))}
          </select>
        </div>

        {modele ? (
          modele.variables.map((v) => (
            <div className="champ" key={v}>
              <label htmlFor={`variable-${v}`}>{v}</label>
              <input
                id={`variable-${v}`}
                type="text"
                value={variables[v] ?? ''}
                onChange={(e) => setVariables({ ...variables, [v]: e.target.value })}
              />
            </div>
          ))
        ) : (
          <>
            <div className="champ">
              <label htmlFor="objet-libre">Objet (mail)</label>
              <input id="objet-libre" type="text" value={objet} onChange={(e) => setObjet(e.target.value)} />
            </div>
            <div className="champ">
              <label htmlFor="contenu-libre">Message *</label>
              <textarea id="contenu-libre" rows={5} value={contenu} onChange={(e) => setContenu(e.target.value)} />
            </div>
          </>
        )}

        <div className="champ">
          <label htmlFor="canal-nouveau">Canal</label>
          <select id="canal-nouveau" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
            <option value="">Canal habituel du destinataire (mail par défaut)</option>
            {CANAUX.map((c) => (
              <option key={c} value={c}>
                {LIBELLES_CANAL[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={!complet || enCours}>
            Préparer {choisis.size > 1 ? `${choisis.size} messages` : 'le message'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
