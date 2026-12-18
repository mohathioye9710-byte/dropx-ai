import { prisma } from '@/lib/prisma';
async function permitted(id, userId) {
  return (
    typeof id === 'string' &&
    (!id.startsWith('custom-') ||
      !!(await prisma.mediaJob.findFirst({ where: { id, userId, status: 'music' } })))
  );
}
import { guard } from '@/lib/access';
import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import {
  MUSIC_TRACKS,
  CUSTOM_MUSIC_DIR,
  resolveMusicPath,
  isValidMusicId,
} from '@/lib/musicLibrary.mjs';

// GET : Liste les morceaux ou sert le fichier audio si ?id= est fourni
export async function GET(req) {
  const access = await guard(req, 'read');
  if (access.error) return access.error;

  const url = new URL(req.url);
  const id = url.searchParams.get('id');

  // 1. Streaming d'un morceau
  if (id) {
    if (!isValidMusicId(id) || !(await permitted(id, access.id))) {
      return new Response('Identifiant audio invalide', { status: 400 });
    }
    const filePath = resolveMusicPath(id);
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Morceau non disponible', { status: 404 });
    }
    const stat = fs.statSync(filePath);
    return new Response(Readable.toWeb(fs.createReadStream(filePath)), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(stat.size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  // 2. Catalogue des morceaux disponibles (Vrais tubes viraux)
  const tracks = [
    {
      id: 'none',
      name: 'Sans musique',
      emoji: '🔇',
      mood: 'Voix off seule',
      desc: 'Aucun fond sonore, voix ultra épurée',
      ready: true,
      audioUrl: null,
    },
    ...MUSIC_TRACKS.map((t) => {
      const p = resolveMusicPath(t.id);
      return {
        id: t.id,
        name: t.name,
        emoji: t.emoji,
        mood: t.mood,
        desc: t.desc,
        ready: Boolean(p && fs.existsSync(p)),
        startOffset: t.startOffset || 0,
        audioUrl: `/api/creatives/music?id=${t.id}`,
      };
    }),
  ];

  // Ajout des morceaux personnalisés importés ou recherchés par l'utilisateur
  if (fs.existsSync(CUSTOM_MUSIC_DIR)) {
    const customFiles = fs
      .readdirSync(CUSTOM_MUSIC_DIR)
      .filter((f) => /^custom-[a-z0-9_-]+\.mp3$/.test(f));
    for (const f of customFiles) {
      const cId = f.replace(/\.mp3$/, '');
      if (!(await permitted(cId, access.id))) continue;
      let name = 'Musique ajoutée';
      const meta = path.join(CUSTOM_MUSIC_DIR, `${cId}.json`);
      if (fs.existsSync(meta)) {
        try {
          name = JSON.parse(fs.readFileSync(meta, 'utf8')).name || name;
        } catch {}
      }
      tracks.push({
        id: cId,
        name,
        emoji: '🎵',
        mood: 'Ajoutée',
        desc: 'Musique personnalisée',
        ready: true,
        custom: true,
        audioUrl: `/api/creatives/music?id=${cId}`,
      });
    }
  }

  return NextResponse.json({ tracks });
}

// Import de MP3 privé.
export async function POST(req) {
  const access = await guard(req, 'music');
  if (access.error) return access.error;

  try {
    const contentType = req.headers.get('content-type') || '';

    if (!contentType.startsWith('multipart/form-data') || !req.headers.get('content-length'))
      return new Response(null, { status: 415 });
    // B. Upload de fichier direct
    const formData = await req.formData();
    const file = formData.get('file');
    const name = (formData.get('name') || file?.name || 'Musique perso').toString().slice(0, 60);

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Fichier audio manquant' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (
      file.type !== 'audio/mpeg' ||
      !(buffer.subarray(0, 3).toString() === 'ID3' || (buffer[0] === 255 && (buffer[1] & 224) === 224))
    )
      return Response.json({ error: 'MP3 requis.' }, { status: 400 });
    if (buffer.length > 15 * 1024 * 1024) {
      return NextResponse.json({ error: 'Le fichier dépasse la limite de 15 Mo' }, { status: 400 });
    }

    fs.mkdirSync(CUSTOM_MUSIC_DIR, { recursive: true });
    const id = `custom-${crypto.randomBytes(4).toString('hex')}`;
    const mp3Path = path.join(CUSTOM_MUSIC_DIR, `${id}.mp3`);
    await prisma.mediaJob.create({
      data: { id, userId: access.id, status: 'music', payload: { name } },
    });
    fs.writeFileSync(mp3Path, buffer);
    fs.writeFileSync(
      path.join(CUSTOM_MUSIC_DIR, `${id}.json`),
      JSON.stringify({ id, name, createdAt: new Date().toISOString() }),
    );

    return NextResponse.json({
      track: {
        id,
        name,
        emoji: '📁',
        mood: 'Fichier importé',
        desc: 'Fichier MP3 importé',
        ready: true,
        custom: true,
        audioUrl: `/api/creatives/music?id=${id}`,
      },
    });
  } catch (err) {
    console.error('Music route error:', err);
    return NextResponse.json({ error: 'Import indisponible' }, { status: 500 });
  }
}
