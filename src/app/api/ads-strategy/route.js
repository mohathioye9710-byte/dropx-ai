import { guard } from '@/lib/access';
import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { textModel } from '@/lib/ai';

export async function POST(req) {
  const access = await guard(req, 'ai');
  if (access.error) return access.error;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { productName, positioning, trafficSource } = await req.json();

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: 'Service de rédaction non configuré.' },
        { status: 500 },
      );
    }

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const prompt = `
      Respond in French for Senegal, without unverified promises. You are an expert digital marketing consultant for dropshipping stores.
      I am building an ad strategy for my product.
      Product Name: "${productName}"
      Brand Positioning: "${positioning}"
      Primary Traffic Source: "${trafficSource}"

      Based on these choices, generate a targeted strategy in JSON format:
      1. "storeDesign": A 2-3 sentence recommendation on how the store should look (colors, layout, trust signals).
      2. "adCreative": A 3-4 sentence strategy for the ad creative (hook, visual style, pacing) specifically tailored to the traffic source and product.
      3. "copywriting": A short, punchy ad caption or text overlay idea.

      Return ONLY valid JSON matching this structure:
      {
        "storeDesign": "string",
        "adCreative": "string",
        "copywriting": "string"
      }
    `;

    const completion = await openai.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: textModel('ADS'),
      response_format: { type: 'json_object' },
    });

    const result = JSON.parse(completion.choices[0].message.content);

    // Save Activity to Database
    await prisma.activity.create({
      data: {
        userId: session.user.id,
        type: 'AD_STRATEGY',
        description: `Proposition publicitaire pour "${productName}"`,
        metadata: result,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('OpenAI/Prisma Error:', error);
    return NextResponse.json({ error: 'Stratégie indisponible' }, { status: 500 });
  }
}
