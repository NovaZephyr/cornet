import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { findCornetLyrics, type CornetLyricLine } from "@/lib/cornetMusicLyrics";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight, AudioLines, ChevronDown, Disc3, Download, ExternalLink,
  Heart, Home, Library, ListMusic, MoreHorizontal, Pause, Play, Plus,
  Radio, Search, Shuffle, SkipBack, SkipForward, Sparkles, Trash2, X, Youtube,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/components/cornet-music.css";

export const Route = createFileRoute("/music")({ component: MusicPage });

type Track = { id: string; title: string; artist: string; url: string; addedAt: number; duration?: number; album?: string };
type Playlist = { id: string; name: string; trackIds: string[]; createdAt: number };
type Section = "home" | "search" | "library" | "downloads" | "now-playing";
type GoogleUser = { name?: string; email?: string; picture?: string };
type GooglePlaylist = { id: string; snippet: { title: string; description?: string; thumbnails?: { default?: { url: string } } }; contentDetails?: { itemCount?: number } };
type GoogleTrack = Track & { playlistTitle?: string };

type YouTubePlayer = {
  getCurrentTime: () => number;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
};
type GoogleTokenClient = { requestAccessToken: (options?: { prompt?: string }) => void };
type GoogleIdentity = { oauth2: { initTokenClient: (options: { client_id: string; scope: string; callback: (response: { access_token?: string; error?: string; expires_in?: number }) => void }) => GoogleTokenClient } };
declare global { interface Window { google?: { accounts?: GoogleIdentity } } }
type YouTubeApi = {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    playerVars: Record<string, string | number>;
    events: {
      onReady: () => void;
      onStateChange: (event: { data: number }) => void;
    };
  }) => YouTubePlayer;
};
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const STORAGE = {
  tracks: "cornet-music-library-v2",
  playlists: "cornet-music-playlists-v1",
  history: "cornet-music-history-v1",
};

function youtubeId(value: string): string | null {
  const input = value.trim();
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^(www\.|m\.)/, "");
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0]?.slice(0, 11) ?? null;
    if (["youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
      const id = url.searchParams.get("v");
      if (id) return id.slice(0, 11);
      const parts = url.pathname.split("/").filter(Boolean);
      const marker = parts.findIndex((part) => ["embed", "shorts", "live"].includes(part));
      if (marker >= 0) return parts[marker + 1]?.slice(0, 11) ?? null;
    }
  } catch { return null; }
  return null;
}

function readStorage<T,>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}

