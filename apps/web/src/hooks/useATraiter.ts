import { lireVigilance } from '../api/agent'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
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
  const lesSignalements = signalements.data ?? AUCUN_SIGNALEMENT

  return {
    propositions: propositions.data ?? [],
    messages: messages.data ?? [],
    echeances: echeances.data ?? [],
    relances: (envoyes.data ?? []).filter((m) => aRelancer(m)),
    signalements: lesSignalements,
    nombreDeSignalements: nombreDeSignalements(lesSignalements),
    /** Points importants repérés par la veille de l'agent. */
    veille: veille.data?.constats.filter((c) => c.important) ?? [],
  }
}
