import type { Affectation } from '../../api/types'

/** Ce qui justifie la proposition et ce qui reste à régulariser, en texte court. */
export function Precisions({ a }: { a: Affectation }) {
  return (
    <>
      {a.motif && (
        <p className="small muted" style={{ margin: 0 }}>
          <b>Pourquoi cette proposition : </b>
          {a.motif}
        </p>
      )}
      {a.alertes.length > 0 && (
        <>
          <b className="small">À régulariser</b>
          <ul className="verifs">
            {a.alertes.map((texte) => (
              <li key={texte} className="ko">
                <span aria-hidden="true">⚠</span> {texte}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
