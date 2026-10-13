import { useState } from 'react'
import { listerCandidats } from '../../api/candidats'
import { listerEntreprises } from '../../api/entreprises'
import { listerInterimaires } from '../../api/interimaires'
import {
  apercuMessage,
  listerModeles,
  preparerMessages,
  suggestionsPourMission,
  type Message,
  type NouveauMessage,
  type TypeDestinataire,
} from '../../api/messages'
import { listerMissions } from '../../api/missions'
import type { Canal } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

const MODELE_ANNONCE = 'annonce_mission'

interface Option {
  id: number
  nom: string
  contactable: boolean
  /** Pourquoi l'agent suggère cette personne (annonce de mission). */
  raisons?: string[]
}

const LIBELLES_TYPE: Record<TypeDestinataire, string> = {
  candidat: 'Candidats',
  interimaire: 'Intérimaires',
  entreprise: 'Entreprises',
}

async function chargerOptions(type: TypeDestinataire): Promise<Option[]> {
  if (type === 'candidat') {
    return (await listerCandidats()).map((c) => ({
      id: c.id_candidat,
      nom: `${c.prenom} ${c.nom}`,
      contactable: c.consentement_envoi,
    }))
  }
  if (type === 'interimaire') {
    return (await listerInterimaires()).map((i) => ({
      id: i.id_interimaire,
      nom: `${i.prenom} ${i.nom}`,
      contactable: i.consentement_contact,
    }))
  }
  return (await listerEntreprises()).map((e) => ({ id: e.id_entreprise, nom: e.nom, contactable: true }))
}

/** Bilan d'une opération, pour l'écran Messages. */
export interface Bilan {
  messages: Message[]
  envoye: boolean
}

interface Props {
  onFermer: () => void
  onTermine: (bilan: Bilan) => void
  /** Personnes déjà cochées (depuis une sélection dans une liste) : le message est alors « un autre message ». */
  destinataires?: { type: TypeDestinataire; ids: number[] }
}

type Objectif = 'annonce' | 'autre'

/**
 * Envoie un message à une ou plusieurs personnes, en quelques clics :
 * 1. quoi : annoncer une mission (l'agent suggère les personnes) ou écrire un message ;
 * 2. à qui : cocher les personnes (une seule ou plusieurs) ;
 * 3. aperçu du message, puis « Envoyer » (ou « Préparer pour relecture » pour le valider plus tard).
 * Le clic sur « Envoyer » vaut validation : rien ne part sans lui.
 */
