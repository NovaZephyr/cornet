import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  AudioLines, Disc3, Heart, Library, ListMusic, Music2, Pause, Play,
  Plus, Search, SkipBack, SkipForward, Trash2, Volume2, Upload, ListPlus, X, GripVertical, Maximize2, Shuffle, Repeat, Repeat1,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localAudioStorage, musicStorage } from "@/lib/music/storage";
import { searchYouTubeMusic } from "@/lib/music/youtube-music";
import { loadYouTubeIframeApi, type YouTubePlayer } from "@/lib/music/youtube-iframe";
import type { MusicSection, MusicTrack } from "@/lib/music/types";
import { selectPlaylistTracks, useMusicLibraryStore } from "@/store/music-library";
import { fetchLyrics, type LyricsResult } from "@/lib/music/lyrics";
import { extractArtworkPalette } from "@/lib/music/artwork-palette";
import "./cornet-music-v2.css";

const fallbackThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
};

export function CornetMusic() {
  const [section, setSection] = useState<MusicSection>("home");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MusicTrack[]>([]);
  const favorites = useMusicLibraryStore((state) => state.favorites);
  const playlists = useMusicLibraryStore((state) => state.playlists);
  const history = useMusicLibraryStore((state) => state.history);
  const queue = useMusicLibraryStore((state) => state.queue);
  const catalog = useMusicLibraryStore((state) => state.catalog);
  const addToQueue = useMusicLibraryStore((state) => state.addToQueue);
  const removeFromQueue = useMusicLibraryStore((state) => state.removeFromQueue);
  const removeFromPlaylist = useMusicLibraryStore((state) => state.removeFromPlaylist);
  const reorderQueue = useMusicLibraryStore((state) => state.reorderQueue);
  const setQueue = useMusicLibraryStore((state) => state.setQueue);
  const rememberTracks = useMusicLibraryStore((state) => state.rememberTracks);
  const restoreLocalTracks = useMusicLibraryStore((state) => state.restoreLocalTracks);
  const removeTrackReferences = useMusicLibraryStore((state) => state.removeTrackReferences);
  const toggleFavoriteInStore = useMusicLibraryStore((state) => state.toggleFavorite);
  const addHistory = useMusicLibraryStore((state) => state.addHistory);
  const createPlaylistInStore = useMusicLibraryStore((state) => state.createPlaylist);
  const deletePlaylist = useMusicLibraryStore((state) => state.deletePlaylist);
  const addToPlaylist = useMusicLibraryStore((state) => state.addToPlaylist);
  const clearHistory = useMusicLibraryStore((state) => state.clearHistory);
  const clearLibrary = useMusicLibraryStore((state) => state.clearLibrary);
  const [localTracks, setLocalTracks] = useState<MusicTrack[]>([]);
  const [localLibraryLoading, setLocalLibraryLoading] = useState(true);
  const [importingAudio, setImportingAudio] = useState(false);
  const [current, setCurrent] = useState<MusicTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const searchRequestRef = useRef(0);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(75);
  const [expanded, setExpanded] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const [accentColor, setAccentColor] = useState("rgb(240, 68, 56)");
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [crossfadeSeconds, setCrossfadeSeconds] = useState(0);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeMountRef = useRef<HTMLDivElement | null>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const [youtubeReady, setYoutubeReady] = useState(false);
  const youtubeLoadedIdRef = useRef<string | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isYoutubeCurrent = Boolean(current && current.source !== "local");
  const artworkSrc = current ? (current.thumbnail || (current.source !== "local" ? fallbackThumb(current.videoId) : "")) : "";
  const activeLyricIndex = useMemo(() => lyrics?.synced ? lyrics.lines.reduce((active, line, index) => line.time !== null && line.time <= elapsed ? index : active, -1) : -1, [lyrics, elapsed]);
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const queueRef = useRef(queue);
  const currentRef = useRef(current);
  const playTrackRef = useRef<(track: MusicTrack, addHistory?: boolean) => void>(() => undefined);
  const advanceRef = useRef<() => void>(() => undefined);
  const crossfadeRef = useRef<() => void>(() => undefined);
  const crossfadeTimerRef = useRef<number | null>(null);
  const crossfadeAudioRef = useRef<HTMLAudioElement | null>(null);
  const crossfadeStartedRef = useRef<string | null>(null);
  queueRef.current = queue;
  currentRef.current = current;

  useEffect(() => {

    let cancelled = false;
    setLocalLibraryLoading(true);
    void localAudioStorage.list().then((records) => {
      if (cancelled) return;
      const restored = records.map(({ track, blob }) => {
        const audioUrl = URL.createObjectURL(blob);
        objectUrlsRef.current.set(track.videoId, audioUrl);
        return { ...track, audioUrl };
      });
      setLocalTracks(restored);
      restoreLocalTracks(restored);
    }).catch(() => {
      if (!cancelled) setError("No se pudo cargar tu biblioteca local. Comprueba el almacenamiento del navegador y vuelve a intentarlo.");
    }).finally(() => {
      if (!cancelled) setLocalLibraryLoading(false);
    });
    return () => { cancelled = true; };
  }, [restoreLocalTracks]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => { setElapsed(audio.currentTime || 0); crossfadeRef.current(); };
    const onMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      setPlaying(false);
      if (crossfadeStartedRef.current) return;
      advanceRef.current();
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause(); audioRef.current?.pause(); crossfadeAudioRef.current?.pause();
      if (crossfadeTimerRef.current !== null) window.clearInterval(crossfadeTimerRef.current);
      audio.removeAttribute("src"); audio.load();
      audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime); audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear(); audioRef.current = null;
    };
  }, []);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; if (crossfadeAudioRef.current) crossfadeAudioRef.current.volume = volume / 100; }, [volume]);

  useEffect(() => {
    if (!current) {
      setLyrics(null);
      setLyricsError("");
      setLyricsLoading(false);
      setAccentColor("rgb(240, 68, 56)");
      return;
    }
    const controller = new AbortController();
    setLyrics(null);
    setLyricsError("");
    setLyricsLoading(true);
    void fetchLyrics(current, controller.signal).then((result) => {
      if (!controller.signal.aborted) setLyrics(result);
    }).catch((cause) => {
      if (!controller.signal.aborted) setLyricsError(cause instanceof Error ? cause.message : "No se pudieron cargar las letras.");
    }).finally(() => {
      if (!controller.signal.aborted) setLyricsLoading(false);
    });
    return () => controller.abort();
  }, [current?.videoId, current?.title, current?.artist, current?.album, current?.duration]);

  useEffect(() => {
    if (!artworkSrc) {
      setAccentColor("rgb(240, 68, 56)");
      return;
    }
    let active = true;
    void extractArtworkPalette(artworkSrc).then((color) => {
      if (active && color) setAccentColor(color);
    });
    return () => { active = false; };
  }, [artworkSrc]);

  // Keep one visible IFrame instance for the current YouTube session.
  // Switching tracks uses loadVideoById so the API does not replace a detached React node.
  useEffect(() => {
    if (!isYoutubeCurrent || !youtubeMountRef.current) return;
    let cancelled = false;
    let player: YouTubePlayer | null = null;
    setYoutubeReady(false);
    void loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !youtubeMountRef.current) return;
      const initialTrack = currentRef.current;
      if (!initialTrack || initialTrack.source === "local") return;
      player = new YT.Player(youtubeMountRef.current, {
        width: "100%",
        height: "200",
        videoId: initialTrack.videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          playsinline: 1,
          rel: 0,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (cancelled) return;
            youtubePlayerRef.current = target;
            youtubeLoadedIdRef.current = currentRef.current?.videoId ?? null;
            target.setVolume(volumeRef.current);
            const latestTrack = currentRef.current;
            if (latestTrack && latestTrack.source !== "local" && latestTrack.videoId !== initialTrack.videoId) {
              youtubeLoadedIdRef.current = latestTrack.videoId;
              target.loadVideoById(latestTrack.videoId);
            } else {
              target.playVideo();
            }
            setYoutubeReady(true);
          },
          onStateChange: ({ data, target }) => {
            if (cancelled) return;
            setPlaying(data === 1);
            const activeTrack = currentRef.current;
            if (data === 1 && activeTrack && activeTrack.source !== "local") {
              setDuration(target.getDuration() || 0);
              addHistory(activeTrack);
            }
            if (data === 0) advanceRef.current();
          },
          onError: () => setError("YouTube no pudo reproducir este vídeo. Puede estar restringido o no disponible."),
        },
      });
    }).catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo iniciar YouTube."));
    return () => {
      cancelled = true;
      youtubePlayerRef.current = null;
      youtubeLoadedIdRef.current = null;
      player?.destroy();
      setYoutubeReady(false);
    };
  }, [isYoutubeCurrent, addHistory]);

  useEffect(() => {
    if (!isYoutubeCurrent || !youtubeReady || !current) return;
    if (youtubeLoadedIdRef.current === current.videoId) return;
    youtubeLoadedIdRef.current = current.videoId;
    youtubePlayerRef.current?.loadVideoById(current.videoId);
  }, [current?.videoId, isYoutubeCurrent, youtubeReady]);

  useEffect(() => {
    if (isYoutubeCurrent) youtubePlayerRef.current?.setVolume(volume);
  }, [volume, isYoutubeCurrent]);

  useEffect(() => {
    if (!youtubeReady || !isYoutubeCurrent) return;
    const timer = window.setInterval(() => {
      const player = youtubePlayerRef.current;
      if (!player) return;
      setElapsed(player.getCurrentTime() || 0);
      setDuration(player.getDuration() || 0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [youtubeReady, isYoutubeCurrent, current?.videoId]);

  const playTrack = (track: MusicTrack, recordHistory = true) => {
    setError("");
    if (crossfadeTimerRef.current !== null) window.clearInterval(crossfadeTimerRef.current);
    if (crossfadeAudioRef.current) { crossfadeAudioRef.current.pause(); crossfadeAudioRef.current = null; }
    crossfadeStartedRef.current = null;
    setCurrent(track); setElapsed(0); setDuration(0); setExpanded(false);
    const audio = audioRef.current;
    if (audio) audio.volume = volumeRef.current / 100;
    if (track.source === "local" && track.audioUrl) {
      youtubePlayerRef.current?.pauseVideo();
      if (audio) { audio.src = track.audioUrl; void audio.play().catch(() => setError("El navegador no pudo reproducir este archivo.")); }
    } else {
      audio?.pause();
      if (youtubeReady && youtubeLoadedIdRef.current !== track.videoId) {
        youtubeLoadedIdRef.current = track.videoId;
        youtubePlayerRef.current?.loadVideoById(track.videoId);
      }
    }
    if (recordHistory && track.source === "local") addHistory(track);
  };
  playTrackRef.current = playTrack;

  const getNextTrack = () => {
    const list = queueRef.current;
    if (!list.length) return null;
    const index = list.findIndex((track) => track.videoId === currentRef.current?.videoId);
    if (shuffle && list.length > 1) {
      const candidates = list.filter((track) => track.videoId !== currentRef.current?.videoId);
      return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
    }
    if (index >= 0 && index < list.length - 1) return list[index + 1];
    return repeatMode === "all" ? list[0] : null;
  };

  const advance = () => {
    if (repeatMode === "one" && currentRef.current) {
      const track = currentRef.current;
      if (track.source === "local" && audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => setError("No se pudo repetir la canción."));
      } else {
        youtubePlayerRef.current?.seekTo(0, true);
        youtubePlayerRef.current?.playVideo();
      }
      return;
    }
    const following = getNextTrack();
    if (following) playTrackRef.current(following, false);
    else setPlaying(false);
  };
  advanceRef.current = advance;

  crossfadeRef.current = () => {
    const active = currentRef.current;
    const outgoing = audioRef.current;
    if (!crossfadeSeconds || !active || active.source !== "local" || !outgoing || !duration) return;
    if (duration - outgoing.currentTime > crossfadeSeconds || crossfadeStartedRef.current === active.videoId) return;
    const incomingTrack = getNextTrack();
    if (!incomingTrack || incomingTrack.source !== "local" || !incomingTrack.audioUrl) return;
    crossfadeStartedRef.current = active.videoId;
    const incoming = new Audio(incomingTrack.audioUrl);
    incoming.preload = "auto";
    incoming.volume = 0;
    incoming.onplay = () => setPlaying(true);
    incoming.onpause = () => setPlaying(false);
    incoming.ontimeupdate = () => { setElapsed(incoming.currentTime || 0); crossfadeRef.current(); };
    incoming.onloadedmetadata = () => setDuration(Number.isFinite(incoming.duration) ? incoming.duration : 0);
    incoming.onended = () => advanceRef.current();
    crossfadeAudioRef.current = incoming;
    void incoming.play().then(() => {
      setCurrent(incomingTrack);
      currentRef.current = incomingTrack;
      setElapsed(0);
      setDuration(Number.isFinite(incoming.duration) ? incoming.duration : 0);
      addHistory(incomingTrack);
      const started = performance.now();
      const fadeMs = crossfadeSeconds * 1000;
      if (crossfadeTimerRef.current !== null) window.clearInterval(crossfadeTimerRef.current);
      crossfadeTimerRef.current = window.setInterval(() => {
        const progress = Math.min(1, (performance.now() - started) / fadeMs);
        outgoing.volume = Math.max(0, (volumeRef.current / 100) * (1 - progress));
        incoming.volume = Math.min(1, (volumeRef.current / 100) * progress);
        if (progress >= 1) {
          if (crossfadeTimerRef.current !== null) window.clearInterval(crossfadeTimerRef.current);
          crossfadeTimerRef.current = null;
          outgoing.pause();
          outgoing.removeAttribute("src");
          outgoing.load();
          audioRef.current = incoming;
          crossfadeAudioRef.current = null;
        }
      }, 40);
    }).catch(() => {
      crossfadeAudioRef.current = null;
      crossfadeStartedRef.current = null;
      playTrackRef.current(incomingTrack, false);
    });
  };

  const importAudioFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const accepted = Array.from(files).filter((file) =>
      file.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|flac|ogg|opus|weba|aiff)$/i.test(file.name),
    );
    if (!accepted.length) { setError("No se encontraron archivos de audio compatibles."); return; }
    setError("");
    setImportingAudio(true);
    const imported: MusicTrack[] = [];
    for (const file of accepted) {
      const track: MusicTrack = {
        id: crypto.randomUUID(), videoId: `local:${crypto.randomUUID()}`,
        title: file.name.replace(/\.[^.]+$/, ""), artist: "Archivo local",
        album: "Este dispositivo", duration: "", addedAt: Date.now(), source: "local",
      };
      try {
        await localAudioStorage.save(track, file);
        const audioUrl = URL.createObjectURL(file);
        objectUrlsRef.current.set(track.videoId, audioUrl);
        imported.push({ ...track, audioUrl });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : `No se pudo guardar ${file.name} en este dispositivo.`);
      }
    }
    if (imported.length) {
      setLocalTracks((items) => [...imported, ...items]);
      playFromList(imported[0], [...imported, ...localTracks]);
    }
    setImportingAudio(false);
  };

  const removeLocalTrack = async (track: MusicTrack) => {
    try {
      await localAudioStorage.remove(track.videoId);
      const url = objectUrlsRef.current.get(track.videoId);
      if (url) URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(track.videoId);
      if (currentRef.current?.videoId === track.videoId) {
        audioRef.current?.pause();
        if (audioRef.current) { audioRef.current.removeAttribute("src"); audioRef.current.load(); }
        setCurrent(null); setPlaying(false); setElapsed(0); setDuration(0);
      }
      setLocalTracks((items) => items.filter((item) => item.videoId !== track.videoId));
      removeTrackReferences(track.videoId);

    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar el archivo local.");
    }
  };

  const playFromList = (track: MusicTrack, list: MusicTrack[]) => {
    setQueue(list);
    playTrack(track);
  };
  const toggleFavorite = (track: MusicTrack) => toggleFavoriteInStore(track);
  const next = () => {
    const following = getNextTrack();
    if (following) playTrack(following);
  };
  const previous = () => {
    if (!current) return;
    const position = current.source === "local" ? (audioRef.current?.currentTime ?? elapsed) : (youtubePlayerRef.current?.getCurrentTime() ?? elapsed);
    if (position > 3) { if (current.source === "local" && audioRef.current) audioRef.current.currentTime = 0; else youtubePlayerRef.current?.seekTo(0, true); return; }
    const index = queue.findIndex((track) => track.videoId === current.videoId);
    if (index > 0) playTrack(queue[index - 1]);
  };
  const submitSearch = async (event: FormEvent) => {
    event.preventDefault();
    const normalized = query.trim();
    if (!normalized || loading) return;
    const requestId = ++searchRequestRef.current;
    setSection("search");
    setLoading(true);
    setError("");
    setResults([]);
    try {
      const found = await searchYouTubeMusic(normalized);
      if (requestId !== searchRequestRef.current) return;
      setResults(found);
      rememberTracks(found);
      if (!found.length) setError("No encontramos canciones con esa búsqueda. Prueba con otro título o artista.");
    } catch (cause) {
      if (requestId !== searchRequestRef.current) return;
      const message = cause instanceof TypeError
        ? "No pudimos conectar con el servicio de búsqueda. Comprueba tu conexión e inténtalo de nuevo."
        : cause instanceof Error ? cause.message : "No se pudo completar la búsqueda. Inténtalo de nuevo.";
      setError(message);
    } finally {
      if (requestId === searchRequestRef.current) setLoading(false);
    }
  };
  const createPlaylist = () => {
    const name = window.prompt("Nombre de la playlist");
    if (!name?.trim()) return;
    const id = createPlaylistInStore(name.trim(), current ?? undefined);
    setActivePlaylistId(id);
    setSection("library");
  };
  useEffect(() => {
    if (!sleepMinutes) return;
    const timer = window.setTimeout(() => {
      if (currentRef.current?.source === "local") { audioRef.current?.pause(); crossfadeAudioRef.current?.pause(); }
      else youtubePlayerRef.current?.pauseVideo();
      setPlaying(false);
      setSleepMinutes(0);
    }, sleepMinutes * 60_000);
    return () => window.clearTimeout(timer);
  }, [sleepMinutes]);

  const seekTo = (time: number) => {
    const target = Math.max(0, Math.min(duration || time, time));
    if (currentRef.current?.source === "local" && audioRef.current) audioRef.current.currentTime = target;
    else youtubePlayerRef.current?.seekTo(target, true);
    setElapsed(target);
  };
  const seekBy = (delta: number) => {
    const base = currentRef.current?.source === "local" ? (audioRef.current?.currentTime ?? elapsed) : (youtubePlayerRef.current?.getCurrentTime() ?? elapsed);
    seekTo(base + delta);
  };

  useEffect(() => {
    if (!current || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
      album: current.album || "Cornet Music",
      artwork: artworkSrc ? [{ src: artworkSrc, sizes: "512x512", type: "image/jpeg" }] : [],
    });
    const play = () => {
      if (currentRef.current?.source === "local") { void audioRef.current?.play(); if (crossfadeAudioRef.current) void crossfadeAudioRef.current.play(); }
      else youtubePlayerRef.current?.playVideo();
    };
    const pause = () => {
      if (currentRef.current?.source === "local") { audioRef.current?.pause(); crossfadeAudioRef.current?.pause(); }
      else youtubePlayerRef.current?.pauseVideo();
    };
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ["play", play],
      ["pause", pause],
      ["previoustrack", previous],
      ["nexttrack", next],
      ["seekbackward", (details) => seekBy(-(details.seekOffset ?? 10))],
      ["seekforward", (details) => seekBy(details.seekOffset ?? 10)],
      ["seekto", (details) => { if (details.seekTime !== undefined) seekTo(details.seekTime); }],
    ];
    handlers.forEach(([action, handler]) => {
      try { session.setActionHandler(action, handler); } catch { /* unsupported action */ }
    });
    return () => handlers.forEach(([action]) => {
      try { session.setActionHandler(action, null); } catch { /* unsupported action */ }
    });
  }, [current?.videoId, artworkSrc, shuffle, repeatMode, duration]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !duration || !current) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(elapsed, duration),
      });
    } catch { /* browser support varies */ }
  }, [elapsed, duration, current?.videoId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName))) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (!currentRef.current) return;
        if (currentRef.current.source === "local") {
          if (playing) { audioRef.current?.pause(); crossfadeAudioRef.current?.pause(); }
          else { void audioRef.current?.play().catch(() => setError("No se pudo reanudar el audio.")); if (crossfadeAudioRef.current) void crossfadeAudioRef.current.play(); }
        } else if (playing) youtubePlayerRef.current?.pauseVideo();
        else youtubePlayerRef.current?.playVideo();
      } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        seekBy(event.key === "ArrowRight" ? 5 : -5);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        setVolume((value) => Math.max(0, Math.min(100, value + (event.key === "ArrowUp" ? 5 : -5))));
      } else if (event.key.toLowerCase() === "n") next();
      else if (event.key.toLowerCase() === "p") previous();
      else if (event.key.toLowerCase() === "s") setShuffle((value) => !value);
      else if (event.key.toLowerCase() === "r") setRepeatMode((value) => value === "off" ? "all" : value === "all" ? "one" : "off");
      else if (event.key.toLowerCase() === "f" && currentRef.current) setExpanded((value) => !value);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playing, elapsed, duration]);

  const playlistTracks = useMemo(() => new Map(playlists.map((playlist) => [playlist.id,
    selectPlaylistTracks(playlist, { ...catalog, ...Object.fromEntries(localTracks.map((track) => [track.videoId, track])) }),
  ])), [playlists, catalog, localTracks]);

  const TrackRows = ({ items, queueMode = false, playlistId }: { items: MusicTrack[]; queueMode?: boolean; playlistId?: string }) => (
    <div className="cmv-track-list">{items.map((track, index) => (
      <div className={`cmv-track ${current?.videoId === track.videoId ? "is-current" : ""}`} key={`${track.videoId}-${index}`} draggable={queueMode} onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => { if (queueMode) event.preventDefault(); }} onDrop={(event) => { if (queueMode) { event.preventDefault(); reorderQueue(Number(event.dataTransfer.getData("text/plain")), index); } }}>
        <button className="cmv-track-play" onClick={() => playFromList(track, items)} aria-label={`Reproducir ${track.title}`}>
          {track.thumbnail || track.source !== "local" ? <img src={track.thumbnail || fallbackThumb(track.videoId)} alt="" /> : <Music2 size={20}/>}
          <span>{current?.videoId === track.videoId && playing ? <AudioLines size={17}/> : <Play size={16}/>}</span>
        </button>
        <button className="cmv-track-meta" onClick={() => playFromList(track, items)}><b>{track.title}</b><small>{track.artist}</small></button>
        <small className="cmv-track-duration">{track.duration || (index === 0 ? " " : "")}</small>
        {queueMode ? <button className="cmv-icon-button" onClick={() => removeFromQueue(track.videoId)} aria-label="Quitar de la cola"><X size={17}/></button> : playlistId ? <button className="cmv-icon-button" onClick={() => removeFromPlaylist(playlistId, track.videoId)} aria-label="Quitar de la playlist"><X size={17}/></button> : <button className="cmv-icon-button" onClick={() => addToQueue(track)} aria-label="Añadir a la cola"><ListPlus size={17}/></button>}
        {track.source === "local" ? <button className="cmv-icon-button" onClick={() => void removeLocalTrack(track)} aria-label="Eliminar archivo local"><Trash2 size={17}/></button> : <button className={`cmv-icon-button ${favorites.some((item) => item.videoId === track.videoId) ? "is-liked" : ""}`} onClick={() => toggleFavorite(track)} aria-label="Añadir a favoritos"><Heart size={17}/></button>}
        {!queueMode && playlists.length > 0 && <select className="cmv-add-playlist" aria-label={`Añadir ${track.title} a una playlist`} defaultValue="" onChange={(event) => { if (event.target.value) addToPlaylist(event.target.value, track); event.currentTarget.value = ""; }}><option value="">+ Playlist</option>{playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}</select>}
      </div>
    ))}</div>
  );

  return <AppShell studio>
    <div className="cmv-app" style={{ "--cmv-accent": accentColor } as CSSProperties}>
      <aside className="cmv-sidebar">
        <div className="cmv-brand"><span><AudioLines size={20}/></span><div><b>Cornet Music</b><small>Tu espacio musical</small></div></div>
        <nav>
          <button className={section === "home" ? "active" : ""} onClick={() => setSection("home")}><Disc3/>Inicio</button>
          <button className={section === "search" ? "active" : ""} onClick={() => document.getElementById("cmv-search")?.focus()}><Search/>Buscar</button>
          <button className={section === "library" ? "active" : ""} onClick={() => setSection("library")}><Library/>Tu biblioteca</button>
          <button className={section === "queue" ? "active" : ""} onClick={() => setSection("queue")}><ListMusic/>Cola ({queue.length})</button>
        </nav>
        <div className="cmv-sidebar-note"><span/> Biblioteca local<br/><small>Solo en este dispositivo</small></div>
      </aside>
      <main className="cmv-main">
        <header className="cmv-header">
          <div><span className="cmv-eyebrow">C O R N E T&nbsp; / &nbsp;M U S I C</span><h1>{section === "home" ? "Tu música, a tu manera." : section === "search" ? "Explorar música" : section === "queue" ? "Tu cola de reproducción" : "Tu biblioteca"}</h1></div>
          <form id="cmv-search-form" onSubmit={submitSearch}><Search size={18}/><Input id="cmv-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Canciones, artistas, álbumes…" /><Button type="submit" disabled={loading}>{loading ? "Buscando…" : "Buscar"}</Button></form>
        </header>
        {error && <div className="cmv-error" role="alert"><span>{error}</span>{section === "search" && <button type="button" onClick={() => document.getElementById("cmv-search-form")?.requestSubmit()} disabled={loading}>Reintentar</button>} <a href={`https://music.youtube.com/search?q=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">Abrir YouTube Music ↗</a></div>}
        {section === "home" && <div className="cmv-content">
          <section className="cmv-hero"><div><span>HECHO PARA ESCUCHAR</span><h2>Todo lo que te gusta.<br/><i>En un solo lugar.</i></h2><p>Busca música, crea tu colección y sigue escuchando.</p></div><div className="cmv-hero-art"><AudioLines size={86}/><Disc3 size={48}/></div></section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>AUDIO INDEPENDIENTE</span><h2>Archivos de este dispositivo</h2></div><label className="cmv-upload-button"><Upload size={15}/> {importingAudio ? "Importando…" : "Importar audio"}<input type="file" disabled={importingAudio} accept="audio/*,.flac,.opus,.aiff" multiple onChange={(event) => { importAudioFiles(event.target.files); event.currentTarget.value = ""; }}/></label></div>{localLibraryLoading ? <div className="cmv-skeleton-list" aria-label="Cargando biblioteca">{Array.from({ length: 3 }, (_, index) => <div className="cmv-skeleton-track" key={index}><span/><i/><b/><em/></div>)}</div> : localTracks.length ? <TrackRows items={localTracks}/> : <div className="cmv-empty">Tu biblioteca local está vacía. Importa MP3, FLAC, WAV, M4A u OGG para escuchar archivos de este dispositivo.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>VUELVE A ESCUCHAR</span><h2>Reproducciones recientes</h2></div><button onClick={() => setSection("library")}>Ver biblioteca ↗</button></div>{history.length ? <TrackRows items={history.slice(0, 8)}/> : <div className="cmv-empty">Tu historial aparecerá aquí cuando reproduzcas música.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>GUARDADO EN ESTE DISPOSITIVO</span><h2>Tus favoritos</h2></div><button onClick={() => setSection("library")}>Ver todo ↗</button></div>{favorites.length ? <TrackRows items={favorites.slice(0, 6)}/> : <div className="cmv-empty">Guarda canciones con el corazón para encontrarlas aquí.</div>}</section>
        </div>}
        {section === "queue" && <div className="cmv-content"><section className="cmv-section"><div className="cmv-section-head"><div><span>REPRODUCCIÓN</span><h2>Tu cola</h2></div><button onClick={() => setQueue([])}>Vaciar cola</button></div>{queue.length ? <><p className="cmv-queue-hint"><GripVertical size={14}/> Arrastra las canciones para cambiar el orden. Pulsa una canción para reproducirla.</p><TrackRows items={queue} queueMode/></> : <div className="cmv-empty">Tu cola está vacía. Añade canciones desde los resultados o tu biblioteca.</div>}</section></div>}
        {section === "search" && <div className="cmv-content"><section className="cmv-section"><div className="cmv-section-head"><div><span>RESULTADOS</span><h2>{query ? `Resultados para “${query}”` : "Busca algo para escuchar"}</h2></div></div>{loading ? <div className="cmv-skeleton-list" aria-label="Cargando resultados" aria-live="polite">{Array.from({ length: 5 }, (_, index) => <div className="cmv-skeleton-track" key={index}><span/><i/><b/><em/></div>)}</div> : results.length ? <div aria-live="polite"><TrackRows items={results}/></div> : !error && <div className="cmv-empty">Escribe una canción, artista o álbum en el buscador.</div>}</section></div>}
        {section === "library" && <div className="cmv-content">
          <section className="cmv-section"><div className="cmv-section-head"><div><span>ARCHIVOS IMPORTADOS</span><h2>Audio local</h2></div><label className="cmv-upload-button"><Upload size={15}/> {importingAudio ? "Importando…" : "Importar"}<input type="file" accept="audio/*,.flac,.opus,.aiff" multiple onChange={(event) => { importAudioFiles(event.target.files); event.currentTarget.value = ""; }}/></label></div>{localLibraryLoading ? <div className="cmv-skeleton-list" aria-label="Cargando biblioteca">{Array.from({ length: 3 }, (_, index) => <div className="cmv-skeleton-track" key={index}><span/><i/><b/><em/></div>)}</div> : localTracks.length ? <TrackRows items={localTracks}/> : <div className="cmv-empty">Todavía no has importado audio. Usa «Importar» para añadir archivos desde tu dispositivo.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>COLECCIÓN</span><h2>Favoritos</h2></div></div>{favorites.length ? <TrackRows items={favorites}/> : <div className="cmv-empty">Todavía no tienes favoritos.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>PLAYLISTS</span><h2>Tus playlists</h2></div><Button onClick={createPlaylist}><Plus size={15}/> Crear playlist</Button></div>{playlists.length ? playlists.map((playlist) => <div className={`cmv-playlist ${activePlaylistId === playlist.id ? "is-selected" : ""}`} key={playlist.id}><button className="cmv-playlist-open" onClick={() => setActivePlaylistId(activePlaylistId === playlist.id ? null : playlist.id)}><ListMusic/><span><b>{playlist.name}</b><small>{playlist.trackIds.length} canciones</small></span></button><Button variant="ghost" size="icon" onClick={() => { deletePlaylist(playlist.id); if (activePlaylistId === playlist.id) setActivePlaylistId(null); }}><Trash2 size={16}/></Button></div>) : <div className="cmv-empty">Crea playlists personales. Se guardan localmente.</div>}{activePlaylistId && playlists.some((playlist) => playlist.id === activePlaylistId) && <div className="cmv-playlist-detail"><div className="cmv-section-head"><div><span>LISTA SELECCIONADA</span><h2>{playlists.find((playlist) => playlist.id === activePlaylistId)?.name}</h2></div><button onClick={() => { if (current) addToPlaylist(activePlaylistId, current); else setError("Reproduce una canción primero para añadirla a esta playlist."); }}>+ Añadir canción actual</button></div>{(playlistTracks.get(activePlaylistId) || []).length ? <TrackRows items={playlistTracks.get(activePlaylistId) || []} playlistId={activePlaylistId}/> : <div className="cmv-empty">Esta playlist está vacía. Añade canciones desde la lista o desde el reproductor.</div>}</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>ACTIVIDAD</span><h2>Historial</h2></div><button onClick={clearHistory}>Borrar historial</button></div>{history.length ? <TrackRows items={history}/> : <div className="cmv-empty">No hay reproducciones recientes.</div>}</section>
          <div className="cmv-privacy"><span>PRIVACIDAD</span><p>Favoritos, playlists e historial se guardan en el navegador. Los archivos de audio se conservan en IndexedDB de este dispositivo y no se suben a Cornet ni a Supabase.</p><Button variant="outline" onClick={() => { if (confirm("¿Borrar toda tu biblioteca musical local, incluidos los archivos importados?")) { musicStorage.clear(); clearLibrary(); void localAudioStorage.clear().then(() => { objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url)); objectUrlsRef.current.clear(); audioRef.current?.pause(); if (audioRef.current) { audioRef.current.removeAttribute("src"); audioRef.current.load(); } setLocalTracks([]); setCurrent(null); setPlaying(false); }).catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo borrar el audio local."));  } }}><Trash2 size={15}/> Borrar biblioteca local</Button></div>
        </div>}
      </main>
      {current && current.source !== "local" && <div className={`cmv-youtube-stage ${expanded ? "is-now-playing" : ""}`} aria-label="Reproductor de vídeo de YouTube"><div ref={youtubeMountRef}/>{!youtubeReady && <span>Cargando reproductor de YouTube…</span>}</div>}
      {expanded && current && <section className="cmv-now-playing" aria-label="Ahora suena" style={{ "--cmv-accent": accentColor } as CSSProperties}>
        <button className="cmv-now-playing-close" onClick={() => setExpanded(false)} aria-label="Cerrar pantalla de reproducción"><X size={22}/></button>
        <div className="cmv-now-playing-art">
          {artworkSrc ? <img src={artworkSrc} alt={`Carátula de ${current.title}`}/> : <span><Music2 size={72}/></span>}
          <small>REPRODUCIENDO EN CORNET MUSIC</small>
          <h1>{current.title}</h1>
          <p>{current.artist}{current.album ? ` · ${current.album}` : ""}</p>
        </div>
        <div className="cmv-now-playing-lyrics">
          <header><div><span>LETRAS</span><small>{lyrics?.synced ? "Sincronizadas" : lyrics ? "Letra" : "LRCLIB"}</small></div><a href="https://lrclib.net/" target="_blank" rel="noreferrer">LRCLIB ↗</a></header>
          {lyricsLoading ? <div className="cmv-lyrics-state">Buscando letras…</div> : lyricsError ? <div className="cmv-lyrics-state">No se pudieron cargar las letras. Comprueba tu conexión.</div> : lyrics?.lines.length ? <div className="cmv-lyrics-lines">
            {lyrics.lines.map((line, index) => <p key={`${line.time ?? "plain"}-${index}`} className={index === activeLyricIndex ? "is-active" : ""}>{line.text}</p>)}
          </div> : <div className="cmv-lyrics-state">No encontramos letras para esta canción.</div>}
        </div>
      </section>}
      {current && <div className={`cmv-player ${expanded ? "expanded" : ""}`}>
        <div className="cmv-now" onClick={() => setExpanded(true)}>{current.thumbnail || current.source !== "local" ? <img src={current.thumbnail || fallbackThumb(current.videoId)} alt=""/> : <span className="cmv-now-placeholder"><Music2 size={22}/></span>}<span><b>{current.title}</b><small>{current.artist}</small></span></div>
        <div className="cmv-controls"><div><button onClick={() => setShuffle((value) => !value)} className={shuffle ? "is-active" : ""} aria-label="Aleatorio" aria-pressed={shuffle}><Shuffle/></button><button onClick={previous} aria-label="Anterior"><SkipBack/></button><button className="cmv-play" onClick={() => { if (current.source === "local") { const audio = audioRef.current; if (!audio) return; if (playing) { audio.pause(); crossfadeAudioRef.current?.pause(); } else { void audio.play().catch(() => setError("No se pudo reanudar el audio.")); if (crossfadeAudioRef.current) void crossfadeAudioRef.current.play(); } } else if (playing) youtubePlayerRef.current?.pauseVideo(); else youtubePlayerRef.current?.playVideo(); }} aria-label={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause/> : <Play/>}</button><button onClick={next} aria-label="Siguiente"><SkipForward/></button><button onClick={() => setRepeatMode((value) => value === "off" ? "all" : value === "all" ? "one" : "off")} className={repeatMode !== "off" ? "is-active" : ""} aria-label={repeatMode === "one" ? "Repetir canción" : repeatMode === "all" ? "Repetir cola" : "Repetición desactivada"} aria-pressed={repeatMode !== "off"}>{repeatMode === "one" ? <Repeat1/> : <Repeat/>}</button></div><input aria-label="Progreso" type="range" min="0" max={Math.max(duration, 1)} value={Math.min(elapsed, duration || 1)} onChange={(event) => { const time = Number(event.target.value); if (current.source === "local" && audioRef.current) audioRef.current.currentTime = time; else youtubePlayerRef.current?.seekTo(time, true); }}/><small>{formatTime(elapsed)} / {formatTime(duration)}</small></div>
        <div className="cmv-volume"><Volume2/><input aria-label="Volumen" type="range" min="0" max="100" value={volume} onChange={(event) => setVolume(Number(event.target.value))}/><select aria-label="Temporizador de apagado" title="Temporizador de apagado" value={sleepMinutes} onChange={(event) => setSleepMinutes(Number(event.target.value))}><option value={0}>Sin temporizador</option><option value={15}>15 min</option><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>60 min</option><option value={90}>90 min</option></select><select aria-label="Crossfade de audio local" title="Crossfade (solo archivos locales)" value={crossfadeSeconds} onChange={(event) => setCrossfadeSeconds(Number(event.target.value))}><option value={0}>Sin crossfade</option><option value={2}>2 s</option><option value={4}>4 s</option><option value={6}>6 s</option><option value={8}>8 s</option></select><button onClick={() => toggleFavorite(current)}><Heart/></button><button onClick={() => setExpanded(true)} aria-label="Abrir pantalla Ahora suena"><Maximize2/></button></div>
      </div>}
      {current && current.source !== "local" && <div className="cmv-youtube-status">Reproducción mediante YouTube · {youtubeReady ? "Conectado" : "Conectando…"}</div>}
      {!current && <div className="cmv-player-placeholder"><Music2/><span>Selecciona una canción para empezar a escuchar</span></div>}
    </div>
  </AppShell>;
}
