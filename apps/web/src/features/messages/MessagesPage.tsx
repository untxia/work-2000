import { useState } from 'react'
import { preparerLesRappels } from '../../api/agent'
import {
  configurationMessagerie,
  listerMessages,
  marquerReponse,
  modifierMessage,
  refuserMessage,
  validerLot,
  validerMessage,
  type Message,
  type StatutMessage,
} from '../../api/messages'
import type { Canal } from '../../api/types'
import { BarreToutCocher } from '../../components/BarreToutCocher'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useNotifications } from '../../components/Notifications'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'
import { aRelancer, joursDepuisEnvoi } from '../../lib/relance'
import { CarteLot } from './CarteLot'
import { NouveauMessageDialog, type Bilan } from './NouveauMessageDialog'

const LIBELLES_TYPE = { candidat: 'Candidat', interimaire: 'Intérimaire', entreprise: 'Entreprise' } as const
/** Les statuts de l'API, plus « à relancer » : les messages envoyés restés sans réponse (filtre côté interface). */
type FiltreMessage = StatutMessage | 'a_relancer'
const FILTRES: { valeur: FiltreMessage; libelle: string }[] = [
  { valeur: 'a_valider', libelle: 'À valider' },
  { valeur: 'echec', libelle: 'En échec' },
  { valeur: 'envoye', libelle: 'Envoyés' },
  { valeur: 'a_relancer', libelle: 'À relancer (sans réponse)' },
  { valeur: 'refuse', libelle: 'Refusés' },
]

interface CarteProps {
  message: Message
  coche: boolean
  onCocher: () => void
  onTraite: (texte: string) => void
  onErreur: (e: Error) => void
}

