import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
import { aRelancer } from '../lib/relance'
import { useAsync } from './useAsync'

/**
 * Tout ce qui attend l'utilisateur : propositions à valider, messages à valider, échéances à faire et
 * messages envoyés restés sans réponse. Rechargé quand `declencheur` change (par exemple la page courante),
 * pour que les compteurs restent justes après une action.
 */
export function useATraiter(declencheur: string) {
  const propositions = useAsync(() => listerAffectations('propose'), [declencheur])
  const messages = useAsync(() => listerMessages('a_valider'), [declencheur])
  const echeances = useAsync(() => listerObligations('a_faire'), [declencheur])
  const envoyes = useAsync(() => listerMessages('envoye'), [declencheur])

  return {
    propositions: propositions.data ?? [],
    messages: messages.data ?? [],
    echeances: echeances.data ?? [],
    relances: (envoyes.data ?? []).filter((m) => aRelancer(m)),
  }
}
