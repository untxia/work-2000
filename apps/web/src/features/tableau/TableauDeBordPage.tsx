import { useState } from 'react'
import { lireCalendrier } from '../../api/planning'
import { Avatar } from '../../components/Avatar'
import { EtatVide } from '../../components/EtatVide'
import { Lien } from '../../components/Lien'
import { Squelette } from '../../components/Squelette'
import { useAsync } from '../../hooks/useAsync'
import { useATraiter } from '../../hooks/useATraiter'
import { ajouterJours, horaireDuJour, versIsoLocal } from '../../lib/calendrier'
import { formatDateHeure } from '../../lib/format'
import { BLOCS, deplacer, enregistrerDisposition, lireDisposition, type IdBloc, type ReglageBloc } from './disposition'

type Donnees = ReturnType<typeof useATraiter>

/** Un nombre à traiter, avec le lien pour s'en occuper. */
function Compteurs({ donnees }: { donnees: Donnees }) {
  const lignes = [
    { n: donnees.propositions.length, libelle: 'proposition(s) à valider', vers: '/a-valider' },
    { n: donnees.messages.length, libelle: 'message(s) à valider', vers: '/messages' },
    { n: donnees.echeances.length, libelle: 'échéance(s) à faire', vers: '/echeances' },
    { n: donnees.relances.length, libelle: 'message(s) à relancer', vers: '/messages' },
    { n: donnees.demandes, libelle: 'demande(s) des intérimaires (acomptes, messages)', vers: '/demandes' },
    { n: donnees.heuresAValider, libelle: "relevé(s) d'heures à valider", vers: '/releves' },
    { n: donnees.nombreDeSignalements, libelle: 'signalement(s) des intérimaires', vers: '/signalements' },
    { n: donnees.veille.length, libelle: "point(s) important(s) repéré(s) par l'agent", vers: '/vigilance' },
  ]
  if (lignes.every((l) => l.n === 0)) return <p>✔ Rien à traiter : tout est à jour.</p>
  return (
    <ul className="compteurs-tableau">
      {lignes.map((l) => (
        <li key={l.libelle} className={l.n > 0 ? 'actif' : ''}>
          <Lien to={l.vers}>
            <b>{l.n}</b> {l.libelle}
          </Lien>
        </li>
      ))}
    </ul>
  )
}

/** Qui travaille aujourd'hui : les créneaux validés du jour, avec la mission et les horaires. */
function AuTravail() {
  const aujourdhui = new Date()
  const du = versIsoLocal(aujourdhui)
  const { data, loading } = useAsync(() => lireCalendrier(du, versIsoLocal(ajouterJours(aujourdhui, 1))), [du])
  if (loading && !data) return <Squelette lignes={3} />
  const creneaux = (data?.creneaux ?? []).filter((c) => c.statut === 'valide')
  if (creneaux.length === 0) return <p className="muted">Personne n'est en mission aujourd'hui.</p>
  return (
    <ul className="liste-tableau">
      {creneaux.map((c) => (
        <li key={c.id_affectation}>
          <Avatar nom={c.interimaire_nom} taille={28} cle={`interimaire:${c.id_interimaire}`} />
          <span>
            <b>{c.interimaire_nom}</b> · {c.metier} chez {c.entreprise}
            <span className="muted small"> · {horaireDuJour(c.debut, c.fin, aujourdhui)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Tableau de bord : les blocs utiles du jour, que chacun montre, cache et range comme il veut. */
export function TableauDeBordPage() {
  const donnees = useATraiter('tableau')
  const [disposition, setDisposition] = useState<ReglageBloc[]>(lireDisposition)
  const [reglage, setReglage] = useState(false)

  function appliquer(suivante: ReglageBloc[]) {
    setDisposition(suivante)
    enregistrerDisposition(suivante)
  }

  const titre = (id: IdBloc) => BLOCS.find((b) => b.id === id)!.titre

  function contenu(id: IdBloc) {
    switch (id) {
      case 'a-traiter':
        return <Compteurs donnees={donnees} />
      case 'aujourdhui':
        return <AuTravail />
      case 'retards':
        return donnees.retards.length === 0 ? (
          <p className="muted">Aucune heure ni signature en retard.</p>
        ) : (
          <>
            <ul className="liste-tableau">
              {donnees.retards.slice(0, 6).map((c) => (
                <li key={c.cle}>
                  <span>
                    <b>{c.titre}</b>
                    <span className="muted small"> · {c.libelle}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="small">
              <Lien to="/messages">Préparer les rappels depuis les messages</Lien>
            </p>
          </>
        )
      case 'relances':
        return donnees.relances.length === 0 ? (
          <p className="muted">Aucun message en attente de réponse.</p>
        ) : (
          <ul className="liste-tableau">
            {donnees.relances.slice(0, 6).map((m) => (
              <li key={m.id_message}>
                <span>
                  <b>{m.destinataire_nom}</b>
                  <span className="muted small"> · envoyé le {m.envoye_le ? formatDateHeure(m.envoye_le) : '—'}</span>
                </span>
              </li>
            ))}
          </ul>
        )
      case 'echeances':
        return donnees.echeances.length === 0 ? (
          <p className="muted">Aucune échéance en attente.</p>
        ) : (
          <ul className="liste-tableau">
            {donnees.echeances.slice(0, 6).map((o) => (
              <li key={o.id_obligation}>
                <span>
                  <b>{o.libelle}</b> · {o.interimaire_nom}
                  <span className="muted small"> · avant le {formatDateHeure(o.echeance)}</span>
                </span>
                {o.delai === 'en_retard' && <span className="badge ko">✖ En retard</span>}
              </li>
            ))}
          </ul>
        )
    }
  }

  const visibles = disposition.filter((b) => b.visible)

  return (
    <>
      <div className="entete">
        <h1>Tableau de bord</h1>
        <button type="button" className="btn secondaire" aria-pressed={reglage} onClick={() => setReglage((v) => !v)}>
          {reglage ? 'Terminer' : 'Personnaliser'}
        </button>
      </div>

      {reglage && (
        <ul className="reglage-blocs card" aria-label="Blocs du tableau de bord">
          {disposition.map((b, i) => (
            <li key={b.id}>
              <label>
                <input
                  type="checkbox"
                  checked={b.visible}
                  onChange={() => appliquer(disposition.map((x) => (x.id === b.id ? { ...x, visible: !x.visible } : x)))}
                />{' '}
                {titre(b.id)}
              </label>
              <span className="actions">
                <button
                  type="button"
                  className="btn secondaire petit"
                  disabled={i === 0}
                  aria-label={`Monter « ${titre(b.id)} »`}
                  onClick={() => appliquer(deplacer(disposition, b.id, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn secondaire petit"
                  disabled={i === disposition.length - 1}
                  aria-label={`Descendre « ${titre(b.id)} »`}
                  onClick={() => appliquer(deplacer(disposition, b.id, 1))}
                >
                  ↓
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {visibles.length === 0 ? (
        <EtatVide texte="Tous les blocs sont masqués." action={{ libelle: 'Choisir les blocs', onClick: () => setReglage(true) }} />
      ) : (
        <div className="tableau-blocs">
          {visibles.map((b) => (
            <section key={b.id} className="card bloc-tableau">
              <h2>{titre(b.id)}</h2>
              {contenu(b.id)}
            </section>
          ))}
        </div>
      )}
    </>
  )
}
