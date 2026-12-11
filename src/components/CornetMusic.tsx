import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AudioLines, Disc3, Heart, Library, ListMusic, Music2, Pause, Play,
  Plus, Search, SkipBack, SkipForward, Trash2, Volume2, Upload, FolderOpen,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localAudioStorage, musicStorage } from "@/lib/music/storage";
import { searchYouTubeMusic } from "@/lib/music/youtube-music";
import { loadYouTubeIframeApi, type YouTubePlayer } from "@/lib/music/youtube-iframe";
import type { MusicPlaylist, MusicSection, MusicTrack } from "@/lib/music/types";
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
  const [favorites, setFavorites] = useState<MusicTrack[]>([]);
  const [playlists, setPlaylists] = useState<MusicPlaylist[]>([]);
  const [history, setHistory] = useState<MusicTrack[]>([]);
  const [queue, setQueue] = useState<MusicTrack[]>([]);
  const [localTracks, setLocalTracks] = useState<MusicTrack[]>([]);
  const [current, setCurrent] = useState<MusicTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(75);
  const [expanded, setExpanded] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeMountRef = useRef<HTMLDivElement | null>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const [youtubeReady, setYoutubeReady] = useState(false);
  const youtubeLoadedIdRef = useRef<string | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isYoutubeCurrent = Boolean(current && current.source !== "local");
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const queueRef = useRef(queue);
  const currentRef = useRef(current);
  const playTrackRef = useRef<(track: MusicTrack, addHistory?: boolean) => void>(() => undefined);
  queueRef.current = queue;
  currentRef.current = current;

  useEffect(() => {
    setFavorites(musicStorage.favorites());
    setPlaylists(musicStorage.playlists());
    setHistory(musicStorage.history());
    let cancelled = false;
    void localAudioStorage.list().then((records) => {
      if (cancelled) return;
      const restored = records.map(({ track, blob }) => {
        const audioUrl = URL.createObjectURL(blob);
        objectUrlsRef.current.set(track.videoId, audioUrl);
        return { ...track, audioUrl };
      });
      setLocalTracks(restored);
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "No se pudo restaurar tu biblioteca local.");
    });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => musicStorage.saveFavorites(favorites.filter((track) => track.source !== "local")), [favorites]);
  useEffect(() => musicStorage.savePlaylists(playlists), [playlists]);
  useEffect(() => musicStorage.saveHistory(history.filter((track) => track.source !== "local")), [history]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setElapsed(audio.currentTime || 0);
    const onMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      setPlaying(false);
      const list = queueRef.current;
      const index = list.findIndex((track) => track.videoId === currentRef.current?.videoId);
      const nextTrack = list[index + 1];
      if (nextTrack?.source === "local" && nextTrack.audioUrl) playTrack(nextTrack, false);
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause(); audio.removeAttribute("src"); audio.load();
      audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime); audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("ended", onEnded);
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear(); audioRef.current = null;
    };
  }, []);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; }, [volume]);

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
            target.playVideo();
            setYoutubeReady(true);
          },
          onStateChange: ({ data, target }) => {
            if (cancelled) return;
            setPlaying(data === 1);
            const activeTrack = currentRef.current;
            if (data === 1 && activeTrack && activeTrack.source !== "local") {
              setDuration(target.getDuration() || 0);
              setHistory((items) => [activeTrack, ...items.filter((item) => item.videoId !== activeTrack.videoId)].slice(0, 50));
            }
            if (data === 0) {
              const list = queueRef.current;
              const index = list.findIndex((track) => track.videoId === activeTrack?.videoId);
              if (list[index + 1]) playTrackRef.current(list[index + 1], false);
            }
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
  }, [isYoutubeCurrent]);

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

  const playTrack = (track: MusicTrack, addHistory = true) => {
    if (track.source !== "local" || !track.audioUrl) { audioRef.current?.pause(); setCurrent(null); setPlaying(false); setError("Esta canción es un resultado de descubrimiento. Para reproducir audio independiente, importa un archivo local."); return; }
    setError(""); setCurrent(track); setElapsed(0); setDuration(0); setExpanded(false);
    const audio = audioRef.current;
    if (audio) { audio.src = track.audioUrl; void audio.play().catch(() => setError("El navegador no pudo reproducir este archivo.")); }
    if (addHistory) setHistory((items) => [track, ...items.filter((item) => item.videoId !== track.videoId)].slice(0, 50));
  };
  playTrackRef.current = playTrack;

  const importAudioFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const accepted = Array.from(files).filter((file) =>
      file.type.startsWith("audio/") || /\\.(mp3|m4a|aac|wav|flac|ogg|opus|weba|aiff)$/i.test(file.name),
    );
    if (!accepted.length) { setError("No se encontraron archivos de audio compatibles."); return; }
    setError("");
    const imported: MusicTrack[] = [];
    for (const file of accepted) {
      const track: MusicTrack = {
        id: crypto.randomUUID(), videoId: `local:${crypto.randomUUID()}`,
        title: file.name.replace(/\\.[^.]+$/, ""), artist: "Archivo local",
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
      setQueue((items) => items.filter((item) => item.videoId !== track.videoId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar el archivo local.");
    }
  };

  const playFromList = (track: MusicTrack, list: MusicTrack[]) => {
    setQueue(list);
    playTrack(track);
  };
  const toggleFavorite = (track: MusicTrack) => setFavorites((items) =>
    items.some((item) => item.videoId === track.videoId)
      ? items.filter((item) => item.videoId !== track.videoId) : [track, ...items]);
  const next = () => {
    if (!current) return;
    const list = queueRef.current;
    const index = list.findIndex((track) => track.videoId === current.videoId);
    if (list[index + 1]) playTrack(list[index + 1]);
  };
  const previous = () => {
    if (!current) return;
    if (elapsed > 3) { if (current.source === "local" && audioRef.current) audioRef.current.currentTime = 0; else youtubePlayerRef.current?.seekTo(0, true); return; }
    const index = queue.findIndex((track) => track.videoId === current.videoId);
    if (index > 0) playTrack(queue[index - 1]);
  };
  const submitSearch = async (event: FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSection("search"); setLoading(true); setError(""); setResults([]);
    try {
      const found = await searchYouTubeMusic(query.trim());
      setResults(found);
      if (!found.length) setError("No encontramos canciones. También puedes buscar directamente en YouTube Music.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo completar la búsqueda.");
    } finally { setLoading(false); }
  };
  const createPlaylist = () => {
    const name = window.prompt("Nombre de la playlist");
    if (!name?.trim()) return;
    setPlaylists((items) => [{ id: crypto.randomUUID(), name: name.trim(), trackIds: current ? [current.videoId] : [], createdAt: Date.now() }, ...items]);
    setSection("library");
  };
  const playlistTracks = useMemo(() => new Map(playlists.map((playlist) => [playlist.id,
    playlist.trackIds.map((id) => [...favorites, ...history, ...localTracks].find((track) => track.videoId === id)).filter(Boolean) as MusicTrack[],
  ])), [playlists, favorites, history, localTracks]);

  const TrackRows = ({ items }: { items: MusicTrack[] }) => (
    <div className="cmv-track-list">{items.map((track, index) => (
      <div className={`cmv-track ${current?.videoId === track.videoId ? "is-current" : ""}`} key={track.videoId}>
        <button className="cmv-track-play" onClick={() => playFromList(track, items)} aria-label={`Reproducir ${track.title}`}>
          {track.thumbnail || track.source !== "local" ? <img src={track.thumbnail || fallbackThumb(track.videoId)} alt="" /> : <Music2 size={20}/>}
          <span>{current?.videoId === track.videoId && playing ? <AudioLines size={17}/> : <Play size={16}/>}</span>
        </button>
        <button className="cmv-track-meta" onClick={() => playFromList(track, items)}><b>{track.title}</b><small>{track.artist}</small></button>
        <small className="cmv-track-duration">{track.duration || (index === 0 ? " " : "")}</small>
        {track.source === "local" ? <button className="cmv-icon-button" onClick={() => void removeLocalTrack(track)} aria-label="Eliminar archivo local"><Trash2 size={17}/></button> : <button className={`cmv-icon-button ${favorites.some((item) => item.videoId === track.videoId) ? "is-liked" : ""}`} onClick={() => toggleFavorite(track)} aria-label="Añadir a favoritos"><Heart size={17}/></button>}
      </div>
    ))}</div>
  );

  return <AppShell studio>
    <div className="cmv-app">
      <aside className="cmv-sidebar">
        <div className="cmv-brand"><span><AudioLines size={20}/></span><div><b>Cornet Music</b><small>Tu espacio musical</small></div></div>
        <nav>
          <button className={section === "home" ? "active" : ""} onClick={() => setSection("home")}><Disc3/>Inicio</button>
          <button className={section === "search" ? "active" : ""} onClick={() => document.getElementById("cmv-search")?.focus()}><Search/>Buscar</button>
          <button className={section === "library" ? "active" : ""} onClick={() => setSection("library")}><Library/>Tu biblioteca</button>
        </nav>
        <div className="cmv-sidebar-note"><span/> Biblioteca local<br/><small>Solo en este dispositivo</small></div>
      </aside>
      <main className="cmv-main">
        <header className="cmv-header">
          <div><span className="cmv-eyebrow">C O R N E T&nbsp; / &nbsp;M U S I C</span><h1>{section === "home" ? "Tu música, a tu manera." : section === "search" ? "Explorar música" : "Tu biblioteca"}</h1></div>
          <form onSubmit={submitSearch}><Search size={18}/><Input id="cmv-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Canciones, artistas, álbumes…" /><Button type="submit" disabled={loading}>{loading ? "Buscando…" : "Buscar"}</Button></form>
        </header>
        {error && <div className="cmv-error" role="status">{error} <a href={`https://music.youtube.com/search?q=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">Abrir YouTube Music ↗</a></div>}
        {section === "home" && <div className="cmv-content">
          <section className="cmv-hero"><div><span>HECHO PARA ESCUCHAR</span><h2>Todo lo que te gusta.<br/><i>En un solo lugar.</i></h2><p>Busca música, crea tu colección y sigue escuchando.</p></div><div className="cmv-hero-art"><AudioLines size={86}/><Disc3 size={48}/></div></section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>AUDIO INDEPENDIENTE</span><h2>Archivos de este dispositivo</h2></div><label className="cmv-upload-button"><Upload size={15}/> Importar audio<input type="file" accept="audio/*,.flac,.opus,.aiff" multiple onChange={(event) => { importAudioFiles(event.target.files); event.currentTarget.value = ""; }}/></label></div>{localTracks.length ? <TrackRows items={localTracks}/> : <div className="cmv-empty">Importa MP3, FLAC, WAV, M4A u OGG. Los archivos no se suben a Cornet.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>VUELVE A ESCUCHAR</span><h2>Reproducciones recientes</h2></div><button onClick={() => setSection("library")}>Ver biblioteca ↗</button></div>{history.length ? <TrackRows items={history.slice(0, 8)}/> : <div className="cmv-empty">Tu historial aparecerá aquí cuando reproduzcas música.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>GUARDADO EN ESTE DISPOSITIVO</span><h2>Tus favoritos</h2></div><button onClick={() => setSection("library")}>Ver todo ↗</button></div>{favorites.length ? <TrackRows items={favorites.slice(0, 6)}/> : <div className="cmv-empty">Guarda canciones con el corazón para encontrarlas aquí.</div>}</section>
        </div>}
        {section === "search" && <div className="cmv-content"><section className="cmv-section"><div className="cmv-section-head"><div><span>RESULTADOS</span><h2>{query ? `Resultados para “${query}”` : "Busca algo para escuchar"}</h2></div></div>{loading ? <div className="cmv-empty">Buscando en YouTube Music…</div> : results.length ? <TrackRows items={results}/> : !error && <div className="cmv-empty">Escribe una canción, artista o álbum en el buscador.</div>}</section></div>}
        {section === "library" && <div className="cmv-content">
          <section className="cmv-section"><div className="cmv-section-head"><div><span>ARCHIVOS IMPORTADOS</span><h2>Audio local</h2></div><label className="cmv-upload-button"><Upload size={15}/> Importar<input type="file" accept="audio/*,.flac,.opus,.aiff" multiple onChange={(event) => { importAudioFiles(event.target.files); event.currentTarget.value = ""; }}/></label></div>{localTracks.length ? <TrackRows items={localTracks}/> : <div className="cmv-empty">No has importado archivos en esta sesión.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>COLECCIÓN</span><h2>Favoritos</h2></div></div>{favorites.length ? <TrackRows items={favorites}/> : <div className="cmv-empty">Todavía no tienes favoritos.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>PLAYLISTS</span><h2>Tus playlists</h2></div><Button onClick={createPlaylist}><Plus size={15}/> Crear playlist</Button></div>{playlists.length ? playlists.map((playlist) => <div className="cmv-playlist" key={playlist.id}><div><ListMusic/><span><b>{playlist.name}</b><small>{playlist.trackIds.length} canciones</small></span></div><Button variant="ghost" size="icon" onClick={() => setPlaylists((items) => items.filter((item) => item.id !== playlist.id))}><Trash2 size={16}/></Button></div>) : <div className="cmv-empty">Crea playlists personales. Se guardan localmente.</div>}</section>
          <section className="cmv-section"><div className="cmv-section-head"><div><span>ACTIVIDAD</span><h2>Historial</h2></div><button onClick={() => { setHistory([]); musicStorage.saveHistory([]); }}>Borrar historial</button></div>{history.length ? <TrackRows items={history}/> : <div className="cmv-empty">No hay reproducciones recientes.</div>}</section>
          <div className="cmv-privacy"><span>PRIVACIDAD</span><p>Favoritos, playlists e historial se guardan en el navegador. Los archivos de audio se conservan en IndexedDB de este dispositivo y no se suben a Cornet ni a Supabase.</p><Button variant="outline" onClick={() => { if (confirm("¿Borrar toda tu biblioteca musical local, incluidos los archivos importados?")) { musicStorage.clear(); void localAudioStorage.clear().then(() => { objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url)); objectUrlsRef.current.clear(); audioRef.current?.pause(); if (audioRef.current) { audioRef.current.removeAttribute("src"); audioRef.current.load(); } setLocalTracks([]); setCurrent(null); setPlaying(false); setQueue([]); }).catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo borrar el audio local.")); setFavorites([]); setPlaylists([]); setHistory([]); } }}><Trash2 size={15}/> Borrar biblioteca local</Button></div>
        </div>}
      </main>
      {current && current.source !== "local" && <div className="cmv-youtube-stage" aria-label="Reproductor de vídeo de YouTube"><div ref={youtubeMountRef}/>{!youtubeReady && <span>Cargando reproductor de YouTube…</span>}</div>}\n      {current && <div className={`cmv-player ${expanded ? "expanded" : ""}`}>
        <div className="cmv-now" onClick={() => setExpanded(!expanded)}>{current.thumbnail || current.source !== "local" ? <img src={current.thumbnail || fallbackThumb(current.videoId)} alt=""/> : <span className="cmv-now-placeholder"><Music2 size={22}/></span>}<span><b>{current.title}</b><small>{current.artist}</small></span></div>
        <div className="cmv-controls"><div><button onClick={previous} aria-label="Anterior"><SkipBack/></button><button className="cmv-play" onClick={() => { if (current.source === "local") { const audio = audioRef.current; if (!audio) return; if (playing) audio.pause(); else void audio.play().catch(() => setError("No se pudo reanudar el audio.")); } else if (playing) youtubePlayerRef.current?.pauseVideo(); else youtubePlayerRef.current?.playVideo(); }} aria-label={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause/> : <Play/>}</button><button onClick={next} aria-label="Siguiente"><SkipForward/></button></div><input aria-label="Progreso" type="range" min="0" max={Math.max(duration, 1)} value={Math.min(elapsed, duration || 1)} onChange={(event) => { const time = Number(event.target.value); if (current.source === "local" && audioRef.current) audioRef.current.currentTime = time; else youtubePlayerRef.current?.seekTo(time, true); }}/><small>{formatTime(elapsed)} / {formatTime(duration)}</small></div>
        <div className="cmv-volume"><Volume2/><input aria-label="Volumen" type="range" min="0" max="100" value={volume} onChange={(event) => setVolume(Number(event.target.value))}/><button onClick={() => toggleFavorite(current)}><Heart/></button><button onClick={() => setExpanded(!expanded)}><FolderOpen/></button></div>
      </div>}
      {current && current.source !== "local" && <div className="cmv-youtube-status">Reproducción mediante YouTube · {youtubeReady ? "Conectado" : "Conectando…"}</div>}\n      {!current && <div className="cmv-player-placeholder"><Music2/><span>Selecciona una canción para empezar a escuchar</span></div>}
    </div>
  </AppShell>;
}
