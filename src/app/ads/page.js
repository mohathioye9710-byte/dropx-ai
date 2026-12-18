'use client';
import Image from 'next/image';

import { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  Volume2,
  Download,
  RotateCcw,
  Zap,
  Copy,
  Check,
  Sliders,
  Link2,
  Loader2,
  Video,
  Music,
  Upload,
  Maximize2,
  Film,
  X,
} from 'lucide-react';
import styles from './Ads.module.css';

const VOICES = [
  { id: 'victoria', name: 'Victoria', desc: 'Sérieuse & rassurante' },
  { id: 'leo', name: 'Léo', desc: 'Dynamique & vendeur' },
  { id: 'audrey', name: 'Audrey', desc: 'Chaleureuse & UGC' },
  { id: 'hugo', name: 'Hugo', desc: 'Posé & premium' },
  { id: 'nicolas', name: 'Nicolas', desc: 'Énergique & jeune' },
  { id: 'theo', name: 'Théo', desc: 'Narrateur pro' },
];

const AVATARS = [
  {
    id: 'aminata_kitchen',
    name: 'Aminata',
    role: 'Créatrice Bien-être & Maison (Sénégal)',
    image: '/avatars/aminata_kitchen.jpg',
    defaultVoice: 'audrey',
  },
  {
    id: 'moussa_living',
    name: 'Moussa',
    role: 'Entrepreneur & Tech (Dakar)',
    image: '/avatars/moussa_living.jpg',
    defaultVoice: 'nicolas',
  },
];

