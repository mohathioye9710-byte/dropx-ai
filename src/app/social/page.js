'use client';
import { useState } from 'react';
import { request } from '@/lib/client';
export default function Social() {
  const [result, set] = useState(null),
    [busy, lock] = useState(false);
  async function submit(e) {
    e.preventDefault();
    lock(true);
    try {
      set(await request('/api/ads-strategy', Object.fromEntries(new FormData(e.currentTarget))));
    } catch (e) {
      set({ error: e.message });
    } finally {
      lock(false);
    }
  }
  return (
    <div className="dx narrow stack">
      <h1>Textes publicitaires</h1>
      <p>
        Prépare une publication à relire et à copier sur ton réseau. Aucun accès au compte social requis.
      </p>
      <form className="panel stack" onSubmit={submit}>
        <label>
          Produit
          <input name="productName" required />
        </label>
        <label>
          Public et argument principal
          <textarea name="positioning" required />
        </label>
        <label>
          Canal
          <select name="trafficSource">
            <option>TikTok</option>
            <option>Facebook</option>
            <option>Instagram</option>
            <option>WhatsApp</option>
          </select>
        </label>
        <button disabled={busy}>Préparer ma publication</button>
      </form>
      {result && (
        <section className="panel stack" role="status">
          <p>{result.error || result.adCreative}</p>
          {result.copywriting && (
            <textarea rows={6} aria-label="Texte proposé" readOnly value={result.copywriting} />
          )}
        </section>
      )}
    </div>
  );
}
