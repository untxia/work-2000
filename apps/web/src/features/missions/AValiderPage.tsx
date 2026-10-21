import { useState } from 'react'
import { listerAffectations, validerAffectations } from '../../api/missions'
import type { Affectation } from '../../api/types'
import { BarreToutCocher } from '../../components/BarreToutCocher'
import { ChoixPresentation } from '../../components/ChoixPresentation'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Lien } from '../../components/Lien'
import { ReponseInterimaire } from '../../components/ReponseInterimaire'
import { Tableau } from '../../components/Tableau'
import { useAsync } from '../../hooks/useAsync'
import { usePresentation } from '../../hooks/usePresentation'
import { useSelection } from '../../hooks/useSelection'
import { formatPeriode, formatPeriodeCourte } from '../../lib/format'
import { LIBELLES_ORIGINE } from '../../lib/libelles'
import { attributsPersonne } from '../apercu/carte'
import { DetailProposition } from './DetailProposition'
import { Precisions } from './Precisions'
import { useActionsAffectation } from './useActionsAffectation'

/**
 * File des propositions à valider : l'agent IA ou un recruteur propose, un humain décide d'un clic.
 * En liste (par défaut, **une seule ligne par personne**) ou en cartes ; on peut tout cocher et tout valider d'un coup,
 * avec une seule confirmation. Ce qui manque au dossier et le motif de la proposition s'ouvrent dans une petite carte au
 * clic sur la personne (ils ne bloquent pas la validation).
 */
