'use client';
import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronRight,
  Save,
  Store,
  Image as Photo,
  Eye,
} from 'lucide-react';
import { ProductSource, ProductCopy } from './ProductContent';
import ProductOffer from './ProductOffer';
import Checkout from './Checkout';
import { request } from '@/lib/client';
import { catalogOf, https } from '@/lib/catalog';
import { readiness, photosOf, textOf, briefKey } from '@/lib/productStory';
import { formatFCFA as money } from '@/lib/senegalCod';
import styles from './ProductBuilder.module.css';
const fresh = {
  title: '',
  sourceTitle: '',
  facts: '',
  audience: '',
  angle: '',
  objection: '',
  hook: '',
  benefits: [],
  language: 'Français',
  packs: false,
  description: '',
  images: [],
  price: 0,
  stock: 0,
  storeName: '',
  logo: '',
  merchantPhone: '',
  freeShipping: false,
  options: [],
  rates: {},
  color: '#156248',
  supplierCost: 0,
  transit: 0,
  packaging: 0,
  adCost: 0,
  waveFee: 0,
  orangeFee: 0,
  faq: [],
  loss: 0,
  returnCost: 0,
  weight: 0,
  perKg: 0,
  sourceAmount: 0,
  rate: 0,
  sourceCurrency: 'USD',
};

