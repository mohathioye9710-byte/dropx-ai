import { languages } from '@/context/LanguageContext';
import { guard } from '@/lib/access';
import { writingInput, directions, copySchema, readCopy } from '@/lib/productStory';
import OpenAI from 'openai';
import { textModel } from '@/lib/ai';
export async function POST(req) {
  const access = await guard(req, 'ai');
  if (access.error) return access.error;
  const input = writingInput((await req.json().catch(() => null)) || {});
  if (!input.title || !input.facts || !languages.includes(input.language))
    return Response.json(
      { error: 'Ajoute le nom et les caractéristiques vérifiées du produit.' },
      { status: 400 },
    );
  try {
    const api = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 1, timeout: 45000 });
    const response = await api.chat.completions.create({
      model: textModel('PRODUCT'),
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'product_copy', strict: true, schema: copySchema },
      },
      messages: [
        {
          role: 'system',
          content:
            directions +
            `
Propose deux versions à comparer. usage commence par une situation quotidienne, details par une caractéristique concrète. Les seuls faits autorisés viennent de title et facts.
Dans la langue demandée, pour chaque version donne title (nom court), hook (accroche de 120 caractères maximum), description (2 à 4 phrases courtes), benefits (0 à 4 bénéfices vérifiables), faq (0 à 3 questions avec réponses vérifiables). Texte brut.
En français uniquement pour le vendeur, rationale explique le lien entre les choix et le texte, missing liste les informations manquantes utiles à vérifier, ou [] si aucune.`,
        },
        { role: 'user', content: JSON.stringify(input) },
      ],
    });
    return Response.json(readCopy(JSON.parse(response.choices[0].message.content)));
  } catch {
    return Response.json(
      {
        error:
          'Propositions indisponibles. Tes informations sont conservées, tu peux rédiger la fiche toi-même.',
      },
      { status: 502 },
    );
  }
}