/** Un message : retouche du texte et du canal, puis validation (envoi) ou refus. */
function CarteMessage({ message, coche, onCocher, onTraite, onErreur }: CarteProps) {
  const modifiable = message.statut === 'a_valider' || message.statut === 'echec'
  const [objet, setObjet] = useState(message.objet ?? '')
  const [contenu, setContenu] = useState(message.contenu)
  const [canal, setCanal] = useState<Canal>(message.canal)
  const [enCours, setEnCours] = useState(false)
  const { avecAnnulation } = useNotifications()

  const modifie = objet !== (message.objet ?? '') || contenu !== message.contenu || canal !== message.canal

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
      if (modifie) await modifierMessage(message.id_message, { objet, contenu, canal })
      const resultat = await validerMessage(message.id_message)
      return resultat.statut === 'envoye'
        ? `Message envoyé à ${message.destinataire_nom}${resultat.fournisseur === 'journal' ? ' (simulation : rien n’est réellement parti)' : ''}.`
        : `Envoi à ${message.destinataire_nom} impossible : ${resultat.erreur}`
    })

  /** Le message part après quelques secondes : le temps de se raviser (voir Notifications). */
  const valider = () => avecAnnulation(`Envoi à ${message.destinataire_nom}…`, envoyer)

  const refuser = () =>
    agir(async () => {
      await refuserMessage(message.id_message)
      return `Message pour ${message.destinataire_nom} refusé.`
    })

  return (
    <article className="candidat">
      <div className="candidat-entete">
        {message.statut === 'a_valider' && (
          <input
            type="checkbox"
            aria-label={`Sélectionner le message pour ${message.destinataire_nom}`}
            checked={coche}
            onChange={onCocher}
          />
        )}
        <div className="identite">
          <b>{message.destinataire_nom}</b>
          <span className="small muted">
            {LIBELLES_TYPE[message.destinataire_type]} · préparé le {formatDateHeure(message.cree_le)}
            {message.envoye_le && ` · envoyé le ${formatDateHeure(message.envoye_le)}`}
          </span>
        </div>
        {message.statut === 'envoye' && <span className="badge ok">✔ Envoyé par {LIBELLES_CANAL[message.canal]}</span>}
        {message.statut === 'envoye' &&
          (message.reponse_le ? (
            <span className="badge ok">✔ Réponse reçue le {formatDateHeure(message.reponse_le)}</span>
          ) : (
            <span className={aRelancer(message) ? 'badge ko' : 'badge neutre'}>
              {aRelancer(message) ? '⏰ À relancer' : '○ Pas de réponse'} · {joursDepuisEnvoi(message)} j
            </span>
          ))}
        {message.statut === 'refuse' && <span className="badge neutre">✖ Refusé</span>}
        {message.statut === 'echec' && <span className="badge ko">✖ Échec</span>}
      </div>
      <div className="candidat-detail">
        {message.erreur && (
          <div className="alerte" role="alert">
            <span aria-hidden="true">✖</span>
            {message.erreur}
          </div>
        )}
        <div className="grille2">
          <div className="champ">
            <label htmlFor={`canal-${message.id_message}`}>Canal</label>
            <select
              id={`canal-${message.id_message}`}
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
            <label htmlFor={`objet-${message.id_message}`}>Objet</label>
            <input
              id={`objet-${message.id_message}`}
              type="text"
              value={objet}
              disabled={!modifiable}
              onChange={(e) => setObjet(e.target.value)}
            />
          </div>
        </div>
        <div className="champ">
          <label htmlFor={`contenu-${message.id_message}`}>Message</label>
          <textarea
            id={`contenu-${message.id_message}`}
            rows={6}
            value={contenu}
            disabled={!modifiable}
            onChange={(e) => setContenu(e.target.value)}
          />
        </div>
        {message.statut === 'envoye' && (
          <div className="actions">
            <button
              type="button"
              className="btn secondaire"
              disabled={enCours}
              onClick={() =>
                agir(async () => {
                  const recue = !message.reponse_le
                  await marquerReponse(message.id_message, recue)
                  return recue ? `Réponse de ${message.destinataire_nom} notée.` : 'Réponse retirée.'
                })
              }
            >
              {message.reponse_le ? 'Retirer la réponse' : 'Marquer comme répondu'}
            </button>
          </div>
        )}
        {modifiable && (
          <div className="actions">
            <button type="button" className="btn" disabled={enCours} onClick={valider}>
              {message.statut === 'echec' ? 'Renvoyer' : 'Valider et envoyer'}
            </button>{' '}
            {message.statut === 'a_valider' && (
              <button type="button" className="btn secondaire" disabled={enCours} onClick={refuser}>
                Refuser
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

/** Regroupe les messages d'un même envoi groupé ; un message seul reste une carte personnelle. */
function grouper(messages: Message[]): (Message | Message[])[] {
  const resultat: (Message | Message[])[] = []
  const lots = new Map<number, Message[]>()
  for (const message of messages) {
    if (message.id_lot === null) {
      resultat.push(message)
    } else if (lots.has(message.id_lot)) {
      lots.get(message.id_lot)!.push(message)
    } else {
      const lot = [message]
      lots.set(message.id_lot, lot)
      resultat.push(lot)
    }
  }
  return resultat
}

/** Phrase de bilan après un envoi ou une préparation. */
function resumer({ messages, envoye }: Bilan): string {
  const pluriel = (n: number) => (n > 1 ? 's' : '')
  if (!envoye) {
    const n = messages.length
    return `${n} message${pluriel(n)} préparé${pluriel(n)} : relisez-le${pluriel(n)} puis validez.`
  }
  const envoyes = messages.filter((x) => x.statut === 'envoye')
  const echecs = messages.length - envoyes.length
  const simulation = envoyes.some((x) => x.fournisseur === 'journal') ? ' (simulation : rien n’est réellement parti)' : ''
  const raison = echecs > 0 ? ` ${echecs} en échec : ${messages.find((x) => x.statut === 'echec')?.erreur}` : ''
  return `${envoyes.length} message${pluriel(envoyes.length)} envoyé${pluriel(envoyes.length)}${simulation}.${raison}`
}

/** File des messages : préparer, relire, puis valider d'un clic (ou par lot) pour envoyer. */
export function MessagesPage() {
  const [filtre, setFiltre] = useState<FiltreMessage>('a_valider')
  const chargement = useAsync(() => listerMessages(filtre === 'a_relancer' ? 'envoye' : filtre), [filtre])
  const { error, loading, reload } = chargement
  const messages = filtre === 'a_relancer' ? chargement.data?.filter((x) => aRelancer(x)) : chargement.data
  const configuration = useAsync(configurationMessagerie, [])
  const [selection, setSelection] = useState<ReadonlySet<number>>(new Set())
  const [nouveau, setNouveau] = useState(false)
  const [info, setInfo] = useState<string>()
  const [erreurAction, setErreurAction] = useState<Error>()
  const [confirmation, setConfirmation] = useState(false)

  // « Tout cocher » porte sur les messages personnels affichés ; un envoi groupé se valide d'un clic sur sa carte.
  const cochables = (messages ?? []).filter((x) => x.statut === 'a_valider' && x.id_lot === null).map((x) => x.id_message)
  const toutCoche = cochables.length > 0 && cochables.every((id) => selection.has(id))

  function traite(texte: string) {
    setErreurAction(undefined)
    setInfo(texte)
    setSelection(new Set())
    reload()
  }

  function basculer(id: number) {
    const suivant = new Set(selection)
    if (!suivant.delete(id)) suivant.add(id)
    setSelection(suivant)
  }

  async function validerSelection() {
    setConfirmation(false)
    try {
      const resultats = await validerLot([...selection])
      const envoyes = resultats.filter((r) => r.statut === 'envoye').length
      const echecs = resultats.length - envoyes
      traite(`${envoyes} message${envoyes > 1 ? 's' : ''} envoyé${envoyes > 1 ? 's' : ''}${echecs > 0 ? `, ${echecs} en échec (voir « En échec »)` : ''}.`)
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  async function preparerRappels() {
    try {
      const rappels = await preparerLesRappels()
      const ignores = Object.values(rappels.ignores).reduce((somme, n) => somme + n, 0)
      traite(
        `${rappels.prepares} rappel${rappels.prepares > 1 ? 's' : ''} préparé${rappels.prepares > 1 ? 's' : ''}, à valider ci-dessous` +
          (ignores > 0 ? ` (${ignores} non relancé${ignores > 1 ? 's' : ''} : consentement, coordonnées manquantes ou déjà relancé).` : '.'),
      )
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  const fournisseur = configuration.data?.fournisseur

  return (
    <>
      <div className="entete">
        <h1>Messages</h1>
        <span className="actions">
          <button type="button" className="btn secondaire" onClick={preparerRappels}>
            Préparer les rappels de l'agent
          </button>
          <button type="button" className="btn" onClick={() => setNouveau(true)}>
            + Envoyer un message
          </button>
        </span>
      </div>

      {fournisseur === 'aucun' && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">⚠</span>
          Aucun fournisseur d'envoi n'est configuré : valider un message l'enregistrera en échec. Les messages
          restent prêts et pourront être renvoyés.
        </div>
      )}
      {fournisseur === 'journal' && (
        <div className="info">Mode simulation : valider un message l'enregistre comme envoyé, mais rien ne part.</div>
      )}

      <div className="filtres">
        <div className="champ">
          <label htmlFor="filtre-message">Afficher</label>
          <select
            id="filtre-message"
            value={filtre}
            onChange={(e) => {
              setFiltre(e.target.value as FiltreMessage)
              setSelection(new Set())
            }}
          >
            {FILTRES.map((f) => (
              <option key={f.valeur} value={f.valeur}>
                {f.libelle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtre === 'a_valider' && (
        <BarreToutCocher
          total={cochables.length}
          cochees={selection.size}
          toutCoche={toutCoche}
          onToutCocher={() => setSelection(toutCoche ? new Set() : new Set(cochables))}
          onValider={() => setConfirmation(true)}
          libelle="plusieurs messages"
        />
      )}

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {info && <div className="info">{info}</div>}
      {loading && !messages && <p className="muted">Chargement…</p>}
      {messages?.length === 0 && <div className="card vide">Aucun message dans cette liste.</div>}

      {messages &&
        grouper(messages).map((element) =>
          Array.isArray(element) ? (
            <CarteLot
              key={`lot-${element[0].id_lot}-${filtre}`}
              messages={element}
              onTraite={traite}
              onErreur={setErreurAction}
            />
          ) : (
            <CarteMessage
              key={`${element.id_message}-${element.statut}`}
              message={element}
              coche={selection.has(element.id_message)}
              onCocher={() => basculer(element.id_message)}
              onTraite={traite}
              onErreur={setErreurAction}
            />
          ),
        )}

      {confirmation && (
        <ConfirmDialog
          titre="Envoyer les messages cochés ?"
          message={`${selection.size} message${selection.size > 1 ? 's vont' : ' va'} partir par ${selection.size > 1 ? 'leur canal' : 'son canal'} (mail, SMS ou WhatsApp). Un message en échec reste dans « En échec » et peut être renvoyé.`}
          libelleConfirmer={`Envoyer ${selection.size} message${selection.size > 1 ? 's' : ''}`}
          onConfirmer={validerSelection}
          onAnnuler={() => setConfirmation(false)}
        />
      )}

      {nouveau && (
        <NouveauMessageDialog
          onFermer={() => setNouveau(false)}
          onTermine={(bilan) => {
            setNouveau(false)
            setFiltre(bilan.envoye ? (bilan.messages.some((x) => x.statut === 'echec') ? 'echec' : 'envoye') : 'a_valider')
            traite(resumer(bilan))
          }}
        />
      )}
    </>
  )
}
