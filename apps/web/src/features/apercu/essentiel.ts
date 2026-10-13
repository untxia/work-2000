import type { Apercu, Pastille } from './chargeurs'

/** Ce qu'il y a de plus important à savoir sur une personne, en quelques lignes (carte flottante). */
export interface Essentiel {
  titre: string
  sousTitre?: string
  pastilles: Pastille[]
  /** Quelques couples « intitulé / valeur », les plus utiles d'abord. */
  lignes: [string, string][]
  /** Points d'attention (dossier incomplet, prochaine mission, indisponibilité). */
  attention: string[]
}

/** Intitulés retenus, dans l'ordre, pour chaque section de l'aperçu complet. */
const LIGNES_RETENUES: Record<string, string[]> = {
  Coordonnées: ['Téléphone', 'Ville', 'Canal habituel', 'Email', 'Email de contact'],
  Profil: ['Métier', 'Expérience', 'Disponibilité'],
}
const MAX_LIGNES = 5

/**
 * Condense l'aperçu complet : les lignes les plus utiles, la prochaine mission, les indisponibilités et ce qui
 * manque au dossier. Aucune donnée sensible (RIB, numéro de sécurité sociale) : la section « sensible » n'est
 * jamais reprise.
 */
export function essentiel(apercu: Apercu): Essentiel {
  const lignes: [string, string][] = []
  for (const section of apercu.sections) {
    const retenus = LIGNES_RETENUES[section.titre]
    if (!retenus || !section.lignes) continue
    for (const intitule of retenus) {
      const ligne = section.lignes.find(([nom, valeur]) => nom === intitule && valeur !== '—')
      if (ligne && lignes.length < MAX_LIGNES) lignes.push(ligne)
    }
  }

  const attention: string[] = []
  const dossier = apercu.sections.find((s) => s.titre === 'Dossier')
  if (dossier?.elements?.length) attention.push(...dossier.elements.slice(0, 2))
  const missions = apercu.sections.find((s) => s.titre === 'Missions à venir')
  if (missions?.elements?.length) attention.push(`Prochaine mission : ${missions.elements[0]}`)
  const indispo = apercu.sections.find((s) => s.titre === 'Indisponibilités')
  if (indispo?.elements?.length) attention.push(`Indisponible : ${indispo.elements[0]}`)
  const competences = apercu.sections.find((s) => s.titre === 'Compétences')
  if (competences?.elements?.length) {
    const reste = competences.elements.length - 4
    attention.push(`Compétences : ${competences.elements.slice(0, 4).join(', ')}${reste > 0 ? ` (+${reste})` : ''}`)
  }

  return { titre: apercu.titre, sousTitre: apercu.sousTitre, pastilles: apercu.pastilles, lignes, attention }
}