function MusicPage() {
  const [section, setSection] = useState<Section>("home");
  const [query, setQuery] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [current, setCurrent] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [activePlaylist, setActivePlaylist] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [lyrics, setLyrics] = useState<{ synced: CornetLyricLine[]; plain: string; instrumental: boolean } | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
  const [googlePlaylists, setGooglePlaylists] = useState<GooglePlaylist[]>([]);
  const [googleTracks, setGoogleTracks] = useState<GoogleTrack[]>([]);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const googleClientRef = useRef<GoogleTokenClient | null>(null);
  const playerMountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const queueRef = useRef<Track[]>(queue);
  queueRef.current = queue;

  useEffect(() => {
    setTracks(readStorage(STORAGE.tracks, []));
    setPlaylists(readStorage(STORAGE.playlists, []));
    setHistory(readStorage(STORAGE.history, []));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE.tracks, JSON.stringify(tracks));
    localStorage.setItem(STORAGE.playlists, JSON.stringify(playlists));
    localStorage.setItem(STORAGE.history, JSON.stringify(history.slice(0, 30)));
  }, [tracks, playlists, history, ready]);

  useEffect(() => {
    if (!current) { setLyrics(null); return; }
    let cancelled = false;
    setLyrics(null);
    setLyricsError("");
    setLyricsLoading(true);
    findCornetLyrics({ title: current.title, artist: current.artist, duration: current.duration })
      .then((result) => { if (!cancelled) setLyrics(result); })
      .catch((error) => { if (!cancelled) setLyricsError(error instanceof Error ? error.message : "No se pudieron cargar las letras."); })
      .finally(() => { if (!cancelled) setLyricsLoading(false); });
    return () => { cancelled = true; };
  }, [current?.id, current?.title, current?.artist, current?.duration]);

  useEffect(() => {
    if (!current || !playerMountRef.current) return;
    let disposed = false;
    let pollId: number | undefined;
    const mountPlayer = () => {
      if (disposed || !window.YT || !playerMountRef.current) return;
      playerRef.current?.destroy();
      playerRef.current = new window.YT.Player(playerMountRef.current, {
        videoId: current.id,
        playerVars: { autoplay: 1, playsinline: 1, controls: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            pollId = window.setInterval(() => {
              if (!disposed && playerRef.current) setCurrentTime(playerRef.current.getCurrentTime() || 0);
            }, 350);
          },
          onStateChange: (event) => {
            setIsPlaying(event.data === 1);
            if (event.data === 0) {
              setCurrentTime(0);
              const index = queueRef.current.findIndex((track) => track.id === current.id);
              const next = index >= 0 ? queueRef.current[index + 1] : undefined;
              if (next) {
                setCurrent(next);
                setHistory((historyItems) => [next, ...historyItems.filter((item) => item.id !== next.id)].slice(0, 30));
              }
            }
          },
        },
      });
    };
    if (window.YT?.Player) mountPlayer();
    else {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        mountPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
    }
    return () => {
      disposed = true;
      if (pollId !== undefined) window.clearInterval(pollId);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [current?.id]);

  const loadGoogleLibrary = async (token: string) => {
    setGoogleLoading(true);
    setGoogleError("");
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [profileResponse, playlistsResponse, likedResponse] = await Promise.all([
        fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers }),
        fetch("https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50", { headers }),
        fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&myRating=like&maxResults=50", { headers }),
      ]);
      if ([profileResponse, playlistsResponse, likedResponse].some((response) => response.status === 401 || response.status === 403)) {
        throw new Error("Google no autorizó el acceso. Revisa el permiso YouTube readonly y la configuración OAuth.");
      }
      if (!profileResponse.ok || !playlistsResponse.ok || !likedResponse.ok) throw new Error("No se pudo leer la biblioteca de YouTube.");
      const [profile, playlistData, likedData] = await Promise.all([profileResponse.json(), playlistsResponse.json(), likedResponse.json()]);
      setGoogleUser(profile as GoogleUser);
      setGooglePlaylists((playlistData.items ?? []) as GooglePlaylist[]);
      setGoogleTracks((likedData.items ?? []).map((item: { id: string; snippet: { title: string; channelTitle: string }; contentDetails?: { duration?: string } }) => ({
        id: item.id, title: item.snippet.title, artist: item.snippet.channelTitle,
        url: `https://music.youtube.com/watch?v=${item.id}`, addedAt: Date.now(),
      })));
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "No se pudo conectar con Google.");
      setGoogleUser(null);
      setGooglePlaylists([]);
      setGoogleTracks([]);
      setGoogleToken(null);
    } finally {
      setGoogleLoading(false);
    }
  };

  const connectGoogle = () => {
    const clientId = import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID as string | undefined;
    if (!clientId) {
      setGoogleError("Falta VITE_GOOGLE_OAUTH_CLIENT_ID. Crea un cliente OAuth de tipo Aplicación web en Google Cloud y añádelo a las variables de entorno.");
      return;
    }
    const begin = () => {
      if (!window.google?.accounts?.oauth2) {
        setGoogleError("No se pudo cargar Google Identity Services. Desactiva bloqueadores y vuelve a intentarlo.");
        return;
      }
      googleClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "openid email profile https://www.googleapis.com/auth/youtube.readonly",
        callback: (response) => {
          if (response.error || !response.access_token) {
            setGoogleError(response.error ?? "Google no entregó un token de acceso.");
            return;
          }
          setGoogleToken(response.access_token);
          void loadGoogleLibrary(response.access_token);
        },
      });
      googleClientRef.current.requestAccessToken({ prompt: "consent" });
    };
    if (window.google?.accounts?.oauth2) begin();
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener("load", begin, { once: true });
        if (window.google?.accounts?.oauth2) begin();
      } else {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.onload = begin;
        script.onerror = () => setGoogleError("No se pudo cargar Google Identity Services.");
        document.head.appendChild(script);
      }
    }
  };

  const disconnectGoogle = () => {
    setGoogleToken(null);
    setGoogleUser(null);
    setGooglePlaylists([]);
    setGoogleTracks([]);
    setGoogleError("");
    googleClientRef.current = null;
  };

  const loadGooglePlaylistTracks = async (playlistId: string) => {
    if (!googleToken) return;
    setGoogleLoading(true);
    setGoogleError("");
    try {
      const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`, {
        headers: { Authorization: `Bearer ${googleToken}` },
      });
      if (!response.ok) throw new Error("No se pudo cargar esta playlist de YouTube.");
      const data = await response.json();
      const tracks = (data.items ?? []).map((item: { contentDetails: { videoId: string }; snippet: { title: string; videoOwnerChannelTitle?: string } }) => ({
        id: item.contentDetails.videoId, title: item.snippet.title, artist: item.snippet.videoOwnerChannelTitle ?? "YouTube",
        url: `https://music.youtube.com/watch?v=${item.contentDetails.videoId}`, addedAt: Date.now(),
      }));
      setGoogleTracks(tracks);
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Error al cargar la playlist.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const currentId = current?.id ?? "";
  const thumbnail = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
  const searchYouTube = async (term: string) => {
    const value = term.trim();
    if (!value) return;
    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined;
    if (!apiKey) {
      setSearchError("Para mostrar resultados reales de YouTube dentro de Cornet, configura VITE_YOUTUBE_API_KEY en las variables de entorno de despliegue. La clave debe estar restringida a YouTube Data API v3 y a los dominios de Cornet.");
      setSearchResults([]);
      setSection("search");
      return;
    }
    setSearchLoading(true);
    setSearchError("");
    setSection("search");
    try {
      const params = new URLSearchParams({ part: "snippet", type: "video", videoCategoryId: "10", maxResults: "24", q: value, key: apiKey });
      const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error?.message ?? "No se pudo buscar en YouTube.");
      }
      const payload = await response.json() as { items?: Array<{ id: { videoId?: string }; snippet: { title: string; channelTitle: string; thumbnails: { medium?: { url: string }; high?: { url: string } } } }> };
      const results = (payload.items ?? []).filter((item) => item.id.videoId).map((item) => ({
        id: item.id.videoId!,
        title: item.snippet.title,
        artist: item.snippet.channelTitle,
        url: `https://music.youtube.com/watch?v=${item.id.videoId}`,
        addedAt: Date.now(),
      }));
      setSearchResults(results);
      if (!results.length) setSearchError("No encontramos canciones para esa búsqueda.");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Error de búsqueda.");
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const openYouTubeSearch = (term: string) => {
    const value = term.trim();
    if (!value) return;
    window.open(`https://music.youtube.com/search?q=${encodeURIComponent(value)}`, "_blank", "noopener,noreferrer");
  };

  const startTrack = (track: Track, addToHistory = true) => {
    setCurrent(track);
    setCurrentTime(0);
    setSection("now-playing");
    setExpanded(false);
    if (addToHistory) setHistory((items) => [track, ...items.filter((item) => item.id !== track.id)].slice(0, 30));
  };

  const addTrackFromUrl = (value: string) => {
    const id = youtubeId(value);
    if (!id) {
      openYouTubeSearch(value);
      return;
    }
    const existing = [...tracks, ...history, ...searchResults].find((track) => track.id === id);
    const track: Track = existing ?? {
      id,
      title: "Nueva canción",
      artist: "YouTube",
      url: `https://music.youtube.com/watch?v=${id}`,
      addedAt: Date.now(),
    };
    void fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`).then((response) => response.ok ? response.json() : null).then((meta) => { if (meta?.title) { const enriched = { ...track, title: meta.title, artist: meta.author_name ?? track.artist }; setCurrent((value) => value?.id === id ? enriched : value); setTracks((items) => items.some((item) => item.id === id) ? items.map((item) => item.id === id ? enriched : item) : [enriched, ...items]); setHistory((items) => items.map((item) => item.id === id ? enriched : item)); setQueue((items) => items.map((item) => item.id === id ? enriched : item)); } }).catch(() => undefined);
    startTrack(track);
    setTracks((items) => items.some((item) => item.id === id) ? items : [track, ...items]);
    setQueue((items) => items.some((item) => item.id === id) ? items : [...items, track]);
    setPasteUrl("");
    setQuery("");
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    if (youtubeId(value)) addTrackFromUrl(value);
    else void searchYouTube(value);
  };

  const toggleSaved = (track: Track) => setTracks((items) =>
    items.some((item) => item.id === track.id)
      ? items.filter((item) => item.id !== track.id)
      : [track, ...items],
  );

  const createPlaylist = () => {
    const name = window.prompt("Nombre de la playlist");
    if (!name?.trim()) return;
    const playlist = { id: crypto.randomUUID(), name: name.trim(), trackIds: current ? [current.id] : [], createdAt: Date.now() };
    setPlaylists((items) => [playlist, ...items]);
    setActivePlaylist(playlist.id);
    setSection("library");
  };

  const clearLocalMusicData = () => {
    if (!window.confirm("¿Borrar favoritos, playlists e historial guardados en este dispositivo? Esta acción no afecta tu cuenta de YouTube.")) return;
    Object.values(STORAGE).forEach((key) => window.localStorage.removeItem(key));
    setTracks([]);
    setPlaylists([]);
    setHistory([]);
    setQueue([]);
    setCurrent(null);
    setActivePlaylist(null);
    setExpanded(false);
    setSection("home");
  };

  const addToPlaylist = (playlistId: string, track: Track) => {
    setPlaylists((items) => items.map((playlist) => playlist.id === playlistId
      ? { ...playlist, trackIds: playlist.trackIds.includes(track.id) ? playlist.trackIds : [...playlist.trackIds, track.id] }
      : playlist));
  };

  const shuffleQueue = () => setQueue((items) => {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
    }
    return shuffled;
  });

  const togglePlayback = () => {
    if (!playerRef.current) return;
    if (isPlaying) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  const playNext = () => {
    if (!queue.length || !current) return;
    const index = queue.findIndex((track) => track.id === current.id);
    startTrack(queue[(index + 1 + queue.length) % queue.length]);
  };
  const playPrevious = () => {
    if (!queue.length || !current) return;
    const index = queue.findIndex((track) => track.id === current.id);
    startTrack(queue[(index - 1 + queue.length) % queue.length]);
  };

  const saved = tracks.some((track) => track.id === currentId);
  const selectedPlaylist = playlists.find((playlist) => playlist.id === activePlaylist);
  const playlistTracks = selectedPlaylist ? selectedPlaylist.trackIds.map((id) => tracks.find((track) => track.id === id) ?? history.find((track) => track.id === id)).filter((track): track is Track => Boolean(track)) : [];
  const quickPicks = [...tracks, ...history].filter((track, index, all) => all.findIndex((item) => item.id === track.id) === index).slice(0, 8);

  const nav = [
    { id: "home" as const, label: "Inicio", icon: Home },
    { id: "search" as const, label: "Buscar", icon: Search },
    { id: "library" as const, label: "Tu biblioteca", icon: Library },
    { id: "downloads" as const, label: "Descargas", icon: Download },
  ];

  const trackCard = (track: Track, index: number) => (
    <article className="cnm-track-card" key={track.id}>
      <button className="cnm-cover-button" onClick={() => startTrack(track)} aria-label={`Reproducir ${track.title}`}>
        <img src={thumbnail(track.id)} alt="" loading="lazy" />
        <span><Play fill="currentColor" /></span>
      </button>
      <div className="cnm-track-meta">
        <button onClick={() => startTrack(track)} className="cnm-track-title">{track.title}</button>
        <span>{track.artist || "YouTube Music"}</span>
      </div>
      <button className="cnm-icon-button cnm-track-more" title="Añadir a playlist" onClick={() => playlists[0] && addToPlaylist(playlists[0].id, track)}><MoreHorizontal /></button>
    </article>
  );

  return (
    <AppShell studio>
      <div className="cnm-app">
        <aside className="cnm-sidebar">
          <div className="cnm-brand"><span className="cnm-brand-mark"><AudioLines /></span><span>CORNET <b>MUSIC</b></span></div>
          <nav className="cnm-primary-nav" aria-label="Cornet Music">
            {nav.map(({ id, label, icon: Icon }) => (
              <button key={id} className={section === id || (id === "library" && section === "now-playing" && expanded) ? "is-active" : ""} onClick={() => { setSection(id); setExpanded(false); }}>
                <Icon /><span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="cnm-sidebar-divider" />
          <div className="cnm-playlist-head"><span>PLAYLISTS</span><button onClick={createPlaylist} aria-label="Crear playlist"><Plus /></button></div>
          <div className="cnm-playlist-nav">
            {googleUser && <div className="cnm-google-connected"><img src={googleUser.picture ?? ""} alt="" /><span>{googleUser.name ?? googleUser.email ?? "Google conectado"}<small>Biblioteca de YouTube</small></span><button onClick={disconnectGoogle} title="Desconectar Google"><X /></button></div>}{playlists.map((playlist) => (
              <button key={playlist.id} className={activePlaylist === playlist.id ? "is-active" : ""} onClick={() => { setActivePlaylist(playlist.id); setSection("library"); }}>
                <span className="cnm-playlist-thumb"><ListMusic /></span><span className="cnm-playlist-name">{playlist.name}<small>{playlist.trackIds.length} canciones</small></span>
              </button>
            ))}
            {!playlists.length && <p className="cnm-sidebar-empty">Crea una playlist para organizar tu música.</p>}
          </div>
          <button className="cnm-google-connect" onClick={googleUser ? disconnectGoogle : connectGoogle}>{googleUser ? <><X /> Desconectar Google</> : <><span className="cnm-google-g">G</span> Conectar con Google</>}</button><a className="cnm-youtube-link" href="https://music.youtube.com/" target="_blank" rel="noreferrer"><Youtube />Abrir YouTube Music <ArrowUpRight /></a>
          <div className="cnm-sidebar-bottom"><span>Una experiencia de Cornet</span><span className="cnm-version">MUSIC / 01</span></div><div className="cnm-local-data"><span><i /> DATOS SOLO EN ESTE DISPOSITIVO</span><button onClick={clearLocalMusicData} title="Borrar los datos locales de Music"><Trash2 /> Borrar datos locales</button></div>
        </aside>

        <main className="cnm-main">
          <header className="cnm-topbar">
            <div className="cnm-window-controls"><span /><span /><span /></div>
            <form className="cnm-searchbar" onSubmit={submitSearch}>
              <Search />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="¿Qué quieres escuchar?" aria-label="Buscar música o pegar un enlace" />
              <button type="submit">Buscar</button>
            </form>
            <button onClick={googleUser ? disconnectGoogle : connectGoogle} className="cnm-account-link" aria-label={googleUser ? "Desconectar Google" : "Conectar Google"}>{googleUser?.picture ? <img src={googleUser.picture} alt="" /> : <ExternalLink />}</button>
          </header>

          {section === "home" && (
            <div className="cnm-page-content">
              <div className="cnm-page-title"><div><span className="cnm-kicker">TU ESPACIO SONORO</span><h1>Inicio</h1><p>Vuelve a tus canciones y descubre algo nuevo.</p></div><span className="cnm-date-mark"><Disc3 /> CORNET MUSIC</span></div>
              <section className="cnm-section">
                <div className="cnm-section-heading"><div><span>REPRODUCCIÓN RECIENTE</span><h2>Escucha de nuevo</h2></div><button onClick={() => setSection("library")}>Ver biblioteca <ArrowUpRight /></button></div>
                {quickPicks.length ? <div className="cnm-card-grid">{quickPicks.map(trackCard)}</div> : (
                  <div className="cnm-welcome-panel"><div className="cnm-welcome-art"><AudioLines /></div><div><span>EMPIEZA A ESCUCHAR</span><h2>Tu música, en un solo lugar.</h2><p>Pega un enlace de YouTube o busca algo en YouTube Music para empezar tu biblioteca.</p><form onSubmit={(event) => { event.preventDefault(); addTrackFromUrl(pasteUrl); }}><Input value={pasteUrl} onChange={(event) => setPasteUrl(event.target.value)} placeholder="Pega un enlace de YouTube Music…" /><Button type="submit">Reproducir <Play /></Button></form></div></div>
                )}
              </section>
              <section className="cnm-section">
                <div className="cnm-section-heading"><div><span>HECHO PARA TI</span><h2>Atajos musicales</h2></div></div>
                <div className="cnm-mix-grid">
                  <button onClick={() => setSection("library")}><span className="cnm-mix-art cnm-mix-liked"><Heart /></span><span><b>Me gusta</b><small>{tracks.length} canciones guardadas</small></span><Play /></button>
                  <button onClick={() => setSection("library")}><span className="cnm-mix-art cnm-mix-history"><Radio /></span><span><b>Tu historial</b><small>{history.length} reproducciones recientes</small></span><Play /></button>
                  <button onClick={createPlaylist}><span className="cnm-mix-art cnm-mix-create"><Plus /></span><span><b>Nueva playlist</b><small>Organiza tus canciones</small></span><Plus /></button>
                </div>
              </section>
              <section className="cnm-section cnm-link-panel">
                <div><span>DESCUBRE MÁS</span><h2>Explora millones de canciones</h2><p>Busca canciones, artistas y álbumes. Los resultados aparecen aquí y puedes reproducirlos con el reproductor integrado de YouTube.</p></div>
                <a href="https://music.youtube.com/" target="_blank" rel="noreferrer">Explorar catálogo <ArrowUpRight /></a>
              </section>
            </div>
          )}

          {section === "search" && (
            <div className="cnm-page-content">
              <div className="cnm-page-title"><div><span className="cnm-kicker">ENCUENTRA TU PRÓXIMA CANCIÓN</span><h1>Buscar música</h1><p>Busca en YouTube Music o pega un enlace para reproducirlo aquí.</p></div></div>
              <form className="cnm-search-large" onSubmit={submitSearch}><Search /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Canciones, artistas, álbumes o enlaces…" /><Button type="submit">Buscar canciones <Search /></Button></form>
              {searchLoading && <div className="cnm-search-status">Buscando canciones en YouTube Music…</div>}
              {searchError && <div className="cnm-search-error"><b>No se pudo completar la búsqueda</b><p>{searchError}</p>{!import.meta.env.VITE_YOUTUBE_API_KEY && <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">Configurar YouTube Data API v3 <ArrowUpRight /></a>}</div>}
              {!!searchResults.length && <section className="cnm-section"><div className="cnm-section-heading"><div><span>YOUTUBE MUSIC</span><h2>Resultados de búsqueda</h2></div><span>{searchResults.length} canciones</span></div><div className="cnm-search-results">{searchResults.map((track, index) => <div className="cnm-search-result" key={track.id}><span className="cnm-row-index">{String(index + 1).padStart(2,"0")}</span><img src={thumbnail(track.id)} alt="" /><button className="cnm-row-track" onClick={() => { setQueue((items) => items.some((item) => item.id === track.id) ? items : [...items, track]); startTrack(track); }}><b>{track.title}</b><small>{track.artist}</small></button><button className="cnm-result-play" onClick={() => { setQueue((items) => items.some((item) => item.id === track.id) ? items : [...items, track]); startTrack(track); }}><Play /></button><button className="cnm-icon-button" onClick={() => toggleSaved(track)} title="Guardar canción"><Heart /></button></div>)}</div></section>}

              <form className="cnm-paste-card" onSubmit={(event) => { event.preventDefault(); addTrackFromUrl(pasteUrl); }}><div><Youtube /><span><b>Reproducir desde un enlace</b><small>Admite enlaces de YouTube, YouTube Music y youtu.be.</small></span></div><Input value={pasteUrl} onChange={(event) => setPasteUrl(event.target.value)} placeholder="https://music.youtube.com/watch?v=…" /><Button type="submit">Reproducir <Play /></Button></form>
            </div>
          )}

          {section === "library" && (
            <div className="cnm-page-content">
              <div className="cnm-page-title"><div><span className="cnm-kicker">TU COLECCIÓN PERSONAL</span><h1>{selectedPlaylist?.name ?? "Tu biblioteca"}</h1><p>{selectedPlaylist ? `${playlistTracks.length} canciones en esta playlist` : `${tracks.length} favoritos · ${history.length} reproducciones recientes`}</p></div><Button onClick={createPlaylist} className="cnm-accent-button"><Plus /> Nueva playlist</Button></div>
              {selectedPlaylist && <button className="cnm-back-link" onClick={() => setActivePlaylist(null)}><ChevronDown /> Volver a biblioteca</button>}
              <section className="cnm-section"><div className="cnm-section-heading"><div><span>BIBLIOTECA PERSONAL</span><h2>{selectedPlaylist ? "Canciones de la playlist" : "Me gusta"}</h2></div></div>{!googleUser ? <div className="cnm-google-library"><b>Tu biblioteca de YouTube</b><p>Conecta Google para ver tus playlists y vídeos que te gustan. Cornet no guardará tu cuenta ni estos datos en sus servidores.</p><Button onClick={connectGoogle}>Continuar con Google</Button></div> : <><div className="cnm-google-library-head"><img src={googleUser.picture ?? ""} alt="" /><span><b>{googleUser.name ?? "Google conectado"}</b><small>{googleUser.email}</small></span><Button variant="outline" onClick={disconnectGoogle}>Desconectar</Button></div><div className="cnm-google-playlists">{googlePlaylists.map((playlist) => <button key={playlist.id} onClick={() => void loadGooglePlaylistTracks(playlist.id)}><ListMusic /><span><b>{playlist.snippet.title}</b><small>{playlist.contentDetails?.itemCount ?? 0} vídeos</small></span></button>)}</div><div className="cnm-section-heading"><div><span>DE TU CUENTA</span><h2>Vídeos que te gustan</h2></div></div>{googleLoading && <p className="cnm-muted-note">Cargando biblioteca de Google…</p>}{googleError && <p className="cnm-search-error">{googleError}</p>}</>}
                {(googleUser ? googleTracks : selectedPlaylist ? playlistTracks : tracks).length ? <div className="cnm-list-table">{(googleUser ? googleTracks : selectedPlaylist ? playlistTracks : tracks).map((track, index) => <div className="cnm-list-row" key={track.id}><span className="cnm-row-index">{String(index + 1).padStart(2, "0")}</span><img src={thumbnail(track.id)} alt="" /><button className="cnm-row-track" onClick={() => startTrack(track)}><b>{track.title}</b><small>{track.artist}</small></button><span className="cnm-row-source">YouTube</span><button className="cnm-icon-button" onClick={() => startTrack(track)} title="Reproducir"><Play /></button></div>)}</div> : <div className="cnm-empty-state"><Heart /><b>Tu biblioteca está esperando.</b><p>Reproduce una canción desde un enlace y guárdala para encontrarla aquí.</p><Button onClick={() => setSection("search")}>Buscar música <Search /></Button></div>}
              </section>
              {!selectedPlaylist && <section className="cnm-section"><div className="cnm-section-heading"><div><span>ACTIVIDAD</span><h2>Escuchado recientemente</h2></div></div>{history.length ? <div className="cnm-list-table">{history.slice(0, 8).map((track, index) => <div className="cnm-list-row" key={track.id}><span className="cnm-row-index">{String(index + 1).padStart(2, "0")}</span><img src={thumbnail(track.id)} alt="" /><button className="cnm-row-track" onClick={() => startTrack(track)}><b>{track.title}</b><small>{track.artist}</small></button><span className="cnm-row-source">Reciente</span><button className="cnm-icon-button" onClick={() => startTrack(track)}><Play /></button></div>)}</div> : <p className="cnm-muted-note">Tu historial aparecerá aquí.</p>}</section>}
            </div>
          )}

          {section === "downloads" && (
            <div className="cnm-page-content"><div className="cnm-page-title"><div><span className="cnm-kicker">SIN CONEXIÓN</span><h1>Descargas</h1><p>La descarga offline no está disponible en esta integración.</p></div></div><div className="cnm-empty-state cnm-download-state"><Download /><b>Escucha sin conexión, próximamente</b><p>YouTube Music gestiona las descargas offline dentro de su propia aplicación y según tu suscripción.</p><a href="https://music.youtube.com/" target="_blank" rel="noreferrer">Abrir YouTube Music <ArrowUpRight /></a></div></div>
          )}

          {current && (
            <div className={`cnm-now-playing-page ${section !== "now-playing" ? "is-backgrounded" : ""}`}>
              <div className="cnm-now-top"><button onClick={() => setSection("home")}><ChevronDown /> Volver a escuchar</button><span>REPRODUCIENDO EN CORNET MUSIC</span><button onClick={() => setExpanded(true)}><Sparkles /> Vista inmersiva</button></div>
              <div className="cnm-now-layout">
                <div className="cnm-now-art-column"><div className="cnm-now-art"><img src={thumbnail(current.id)} alt={current.title} /></div><div className="cnm-now-track"><div><b>{current.title}</b><span>{current.artist}</span></div><button className={saved ? "is-liked" : ""} onClick={() => toggleSaved(current)} aria-label="Me gusta"><Heart fill={saved ? "currentColor" : "none"} /></button></div><div className="cnm-now-player"><div ref={playerMountRef} className="cnm-youtube-player" aria-label="Reproductor oficial de YouTube" /></div><div className="cnm-now-actions"><button onClick={playPrevious}><SkipBack />Anterior</button><button onClick={shuffleQueue}><Shuffle />Aleatorio</button><button onClick={playNext}>Siguiente<SkipForward /></button></div></div>
                <div className="cnm-now-side"><div className="cnm-lyrics-heading"><span>LETRAS Y DETALLES</span><MoreHorizontal /></div><div className="cnm-lyrics-panel">{lyricsLoading ? <div className="cnm-lyrics-state"><AudioLines /><b>Buscando letras…</b></div> : lyricsError ? <div className="cnm-lyrics-state"><AudioLines /><b>No se pudieron cargar las letras</b><p>{lyricsError}</p></div> : lyrics?.instrumental ? <div className="cnm-lyrics-state"><AudioLines /><b>Esta pista es instrumental</b></div> : lyrics?.synced.length ? <div className="cnm-lyrics-lines">{lyrics.synced.map((line,index) => <p key={index} className={currentTime >= line.time && currentTime < (lyrics.synced[index+1]?.time ?? Infinity) ? "is-current" : ""}>{line.text}</p>)}</div> : lyrics?.plain ? <pre className="cnm-lyrics-plain">{lyrics.plain}</pre> : <div className="cnm-lyrics-state"><AudioLines /><b>No encontramos letras para esta canción</b><p>Prueba con el nombre exacto de la canción y el artista.</p></div>}</div><div className="cnm-queue-card"><div><b>Tu cola</b><span>{queue.length} canciones</span></div>{queue.slice(0, 5).map((track, index) => <button key={track.id} onClick={() => startTrack(track)}><img src={thumbnail(track.id)} alt="" /><span><b>{track.title}</b><small>{track.artist}</small></span>{index === queue.findIndex((item) => item.id === current.id) ? <AudioLines /> : <Play />}</button>)}</div></div>
              </div>
            </div>
          )}
        </main>

        {current && <div className="cnm-mini-player">
          <button className="cnm-mini-current" onClick={() => setSection("now-playing")}><img src={thumbnail(current.id)} alt="" /><span><b>{current.title}</b><small>{current.artist}</small></span></button>
          <div className="cnm-mini-center"><button onClick={playPrevious} aria-label="Anterior"><SkipBack /></button><button className="cnm-mini-open" onClick={togglePlayback} aria-label={isPlaying ? "Pausar" : "Reproducir"}>{isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><button onClick={playNext} aria-label="Siguiente"><SkipForward /></button></div>
          <div className="cnm-mini-right"><button onClick={() => toggleSaved(current)} aria-label="Me gusta"><Heart fill={saved ? "currentColor" : "none"} /></button><button onClick={() => setExpanded(true)} aria-label="Ampliar reproductor"><Sparkles /></button><a href={current.url} target="_blank" rel="noreferrer" aria-label="Abrir en YouTube Music"><ExternalLink /></a></div>
          <button className="cnm-mini-expand" onClick={() => setSection("now-playing")} aria-label="Ver ahora suena"><ChevronDown /></button>
        </div>}

        {expanded && current && <div className="cnm-immersive" role="dialog" aria-modal="true" aria-label="Reproductor ampliado">
          <button className="cnm-immersive-close" onClick={() => setExpanded(false)} aria-label="Cerrar"><X /></button>
          <div className="cnm-immersive-backdrop" style={{ backgroundImage: `linear-gradient(90deg,rgba(10,10,13,.92),rgba(10,10,13,.54)),url(${thumbnail(current.id)})` }} />
          <div className="cnm-immersive-content"><img src={thumbnail(current.id)} alt="" /><div><span>AHORA SUENA</span><h2>{current.title}</h2><p>{current.artist}</p><div className="cnm-immersive-lyrics"><b>{lyrics?.synced.find((line,index) => currentTime >= line.time && currentTime < (lyrics.synced[index+1]?.time ?? Infinity))?.text ?? lyrics?.plain?.split("\\n")[0] ?? "La música en primer plano."}</b><small>{lyricsLoading ? "Buscando letras…" : lyricsError || "Letras proporcionadas por LRCLIB"}</small></div><div className="cnm-immersive-controls"><button onClick={playPrevious}><SkipBack /></button><button onClick={togglePlayback}>{isPlaying ? <Pause /> : <Play />}</button><button onClick={playNext}><SkipForward /></button></div><a href={current.url} target="_blank" rel="noreferrer">Abrir en YouTube Music <ArrowUpRight /></a></div></div>
        </div>}
      </div>
    </AppShell>
  );
}
