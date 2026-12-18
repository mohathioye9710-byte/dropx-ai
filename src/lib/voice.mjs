// ---------------------------------------------------------------------------
// Voix françaises NATIVES (France) de la bibliothèque ElevenLabs.
// Utilisables directement par ID avec le modèle eleven_multilingual_v2.
// ---------------------------------------------------------------------------
export const FR_VOICES = {
  victoria: {
    id: 'O31r762Gb3WFygrEOGh0',
    label: 'Victoria',
    desc: 'Créatrice de contenu, jeune, naturelle (Paris)',
    gender: 'female',
  },
  audrey: {
    id: 'McVZB9hVxVSk3Equu8EH',
    label: 'Audrey',
    desc: 'Commerciale énergique, ton publicitaire',
    gender: 'female',
  },
  leo: {
    id: 'AfbuxQ9DVtS4azaxN1W7',
    label: 'Léo',
    desc: 'Rassurant et dynamique (Paris)',
    gender: 'male',
  },
  hugo: {
    id: 'DbbNuBL7lf62XwY7arQb',
    label: 'Hugo',
    desc: 'Jeune, sérieux et professionnel',
    gender: 'male',
  },
  nicolas: {
    id: 'AmMsHJaCw4BtwV3KoUXF',
    label: 'Nicolas',
    desc: 'Convaincant et lumineux',
    gender: 'male',
  },
  theo: { id: 'NyxenPOqNyllHIzSoPbJ', label: 'Théo', desc: 'Chaleureux et jeune', gender: 'male' },
};

export const DEFAULT_VOICE = 'victoria';

export function resolveVoice(key) {
  return Object.hasOwn(FR_VOICES, key) ? FR_VOICES[key] : FR_VOICES[DEFAULT_VOICE];
}

// ---------------------------------------------------------------------------
// 1. Voix off ElevenLabs + horodatage caractère par caractère
// ---------------------------------------------------------------------------
export function speechSettings(language) {
  if (language === 'wo') return { model_id: 'eleven_v4', language_code: 'wo' };
  return {
    model_id: 'eleven_multilingual_v2',
    voice_settings: {
      stability: 0.42,
      similarity_boost: 0.8,
      style: 0.4,
      use_speaker_boost: true,
      speed: 1.03,
    },
  };
}
export async function generateVoice({ text, voiceKey, apiKey, language = 'fr' }) {
  const voice = resolveVoice(voiceKey);
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice.id}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(60000),
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        ...speechSettings(language),
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const json = await res.json();
  return {
    audio: Buffer.from(json.audio_base64, 'base64'),
    alignment: json.alignment || json.normalized_alignment,
  };
}
