'use client';
import { useEffect, useState } from 'react';
import { formatFCFA } from '@/lib/senegalCod';
import { request } from '@/lib/client';
const fields = {
  ordered: 'Commandé hors refus et annulations',
  revenue: 'Encaissé',
  pending: 'À récupérer chez les livreurs',
  costs: 'Coûts',
  net: 'Résultat après coûts',
  count: 'Commandes',
  delivered: 'Livrées',
  returns: 'Refus et retours',
};
function show(k, v) {
  return ['count', 'delivered', 'returns'].includes(k) ? v : formatFCFA(v);
}
export default function Analytics() {
  const [days, set] = useState(30),
    [result, load] = useState(null);
  useEffect(() => {
    let active = true;
    request('/api/analytics?days=' + days)
      .then((d) => {
        if (active) load(d);
      })
      .catch(() => {
        if (active) load({ error: true });
      });
    return () => {
      active = false;
    };
  }, [days]);
  return (
    <div className="dx stack">
      <h1>Ventes et rentabilité</h1>
      <div className="row">
        {[7, 30, 90, 365].map((n) => (
          <button
            key={n}
            disabled={days === n}
            onClick={() => {
              load(null);
              set(n);
            }}
          >
            {n} jours
          </button>
        ))}
      </div>
      <p>
        Commandes DropX et ventes Shopify importées depuis Commandes, créées sur la période, heure de
        Dakar. Comparaison avec les {days} jours précédents.
      </p>
      {!result ? (
        <p>Chargement…</p>
      ) : result.error ? (
        <p>Statistiques indisponibles.</p>
      ) : (
        <>
          {result.now.estimates > 0 && (
            <p role="status">
              Résultat provisoire · Coûts à vérifier pour {result.now.estimates} commande(s).
            </p>
          )}
          <div className="grid">
            {Object.entries(fields).map(([k, title]) => (
              <section key={k} className="panel stack">
                <small>{title}</small>
                <h2>{show(k, result.now[k])}</h2>
                <p>Avant · {show(k, result.previous[k])}</p>
              </section>
            ))}
          </div>
          <p>
            {result.visitors
              ? result.visitors + ' visiteurs ayant accepté la mesure. Couverture partielle.'
              : 'Trafic indisponible.'}
          </p>
          <h2>Résultats par date de commande</h2>
          {result.series.map((d) => (
            <div key={d.day} className="panel row">
              <b>{d.day}</b>
              <span>{d.count} commande(s)</span>
              <span>Encaissé {formatFCFA(d.revenue)}</span>
              <span>Résultat {formatFCFA(d.net)}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
