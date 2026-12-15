import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { modifierInterimaire, obtenirInterimaire, planningInterimaire, supprimerInterimaire } from '../../api/interimaires'
import { AffectationBadge } from '../../components/AffectationBadge'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, formatPeriode } from '../../lib/format'
import { LIBELLES_CANAL, LIBELLES_ORIGINE } from '../../lib/libelles'
import { CarteAcces } from '../espace/CarteAcces'
import { CarteCoffre } from './CarteCoffre'
import { DossierInterimaire } from './DossierInterimaire'
import { IndisponibilitesInterimaire } from './IndisponibilitesInterimaire'
import { InterimaireForm } from './InterimaireForm'

/** Fiche d'un intérimaire : identité, dossier et planning. */
export function InterimaireDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: i, error, loading, reload } = useAsync(() => obtenirInterimaire(id), [id])
  const planning = useAsync(() => planningInterimaire(id), [id])
  const [edition, setEdition] = useState(false)
  const [suppression, setSuppression] = useState(false)
  const [erreurAction, setErreurAction] = useState<Error>()

  if (error) return <ErrorBanner error={error} />
  if (loading && !i) return <p className="muted">Chargement…</p>
  if (!i) return null

  async function supprimer() {
    try {
      await supprimerInterimaire(id)
      navigate('/interimaires')
    } catch (e) {
      setSuppression(false)
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="fil">
        <Lien to="/interimaires">Intérimaires</Lien> › {i.prenom} {i.nom}
      </div>
      <div className="entete">
        <h1>
          {i.prenom} {i.nom}
        </h1>
        <div className="actions">
          <button type="button" className="btn secondaire" onClick={() => setEdition(true)}>
            Modifier
          </button>
          <button type="button" className="btn danger" onClick={() => setSuppression(true)}>
            Supprimer…
          </button>
        </div>
      </div>
      {erreurAction && <ErrorBanner error={erreurAction} />}

      <section className="card" aria-labelledby="titre-identite">
        <h2 id="titre-identite">Identité</h2>
        <p style={{ margin: 0 }}>
          {i.email}
          <br />
          {i.telephone ?? 'Téléphone non renseigné'}
          <br />
          {i.localisation ?? 'Ville non renseignée'}
        </p>
        <p className="small muted">
          Canal habituel : {i.canal_prefere ? LIBELLES_CANAL[i.canal_prefere] : 'aucun'} · Permis :{' '}
          {i.permis_conduire ?? 'aucun'} · Dernier contact : {formatDate(i.date_dernier_contact)}
        </p>
        <p className="small" style={{ marginBottom: 0 }}>
          <span className="mono">RIB {i.rib_masque ?? 'non renseigné'}</span> ·{' '}
          <span className="mono">Sécu {i.numero_secu_masque ?? 'non renseigné'}</span> ·{' '}
          {i.consentement_contact ? (
            <span className="badge ok">✔ Accepte d'être contacté</span>
          ) : (
            <span className="badge ko">✖ Consentement de contact absent</span>
          )}
        </p>
      </section>

      <CarteAcces type="interimaires" id={id} />

      <DossierInterimaire idInterimaire={id} onChange={reload} />

      <section className="card" aria-labelledby="titre-planning">
        <h2 id="titre-planning">Planning</h2>
        {planning.error && <ErrorBanner error={planning.error} />}
        {planning.data?.length === 0 && <p className="muted">Aucune mission proposée ou validée.</p>}
        {planning.data && planning.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Période</th>
                <th>Mission</th>
                <th>Entreprise</th>
                <th>Proposée par</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {planning.data.map((p) => (
                <tr key={p.id_affectation}>
                  <td>{formatPeriode(p.debut, p.fin)}</td>
                  <td>
                    <Lien to={`/missions/${p.id_mission}`}>{p.metier}</Lien> · {p.localisation}
                  </td>
                  <td>{p.entreprise}</td>
                  <td>{LIBELLES_ORIGINE[p.origine]}</td>
                  <td>
                    <AffectationBadge statut={p.statut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <IndisponibilitesInterimaire idInterimaire={id} />

      <CarteCoffre idInterimaire={id} />

      {edition && (
        <InterimaireForm
          initial={i}
          onAnnuler={() => setEdition(false)}
          onValider={async (saisie) => {
            await modifierInterimaire(id, saisie)
            setEdition(false)
            reload()
          }}
        />
      )}

      {suppression && (
        <ConfirmDialog
          titre="Supprimer l'intérimaire"
          message={`Dernier contact : ${formatDate(i.date_dernier_contact)}. Son identité, ses coordonnées, son RIB, son numéro de sécurité sociale et ses pièces seront effacés. Le planning passé est conservé, sans identité. Cette action est définitive.`}
          confirmation={`Je confirme la suppression définitive de ${i.prenom} ${i.nom}`}
          libelleConfirmer="Supprimer définitivement"
          onConfirmer={supprimer}
          onAnnuler={() => setSuppression(false)}
        />
      )}
    </>
  )
}