const stages = ['Produit', 'Message', 'Offre', 'Boutique', 'Validation'];
const headings = [
  'Quel produit veux-tu vendre ?',
  'Comment le présenter ?',
  'À quel prix vendre ?',
  'Personnalise ta boutique',
  'Vérifie avant de publier',
];
function restore(data) {
  const item = { ...fresh, ...data };
  return {
    ...item,
    packs: data.packs ?? !!data.title,
    sourceTitle: data.sourceTitle ?? data.title ?? '',
    facts: data.facts ?? data.description ?? '',
    images: photosOf(data.images),
    options: Array.isArray(data.options)
      ? data.options.filter((o) => typeof o?.name === 'string' && Array.isArray(o.values)).slice(0, 2)
      : [],
    faq: Array.isArray(data.faq) ? data.faq : [],
    benefits: Array.isArray(data.benefits) ? data.benefits : [],
  };
}
export default function ProductBuilder({ draftId = '', manual = false, editor = false }) {
  const userId = useSession().data?.user?.id;
  const [id, setId] = useState(''),
    [p, set] = useState(null),
    [step, go] = useState(0),
    [shop, connect] = useState(null),
    [busy, lock] = useState(''),
    [message, notify] = useState(''),
    [url, live] = useState(''),
    [error, fail] = useState(''),
    [review, agree] = useState(false),
    [dirty, mark] = useState(false);
  const start = useRef(null);
  const cacheKey = 'dx:' + userId + ':' + (id || draftId || 'new');
  function refresh() {
    return request('/api/integrations')
      .then(connect)
      .catch(() => connect({ error: true }));
  }
  useEffect(() => {
    if (!userId) return;
    let active = true;
    async function init() {
      const r = draftId ? await request('/api/store/generate?id=' + encodeURIComponent(draftId)) : null;
      const a = r?.activity;
      if (draftId && !a) throw Error('Cette fiche est introuvable.');
      let cached;
      try {
        cached = JSON.parse(localStorage.getItem('dx:' + userId + ':' + (draftId || 'new')));
      } catch {}
      if (!active) return;
      const existing = a?.type === 'DRAFT' ? a.id : '';
      const data = cached || a?.metadata || {};
      const item = restore(data);
      const revision = r?.revision ?? null;
      const changed = r?.stock != null && revision !== data.revision;
      if (changed) item.stock = r.stock;
      item.revision = revision;
      setId(existing);
      set(item);
      mark(!!cached);
      go(stages[data.step] ? data.step : editor && existing ? 1 : 0);
      if (changed) notify('Stock actualisé depuis les commandes. Vérifie la quantité.');
      else if (cached)
        notify('Copie locale restaurée. Enregistre-la pour la retrouver sur tes autres appareils.');
    }
    init().catch((e) => {
      if (active) fail(e.message);
    });
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, [userId, draftId, editor]);
  if (!p)
    return (
      <div className="dx stack">
        <p role="status">{error || 'Ouverture de la fiche…'}</p>
        <Link href="/stores">Mes fiches</Link>
      </div>
    );
  function local(item) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(item));
    } catch {
      fail('Stockage local indisponible. Enregistre ton brouillon.');
    }
  }
  function change(values) {
    const next = { ...p, ...values, step };
    set(next);
    mark(true);
    live('');
    notify('');
    fail('');
    agree(false);
    local(next);
  }
  function move(next) {
    if (busy) return;
    if (next > 0 && !p.sourceTitle.trim() && !p.title.trim()) {
      fail('Ajoute le nom du produit pour continuer.');
      return;
    }
    if (dirty || !id) local({ ...p, step: next });
    go(next);
    notify('');
    fail('');
    start.current?.scrollIntoView({ block: 'start' });
  }
  async function run(label, action) {
    if (busy) return;
    notify('');
    fail('');
    lock(label);
    try {
      await action();
    } catch (e) {
      fail(e.message);
    } finally {
      lock('');
    }
  }
  async function save(mode) {
    if (!p.title.trim() && !p.sourceTitle.trim()) return fail('Renseigne le nom du produit.');
    if (mode === 'publish' && !confirm('Publier cette fiche et ses offres sur ' + shop.domain + ' ?'))
      return;
    await run(mode === 'publish' ? 'Publication en cours…' : 'Enregistrement…', async () => {
      const stored = { ...p, step, title: p.title.trim() || p.sourceTitle.trim() };
      const result = await request('/api/store/generate', { id, storeData: stored });
      setId(result.id);
      set(stored);
      mark(false);
      window.history.replaceState(null, '', location.pathname + '?id=' + result.id);
      try {
        localStorage.removeItem(cacheKey);
      } catch {}
      notify('Brouillon enregistré.');
      if (mode === 'ads') location.assign('/ads?id=' + result.id);
      if (mode === 'publish') {
        const out = await request('/api/shopify/push', { id: result.id });
        set({ ...stored, revision: out.revision });
        live(out.url);
        notify('Fiche publiée.');
        agree(false);
      }
    });
  }
  function field(k, title, type = 'text', max = 100000000) {
    const numeric = type === 'number';
    return (
      <label key={k}>
        {title}
        <input
          type={type}
          value={p[k] ?? ''}
          maxLength={type === 'url' ? 2048 : 100}
          min={numeric ? 0 : undefined}
          max={numeric ? max : undefined}
          step={['weight', 'sourceAmount', 'rate'].includes(k) ? 'any' : 1}
          onFocus={(e) => {
            if (numeric && e.target.value === '0') e.target.select();
          }}
          onChange={(e) =>
            change({ [k]: numeric ? Math.max(0, Math.min(+e.target.value, max)) : e.target.value })
          }
        />
      </label>
    );
  }
  const checks = readiness(p, shop?.connected);
  const missing = checks.filter((c) => !c.ok);
  let issue = '';
  if (!missing.length)
    try {
      catalogOf(p);
    } catch (e) {
      issue = e.message;
    }
  const preview = { ...p, ...textOf(p), logo: https(p.logo), images: photosOf(p.images) };
  const last = step === 4;
  return (
    <div className={'dx stack ' + styles.builder} ref={start}>
      <div className={styles.split}>
        <Link href="/stores">← Mes fiches</Link>
        <div className="row">
          <small>{dirty ? 'À enregistrer' : id ? 'Enregistré' : 'Nouvelle fiche'}</small>
          <button disabled={!!busy} onClick={() => save()}>
            <Save size={15} /> Enregistrer
          </button>
        </div>
      </div>
      <nav aria-label="Étapes de création" className={styles.steps}>
        {stages.map((label, i) => (
          <button
            key={label}
            aria-current={step === i ? 'step' : undefined}
            disabled={!!busy}
            onClick={() => move(i)}
          >
            <span>{i < step && !missing.some((c) => c.step === i) ? <Check size={16} /> : i + 1}</span>
            {label}
          </button>
        ))}
      </nav>
      <div className={styles.layout}>
        <section className="stack">
          <div id="creation" className={styles.intro}>
            <small>ÉTAPE {step + 1} SUR 5</small>
            <h1>{headings[step]}</h1>
          </div>
          <fieldset className={'stack panel ' + styles.form} disabled={!!busy}>
            {step === 0 && <ProductSource {...{ p, change, run, notify, manual }} />}
            {step === 1 && <ProductCopy {...{ p, change, run, notify }} />}
            {step === 2 && <ProductOffer {...{ p, change, field }} />}
            {step === 3 && (
              <>
                <h3>Identité de la fiche DropX</h3>
                {field('storeName', 'Nom de la boutique')}
                {field('merchantPhone', 'WhatsApp du vendeur (+221)', 'tel')}
                {field('logo', 'Adresse HTTPS du logo (facultatif)', 'url')}
                <div className={styles.split}>
                  <label>
                    Couleur du bouton
                    <input
                      type="color"
                      value={p.color}
                      onChange={(e) => change({ color: e.target.value })}
                    />
                  </label>
                  {['#156248', '#153759', '#933b19', '#801d47'].map((color) => (
                    <button
                      key={color}
                      style={{ backgroundColor: color }}
                      aria-label={'Couleur ' + color}
                      onClick={() => change({ color })}
                    >
                      {p.color === color ? <Check size={16} /> : null}
                    </button>
                  ))}
                </div>
                <h3>Publication Shopify</h3>
                <p>
                  DropX crée la fiche produit dans une boutique Shopify existante en FCFA. Le lien dans
                  la description ouvre la commande DropX. Le logo et la couleur personnalisent cette page
                  de commande.
                </p>
                <div className={styles.note}>
                  <b>
                    {shop?.connected
                      ? shop.domain
                      : shop?.error
                        ? 'Connexion à vérifier'
                        : 'Connecte une boutique pour publier'}
                  </b>
                  <div className="row">
                    <Link className="action" href="/settings#shopify" target="_blank" rel="noopener">
                      Paramètres Shopify ↗
                    </Link>
                    <button onClick={refresh}>Actualiser</button>
                  </div>
                </div>
                {shop?.connected && (
                  <Link href="/store-design" target="_blank" rel="noopener">
                    Personnaliser une copie du thème Shopify ↗
                  </Link>
                )}
              </>
            )}
            {last && (
              <>
                <h2>
                  {missing.length || issue
                    ? 'Il reste des points à vérifier'
                    : 'Ta fiche est prête à relire'}
                </h2>
                <div>
                  {checks.map((c) => (
                    <button className={styles.check} key={c.label} onClick={() => move(c.step)}>
                      <span>{c.ok ? <Check size={16} /> : c.step + 1}</span>
                      {c.label}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
                {issue && <button onClick={() => move(2)}>{issue} · Corriger</button>}
                {p.appliedKey && p.appliedKey !== briefKey(p) && (
                  <p className="loss">Les consignes ont changé depuis la rédaction. Relis le texte.</p>
                )}
                <p>
                  Essaie le panier dans l’aperçu. Aucune commande ne sera enregistrée. Seuls le texte
                  public, les photos et les offres seront transmis comme contenu produit à Shopify.
                </p>
                {url ? (
                  <a className="primary" href={url} target="_blank" rel="noopener">
                    Voir la fiche publiée ↗
                  </a>
                ) : (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={review}
                        onChange={(e) => agree(e.target.checked)}
                      />{' '}
                      J’ai vérifié le texte, les droits des photos, les variantes, les prix, la livraison
                      et le stock.
                    </label>
                    <button
                      className="primary"
                      disabled={!review || !!missing.length || !!issue}
                      onClick={() => save('publish')}
                    >
                      <Store size={16} /> Publier sur Shopify
                    </button>
                  </>
                )}
                <button onClick={() => save('ads')}>Enregistrer et préparer une publicité →</button>
              </>
            )}
          </fieldset>
          <div className={styles.split}>
            {step > 0 && (
              <button disabled={!!busy} onClick={() => move(step - 1)}>
                <ArrowLeft size={15} /> Retour
              </button>
            )}
            {!last && (
              <button disabled={!!busy} className="primary" onClick={() => move(step + 1)}>
                {
                  [
                    'Préparer le message',
                    'Fixer les prix',
                    'Configurer la boutique',
                    'Vérifier la fiche',
                  ][step]
                }{' '}
                <ArrowRight size={16} />
              </button>
            )}
            <a href="#rendu" className={styles.mobilePreview}>
              <Eye size={15} /> Aperçu
            </a>
          </div>
        </section>
        <aside className={styles.preview} id="rendu">
          <div className={styles.split}>
            <small>APERÇU CLIENT</small>
            <span>{p.price ? money(p.price) : 'Prix à définir'}</span>
          </div>
          {p.title || p.images.length ? (
            <Checkout key={[p.packs, p.stock, p.price, p.images[0], step].join(':')} catalog={preview} />
          ) : (
            <div className={styles.empty}>
              <Photo size={42} strokeWidth={1.2} />
              <h3>Ta fiche apparaîtra ici</h3>
              <p>Commence avec un lien ou un nom de produit. Le rendu évolue pendant la saisie.</p>
            </div>
          )}
          <a className={styles.mobilePreview} href="#creation">
            ↑ Revenir à l’étape {step + 1}
          </a>
        </aside>
      </div>
      {(busy || message || error) && (
        <div className={styles.notice} role={error ? 'alert' : 'status'}>
          {busy || error || message}
          {!busy && (
            <button
              onClick={() => {
                notify('');
                fail('');
              }}
              aria-label="Fermer le message"
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}
