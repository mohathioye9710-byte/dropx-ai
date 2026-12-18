'use client';
import { useCallback, useState, useEffect } from 'react';
import { STATES, COSTS, calculateOrderFinances, formatFCFA as money } from '@/lib/senegalCod';
import { request } from '@/lib/client';

function exportOrders(rows) {
  const clean = (value) =>
    '"' +
    String(value ?? '')
      .replace(/^([=+@\-\s])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  const csv = [
    [
      'Référence',
      'Client',
      'Téléphone',
      'Zone',
      'Adresse',
      'Produit',
      'Unités',
      'Montant FCFA',
      'Livreur',
    ],
    ...rows
      .filter((r) => ['CONFIRME', 'EN_LIVRAISON'].includes(r.status))
      .map((r) => [
        r.id,
        r.customerName,
        r.customerPhone,
        r.customerCity,
        r.customerAddress,
        r.productTitle,
        r.units,
        r.totalPrice,
        r.driver,
      ]),
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob(['\ufeff' + csv.map((r) => r.map(clean).join(';')).join('\r\n')], { type: 'text/csv' }),
  );
  a.download = 'livraisons.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
function Order({ order: r, reload }) {
  const [error, notify] = useState(''),
    [busy, set] = useState(false);
  const result = calculateOrderFinances(r);
  async function update(data) {
    set(true);
    notify('');
    try {
      await request('/api/orders/cod', { orderId: r.id, ...data }, 'PATCH');
      await reload();
    } catch (e) {
      notify(e.message);
    } finally {
      set(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(f);
    for (const k of Object.keys(COSTS)) body[k] = Number(body[k]);
    update({ ...body, paid: f.has('paid'), costsConfirmed: f.has('costsConfirmed') });
  }
  const text =
    'Bonjour ' +
    r.customerName +
    ', peux-tu confirmer la commande ' +
    r.productTitle +
    ' (' +
    r.bundleTitle +
    ') pour ' +
    money(r.totalPrice) +
    ' à ' +
    r.customerCity +
    ' ?';
  return (
    <article className="panel stack">
      <div className="row">
        <strong>
          {r.customerName} · {money(r.totalPrice)}
        </strong>
        <small>
          {STATES[r.status]} · {r.paid ? 'Encaissée' : r.received ? 'Partielle' : 'Non encaissée'}
        </small>
      </div>
      <p>
        {r.productTitle} · {r.bundleTitle} {r.choice}
        <br />
        {r.customerAddress} · {r.customerCity}
        <br />
        {r.paymentMethod} · {new Date(r.createdAt).toLocaleString('fr-FR', { timeZone: 'Africa/Dakar' })}{' '}
        · {r.id}
      </p>
      <div className="row">
        {r.customerPhone && (
          <>
            <a className="action" href={'tel:' + r.customerPhone}>
              {r.customerPhone}
            </a>
            <a
              className="action"
              target="_blank"
              rel="noreferrer"
              href={'https://wa.me/' + r.customerPhone.slice(1) + '?text=' + encodeURIComponent(text)}
            >
              Confirmer par WhatsApp
            </a>
          </>
        )}
        {r.syncState === 'SYNCED' ? (
          <small>Shopify synchronisé</small>
        ) : (
          <button disabled={busy} onClick={() => update({ reconcile: true })}>
            Vérifier la synchronisation Shopify
          </button>
        )}
      </div>
      <details>
        <summary>
          Livraison, règlement et coûts · Résultat {result.estimated ? 'estimé' : ''}{' '}
          {money(result.netProfit)}
        </summary>
        <form className="stack" onSubmit={submit}>
          <div className="grid">
            <label>
              État local
              <select name="status" defaultValue={r.status}>
                {Object.entries(STATES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Livreur
              <input name="driver" defaultValue={r.driver} />
            </label>
            <label>
              Motif ou note
              <input name="reason" defaultValue={r.reason} />
            </label>
            {Object.entries(COSTS).map(([k, v]) => (
              <label key={k}>
                {v} (FCFA)
                <input type="number" min={0} required name={k} defaultValue={r[k] ?? 0} />
              </label>
            ))}
          </div>
          {r.shopifyNumber ? (
            <p>
              Règlement net Shopify · {money(r.received)}. Actualise par import après tout remboursement.
            </p>
          ) : (
            <label>
              <input type="checkbox" name="paid" defaultChecked={r.paid} /> Livraison effectuée et
              montant reversé
            </label>
          )}
          <label>
            <input type="checkbox" name="costsConfirmed" defaultChecked={r.costsConfirmed} /> Coûts
            réellement engagés vérifiés, y compris en cas de refus
          </label>
          <p>
            Les statuts et frais sont suivis dans DropX. Un retour de stock ou un remboursement doit être
            vérifié séparément.
          </p>
          <button className="primary" disabled={busy}>
            Enregistrer
          </button>
        </form>
        {r.history?.map((e, i) => (
          <p key={i}>
            {new Date(e.time).toLocaleString('fr-FR')} · {STATES[e.status]} · {e.driver} {e.reason}{' '}
            {e.paid ? '· Encaissée' : ''}
          </p>
        ))}
      </details>
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export default function Orders() {
  const [status, setStatus] = useState(''),
    [q, search] = useState(''),
    [page, setPage] = useState(1),
    [data, show] = useState(null),
    [message, set] = useState('');
  const [cursor, next] = useState(null),
    [report, describe] = useState(''),
    [syncing, busy] = useState(false);
  const load = useCallback(
    async (signal) => {
      try {
        const res = await fetch('/api/orders/cod?' + new URLSearchParams({ status, q, page }), {
          signal,
        });
        if (!res.ok) throw Error('Chargement impossible.');
        const d = await res.json();
        if (signal?.aborted) return;
        show(d);
        set('Actualisé à ' + new Date().toLocaleTimeString('fr-FR'));
      } catch (e) {
        if (!signal?.aborted) set(e.message);
      }
    },
    [status, q, page],
  );
  async function sync(after) {
    busy(true);
    describe('Import en cours…');
    try {
      const d = await request('/api/orders/shopify', { after });
      next(d.after);
      describe(
        d.count +
          ' commande(s) actualisée(s) · ' +
          d.ignored +
          ' ignorée(s) sur cette page. ' +
          (d.after ? '' : 'Fin des commandes accessibles.'),
      );
      await load();
    } catch (e) {
      describe(e.message);
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    const ctrl = new AbortController(),
      timer = setTimeout(() => load(ctrl.signal), 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [load]);
  return (
    <div className="dx stack">
      <h1>Commandes</h1>
      <p>Suivi des règlements à la livraison · {message}</p>
      <details className="panel">
        <summary>Importer les commandes Shopify</summary>
        <p>
          Par groupes de 20, depuis les plus récentes. Les tests, commandes DropX, contacts WhatsApp
          identifiés, devises hors XOF et commandes de plus de 50 lignes sont ignorés. Vérifie les frais
          et livraisons localement.
        </p>
        <div className="row">
          <button disabled={syncing} onClick={() => sync(null)}>
            Importer les plus récentes
          </button>
          {cursor && (
            <button disabled={syncing} onClick={() => sync(cursor)}>
              Importer les suivantes
            </button>
          )}
        </div>
        <p role="status">{report}</p>
      </details>
      <div className="grid">
        <label>
          Rechercher
          <input
            type="search"
            placeholder="Client, téléphone, produit, livreur…"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          État
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous</option>
            {Object.entries(STATES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <button onClick={() => load()}>Actualiser</button>
        <button disabled={!data?.orders.length} onClick={() => exportOrders(data.orders)}>
          CSV livreur · confirmées et en livraison de cette page
        </button>
      </div>
      {data && (
        <>
          <p>
            {data.count} commande(s) · Page {page}
          </p>
          {data.orders.map((r) => (
            <Order order={r} key={r.id + '-' + r.history?.length} reload={load} />
          ))}
          <div className="row">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Précédent
            </button>
            <button disabled={page * 50 >= data.count} onClick={() => setPage(page + 1)}>
              Suivant
            </button>
          </div>
        </>
      )}
    </div>
  );
}
