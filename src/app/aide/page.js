import Link from 'next/link';
export const metadata = { title: 'Assistance et confidentialité · DropX' };
export default function Help() {
  const support = process.env.SUPPORT_EMAIL;
  return (
    <main className="dx narrow stack panel">
      <Link href="/">← DropX</Link>
      <h1>Assistance et confidentialité</h1>
      <p>
        Pour une commande, contacte la boutique sur sa fiche WhatsApp. Confirme avec elle les délais, les
        frais et les conditions de retour avant de commander.
      </p>
      <h2>Utilisation des données</h2>
      <p>
        DropX conserve ton profil, tes fiches, tes médias et les commandes pour gérer les ventes. Les
        coordonnées de livraison sont communiquées au vendeur et à Shopify. Le vendeur peut les
        transmettre au livreur. Le suivi facultatif utilise un identifiant aléatoire sur ton appareil.
      </p>
      <p>
        Les données produit, voix et visuels transmis aux fonctions IA peuvent être traités par OpenAI,
        ElevenLabs, Microsoft et Replicate. Évite les données clients dans tes instructions. Vérifie les
        textes, prix et droits sur tes contenus avant publication.
      </p>
      <p>
        Tu peux déconnecter Shopify ou fermer ton compte dans les paramètres. Les données déjà envoyées
        aux services externes restent gérées par ces services.
      </p>
      {support && <a href={'mailto:' + support}>Contacter le support · {support}</a>}
      <Link href="/tutoriels">Consulter les guides →</Link>
    </main>
  );
}
