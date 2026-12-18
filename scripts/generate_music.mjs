// Génère la bibliothèque de musiques de fond (MusicGen sur Replicate), puis normalise le volume.
// Usage : node --env-file=.env.local scripts/generate_music.mjs [id1 id2 ...]
import fs from 'node:fs';
import path from 'node:path';
import { MUSIC_TRACKS, MUSIC_DIR } from '../src/lib/musicLibrary.mjs';
import { runFfmpeg } from '../src/lib/videoPipeline.mjs';

const token = process.env.REPLICATE_API_TOKEN;
if (!token) throw new Error('REPLICATE_API_TOKEN manquante');
const only = process.argv.slice(2);
fs.mkdirSync(MUSIC_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

async function generate(track) {
  const out = path.join(MUSIC_DIR, `${track.id}.mp3`);
  if (fs.existsSync(out) && !only.includes(track.id)) {
    console.log('skip', track.id);
    return;
  }
  console.log('→', track.id);
  let res;
  for (let attempt = 0; attempt < 6; attempt++) {
    res = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        version: '671ac645ce5e552cc63a54a2bbff63fcf798043055d2dac5fc9e36a837eedcfb',
        input: {
          prompt: track.prompt,
          duration: 30,
          model_version: 'stereo-large',
          output_format: 'mp3',
          normalization_strategy: 'loudness',
          temperature: 0.9
        }
      })
    });
    if (res.status !== 429) break;
    await sleep(12000);
  }
  let pred = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(pred));
  while (!['succeeded', 'failed', 'canceled'].includes(pred.status)) {
    await sleep(3000);
    pred = await (await fetch(pred.urls.get, { headers })).json();
  }
  if (pred.status !== 'succeeded') throw new Error(`${track.id}: ${pred.error}`);
  const raw = path.join(MUSIC_DIR, `${track.id}.raw.mp3`);
  fs.writeFileSync(raw, Buffer.from(await (await fetch(pred.output)).arrayBuffer()));
  // volume homogène entre toutes les pistes + fondu de boucle propre
  await runFfmpeg(
    ['-y', '-i', `${track.id}.raw.mp3`, '-af', 'loudnorm=I=-18:TP=-1.5:LRA=9', '-ar', '44100', '-b:a', '192k', `${track.id}.mp3`],
    MUSIC_DIR
  );
  fs.rmSync(raw);
  console.log('✓', track.id);
}

const toRun = only.length > 0
  ? MUSIC_TRACKS.filter((t) => only.includes(t.id))
  : MUSIC_TRACKS;

for (const t of toRun) {
  try {
    await generate(t);
  } catch (e) {
    console.error('✗', t.id, e.message);
  }
}
