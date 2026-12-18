import env from '@next/env';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { spawnSync } from 'node:child_process';
env.loadEnvConfig(process.cwd());
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString:
      process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.DROPX_DATABASE_URL,
  }),
});
import fs from 'node:fs';
import path from 'node:path';

import {
  generateVoice,
  replicateUpload,
  startAvatarPrediction,
  getPrediction,
  buildAss,
  buildSrt,
  burnSubtitles,
  mixMusic,
} from '../src/lib/videoPipeline.mjs';
import { resolveMusicPath, getMusicDefaultOffset } from '../src/lib/musicLibrary.mjs';

const RENDERS_DIR = path.join(process.cwd(), 'data', 'renders');
const FONTS_DIR = path.join(process.cwd(), 'assets', 'fonts');
const AVATARS_DIR = path.join(process.cwd(), 'public', 'avatars');

const AVATAR_FILES = {
  aminata: 'aminata_ems.jpg',
  moussa: 'moussa.jpg',
  aminata_kitchen: 'aminata_kitchen.jpg',
  moussa_living: 'moussa_living.jpg',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    step: job.step,
    progress: job.progress,
    videoUrl: job.videoUrl || null,
    voiceUrl: job.voiceUrl || null,
    duration: job.duration || null,
    error: job.error || null,
  };
}