export default function CreativeStudioPage() {
  // Input states
  const [jobs, setJobs] = useState([]);
  const [scriptSource, setSource] = useState('');
  const [url, setUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [brief, setBrief] = useState({ audience: '', angle: '', objection: '' });
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  const [targetMarket, setTargetMarket] = useState('senegal');
  const [selectedVoice, setSelectedVoice] = useState('audrey');

  // Generator states
  const [generating, setGenerating] = useState(false);
  const source = JSON.stringify([productName, description, price, targetMarket, brief]);
  const [result, setResult] = useState([]);
  const [activeAngleIndex, setActiveAngleIndex] = useState(0);

  // Playback states
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  // Avatar Video states
  const [selectedAvatar, setSelectedAvatar] = useState(AVATARS[0]);
  const [avatarVideoUrl, setAvatarVideoUrl] = useState('');
  const [generatingAvatarVideo, setGeneratingAvatarVideo] = useState(false);
  const [avatarProgressText, setAvatarProgressText] = useState('');
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [avatarQuality, setAvatarQuality] = useState('std');
  const [displayMode, setDisplayMode] = useState('avatar');
  const [showVideoModal, setShowVideoModal] = useState(false);

  // Background Music states
  const [musicTracks, setMusicTracks] = useState([]);
  const [selectedMusic, setSelectedMusic] = useState('none');
  const [musicVolume, setMusicVolume] = useState(0.18);
  const [previewingMusicId, setPreviewingMusicId] = useState(null);
  const [remixingMusic, setRemixingMusic] = useState(false);
  const [musicSearchQuery, setMusicSearchQuery] = useState('');
  const [searchingMusic, setSearchingMusic] = useState(false);
  const [downloadingVideo, setDownloadingVideo] = useState(false);

  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const previewAudioRef = useRef(null);

  useEffect(() => {
    fetch('/api/creatives/music')
      .then((r) => r.json())
      .then((d) => {
        if (d?.tracks) setMusicTracks(d.tracks);
      })
      .catch((e) => console.error('Erreur chargement musiques:', e));

    const id = new URLSearchParams(location.search).get('id');
    if (id)
      fetch('/api/store/generate?id=' + encodeURIComponent(id))
        .then((r) => r.json())
        .then(({ activity }) => {
          const p = activity?.metadata;
          if (p) {
            setProductName(p.title || '');
            setDescription([p.hook, p.description, ...(p.benefits || [])].filter(Boolean).join(' • '));
            setBrief({ audience: p.audience || '', angle: p.angle || '', objection: p.objection || '' });
            setImage(p.images?.[0] || '');
            setPrice(p.price ? p.price + ' FCFA' : '');
            if (p.language === 'Wolof') setTargetMarket('wolof');
          }
        })
        .catch(() => alert('Fiche indisponible.'));
    fetch('/api/creatives/avatar-video')
      .then((r) => r.json())
      .then((d) => setJobs(d.jobs || []))
      .catch(() => {});
  }, []);

  const handleToggleMusicPreview = (track) => {
    if (!track.audioUrl) {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      setPreviewingMusicId(null);
      return;
    }
    if (previewingMusicId === track.id) {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      setPreviewingMusicId(null);
    } else {
      if (previewAudioRef.current) {
        previewAudioRef.current.src = track.audioUrl;
        previewAudioRef.current.currentTime = track.startOffset || 0;
        previewAudioRef.current.volume = musicVolume;
        previewAudioRef.current.play().catch(() => {});
      }
      setPreviewingMusicId(track.id);
    }
  };

  const handleUploadCustomMusic = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    form.append('name', file.name.replace(/\.[^/.]+$/, ''));
    try {
      const res = await fetch('/api/creatives/music', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (res.ok && data?.track) {
        setMusicTracks((prev) => [...prev, data.track]);
        setSelectedMusic(data.track.id);
      } else {
        alert('Erreur: ' + (data?.error || 'Échec upload'));
      }
    } catch (err) {
      alert('Erreur upload: ' + err.message);
    }
  };

  const handleDownloadVideo = async (e) => {
    if (e) e.preventDefault();
    if (!avatarVideoUrl) return;
    setDownloadingVideo(true);
    try {
      const cleanName = (productName || 'ads-video')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-');
      const filename = `dropx-${cleanName}.mp4`;

      const response = await fetch(avatarVideoUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.warn('Direct blob download fallback:', err);
      window.open(avatarVideoUrl, '_blank');
    } finally {
      setDownloadingVideo(false);
    }
  };

  const handleRemixMusic = async () => {
    if (!avatarVideoUrl) return;
    const m = /\/render\/([a-f0-9]+)/.exec(avatarVideoUrl);
    if (!m) return;
    const videoId = m[1];
    const track = musicTracks.find((t) => t.id === selectedMusic);
    setRemixingMusic(true);
    try {
      const res = await fetch('/api/creatives/remix-music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId,
          musicId: selectedMusic,
          musicVolume,
          startOffset: track?.startOffset || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.id) throw Error(data.error || 'Mixage indisponible.');
      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const response = await fetch('/api/creatives/avatar-video?id=' + data.id);
        const job = await response.json();
        if (!response.ok || job.status === 'failed') throw Error(job.error || 'Mixage interrompu.');
        if (job.status === 'done' && job.videoUrl) {
          setAvatarVideoUrl(job.videoUrl);
          return;
        }
      }
      alert('Mixage en cours. Retrouve la nouvelle version dans Mes rendus.');
    } catch (err) {
      alert('Erreur: ' + err.message);
    } finally {
      setRemixingMusic(false);
    }
  };

  const handleScrape = async () => {
    if (!url) return;
    setScraping(true);
    try {
      const res = await fetch('/api/creatives/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (res.ok) {
        setBrief({ audience: '', angle: '', objection: '' });
        setAudioUrl(null);
        setAvatarVideoUrl('');
        setProductName(data.title || '');
        setDescription(data.description || '');
        setImage(data.image || '');
        setPrice('');
      } else alert(data.error || 'Import impossible.');
    } catch (e) {
      alert('Import interrompu. Tu peux saisir les informations manuellement.');
    } finally {
      setScraping(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setAudioUrl(null);
    setIsPlaying(false);
    setCurrentSceneIndex(0);

    try {
      const res = await fetch('/api/creatives/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName,
          description,
          price,
          targetMarket,
          brief,
        }),
      });

      const data = await res.json();
      if (res.ok && data) {
        const list = data.variations || data.angles || (Array.isArray(data) ? data : [data]);
        setResult(list);
        setSource(source);
        setActiveAngleIndex(0);
      } else alert(data.error || 'Génération impossible.');
    } catch (e) {
      alert('Connexion interrompue pendant la génération.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePlayVoiceover = async () => {
    const currentAngle = result?.[activeAngleIndex];
    if (!currentAngle?.fullVoiceover) return;

    if (audioUrl) {
      if (audioRef.current) {
        if (isPlaying) {
          audioRef.current.pause();
          setIsPlaying(false);
        } else {
          audioRef.current.play();
          setIsPlaying(true);
        }
      }
      return;
    }

    setAudioLoading(true);
    try {
      const res = await fetch('/api/creatives/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: currentAngle.fullVoiceover,
          voice: selectedVoice,
          language: targetMarket === 'wolof' ? 'wo' : 'fr',
        }),
      });

      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        setAudioUrl(objectUrl);
        setIsPlaying(true);
      } else alert((await res.json()).error || 'Voix indisponible. Réessaie.');
    } catch (e) {
      alert('Impossible de charger la voix. Vérifie ta connexion.');
    } finally {
      setAudioLoading(false);
    }
  };

  const polling = useRef(null);
  useEffect(() => () => clearInterval(polling.current), []);
  const handleGenerateAvatarVideo = async () => {
    const currentAngle = result?.[activeAngleIndex];
    const speechText = currentAngle?.fullVoiceover;
    if (!speechText) return;

    setGeneratingAvatarVideo(true);
    setAvatarProgress(2);
    setAvatarProgressText('Démarrage de la synthèse vocale…');

    try {
      const res = await fetch('/api/creatives/avatar-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatarId: selectedAvatar.id,
          text: speechText,
          voice: selectedVoice,
          language: targetMarket === 'wolof' ? 'wo' : 'fr',
          quality: avatarQuality,
          price,
          musicId: selectedMusic,
          musicVolume,
          startOffset: musicTracks.find((t) => t.id === selectedMusic)?.startOffset || 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert('Erreur: ' + (data.error || 'Échec'));
        setGeneratingAvatarVideo(false);
        return;
      }

      const interval = (polling.current = setInterval(async () => {
        try {
          const checkRes = await fetch(`/api/creatives/avatar-video?id=${data.id}`);
          const job = await checkRes.json();

          if (!checkRes.ok) {
            clearInterval(interval);
            alert('Erreur: ' + (job.error || 'Job introuvable'));
            setGeneratingAvatarVideo(false);
            return;
          }

          setAvatarProgress(job.progress || 0);
          setAvatarProgressText(job.step || '');

          if (job.status === 'done' && job.videoUrl) {
            clearInterval(interval);
            setAvatarVideoUrl(job.videoUrl);
            setDisplayMode('avatar');
            setGeneratingAvatarVideo(false);
          } else if (job.status === 'failed') {
            clearInterval(interval);
            alert('Échec: ' + (job.error || 'Erreur de rendu vidéo'));
            setGeneratingAvatarVideo(false);
          }
        } catch {
          clearInterval(interval);
          setGeneratingAvatarVideo(false);
          alert('Connexion interrompue. Actualise Mes vidéos avant de relancer.');
        }
      }, 3000));
    } catch (err) {
      console.error(err);
      alert('Erreur: ' + err.message);
      setGeneratingAvatarVideo(false);
    }
  };

  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const currentScenes = result?.[activeAngleIndex]?.scenes || [];
    if (currentScenes.length === 0) return;

    timerRef.current = setInterval(() => {
      setCurrentSceneIndex((prev) => {
        if (prev >= currentScenes.length - 1) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 4500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, activeAngleIndex, result]);

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const currentAngle = source === scriptSource ? result?.[activeAngleIndex] : null;
  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    [audioUrl],
  );
  const currentScene = currentAngle?.scenes?.[currentSceneIndex] || null;

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.badge}>
            <Sparkles size={13} color="#ffffff" />
            <span>Studio Vidéo & Avatars IA</span>
          </div>
          <span style={{ fontSize: '13px', color: '#71717a', fontWeight: '500' }}>
            Format 9:16 • TikTok & Reels
          </span>
        </div>
        <h1 className={styles.title}>DropX Ads Studio</h1>
        <p className={styles.subtitle}>
          Prépare tes scripts en français ou en wolof. Pour la vidéo, choisis un avatar et une voix
          française ou teste le wolof. Utilise uniquement de la musique autorisée pour ta publicité.
        </p>
      </header>

      <details className={styles.galleryCard}>
        <summary>Mes rendus et démonstration</summary>
        <div className="dx stack">
          <p>Exemple de vidéo · Tapis de massage</p>
          <video
            controls
            preload="none"
            playsInline
            width="240"
            style={{ maxWidth: '100%' }}
            src="/renders/9b0e2a4598bd.mp4"
          />
          <button
            onClick={() =>
              fetch('/api/creatives/avatar-video')
                .then((r) => r.json())
                .then((d) => setJobs(d.jobs || []))
            }
          >
            Actualiser mes vidéos
          </button>
          {jobs.map((j) => (
            <button key={j.id} disabled={!j.videoUrl} onClick={() => setAvatarVideoUrl(j.videoUrl)}>
              {new Date(j.createdAt).toLocaleString('fr-FR')} · {j.error || j.step || j.status}
            </button>
          ))}
        </div>
      </details>
      {/* Main Studio Workspace (2 Columns) */}
      <div className={styles.studioWorkspace}>
        {/* ================= LEFT COLUMN: CONTROLS & CONFIG ================= */}
        <div className={styles.controlsColumn}>
          {/* STEP 1: Product & Details */}
          <div className={styles.stepCard}>
            <div className={styles.stepHeader}>
              <div className={styles.stepNumber}>01</div>
              <div className={styles.stepHeaderInfo}>
                <h2 className={styles.stepTitle}>Produit & Offre</h2>
                <p className={styles.stepDesc}>
                  Importez automatiquement vos détails ou complétez manuellement.
                </p>
              </div>
            </div>

            {/* URL Auto Scraper */}
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Lien du produit (Shopify, AliExpress, etc.)</label>
              <div className={styles.urlBar}>
                <input
                  type="text"
                  placeholder="https://fr.aliexpress.com/item/... ou lien Shopify"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className={styles.urlInput}
                />
                <button
                  type="button"
                  className={styles.scrapeBtn}
                  onClick={handleScrape}
                  disabled={scraping || !url}
                >
                  {scraping ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                  <span>{scraping ? 'Analyse...' : 'Analyser'}</span>
                </button>
              </div>
            </div>

            <details className="dx" open={!!(brief.audience || brief.angle || brief.objection)}>
              <summary>Consignes pour les scripts · facultatif</summary>
              <p>Reprises depuis ta fiche. Les changements ici concernent cette publicité.</p>
              {Object.entries({
                audience: 'Public visé',
                angle: 'Premier bénéfice à montrer',
                objection: 'Question à anticiper',
              }).map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    value={brief[k]}
                    maxLength={k === 'angle' ? 240 : 180}
                    onChange={(e) => setBrief({ ...brief, [k]: e.target.value })}
                  />
                </label>
              ))}
            </details>
            {/* Form Inputs Grid */}
            <div className={styles.formRow}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Nom de l&apos;article</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className={styles.textInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Prix de vente</label>
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={styles.textInput}
                  placeholder="Ex: 16.500 FCFA"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Marché cible</label>
                <select
                  value={targetMarket}
                  onChange={(e) => {
                    setTargetMarket(e.target.value);
                    setAudioUrl(null);
                    setIsPlaying(false);
                  }}
                  className={styles.selectInput}
                >
                  <option value="senegal">🇸🇳 Sénégal · français</option>
                  <option value="wolof">Sénégal · wolof (voix à tester)</option>
                  <option value="global">🌍 Global (Europe / International)</option>
                </select>
              </div>
            </div>

            <div className={styles.formRow} style={{ gridTemplateColumns: '2fr 1fr' }}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Bénéfices clés & Argumentaire</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={styles.textInput}
                  placeholder="Points forts pour inciter à l'achat immédiat..."
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Image produit</label>
                <input
                  type="text"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className={styles.textInput}
                  placeholder="https://..."
                />
              </div>
            </div>
          </div>

          {/* STEP 2: Avatar IA & Voix Off */}
          <div className={styles.stepCard}>
            <div className={styles.stepHeader}>
              <div className={styles.stepNumber}>02</div>
              <div className={styles.stepHeaderInfo}>
                <h2 className={styles.stepTitle}>Avatar IA & Voix Off</h2>
                <p className={styles.stepDesc}>
                  Sélectionnez l&apos;avatar qui portera le message en vidéo HD.
                </p>
              </div>
            </div>

            {/* Avatar Selector */}
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Créateur Avatar (Synchro labiale Full HD)</label>
              <div className={styles.avatarGrid}>
                {AVATARS.map((av) => (
                  <div
                    key={av.id}
                    className={`${styles.avatarCard} ${selectedAvatar.id === av.id ? styles.activeAvatar : ''}`}
                    onClick={() => {
                      setAudioUrl(null);
                      setSelectedAvatar(av);
                      if (av.defaultVoice) setSelectedVoice(av.defaultVoice);
                      setDisplayMode('avatar');
                    }}
                  >
                    <Image
                      unoptimized
                      width={240}
                      height={300}
                      src={av.image}
                      alt={av.name}
                      className={styles.avatarImage}
                    />
                    <span className={styles.avatarName}>{av.name}</span>
                    <span className={styles.avatarRole}>{av.role}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Voice Off Selector */}
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Voix Off Studio (ElevenLabs)</label>
              <div className={styles.voiceGrid}>
                {VOICES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`${styles.voiceBtn} ${selectedVoice === v.id ? styles.activeVoice : ''}`}
                    onClick={() => {
                      setSelectedVoice(v.id);
                      setAudioUrl(null);
                    }}
                  >
                    <span>{v.name}</span>
                    <span style={{ fontSize: '11px', color: '#71717a' }}>{v.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* STEP 3: Musique de Fond Tendance */}
          <div className={styles.stepCard}>
            <div className={styles.stepHeader}>
              <div className={styles.stepNumber}>03</div>
              <div className={styles.stepHeaderInfo}>
                <h2 className={styles.stepTitle}>Fond Musical Tendance</h2>
                <p className={styles.stepDesc}>
                  Utilise uniquement des pistes autorisées pour ta publicité.
                </p>
              </div>
            </div>

            <input
              aria-label="Filtrer les pistes"
              placeholder="Filtrer la bibliothèque"
              className={styles.musicSearchInput}
              value={musicSearchQuery}
              onChange={(e) => setMusicSearchQuery(e.target.value)}
            />
            {/* Music List */}
            <div className={styles.musicList}>
              {musicTracks
                .filter((t) => t.name.toLowerCase().includes(musicSearchQuery.toLowerCase()))
                .map((track) => {
                  const isSelected = selectedMusic === track.id;
                  const isPlayingSample = previewingMusicId === track.id;

                  return (
                    <div
                      key={track.id}
                      className={`${styles.musicItem} ${isSelected ? styles.activeMusic : ''}`}
                      onClick={() => setSelectedMusic(track.id)}
                    >
                      <div className={styles.musicInfo}>
                        <span className={styles.musicName}>
                          {track.emoji} {track.name}
                        </span>
                        <span className={styles.musicMeta}>
                          {track.mood}
                          {track.startOffset > 0 && (
                            <span className={styles.musicOffsetTag}>
                              • Refrain viral ({track.startOffset}s)
                            </span>
                          )}
                        </span>
                      </div>

                      {track.audioUrl && (
                        <button
                          type="button"
                          className={`${styles.musicPlayBtn} ${isPlayingSample ? styles.playing : ''}`}
                          title={isPlayingSample ? 'Pause' : "Écouter l'extrait"}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleMusicPreview(track);
                          }}
                        >
                          {isPlayingSample ? (
                            <Pause size={12} />
                          ) : (
                            <Play size={12} style={{ marginLeft: '1px' }} />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Volume Slider Controls */}
            <div className={styles.volumeControls}>
              <div className={styles.volumeLabel}>
                <Sliders size={14} color="#ffffff" />
                <span>Volume musique :</span>
              </div>

              <input
                type="range"
                min="0.10"
                max="1.50"
                step="0.05"
                value={musicVolume}
                disabled={selectedMusic === 'none'}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setMusicVolume(v);
                  if (previewAudioRef.current) previewAudioRef.current.volume = v;
                }}
                className={styles.volumeSlider}
              />

              <span className={styles.volumeValue}>{Math.round(musicVolume * 100)}%</span>

              <label className={styles.customUploadBtn} title="Importer votre propre fichier MP3">
                <Upload size={13} />
                <span>Son perso</span>
                <input type="file" accept="audio/mpeg" hidden onChange={handleUploadCustomMusic} />
              </label>
            </div>
          </div>

          <div className="dx stack">
            <button
              className="primary"
              onClick={handleGenerate}
              disabled={!productName.trim() || generating}
            >
              {generating ? 'Rédaction…' : 'Générer trois scripts'}
            </button>
            {currentAngle && (
              <label>
                Script à relire avant envoi
                <textarea
                  rows={6}
                  value={currentAngle.fullVoiceover}
                  onChange={(e) => {
                    setAudioUrl(null);
                    setResult(
                      result.map((v, i) =>
                        i === activeAngleIndex ? { ...v, fullVoiceover: e.target.value } : v,
                      ),
                    );
                  }}
                />
              </label>
            )}
            <p>
              {targetMarket === 'wolof'
                ? 'Wolof en essai. Écoute et fais vérifier la prononciation avant de lancer une vidéo. La voix dépend de l’accès à Eleven v4.'
                : 'Vérifie la prononciation avant le rendu.'}{' '}
              Un rendu consomme une demande vidéo. Les sous-titres sont synchronisés sur la voix.
            </p>
          </div>
          <button
            type="button"
            className={styles.generateMainBtn}
            onClick={() => {
              if (confirm('Utiliser une demande vidéo pour ce script ?')) handleGenerateAvatarVideo();
            }}
            disabled={
              generatingAvatarVideo ||
              !currentAngle?.fullVoiceover ||
              (targetMarket === 'wolof' && !audioUrl)
            }
          >
            {generatingAvatarVideo ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>
                  {avatarProgressText || 'Rendu en cours...'} ({Math.round(avatarProgress)}%)
                </span>
              </>
            ) : (
              <>
                <Sparkles size={20} />
                <span>Générer la Vidéo Publicitaire IA</span>
              </>
            )}
          </button>

          {/* Progress Bar when rendering */}
          {generatingAvatarVideo && (
            <div className={styles.progressBarBox}>
              <div className={styles.progressLabelRow}>
                <span>{avatarProgressText || 'Traitement studio...'}</span>
                <span>{Math.round(avatarProgress)}%</span>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${avatarProgress}%` }} />
              </div>
            </div>
          )}

          {/* STORYBOARD & 3 ANGLES SECTION */}
          {currentAngle && result.length > 0 && (
            <div className={styles.anglesSection}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#fff', margin: 0 }}>
                  Angles Publicitaires & Storyboard
                </h3>
                <button
                  type="button"
                  onClick={() => copyToClipboard(currentAngle?.fullVoiceover, 'script')}
                  className={styles.customUploadBtn}
                >
                  {copiedKey === 'script' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'script' ? 'Copié !' : 'Copier le script'}</span>
                </button>
              </div>

              {/* Angle Tabs */}
              <div className={styles.angleTabs}>
                {result.map((ang, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`${styles.angleTab} ${activeAngleIndex === idx ? styles.activeAngle : ''}`}
                    onClick={() => {
                      setAudioUrl(null);
                      setActiveAngleIndex(idx);
                      setCurrentSceneIndex(0);
                    }}
                  >
                    <span className={styles.angleTabTitle}>{ang.angleTitle || `Angle ${idx + 1}`}</span>
                    <span className={styles.angleTabHook}>{ang.hookLine}</span>
                  </button>
                ))}
              </div>

              {/* Scenes Cards */}
              <div className={styles.scenesList}>
                {currentAngle?.scenes?.map((scene, sIdx) => (
                  <div key={sIdx} className={styles.sceneCard}>
                    <div className={styles.sceneHeader}>
                      <span>Scène {sIdx + 1}</span>
                      <span>~4s</span>
                    </div>
                    <div className={styles.sceneCaption}>&ldquo;{scene.caption}&rdquo;</div>
                    <div className={styles.sceneVisual}>{scene.visualPrompt}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ================= RIGHT COLUMN: STICKY 9:16 PREVIEW PLAYER ================= */}
        <div className={styles.previewColumn}>
          <div className={styles.phoneFrameWrapper}>
            <div className={styles.previewHeader}>
              <div className={styles.previewTitle}>
                <Video size={16} />
                <span>Aperçu Vidéo 9:16</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  disabled={!avatarVideoUrl}
                  onClick={() => setShowVideoModal(true)}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: '#10b981',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '3px 8px',
                    borderRadius: '6px',
                  }}
                  title="Ouvrir en grand écran"
                >
                  <Maximize2 size={12} /> Agrandir
                </button>
                <span className={styles.previewBadge}>Full HD 1080p</span>
              </div>
            </div>

            {/* 9:16 Screen Canvas */}
            <div className={styles.phoneScreen}>
              {displayMode === 'avatar' && avatarVideoUrl ? (
                <video
                  ref={videoRef}
                  key={avatarVideoUrl}
                  src={avatarVideoUrl}
                  controls
                  preload="none"
                  loop
                  playsInline
                  onLoadedMetadata={(e) => {
                    e.currentTarget.volume = 0.55;
                  }}
                  className={styles.videoElement}
                />
              ) : (
                <div
                  className={styles.previewPlaceholder}
                  style={{
                    backgroundImage: `url(${image || selectedAvatar.image})`,
                  }}
                >
                  <div className={styles.previewPlaceholderOverlay} />

                  <div className={styles.previewTopPills}>
                    <span className={styles.previewPill}>🇸🇳 PAIEMENT À LA LIVRAISON</span>
                    <span className={styles.previewPill}>Livraison au Sénégal</span>
                  </div>

                  <div className={styles.previewCaptionBox}>
                    <div className={styles.previewCaptionText}>
                      {currentScene?.caption || currentAngle?.hookLine || productName}
                    </div>
                  </div>

                  <div className={styles.previewBottomCTA}>COMMANDER • {price}</div>
                </div>
              )}
            </div>

            {/* Actions below video */}
            <div className={styles.previewActions}>
              {avatarVideoUrl && (
                <button
                  type="button"
                  onClick={handleDownloadVideo}
                  disabled={downloadingVideo}
                  className={styles.btnDownload}
                >
                  {downloadingVideo ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )}
                  <span>{downloadingVideo ? 'Téléchargement MP4...' : 'Télécharger la Vidéo MP4'}</span>
                </button>
              )}

              {avatarVideoUrl && (
                <a
                  className={styles.btnRemix}
                  href={avatarVideoUrl.split('?')[0] + '?type=captions'}
                  download="dropx.srt"
                >
                  Sous-titres SRT
                </a>
              )}
              {avatarVideoUrl && (
                <button
                  type="button"
                  onClick={handleRemixMusic}
                  disabled={remixingMusic}
                  className={styles.btnRemix}
                >
                  {remixingMusic ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Mixage en cours…</span>
                    </>
                  ) : (
                    <>
                      <Music size={15} />
                      <span>Remixer le son ({Math.round(musicVolume * 100)}%)</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handlePlayVoiceover}
                disabled={audioLoading || !currentAngle}
                className={styles.btnRemix}
              >
                {audioLoading ? <Loader2 size={15} className="animate-spin" /> : <Volume2 size={15} />}
                <span>{audioUrl ? 'Réécouter la Voix Off seule' : 'Écouter la Voix Off seule'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden audio element for preview */}
      <audio ref={previewAudioRef} onEnded={() => setPreviewingMusicId(null)} />

      {audioUrl && (
        <audio ref={audioRef} src={audioUrl} controls autoPlay onEnded={() => setIsPlaying(false)} />
      )}

      {/* Full-Screen Cinema Modal */}
      {showVideoModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowVideoModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Film size={18} color="#10b981" />
                <span style={{ fontWeight: '800', fontSize: '14px', color: '#fff' }}>
                  Aperçu du rendu
                </span>
              </div>
              <button onClick={() => setShowVideoModal(false)} className={styles.modalCloseBtn}>
                <X size={16} />
              </button>
            </div>

            <div className={styles.modalVideoWrapper}>
              <video
                src={avatarVideoUrl}
                controls
                autoPlay
                playsInline
                loop
                onLoadedMetadata={(e) => {
                  e.currentTarget.volume = 0.55;
                }}
                className={styles.modalVideo}
              />
            </div>

            <div className={styles.modalFooter}>
              <a href={avatarVideoUrl} download="dropx-video.mp4" className={styles.modalDownloadBtn}>
                <Download size={16} /> Télécharger la vidéo MP4 (Full HD 1080p)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
