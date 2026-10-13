import { listerCompetences } from '../../api/competences'
import { obtenirCandidat } from '../../api/candidats'
import { obtenirEntreprise } from '../../api/entreprises'
import { dossierInterimaire, obtenirInterimaire, planningInterimaire } from '../../api/interimaires'
import { listerMissions } from '../../api/missions'
import { listerIndisponibilites } from '../../api/planning'
import { formatDate, formatPeriode } from '../../lib/format'
import {
  LIBELLES_CANAL,
  LIBELLES_DONNEE,
  LIBELLES_DOCUMENT,
  LIBELLES_STATUT_AFFECTATION,
  LIBELLES_STATUT_MISSION,
} from '../../lib/libelles'

/** Types de fiche qui ont un aperçu au survol. */
export type TypeCarte = 'interimaire' | 'candidat' | 'entreprise'

export interface Pastille {
  libelle: string
  ton: 'ok' | 'ko' | 'warn' | 'neutre'
}

export interface SectionApercu {
  titre: string
  /** Couples « intitulé / valeur ». */
  lignes?: [string, string][]
  /** Éléments d'une liste (missions, pièces, compétences…). */
  elements?: string[]
  /** Phrase affichée quand la section est vide. */
  vide?: string
}

/** Ce que l'aperçu affiche : le même modèle pour tous les types de fiche. */
export interface Apercu {
  titre: string
  sousTitre?: string
  pastilles: Pastille[]
  sections: SectionApercu[]
}

const absent = (valeur: string | null | undefined) => (valeur && valeur.trim() !== '' ? valeur : '—')

/** Adresse de la fiche complète d'une carte. */
export function adresseFiche(type: TypeCarte, id: number): string {
  return `/${type === 'entreprise' ? 'entreprises' : type === 'candidat' ? 'candidats' : 'interimaires'}/${id}`
}

async function interimaire(id: number): Promise<Apercu> {
  const [i, dossier, planning, indisponibilites] = await Promise.all([
    obtenirInterimaire(id),
    dossierInterimaire(id),
    planningInterimaire(id),
    listerIndisponibilites(id),
  ])
  const maintenant = Date.now()
  const manques = [
    ...dossier.donnees_manquantes.map((n) => `Donnée manquante : ${LIBELLES_DONNEE[n] ?? n}`),
    ...dossier.documents_manquants.map((t) => `Pièce manquante : ${LIBELLES_DOCUMENT[t]}`),
    ...dossier.documents_expires.map((t) => `Pièce expirée : ${LIBELLES_DOCUMENT[t]}`),
  ]
  return {
    titre: `${i.prenom} ${i.nom}`,
    sousTitre: 'Intérimaire',
    pastilles: [
      dossier.complet ? { libelle: '✔ Dossier complet', ton: 'ok' } : { libelle: '⚠ Dossier incomplet', ton: 'warn' },
      i.consentement_contact ? { libelle: '✔ Consentement donné', ton: 'ok' } : { libelle: '✖ Consentement absent', ton: 'ko' },
    ],
    sections: [
      {
        titre: 'Coordonnées',
        lignes: [
          ['Email', i.email],
          ['Téléphone', absent(i.telephone)],
          ['Ville', absent(i.localisation)],
          ['Canal habituel', i.canal_prefere ? LIBELLES_CANAL[i.canal_prefere] : '—'],
          ['Permis', absent(i.permis_conduire)],
          ['Dernier contact', formatDate(i.date_dernier_contact)],
        ],
      },
      {
        titre: 'Données sensibles (masquées)',
        lignes: [
          ['RIB', absent(i.rib_masque)],
          ['Numéro de sécurité sociale', absent(i.numero_secu_masque)],
        ],
      },
      { titre: 'Dossier', elements: manques, vide: 'Aucun point en attente.' },
      {
        titre: 'Missions à venir',
        elements: planning
          .filter((p) => new Date(p.fin).getTime() >= maintenant)
          .slice(0, 5)
          .map((p) => `${p.metier} · ${p.entreprise} — ${formatPeriode(p.debut, p.fin)} (${LIBELLES_STATUT_AFFECTATION[p.statut]})`),
        vide: 'Aucune mission validée ou proposée à venir.',
      },
      {
        titre: 'Indisponibilités',
        elements: indisponibilites
          .slice(0, 4)
          .map((x) => `${formatDate(x.debut)} → ${formatDate(x.fin)}${x.motif ? ` — ${x.motif}` : ''}`),
        vide: 'Aucune indisponibilité déclarée.',
      },
    ],
  }
}

