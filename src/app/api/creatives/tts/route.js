import { guard } from '@/lib/access';
import { NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { generateVoice, resolveVoice } from '@/lib/voice.mjs';

// Voix de secours Microsoft (France) si ElevenLabs est indisponible
const EDGE_VOICE_MAP = {
  victoria: 'fr-FR-VivienneMultilingualNeural',
  audrey: 'fr-FR-DeniseNeural',
  leo: 'fr-FR-RemyMultilingualNeural',
  hugo: 'fr-FR-HenriNeural',
  nicolas: 'fr-FR-HenriNeural',
  theo: 'fr-FR-RemyMultilingualNeural',
};

export async function POST(req) {
  const access = await guard(req, 'ai');
  if (access.error) return access.error;

  try {
    const { text, language = 'fr', voice = 'victoria' } = await req.json();

    if (!text || typeof text !== 'string' || !['fr', 'wo'].includes(language)) {
      return NextResponse.json({ error: 'Texte manquant' }, { status: 400 });
    }

    const cleanText = text
      .replace(/[*#_~`]+/g, '')
      .trim()
      .slice(0, 3000);
    const voiceKey =
      resolveVoice(voice) && Object.keys(EDGE_VOICE_MAP).includes(voice) ? voice : 'victoria';

    // 1. ElevenLabs : voix françaises natives (France)
    if (process.env.ELEVENLABS_API_KEY) {
      try {
        const { audio } = await generateVoice({
          text: cleanText,
          voiceKey,
          language,
          apiKey: process.env.ELEVENLABS_API_KEY,
        });
        return new NextResponse(audio, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Content-Disposition': 'inline; filename="voiceover.mp3"',
            'X-Engine': 'ElevenLabs',
          },
        });
      } catch (err) {
        console.warn('Voix ElevenLabs indisponible.');
      }
    }

    if (language === 'wo')
      return Response.json(
        {
          error:
            'Voix wolof indisponible pour ce compte ou cette voix. Vérifie l’accès à Eleven v4 ou essaie une autre voix.',
        },
        { status: 503 },
      );
    // 2. Secours : voix neuronale Microsoft (France)
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(EDGE_VOICE_MAP[voiceKey], OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(cleanText);
      const chunks = [];
      const buffer = await new Promise((resolve, reject) => {
        audioStream.on('data', (c) => chunks.push(c));
        audioStream.on('end', () => resolve(Buffer.concat(chunks)));
        audioStream.on('error', reject);
      });
      if (buffer.length > 1000) {
        return new NextResponse(buffer, {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg', 'X-Engine': 'EdgeNeural' },
        });
      }
    } catch (err) {
      console.warn('Voix Microsoft indisponible :', err.message);
    }

    return NextResponse.json({ error: 'Échec de la génération vocale' }, { status: 500 });
  } catch (error) {
    console.error('TTS error:', error);
    return NextResponse.json({ error: 'Échec de la synthèse' }, { status: 500 });
  }
}
