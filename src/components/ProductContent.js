'use client';
import Image from 'next/image';
import { useState } from 'react';
import { ArrowUp, Trash2, ImagePlus, Link2, Sparkles, Undo2 } from 'lucide-react';
import { languages } from '@/context/LanguageContext';
import { briefKey, photosOf, textOf, writingInput } from '@/lib/productStory';
import { request } from '@/lib/client';
import { https } from '@/lib/catalog';
import styles from './ProductBuilder.module.css';

export function ProductSource({ p, change, run, notify, manual }) {
  const [url, setUrl] = useState(p.url || '');
  const [input, type] = useState('');
  const [failed, mark] = useState([]);
  function add() {
    const raw = input.split(/\s+/).filter(Boolean);
    if (raw.some((v) => !https(v)))
      return notify('Chaque adresse de photo doit commencer par https:// et être valide.');
    const images = photosOf([...p.images, ...raw]);
    if (new Set([...p.images, ...raw].map(https)).size > 10) return notify('Garde jusqu’à 10 photos.');
    change({ images });
    type('');
  }
  function start(event) {
    event.preventDefault();
    if (!url.trim()) return;
    if (
      (p.sourceTitle || p.title || p.images.length) &&
      !confirm(
        'Remplacer le produit, ses textes, ses variantes et ses prix ? Les coordonnées de ta boutique seront conservées.',
      )
    )
      return;
    run('Import du produit…', async () => {
      const { product } = await request('/api/analyze', { url: url.trim() });
      change({
        sourceTitle: product.title,
        facts: product.description,
        source: product,
        ...product,
        audience: '',
        angle: '',
        objection: '',
        hook: '',
        benefits: [],
        faq: [],
        copySet: null,
        appliedKey: null,
        price: 0,
        stock: 0,
        supplierCost: 0,
        transit: 0,
        adCost: 0,
        packaging: 0,
        sourceAmount: 0,
        weight: 0,
        conversionDate: '',
        costsVerified: false,
      });
      setUrl(product.url);
      type('');
      mark([]);
      notify('Import terminé. Vérifie les photos et les caractéristiques avant de continuer.');
    });
  }
  return (
    <>
      <form className={styles.importBox} onSubmit={start}>
        <label>
          <Link2 size={15} /> Lien du fournisseur
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>
        <button className="primary" disabled={!url.trim()}>
          Importer le produit
        </button>
        <p>
          AliExpress, Alibaba, Amazon FR/US, CJdropshipping ou Shopify. Tu peux aussi saisir le produit
          directement.
        </p>
      </form>
      {p.sourceDate && (
        <aside className={styles.note}>
          <b>Relevé du {p.sourceDate}</b> · Prix affiché {p.sourcePrice || 'introuvable'}
          <p>
            Vérifie la devise, la variante et la quantité chez le fournisseur. Le prix de vente reste à
            ton choix.
          </p>
          {p.source && (
            <details>
              <summary>Relire la source</summary>
              <strong>{p.source.title}</strong>
              <p>{p.source.description || 'Description absente'}</p>
              <a target="_blank" rel="noreferrer" href={https(p.url)}>
                Ouvrir le produit ↗
              </a>
            </details>
          )}
        </aside>
      )}
      <label>
        Nom du produit
        <input
          autoFocus={manual}
          maxLength={160}
          placeholder="Ex. Mini-hachoir manuel"
          value={p.sourceTitle}
          onChange={(e) =>
            change({
              sourceTitle: e.target.value,
              ...(p.title === p.sourceTitle || !p.title ? { title: e.target.value } : {}),
            })
          }
        />
      </label>
      <label>
        Caractéristiques vérifiées
        <textarea
          maxLength={3500}
          rows={4}
          value={p.facts}
          onChange={(e) =>
            change({
              facts: e.target.value,
              ...(p.description === p.facts || !p.description ? { description: e.target.value } : {}),
            })
          }
          placeholder="Ex. Bol de 500 ml, trois lames, mécanisme à ficelle. Précise ce qui est inclus."
        />
      </label>
      <p>Ce texte guide l’IA. Tu pourras modifier séparément la description visible par les clients.</p>
      <div className={styles.split}>
        <h3>Photos du produit</h3>
        <small>{p.images.length} / 10</small>
      </div>
      {p.images.length > 0 && (
        <div className={styles.gallery}>
          {p.images.map((src, i) => (
            <div key={src}>
              {failed.includes(src) ? (
                <p>Photo illisible</p>
              ) : (
                <Image
                  src={src}
                  unoptimized
                  alt={'Produit ' + (i + 1)}
                  width={130}
                  height={110}
                  onError={() => mark((prev) => [...prev, src])}
                />
              )}
              <div>
                {i === 0 ? (
                  <small>Couverture</small>
                ) : (
                  <button
                    title="Mettre en couverture"
                    aria-label={'Photo ' + (i + 1) + ' en couverture'}
                    onClick={() => change({ images: [src, ...p.images.filter((v) => v !== src)] })}
                  >
                    <ArrowUp size={16} />
                  </button>
                )}
                <button
                  aria-label={'Retirer la photo ' + (i + 1)}
                  onClick={() => change({ images: p.images.filter((v) => v !== src) })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className={styles.importBox}>
        <label>
          Liens des photos HTTPS
          <textarea
            rows={2}
            value={input}
            onChange={(e) => type(e.target.value)}
            placeholder="Une adresse par ligne"
          />
        </label>
        <button disabled={!input.trim()} onClick={add}>
          <ImagePlus size={16} /> Ajouter
        </button>
      </div>
      <p>
        Choisis une couverture qui montre le produit vendu. Ajoute ensuite un détail ou une vue en
        situation dont tu as les droits.
      </p>
    </>
  );
}

export function ProductCopy({ p, change, run, notify }) {
  const key = briefKey(p);
  const current = p.copySet?.key === key ? p.copySet : null;
  const [prior, remember] = useState(null);
  async function generate() {
    run('Rédaction des deux versions…', async () => {
      const result = await request('/api/generate', writingInput(p));
      change({ copySet: { ...result, key } });
      notify('Deux propositions prêtes. Choisis celle à modifier ou garde ton texte.');
    });
  }
  function choose(v) {
    remember({ ...textOf(p), appliedKey: p.appliedKey });
    change({ ...textOf(v), appliedKey: key });
    notify('Proposition appliquée. Tu peux modifier chaque élément ci-dessous.');
  }
  return (
    <>
      <p>
        Les réponses sont facultatives. Si tu hésites, laisse les champs vides. L’IA partira de l’usage
        du produit.
      </p>
      <label>
        Qui pourrait l’utiliser ?
        <input
          value={p.audience}
          maxLength={180}
          placeholder="Ex. Personnes qui cuisinent en petite quantité"
          onChange={(e) => change({ audience: e.target.value })}
        />
      </label>
      <p>
        Ce choix guide la scène et le vocabulaire de l’accroche. Le studio le reprend pour les scripts.
      </p>
      <label>
        Que veux-tu montrer en premier ?
        <input
          value={p.angle}
          maxLength={240}
          placeholder="Ex. Hacher des oignons sans prise électrique"
          onChange={(e) => change({ angle: e.target.value })}
        />
      </label>
      <label>
        Quelle question ferait hésiter un client ?
        <input
          value={p.objection}
          maxLength={200}
          placeholder="Ex. Le bol passe-t-il au lave-vaisselle ?"
          onChange={(e) => change({ objection: e.target.value })}
        />
      </label>
      <div className={styles.note}>
        <b>Consignes privées</b>
        <p>
          {p.audience
            ? 'Accroche adaptée à « ' + p.audience + ' ».'
            : 'Accroche basée sur un usage concret.'}{' '}
          {p.angle
            ? 'Premier bénéfice souhaité • ' + p.angle + '.'
            : 'Les caractéristiques guident les bénéfices.'}{' '}
          {p.objection
            ? 'La FAQ traitera cette question si la réponse est connue.'
            : 'Seules les réponses vérifiables seront proposées.'}
        </p>
      </div>
      <label>
        Langue du texte proposé
        <select value={p.language} onChange={(e) => change({ language: e.target.value })}>
          {languages.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <button className="primary" onClick={generate} disabled={!p.sourceTitle.trim() || !p.facts.trim()}>
        <Sparkles size={17} />
        {current ? 'Revoir les deux propositions' : 'Proposer deux versions'} · 1 opération IA
      </button>
      {!p.facts.trim() && (
        <p>
          Ajoute des caractéristiques à l’étape Produit pour utiliser l’IA ou rédige directement
          ci-dessous.
        </p>
      )}
      {p.appliedKey && p.appliedKey !== key && (
        <p className="loss">
          Les consignes ont changé. Le texte déjà appliqué est conservé. Relis-le ou génère de nouvelles
          versions.
        </p>
      )}
      {current && (
        <>
          {current.missing.length > 0 && (
            <div className={styles.note}>
              <b>À vérifier auprès du fournisseur</b>
              {current.missing.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </div>
          )}
          <div className="grid">
            {current.versions.map((v, i) => (
              <section key={i} className={styles.choice}>
                <small>{i ? 'Les caractéristiques' : 'L’usage au quotidien'}</small>
                <h3>{v.title}</h3>
                <b>{v.hook}</b>
                <p>{v.description}</p>
                {v.benefits.map((x) => (
                  <p key={x}>✓ {x}</p>
                ))}
                {v.faq.length > 0 && (
                  <details>
                    <summary>Questions proposées</summary>
                    {v.faq.map((q, k) => (
                      <p key={k}>
                        {q.question} {q.answer}
                      </p>
                    ))}
                  </details>
                )}
                <p className={styles.reason}>{v.rationale}</p>
                <button onClick={() => choose(v)}>Utiliser cette version</button>
              </section>
            ))}
          </div>
        </>
      )}
      <div className={styles.split}>
        <h2>Texte de la fiche</h2>
        {prior && (
          <button
            onClick={() => {
              change(prior);
              remember(null);
            }}
          >
            <Undo2 size={16} /> Annuler le remplacement
          </button>
        )}
      </div>
      <label>
        Nom affiché
        <input value={p.title} maxLength={160} onChange={(e) => change({ title: e.target.value })} />
      </label>
      <label>
        Accroche
        <textarea
          value={p.hook}
          rows={2}
          maxLength={150}
          onChange={(e) => change({ hook: e.target.value })}
          placeholder="Une phrase pour montrer son utilité"
        />
      </label>
      <label>
        Description visible par le client
        <textarea
          rows={5}
          maxLength={4000}
          value={p.description}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>
      <h3>Points forts</h3>
      {p.benefits.map((v, i) => (
        <div key={i} className={styles.split}>
          <label>
            Bénéfice {i + 1}
            <input
              maxLength={180}
              value={v}
              onChange={(e) =>
                change({ benefits: p.benefits.map((x, j) => (i === j ? e.target.value : x)) })
              }
            />
          </label>
          <button
            aria-label={'Retirer le bénéfice ' + (i + 1)}
            onClick={() => change({ benefits: p.benefits.filter((_, j) => i !== j) })}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      {p.benefits.length < 4 && (
        <button onClick={() => change({ benefits: [...p.benefits, ''] })}>
          + Ajouter un point fort
        </button>
      )}
      <h3>Questions fréquentes</h3>
      {p.faq.map((q, i) => (
        <div key={i} className={styles.choice}>
          {['question', 'answer'].map((k) => (
            <label key={k}>
              {k === 'question' ? 'Question' : 'Réponse'}
              <textarea
                rows={2}
                maxLength={k === 'question' ? 200 : 500}
                value={q[k]}
                onChange={(e) =>
                  change({
                    faq: p.faq.map((item, j) => (j === i ? { ...item, [k]: e.target.value } : item)),
                  })
                }
              />
            </label>
          ))}
          <button onClick={() => change({ faq: p.faq.filter((_, j) => i !== j) })}>
            Retirer cette question
          </button>
        </div>
      ))}
      {p.faq.length < 8 && (
        <button onClick={() => change({ faq: [...p.faq, { question: '', answer: '' }] })}>
          + Ajouter une question
        </button>
      )}
    </>
  );
}
