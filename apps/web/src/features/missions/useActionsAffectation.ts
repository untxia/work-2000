import { useState } from 'react'
import { annulerAffectation, validerAffectation } from '../../api/missions'
import type { Affectation } from '../../api/types'
import { useNotifications } from '../../components/Notifications'

/**
 * Valider ou annuler une affectation, avec le message de confirmation ou l'erreur de l'API.
 * `apres` est appelé après chaque action réussie, pour recharger les listes.
 * Une validation part après quelques secondes pendant lesquelles on peut l'annuler (voir Notifications).
 */
export function useActionsAffectation(apres: () => void) {
  const [erreur, setErreur] = useState<Error>()
  const [message, setMessage] = useState<string>()
  const { avecAnnulation } = useNotifications()

  async function executer(action: () => Promise<Affectation>, texte: (a: Affectation) => string) {
    setErreur(undefined)
    setMessage(undefined)
    try {
      const a = await action()
      setMessage(texte(a))
      apres()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return {
    erreur,
    message,
    valider: (a: Affectation) =>
      avecAnnulation(`Validation de ${a.interimaire_nom} sur « ${a.mission_metier} »…`, () =>
        executer(
          () => validerAffectation(a.id_affectation),
          (v) =>
            v.alertes.length > 0
              ? `${v.interimaire_nom} est validé(e). À régulariser : ${v.alertes.join(' ; ')}.`
              : `${v.interimaire_nom} est validé(e) sur la mission.`,
        ),
      ),
    annuler: (a: Affectation) =>
      executer(
        () => annulerAffectation(a.id_affectation),
        (v) => `La proposition pour ${v.interimaire_nom} est annulée.`,
      ),
  }
}
