'use client';
import { useState } from 'react';
import { scenario } from '@/lib/productStory';
import {
  formatFCFA as money,
  normalizePriceFCFA,
  SENEGAL_DELIVERY_ZONES as zones,
  METHODS,
} from '@/lib/senegalCod';
import styles from './ProductBuilder.module.css';
const costs = {
  supplierCost: 'Achat par pièce',
  transit: 'Transit par pièce',
  packaging: 'Emballage par colis',
  adCost: 'Publicité par commande',
  waveFee: 'Frais Wave',
  orangeFee: 'Frais Orange Money',
  returnCost: 'Coût du retour',
};

export default function ProductOffer({ p, change, field }) {
  const [method, pay] = useState('Espèces');
  const zoneId = p.zoneId || zones[0].id;
  const setZone = (zoneId) => change({ zoneId });
  const rows = scenario(p, zoneId, method);
  return (
    <>
      <div className="grid">
        {field('price', 'Prix unitaire en FCFA', 'number')}
        {field('stock', 'Stock disponible en pièces', 'number')}
      </div>
      <label>
        <input type="checkbox" checked={p.packs} onChange={(e) => change({ packs: e.target.checked })} />{' '}
        Proposer aussi les lots de 2 et 3 pièces
      </label>
      {p.packs && (
        <p>
          Remises de 15 % et 25 % avant arrondi à la centaine supérieure. Le stock est partagé entre les
          offres.
        </p>
      )}
      <details open={p.options.length > 0} className={styles.options}>
        <summary>Variantes · {p.options.length} option(s)</summary>
        <p>Vérifie les combinaisons proposées. Le stock et le prix sont communs aux modèles.</p>
        {p.options.map((o, i) => (
          <div key={i} className="stack">
            <label>
              Option {i + 1}
              <input
                value={o.name}
                onChange={(e) =>
                  change({
                    options: p.options.map((item, j) =>
                      j === i ? { ...item, name: e.target.value } : item,
                    ),
                  })
                }
              />
            </label>
            <label>
              Valeurs séparées par une virgule
              <input
                value={o.values.join(',')}
                onChange={(e) =>
                  change({
                    options: p.options.map((item, j) =>
                      j === i ? { ...item, values: e.target.value.split(',') } : item,
                    ),
                  })
                }
              />
            </label>
            <button onClick={() => change({ options: p.options.filter((_, j) => j !== i) })}>
              Retirer cette option
            </button>
          </div>
        ))}
        {p.options.length < 2 && (
          <button
            onClick={() =>
              change({
                options: [
                  ...p.options,
                  { name: p.options.length ? 'Taille' : 'Couleur', values: ['Standard'] },
                ],
              })
            }
          >
            + Option de produit
          </button>
        )}
      </details>
      <h3>Livraison</h3>
      <label>
        <input
          type="checkbox"
          checked={p.freeShipping}
          onChange={(e) => change({ freeShipping: e.target.checked })}
        />{' '}
        Livraison offerte au client
      </label>
      <details>
        <summary>Tarifs du livreur par zone</summary>
        {zones.map((z) => (
          <label key={z.id}>
            {z.label} · {z.delay}
            <input
              type="number"
              min={0}
              value={p.rates[z.id] ?? z.fee}
              onChange={(e) => change({ rates: { ...p.rates, [z.id]: Math.max(0, +e.target.value) } })}
            />
          </label>
        ))}
      </details>
      <h2>Simulateur de marge</h2>
      <p>
        Montants en FCFA à vérifier avec tes fournisseurs et livreurs.{' '}
        {p.sourcePrice && 'Prix importé à vérifier • ' + p.sourcePrice}
      </p>
      <details>
        <summary>Conversion et transit</summary>
        <select
          aria-label="Devise fournisseur"
          value={p.sourceCurrency}
          onChange={(e) => change({ sourceCurrency: e.target.value })}
        >
          <option>USD</option>
          <option>EUR</option>
        </select>
        {field('sourceAmount', 'Prix fournisseur en devise', 'number')}
        {field('rate', 'Taux du jour en FCFA pour une unité', 'number')}
        {field('weight', 'Poids en kg', 'number')}
        {field('perKg', 'Transit par kg en FCFA', 'number')}
        <button
          disabled={!p.rate}
          onClick={() =>
            change({
              supplierCost: normalizePriceFCFA(p.sourceAmount, p.sourceCurrency, p.rate),
              transit: Math.ceil(p.weight * p.perKg),
              conversionDate: new Date().toISOString().slice(0, 10),
            })
          }
        >
          Utiliser ces montants
        </button>
        <p>{p.conversionDate}</p>
      </details>
      <div className="grid">
        {Object.entries(costs).map(([k, l]) => field(k, l, 'number'))}
        {field('loss', 'Refus prévus (%)', 'number', 100)}
      </div>
      <label>
        Zone simulée
        <select value={zoneId} onChange={(e) => setZone(e.target.value)}>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        Règlement simulé
        <select value={method} onChange={(e) => pay(e.target.value)}>
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <div className={styles.note}>
        <b>Rentabilité estimée · {method}</b>
        {p.price > 0 && p.supplierCost > 0 ? (
          <>
            {rows.map((row) => (
              <section key={row.units} className={styles.margin}>
                <div className={styles.split}>
                  <b>
                    {row.title} · {money(row.price)}
                  </b>
                  <strong className={row.expected <= 0 ? 'loss' : ''}>
                    {money(row.expected)} / tentative
                  </strong>
                </div>
                <p>
                  Si livrée et payée, marge de {money(row.gain)}. Seuil hors refus {money(row.breakEven)}
                  .
                </p>
              </section>
            ))}
            <p>
              Stock à financer {money((p.supplierCost + p.transit) * p.stock)} · Budget pub maximal par
              vente unitaire hors refus {money(Math.max(0, p.adCost + rows[0].gain))}.
            </p>
            <p>
              En cas de refus, on suppose les articles récupérables. Livraison, retour, publicité et
              emballage restent à ta charge. Les coûts laissés à zéro sont exclus.
            </p>
            {rows.some((row) => row.expected <= 0) && (
              <strong className="loss">
                Une offre risque de te faire perdre de l’argent. Revois le prix ou désactive les lots.
              </strong>
            )}
          </>
        ) : (
          <p>
            Renseigne le prix et le coût d’achat pour estimer la marge. La demande du marché reste
            inconnue.
          </p>
        )}
      </div>
    </>
  );
}
