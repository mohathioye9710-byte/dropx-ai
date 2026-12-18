'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { request } from '@/lib/client';
export default function Stores() {
  const [data, set] = useState(null),
    [query, search] = useState('');
  const [busy, lock] = useState(false),
    [message, notify] = useState('');
  async function act(id, duplicate) {
    if (
      !duplicate &&
      !confirm(
        'Fermer cette fiche aux commandes DropX ? Le produit Shopify restera disponible sur Shopify.',
      )
    )
      return;
    lock(true);
    try {
      if (duplicate) {
        const { activity } = await request('/api/store/generate?id=' + encodeURIComponent(id));
        if (!activity?.metadata?.title) throw Error('Fiche introuvable.');
        const result = await request('/api/store/generate', {
          storeData: {
            ...activity.metadata,
            title: activity.metadata.title + ' (copie)',
            stock: 0,
            revision: null,
          },
        });
        location.assign('/preview?id=' + result.id);
      } else {
        await request('/api/stores', { id }, 'PATCH');
        set(await request('/api/stores'));
        notify('Fiche fermée aux commandes DropX. Vérifie aussi le produit dans Shopify.');
      }
    } catch (e) {
      notify(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    request('/api/stores')
      .then(set)
      .catch(() => set({ error: true }));
  }, []);
  return (
    <div className="dx stack">
      <h1>Mes boutiques</h1>
      <p role="status">{message}</p>
      <div className="row">
        <Link className="primary" href="/analyzer">
          Créer une fiche
        </Link>
        <Link className="action" href="/settings#shopify">
          {data?.domain || 'Connecter Shopify'}
        </Link>
      </div>
      <label>
        Rechercher une fiche
        <input type="search" value={query} onChange={(e) => search(e.target.value)} />
      </label>
      {!data
        ? 'Chargement…'
        : data.error
          ? 'Impossible de charger les fiches.'
          : !data.generatedStores.length
            ? 'Tes brouillons apparaîtront ici.'
            : data.generatedStores
                .filter((d) => d.name.toLowerCase().includes(query.toLowerCase()))
                .map((d) => (
                  <section key={d.id} className="panel stack">
                    <small>
                      {d.status} · {new Date(d.createdAt).toLocaleDateString('fr-FR')}
                    </small>
                    <h2>{d.name}</h2>
                    <div className="row">
                      <Link className="action" href={'/preview?id=' + d.id}>
                        Modifier
                      </Link>
                      <Link className="action" href={'/ads?id=' + d.id}>
                        Créer une vidéo
                      </Link>
                      <button disabled={busy} onClick={() => act(d.id, true)}>
                        Dupliquer
                      </button>
                      {d.domain && (
                        <button disabled={busy} onClick={() => act(d.id, false)}>
                          Suspendre les commandes DropX
                        </button>
                      )}
                      {d.domain && <Link href={'/boutique/' + d.id}>Voir la fiche publiée ↗</Link>}
                    </div>
                  </section>
                ))}
    </div>
  );
}