export function AValiderPage() {
  const { data: propositions, error, loading, reload } = useAsync(() => listerAffectations('propose'), [])
  const actions = useActionsAffectation(reload)
  const [presentation, setPresentation] = usePresentation('a-valider')
  const selection = useSelection()
  const [confirmation, setConfirmation] = useState(false)
  const [info, setInfo] = useState<string>()
  const [refusees, setRefusees] = useState<string[]>([])
  const [erreurLot, setErreurLot] = useState<Error>()
  const [detail, setDetail] = useState<Affectation>()

  const liste = propositions ?? []
  const cochees = liste.filter((a) => selection.ids.has(a.id_affectation))
  const toutCoche = liste.length > 0 && cochees.length === liste.length
  const pluriel = (n: number) => (n > 1 ? 's' : '')

  async function validerSelection() {
    setConfirmation(false)
    setErreurLot(undefined)
    setInfo(undefined)
    try {
      const resultat = await validerAffectations(cochees.map((a) => a.id_affectation))
      const nom = (id: number) => liste.find((a) => a.id_affectation === id)
      setInfo(`${resultat.validees.length} proposition${pluriel(resultat.validees.length)} validée${pluriel(resultat.validees.length)}.`)
      setRefusees(
        resultat.refusees.map((r) => `${nom(r.id_affectation)?.interimaire_nom ?? 'Proposition'} sur ${nom(r.id_affectation)?.mission_metier ?? '?'} : ${r.raison}`),
      )
      selection.vider()
      reload()
    } catch (e) {
      setErreurLot(e as Error)
    }
  }

  const caseA = (a: Affectation) => (
    <input
      type="checkbox"
      aria-label={`Sélectionner ${a.interimaire_nom} sur ${a.mission_metier}`}
      checked={selection.ids.has(a.id_affectation)}
      onChange={() => selection.basculer(a.id_affectation)}
    />
  )
  const boutons = (a: Affectation) => (
    <>
      <button type="button" className="btn petit" onClick={() => actions.valider(a)}>
        Valider
      </button>{' '}
      <button type="button" className="btn secondaire petit" onClick={() => actions.annuler(a)}>
        Refuser
      </button>
    </>
  )
  const personne = (a: Affectation) => (
    <Lien to={`/interimaires/${a.id_interimaire}`} {...attributsPersonne('interimaire', a.id_interimaire)}>
      {a.interimaire_nom}
    </Lien>
  )

  return (
    <>
      <div className="entete">
        <h1>À valider</h1>
        <div className="actions">
          <ChoixPresentation valeur={presentation} onChange={setPresentation} />
        </div>
      </div>
      <p className="muted">
        Propositions de planning en attente. Rien n'est réservé tant que vous n'avez pas validé.
      </p>

      {error && <ErrorBanner error={error} />}
      {actions.erreur && <ErrorBanner error={actions.erreur} />}
      {erreurLot && <ErrorBanner error={erreurLot} />}
      {actions.message && <div className="info">{actions.message}</div>}
      {info && <div className="info">{info}</div>}
      {refusees.length > 0 && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">⚠</span>
          <div>
            <div>
              {refusees.length} proposition{pluriel(refusees.length)} n'{refusees.length > 1 ? 'ont' : 'a'} pas pu être validée{pluriel(refusees.length)} :
            </div>
            <ul className="liste-simple">
              {refusees.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {loading && !propositions && <p className="muted">Chargement…</p>}
      {propositions?.length === 0 && <div className="card vide">Aucune proposition en attente.</div>}

      {presentation === 'liste' && <span className="pleine-largeur" hidden />}
      <BarreToutCocher
        total={liste.length}
        cochees={cochees.length}
        toutCoche={toutCoche}
        onToutCocher={() => selection.basculerTout(liste.map((a) => a.id_affectation))}
        onValider={() => setConfirmation(true)}
        libelle="plusieurs propositions"
      />

      {liste.length > 0 && presentation === 'liste' && (
        <Tableau presentation="liste" uneLigne>
          {/* repère : cet écran prend toute la largeur pour que la ligne tienne (styles/confort.css) */}
          <thead>
            <tr>
              <th className="col-selection">
                <span className="sr-only">Sélection</span>
              </th>
              <th>Intérimaire</th>
              <th>Mission</th>
              <th>Période</th>
              <th>Proposé par</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {liste.map((a) => (
              <tr key={a.id_affectation} className={selection.ids.has(a.id_affectation) ? 'cochee' : undefined}>
                <td className="col-selection">{caseA(a)}</td>
                <td className="tronque">
                  <button
                    type="button"
                    className="lien-bouton nom-detail"
                    aria-label={`Détail de la proposition pour ${a.interimaire_nom}`}
                    onClick={() => setDetail(a)}
                  >
                    {a.interimaire_nom}
                  </button>
                  {a.alertes.length > 0 && (
                    <button
                      type="button"
                      className="badge warn pastille-alerte"
                      title={`${a.alertes.length} point${pluriel(a.alertes.length)} à régulariser : cliquez pour voir`}
                      aria-label={`${a.alertes.length} point${pluriel(a.alertes.length)} à régulariser pour ${a.interimaire_nom}`}
                      onClick={() => setDetail(a)}
                    >
                      <span aria-hidden="true">⚠ </span>
                      {a.alertes.length}
                    </button>
                  )}{' '}
                  <ReponseInterimaire affectation={a} />
                </td>
                <td className="tronque">
                  <Lien to={`/missions/${a.id_mission}`}>{a.mission_metier}</Lien> · {a.entreprise_nom}
                </td>
                <td>{formatPeriodeCourte(a.debut, a.fin)}</td>
                <td>{LIBELLES_ORIGINE[a.origine]}</td>
                <td className="actions-ligne">{boutons(a)}</td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}

      {presentation === 'cartes' &&
        liste.map((a) => (
          <article key={a.id_affectation} className="candidat">
            <div className="candidat-entete">
              {caseA(a)}
              <div className="identite">
                <b>{personne(a)}</b>
                <span className="small muted">
                  <Lien to={`/missions/${a.id_mission}`}>{a.mission_metier}</Lien> · {a.entreprise_nom}
                  <br />
                  {formatPeriode(a.debut, a.fin)} · proposé par {LIBELLES_ORIGINE[a.origine]}
                </span>
                <ReponseInterimaire affectation={a} />
              </div>
              {boutons(a)}
            </div>
            {(a.motif || a.alertes.length > 0) && (
              <div className="candidat-detail">
                <Precisions a={a} />
              </div>
            )}
          </article>
        ))}

      {detail && (
        <DetailProposition
          proposition={detail}
          onFermer={() => setDetail(undefined)}
          onValider={() => {
            actions.valider(detail)
            setDetail(undefined)
          }}
          onRefuser={() => {
            actions.annuler(detail)
            setDetail(undefined)
          }}
        />
      )}

      {confirmation && (
        <ConfirmDialog
          titre="Valider les propositions cochées ?"
          message={`Vous confirmez ${cochees.length} proposition${pluriel(cochees.length)} : ${cochees.length > 1 ? 'ces intérimaires seront affectés' : 'cet intérimaire sera affecté'} à leur mission et les formalités (DPAE, contrats) se créeront. Celles qui ne peuvent pas être validées (poste déjà pourvu, créneau déjà pris…) seront laissées de côté, avec leur raison.`}
          libelleConfirmer={`Valider ${cochees.length} proposition${pluriel(cochees.length)}`}
          onConfirmer={validerSelection}
          onAnnuler={() => setConfirmation(false)}
        />
      )}
    </>
  )
}
