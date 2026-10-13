import { ApiError } from '../../api/client'
import { modifierMission, obtenirMission } from '../../api/missions'
import { useNotifications } from '../../components/Notifications'
import { decalerIso } from '../../lib/calendrier'

/**
 * Déplace une mission entière (toutes ses affectations) de `jours` jours, après un court délai d'annulation.
 * L'API refuse en entier si le planning ne le permet pas (chevauchement, indisponibilité, congés) : la raison
 * est alors affichée et rien ne change. `apres` recharge le calendrier.
 */
export function useDeplacerMission(apres: () => void) {
  const { avecAnnulation, informer } = useNotifications()

  return (idMission: number, jours: number, libelle: string) => {
    if (jours === 0) return
    const sens = jours > 0 ? `${jours} jour${jours > 1 ? 's' : ''} plus tard` : `${-jours} jour${jours < -1 ? 's' : ''} plus tôt`
    avecAnnulation(`Déplacement de « ${libelle} » : ${sens}…`, async () => {
      try {
        const mission = await obtenirMission(idMission)
        await modifierMission(idMission, {
          date_debut: decalerIso(mission.date_debut, jours),
          date_fin: decalerIso(mission.date_fin, jours),
        })
        informer(`« ${libelle} » est déplacée.`)
        apres()
      } catch (e) {
        informer(`Déplacement impossible : ${e instanceof ApiError ? e.detail : (e as Error).message}`, 'erreur')
      }
    })
  }
}
