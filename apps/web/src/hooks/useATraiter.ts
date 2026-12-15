import { lireVigilance } from '../api/agent'
import { listerAcomptes, listerMessagesRecus } from '../api/demandes'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
import { listerReleves } from '../api/releves'
import { AUCUN_SIGNALEMENT, listerSignalements, nombreDeSignalements } from '../api/signalements'
import { aRelancer } from '../lib/relance'
import { useAsync } from './useAsync'

/**
 * Tout ce qui attend l'utilisateur : propositions à valider, messages à valider, échéances à faire,
 * messages envoyés restés sans réponse, signalements des intérimaires (pièces déposées, empêchements, absences) et
 * points importants de la veille de l'agent (dossiers, contrats, RGPD, planning).
 * Rechargé quand `declencheur` change (par exemple la page courante), pour que les compteurs restent justes
 * après une action.
 */
export function useATraiter(declencheur: string) {
  const propositions = useAsync(() => listerAffectations('propose'), [declencheur])
  const messages = useAsync(() => listerMessages('a_valider'), [declencheur])
  const echeances = useAsync(() => listerObligations('a_faire'), [declencheur])
  const envoyes = useAsync(() => listerMessages('envoye'), [declencheur])
  const signalements = useAsync(listerSignalements, [declencheur])
  const veille = useAsync(lireVigilance, [declencheur])
  const acomptes = useAsync(() => listerAcomptes('en_attente'), [declencheur])
  const messagesRecus = useAsync(() => listerMessagesRecus(false), [declencheur])
  const releves = useAsync(() => listerReleves('saisi'), [declencheur])
  const lesSignalements = signalements.data ?? AUCUN_SIGNALEMENT

  return {
    propositions: propositions.data ?? [],
    messages: messages.data ?? [],
    echeances: echeances.data ?? [],
    relances: (envoyes.data ?? []).filter((m) => aRelancer(m)),
    signalements: lesSignalements,
    nombreDeSignalements: nombreDeSignalements(lesSignalements),
    /** Demandes des intérimaires : acomptes en attente et messages à traiter. */
    demandes: (acomptes.data?.length ?? 0) + (messagesRecus.data?.length ?? 0),
    /** Relevés d'heures saisis, en attente de validation par l'agence. */
    heuresAValider: releves.data?.length ?? 0,
    /** Heures et contrats en retard repérés par la veille (rappels que l'agent peut préparer). */
    retards: veille.data?.constats.filter((c) => c.categorie === 'demandes') ?? [],
    /** Points importants repérés par la veille de l'agent. */
    veille: veille.data?.constats.filter((c) => c.important) ?? [],
  }
}