async function runJob(job, params) {
  const replicateToken = process.env.REPLICATE_API_TOKEN;
  const elevenKey = process.env.ELEVENLABS_API_KEY;
  const workDir = path.join(RENDERS_DIR, `tmp-${job.id}`);

  try {
    fs.mkdirSync(workDir, { recursive: true });

    if (params.remix) {
      job.step = 'Mixage de la nouvelle version';
      const captions = path.join(RENDERS_DIR, params.remix + '.srt');
      if (fs.existsSync(captions)) fs.copyFileSync(captions, path.join(RENDERS_DIR, job.id + '.srt'));
      const original = path.join(RENDERS_DIR, params.remix + '-base.mp4');
      fs.copyFileSync(original, path.join(workDir, 'base.mp4'));
      fs.copyFileSync(original, path.join(RENDERS_DIR, job.id + '-base.mp4'));
      let output = original;
      if (params.musicId !== 'none') {
        fs.copyFileSync(resolveMusicPath(params.musicId), path.join(workDir, 'music.mp3'));
        output = await mixMusic({
          workDir,
          volume: params.musicVolume,
          startOffset: params.startOffset,
        });
      }
      fs.copyFileSync(output, path.join(RENDERS_DIR, job.id + '.mp4'));
      Object.assign(job, {
        status: 'done',
        step: 'Mixage terminé',
        progress: 100,
        videoUrl: '/api/creatives/render/' + job.id,
      });
      return;
    }
    // 1. Voix française native + horodatage mot par mot
    job.status = 'running';
    job.step = 'Génération de la voix et des sous-titres…';
    job.progress = 8;
    const { audio, alignment } = await generateVoice({
      text: params.text,
      voiceKey: params.voice,
      language: params.language,
      apiKey: elevenKey,
    });
    if (!alignment?.characters?.length || !alignment.character_end_times_seconds?.length)
      throw Error('Synchronisation indisponible');
    fs.writeFileSync(path.join(RENDERS_DIR, job.id + '.srt'), buildSrt(alignment));
    fs.writeFileSync(path.join(workDir, 'voice.mp3'), audio);
    fs.writeFileSync(path.join(RENDERS_DIR, `${job.id}.mp3`), audio);
    job.voiceUrl = `/api/creatives/render/${job.id}?type=voice`;
    const duration = alignment.character_end_times_seconds.at(-1) + 0.4;
    job.duration = Number(duration.toFixed(1));

    // 2. Avatar réaliste animé (Kling Avatar v2)
    job.step = 'Envoi de la photo et de la voix au moteur d’avatar…';
    job.progress = 15;
    const imageBuf = fs.readFileSync(path.join(AVATARS_DIR, AVATAR_FILES[params.avatarId]));
    const [imageUrl, audioUrl] = await Promise.all([
      replicateUpload({
        buffer: imageBuf,
        filename: 'avatar.jpg',
        contentType: 'image/jpeg',
        token: replicateToken,
      }),
      replicateUpload({
        buffer: audio,
        filename: 'voice.mp3',
        contentType: 'audio/mpeg',
        token: replicateToken,
      }),
    ]);

    const prompt =
      'A real person recording a casual selfie-style UGC video for TikTok, talking naturally and expressively to the camera, ' +
      'natural facial expressions, subtle blinking and head movements, genuine smile, lip movements perfectly matching the speech, ' +
      'holding the product naturally, stable framing, no camera cuts.';

    const prediction = await startAvatarPrediction({
      imageUrl,
      audioUrl,
      prompt,
      quality: params.quality,
      token: replicateToken,
    });

    job.step = 'Animation du visage et synchronisation labiale (1080p)…';
    const startedAt = Date.now();
    let current = prediction;
    while (current.status !== 'succeeded') {
      if (current.status === 'failed' || current.status === 'canceled') {
        throw new Error(`Avatar : ${current.error || current.status}`);
      }
      if (Date.now() - startedAt > 25 * 60 * 1000) throw new Error('Délai dépassé côté moteur d’avatar');
      await sleep(4000);
      current = await getPrediction({ id: prediction.id, token: replicateToken });
      // progression estimée (le moteur ne renvoie pas de pourcentage)
      const elapsed = (Date.now() - startedAt) / 1000;
      job.progress = Math.min(82, 20 + Math.round((elapsed / (duration * 7)) * 62));
    }

    // 3. Téléchargement de la vidéo brute
    job.step = 'Téléchargement de la vidéo…';
    job.progress = 84;
    const videoRes = await fetch(current.output);
    if (!videoRes.ok) throw new Error(`Téléchargement vidéo ${videoRes.status}`);
    fs.writeFileSync(path.join(workDir, 'avatar.mp4'), Buffer.from(await videoRes.arrayBuffer()));

    // 4. Sous-titres animés + bandeaux + mise au format 1080x1920
    job.step = 'Incrustation des sous-titres animés…';
    job.progress = 90;
    fs.writeFileSync(
      path.join(workDir, 'subs.ass'),
      buildAss({
        alignment,
        duration,
        badgeText: params.badgeText,
        ctaText: params.ctaText,
      }),
    );
    const fontsDir = path.join(workDir, 'fonts');
    fs.mkdirSync(fontsDir, { recursive: true });
    for (const f of ['Montserrat-Black.ttf', 'Montserrat-ExtraBold.ttf']) {
      fs.copyFileSync(path.join(FONTS_DIR, f), path.join(fontsDir, f));
    }
    const out = await burnSubtitles({ workDir });
    fs.copyFileSync(out, path.join(RENDERS_DIR, `${job.id}-base.mp4`));

    // 5. Mixage de la musique de fond avec ducking (baisse sous la voix off)
    const musicPath =
      params.musicId && params.musicId !== 'none' ? resolveMusicPath(params.musicId) : null;

    if (musicPath && fs.existsSync(musicPath)) {
      job.step = 'Mixage musique de fond & égalisation voix off…';
      job.progress = 95;
      fs.copyFileSync(out, path.join(workDir, 'base.mp4'));
      fs.copyFileSync(musicPath, path.join(workDir, 'music.mp3'));
      const offset =
        typeof params.startOffset === 'number'
          ? params.startOffset
          : getMusicDefaultOffset(params.musicId);

      const mixed = await mixMusic({
        workDir,
        volume: params.musicVolume ?? 0.45,
        startOffset: offset,
      });
      fs.copyFileSync(mixed, path.join(RENDERS_DIR, `${job.id}.mp4`));
    } else {
      fs.copyFileSync(out, path.join(RENDERS_DIR, `${job.id}.mp4`));
    }

    job.videoUrl = `/api/creatives/render/${job.id}`;
    job.progress = 100;
    job.step = 'Terminé';
    job.status = 'done';
  } catch (err) {
    console.error('Avatar job failed:', err);
    job.status = 'failed';
    job.error = 'Échec du rendu. Vérifie les services vidéo.';
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

if (
  !process.env.REPLICATE_API_TOKEN ||
  !process.env.ELEVENLABS_API_KEY ||
  spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-version'], { windowsHide: true }).status !== 0
)
  throw Error('Configure FFmpeg, ElevenLabs et Replicate.');
async function pulse() {
  const expires = new Date(Date.now() + 45000);
  await prisma.usageBucket.upsert({
    where: { id: 'video-service' },
    create: { id: 'video-service', expires },
    update: { expires },
  });
}
await pulse();
setInterval(() => pulse().catch(() => console.error('Service vidéo hors ligne')), 15000);
while (true) {
  await prisma.mediaJob.updateMany({
    where: { status: 'running', updatedAt: { lt: new Date(Date.now() - 2100000) } },
    data: {
      status: 'failed',
      result: { error: 'Rendu interrompu. Vérifie le prestataire avant de relancer.' },
    },
  });
  const row = await prisma.mediaJob.findFirst({
    where: { status: 'queued' },
    orderBy: { createdAt: 'asc' },
  });
  if (!row) {
    await sleep(3000);
    continue;
  }
  const taken = await prisma.mediaJob.updateMany({
    where: { id: row.id, status: 'queued' },
    data: { status: 'running' },
  });
  if (!taken.count) continue;
  const job = { id: row.id, status: 'running', progress: 1 };
  const save = () =>
    prisma.mediaJob.updateMany({
      where: { id: row.id, status: 'running' },
      data: { status: job.status, result: publicJob(job) },
    });
  const timer = setInterval(() => save().catch(() => {}), 5000);
  try {
    await runJob(job, row.payload);
  } finally {
    clearInterval(timer);
    await save();
  }
}
