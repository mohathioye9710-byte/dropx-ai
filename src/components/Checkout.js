'use client';
import Image from 'next/image';
import { useEffect, useState, useRef } from 'react';
import {
  formatFCFA as money,
  phoneSN,
  bundles,
  combinations,
  quote,
  METHODS,
  SENEGAL_DELIVERY_ZONES as zones,
} from '@/lib/senegalCod';
import { request } from '@/lib/client';
export default function Checkout({ catalog: c, id }) {
  const [units, setUnits] = useState(1),
    [zoneId, setZone] = useState(zones[0].id),
    [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [receipt, setReceipt] = useState(null),
    [photo, setPhoto] = useState(0);
  const pending = useRef(null);
  const choices = combinations(c.options);
  const q = quote(c, units, zoneId, variant < choices.length ? variant : 0);
  useEffect(() => {
    if (!id) return;
    try {
      if (localStorage.getItem('dx-measure') === 'yes') {
        const visitor = localStorage.getItem('dx-visitor') || crypto.randomUUID();
        localStorage.setItem('dx-visitor', visitor);
        fetch('/api/track', {
          method: 'POST',
          body: JSON.stringify({ id, visitor }),
          headers: { 'Content-Type': 'application/json' },
        }).catch(() => {});
      }
    } catch {}
  }, [id]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const b = Object.fromEntries(new FormData(e.currentTarget));
    if (!phoneSN(b.customerPhone))
      return setError('Entre les 9 chiffres du numéro sénégalais, avec ou sans +221.');
    if (!b.customerName.trim() || !b.customerAddress.trim())
      return setError('Renseigne le nom et le quartier.');
    if (!id) return setReceipt({ id: 'TEST', totalPrice: q.totalPrice });
    setBusy(true);
    setError('');
    try {
      const payload = { ...b, listingId: id, zoneId, units, variant, expectedTotal: q.totalPrice };
      const bytes = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(payload)),
      );
      const key = 'order:' + id + ':' + Array.from(new Uint8Array(bytes)).join('-');
      let saved;
      try {
        saved = sessionStorage.getItem(key);
      } catch {}
      if (pending.current?.key !== key)
        pending.current = { key, requestId: saved || crypto.randomUUID() };
      const { requestId } = pending.current;
      try {
        sessionStorage.setItem(key, requestId);
      } catch {}
      const result = await request('/api/orders/cod', { ...payload, requestId });
      if (!result.success || !result.id) throw Error('Commande non confirmée.');
      setReceipt(result);
      try {
        sessionStorage.removeItem(key);
      } catch {}
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const contrast =
    c.color?.match(/^#[0-9a-f]{6}$/i) &&
    c.color
      .slice(1)
      .match(/../g)
      .reduce((sum, v, i) => {
        const t = parseInt(v, 16) / 255;
        return (
          sum + [0.2126, 0.7152, 0.0722][i] * (t <= 0.04045 ? t / 12.92 : ((t + 0.055) / 1.055) ** 2.4)
        );
      }, 0) > 0.179;
  return (
    <article
      className="dx product stack"
      style={{ '--accent': c.color || '#156248', '--label': contrast ? '#000' : '#fff' }}
    >
      <div className="row">
        {c.logo && (
          <Image unoptimized width={42} height={42} className="brand-img" alt="" src={c.logo} />
        )}
        <strong>{c.storeName || 'Boutique'}</strong>
        <small>{id ? 'Sénégal' : 'Aperçu • Test sans envoi'}</small>
      </div>
      {c.images?.length > 0 && (
        <Image
          unoptimized
          width={650}
          height={650}
          style={{ height: 'auto' }}
          className="heroPhoto"
          src={c.images[photo] || c.images[0]}
          alt={c.title}
        />
      )}
      {c.images?.length > 1 && (
        <div className="row">
          {c.images.map((img, i) => (
            <button key={i} type="button" aria-pressed={photo === i} onClick={() => setPhoto(i)}>
              <Image
                unoptimized
                width="52"
                height="52"
                loading="lazy"
                src={img}
                alt={'Photo ' + (i + 1)}
              />
            </button>
          ))}
        </div>
      )}
      <header className="productName">
        <h1>{c.title || 'Nom du produit'}</h1>
        {c.hook && <p>{c.hook}</p>}
        <h2>{c.price ? money(c.price) : 'Prix à définir'}</h2>
      </header>
      {c.benefits?.length > 0 && (
        <ul className="highlights">
          {c.benefits.map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ul>
      )}
      {c.description && <p style={{ whiteSpace: 'pre-line' }}>{c.description}</p>}
      {c.faq?.length > 0 && (
        <section className="questions">
          <h3>Questions fréquentes</h3>
          {c.faq.map((q, i) => (
            <details key={i}>
              <summary>{q.question}</summary>
              <p>{q.answer}</p>
            </details>
          ))}
        </section>
      )}
      {receipt ? (
        <section className="stack" role="status">
          <h2>{id ? 'Commande reçue' : 'Simulation réussie'}</h2>
          <p>
            {id ? 'Référence ' + receipt.id : 'Aucune commande créée.'} · {money(receipt.totalPrice)}
          </p>
          {id ? (
            <p>Le vendeur confirmera la livraison. Le règlement reste à effectuer.</p>
          ) : (
            <button onClick={() => setReceipt(null)}>Refaire le test</button>
          )}
        </section>
      ) : !id && (!c.price || !c.stock) ? (
        <p>Ajoute le prix et le stock à l’étape Offre pour tester le panier.</p>
      ) : c.stock < 1 ? (
        <strong>Stock épuisé</strong>
      ) : (
        <form onSubmit={submit} className="stack">
          {choices.length > 1 && (
            <label>
              Modèle
              <select value={variant} onChange={(e) => setVariant(+e.target.value)}>
                {choices.map((a, i) => (
                  <option key={i} value={i}>
                    {a.join(' / ')}
                  </option>
                ))}
              </select>
            </label>
          )}
          {c.packs !== false && (
            <label>
              Offre
              <select value={units} onChange={(e) => setUnits(+e.target.value)}>
                {bundles(c.price, c.packs).map((b) => (
                  <option key={b.units} value={b.units} disabled={b.units > c.stock}>
                    {b.title} · {money(b.price)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Nom complet
            <input name="customerName" autoComplete="name" maxLength={100} required />
          </label>
          <label>
            Téléphone ou WhatsApp
            <input
              name="customerPhone"
              autoComplete="tel"
              type="tel"
              placeholder="+221 77 123 45 67"
              maxLength={24}
              required
            />
          </label>
          <label>
            Zone de livraison
            <select value={zoneId} onChange={(e) => setZone(e.target.value)}>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Commune, quartier et repère
            <input name="customerAddress" autoComplete="street-address" maxLength={350} required />
          </label>
          <label>
            Règlement à la livraison
            <select name="paymentMethod">
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <p>
            Livraison sous {q.zone.delay} environ · {q.shipping ? money(q.shipping) : 'Offerte'}
            <br />
            Aucun paiement en ligne. Tes coordonnées sont transmises au vendeur pour la livraison.
          </p>
          <strong>Total à régler · {money(q.totalPrice)}</strong>
          <button className="purchase" disabled={busy || units > c.stock}>
            {busy ? 'Enregistrement…' : id ? 'Confirmer la commande' : 'Tester la commande'}
          </button>
          <strong role="alert">{error}</strong>
        </form>
      )}
      {id && c.merchantPhone && (
        <a
          className="action"
          href={
            'https://wa.me/' +
            c.merchantPhone.slice(1) +
            '?text=' +
            encodeURIComponent(
              'Bonjour, je souhaite des précisions sur ' + c.title + (receipt ? ' • ' + receipt.id : ''),
            )
          }
        >
          Poser une question sur WhatsApp
        </a>
      )}

      {id && (
        <label>
          <input
            type="checkbox"
            onChange={(e) => {
              try {
                localStorage.setItem('dx-measure', e.target.checked ? 'yes' : 'no');
              } catch {
                e.target.checked = false;
              }
            }}
            ref={(el) => {
              try {
                if (el) el.checked = localStorage.getItem('dx-measure') === 'yes';
              } catch {}
            }}
          />{' '}
          Accepter la mesure des prochaines visites sur cet appareil
        </label>
      )}
    </article>
  );
}