export function NouveauMessageDialog({ onFermer, onTermine, destinataires }: Props) {
  const [objectif, setObjectif] = useState<Objectif>(destinataires ? 'autre' : 'annonce')
  const [idMission, setIdMission] = useState('')
  const [exclus, setExclus] = useState<ReadonlySet<number>>(new Set())
  const [type, setType] = useState<TypeDestinataire>(destinataires?.type ?? 'interimaire')
  const [choisis, setChoisis] = useState<ReadonlySet<number>>(() => new Set(destinataires?.ids))
  const [recherche, setRecherche] = useState('')
  const [modeleId, setModeleId] = useState('')
  const [variables, setVariables] = useState<Record<string, string>>({})
  const [objet, setObjet] = useState('')
  const [contenu, setContenu] = useState('')
  const [canal, setCanal] = useState<Canal | ''>('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  const modeles = useAsync(listerModeles, [])
  const missions = useAsync(listerMissions, [])
  const options = useAsync(() => chargerOptions(type), [type])
  const suggestions = useAsync(
    () => (idMission ? suggestionsPourMission(Number(idMission)) : Promise.resolve([])),
    [idMission],
  )

  const annonce = objectif === 'annonce'
  const missionsOuvertes = (missions.data ?? []).filter((m) => m.statut === 'ajoutee' || m.statut === 'en_cours')
  const mission = missionsOuvertes.find((m) => String(m.id_mission) === idMission)
  const modele = modeles.data?.find((m) => m.id === modeleId)

  // Personnes proposées à l'écran : les suggestions de l'agent (annonce) ou la liste du type choisi.
  const liste: Option[] = annonce
    ? (suggestions.data ?? []).map((s) => ({ id: s.id, nom: s.nom, contactable: s.contactable, raisons: s.raisons }))
    : (options.data ?? []).filter((o) => o.nom.toLowerCase().includes(recherche.trim().toLowerCase()))
  const estCoche = (o: Option) => (annonce ? o.contactable && !exclus.has(o.id) : choisis.has(o.id))
  const cochees = liste.filter(estCoche)
  const destinataireType: TypeDestinataire = annonce ? 'interimaire' : type

  function basculer(o: Option) {
    const suivant = new Set(annonce ? exclus : choisis)
    if (!suivant.delete(o.id)) suivant.add(o.id)
    if (annonce) setExclus(suivant)
    else setChoisis(suivant)
  }

  function toutBasculer() {
    const atteignables = liste.filter((o) => o.contactable)
    const tousCoches = atteignables.every(estCoche)
    if (annonce) setExclus(tousCoches ? new Set(atteignables.map((o) => o.id)) : new Set())
    else setChoisis(tousCoches ? new Set() : new Set(atteignables.map((o) => o.id)))
  }

  function demande(valider: boolean): NouveauMessage {
    const base: NouveauMessage = {
      destinataires: cochees.map((o) => ({ type: destinataireType, id: o.id })),
      canal: canal === '' ? undefined : canal,
      valider,
    }
    if (annonce) return { ...base, modele: MODELE_ANNONCE, id_mission: Number(idMission) }
    if (modeleId) return { ...base, modele: modeleId, variables }
    return { ...base, contenu, objet: objet.trim() || undefined }
  }

  const redige = annonce
    ? idMission !== ''
    : modeleId
      ? (modele?.variables ?? []).every((v) => variables[v])
      : contenu.trim() !== ''
  const pret = cochees.length > 0 && redige

  // L'aperçu se recalcule à chaque changement de destinataires, de mission ou de texte.
  const signatureApercu = JSON.stringify(pret ? demande(false) : null)
  const apercu = useAsync(
    () => (pret ? apercuMessage(demande(false)) : Promise.resolve(null)),
    [signatureApercu],
  )

  async function envoyer(valider: boolean) {
    setEnCours(true)
    setErreur(undefined)
    try {
      onTermine({ messages: await preparerMessages(demande(valider)), envoye: valider })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  const libelleNombre = `${cochees.length} personne${cochees.length > 1 ? 's' : ''}`

  return (
    <Modal titre="Envoyer un message" onFermer={onFermer}>
      <form onSubmit={(e) => e.preventDefault()}>
        {erreur && <ErrorBanner error={erreur} />}
        {options.error && <ErrorBanner error={options.error} />}
        {suggestions.error && <ErrorBanner error={suggestions.error} />}

        <div className="champ">
          <label htmlFor="objectif-envoi">Que voulez-vous envoyer ?</label>
          <select id="objectif-envoi" value={objectif} onChange={(e) => setObjectif(e.target.value as Objectif)}>
            <option value="annonce">Annoncer une mission (l'agent propose les personnes)</option>
            <option value="autre">Un autre message</option>
          </select>
        </div>

        {annonce ? (
          <div className="champ">
            <label htmlFor="mission-annoncee">Mission à annoncer</label>
            <select
              id="mission-annoncee"
              value={idMission}
              onChange={(e) => {
                setIdMission(e.target.value)
                setExclus(new Set())
              }}
            >
              <option value="">Choisir…</option>
              {missionsOuvertes.map((m) => (
                <option key={m.id_mission} value={m.id_mission}>
                  {m.metier} · {m.entreprise_nom} · {formatPeriode(m.date_debut, m.date_fin)}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grille2">
            <div className="champ">
              <label htmlFor="type-destinataire">Destinataires</label>
              <select
                id="type-destinataire"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as TypeDestinataire)
                  setChoisis(new Set())
                }}
              >
                {(Object.keys(LIBELLES_TYPE) as TypeDestinataire[]).map((t) => (
                  <option key={t} value={t}>
                    {LIBELLES_TYPE[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="champ">
              <label htmlFor="recherche-destinataire">Rechercher</label>
              <input
                id="recherche-destinataire"
                type="search"
                placeholder="Nom…"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
            </div>
          </div>
        )}

        {!annonce && type === 'entreprise' && (
          <p className="small muted">
            Ne mentionnez ni le nom, ni les coordonnées d'un candidat ou d'un intérimaire dans un message à une
            entreprise : un profil se propose de façon anonyme, avec une référence.
          </p>
        )}

        {(!annonce || idMission) && (
          <fieldset className="champ" style={{ maxHeight: 220, overflowY: 'auto' }}>
            <legend className="libelle">
              {annonce ? 'Personnes suggérées par l\'agent' : 'Choisir'} ({libelleNombre} sélectionnée
              {cochees.length > 1 ? 's' : ''})
            </legend>
            {liste.length === 0 && (
              <p className="muted small">
                {annonce ? 'Personne n\'est disponible et joignable pour cette mission.' : 'Aucun destinataire.'}
              </p>
            )}
            {liste.some((o) => o.contactable) && (
              <label className="choix">
                <input
                  type="checkbox"
                  checked={liste.filter((o) => o.contactable).every(estCoche)}
                  onChange={toutBasculer}
                />
                Tous
              </label>
            )}
            {liste.map((o) => (
              <label key={o.id} className="choix">
                <input type="checkbox" checked={estCoche(o)} disabled={!o.contactable} onChange={() => basculer(o)} />
                <span>
                  {o.nom}
                  {!o.contactable && <span className="small muted"> · pas de consentement : ne recevra rien</span>}
                  {o.raisons && o.contactable && (
                    <span className="small muted"> · {o.raisons.join(' ; ')}</span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {!annonce && (
          <>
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
                  <textarea id="contenu-libre" rows={4} value={contenu} onChange={(e) => setContenu(e.target.value)} />
                </div>
              </>
            )}
          </>
        )}

        <div className="champ">
          <label htmlFor="canal-nouveau">Canal</label>
          <select id="canal-nouveau" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
            <option value="">Canal habituel de chaque personne (mail par défaut)</option>
            {CANAUX.map((c) => (
              <option key={c} value={c}>
                {LIBELLES_CANAL[c]}
              </option>
            ))}
          </select>
        </div>

        {apercu.error && <ErrorBanner error={apercu.error} />}
        {pret && apercu.data && (
          <section className="info" aria-label="Aperçu du message">
            <b>
              Aperçu pour {apercu.data.destinataire_nom} · {LIBELLES_CANAL[apercu.data.canal]}
            </b>
            {mission && (
              <div className="small muted">
                {mission.metier} · {mission.entreprise_nom}
              </div>
            )}
            {apercu.data.objet && <div>Objet : {apercu.data.objet}</div>}
            <pre style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0', font: 'inherit' }}>{apercu.data.contenu}</pre>
          </section>
        )}

        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button
            type="button"
            className="btn secondaire"
            disabled={!pret || enCours}
            onClick={() => envoyer(false)}
          >
            Préparer pour relecture
          </button>
          <button type="button" className="btn" disabled={!pret || enCours} onClick={() => envoyer(true)}>
            Envoyer à {libelleNombre}
          </button>
        </div>
      </form>
    </Modal>
  )
}