async function candidat(id: number): Promise<Apercu> {
  const [c, competences] = await Promise.all([obtenirCandidat(id), listerCompetences()])
  const noms = new Map(competences.map((x) => [x.id_competence, x.nom]))
  return {
    titre: `${c.prenom} ${c.nom}`,
    sousTitre: [c.titre_poste ?? c.metier, c.localisation].filter(Boolean).join(' · ') || 'Candidat',
    pastilles: [
      c.consentement_envoi ? { libelle: '✔ Consentement donné', ton: 'ok' } : { libelle: '✖ Consentement absent', ton: 'ko' },
      { libelle: c.statut_disponibilite, ton: 'neutre' },
    ],
    sections: [
      {
        titre: 'Coordonnées',
        lignes: [
          ['Email', c.email],
          ['Téléphone', absent(c.telephone)],
          ['Ville', c.localisation],
          ['Canal habituel', c.canal_prefere ? LIBELLES_CANAL[c.canal_prefere] : '—'],
        ],
      },
      {
        titre: 'Profil',
        lignes: [
          ['Métier', absent(c.metier)],
          ['Intitulé', absent(c.titre_poste)],
          ['Code ROME', absent(c.code_rome)],
          ['Expérience', c.experience_annees === null ? '—' : `${c.experience_annees} an${c.experience_annees > 1 ? 's' : ''}`],
          ['Disponibilité', c.statut_disponibilite],
        ],
      },
      {
        titre: 'Compétences',
        elements: c.competences.map((n) => noms.get(n) ?? `Compétence ${n}`),
        vide: 'Aucune compétence renseignée.',
      },
    ],
  }
}

async function entreprise(id: number): Promise<Apercu> {
  const [e, missions] = await Promise.all([obtenirEntreprise(id), listerMissions(undefined, { limit: 100 })])
  const siennes = missions.filter((m) => m.id_entreprise === id)
  return {
    titre: e.nom,
    sousTitre: [e.secteur, e.localisation].filter(Boolean).join(' · ') || 'Entreprise utilisatrice',
    pastilles: [
      e.accepte_profils ? { libelle: '✔ Reçoit des profils', ton: 'ok' } : { libelle: '✖ Profils refusés', ton: 'ko' },
    ],
    sections: [
      {
        titre: 'Coordonnées',
        lignes: [
          ['Email de contact', e.email_contact],
          ['Ville', absent(e.localisation)],
          ['Adresse', absent(e.adresse)],
          ['Canal habituel', e.canal_prefere ? LIBELLES_CANAL[e.canal_prefere] : '—'],
        ],
      },
      ...(e.accepte_profils ? [] : [{ titre: 'Refus des profils', lignes: [['Motif', absent(e.motif_refus)]] as [string, string][] }]),
      {
        titre: 'Missions',
        elements: siennes
          .slice(0, 6)
          .map((m) => `${m.metier} · ${m.localisation} — ${formatPeriode(m.date_debut, m.date_fin)} (${LIBELLES_STATUT_MISSION[m.statut]})`),
        vide: 'Aucune mission pour cette entreprise.',
      },
    ],
  }
}

const CHARGEURS: Record<TypeCarte, (id: number) => Promise<Apercu>> = { interimaire, candidat, entreprise }

// Une fiche déjà vue s'affiche aussitôt ; un échec n'est pas gardé (on réessaie au prochain survol).
const cache = new Map<string, { quand: number; apercu: Promise<Apercu> }>()
const VALIDITE_MS = 30_000

/** Charge le détail d'une fiche pour l'aperçu. Gardé 30 secondes pour éviter de recharger à chaque survol. */
export function chargerApercu(type: TypeCarte, id: number): Promise<Apercu> {
  const cle = `${type}:${id}`
  const connu = cache.get(cle)
  if (connu && Date.now() - connu.quand < VALIDITE_MS) return connu.apercu
  const apercu = CHARGEURS[type](id)
  cache.set(cle, { quand: Date.now(), apercu })
  apercu.catch(() => cache.delete(cle))
  return apercu
}

export function viderCacheApercu(): void {
  cache.clear()
}
