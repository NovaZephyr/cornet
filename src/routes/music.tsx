import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Album, ArrowUpRight, AudioLines, ChevronDown, Disc3, Download, ExternalLink,
  Heart, Home, Library, ListMusic, MoreHorizontal, Music2, Pause, Play, Plus,
  Radio, Search, Settings2, Shuffle, SkipBack, SkipForward, Sparkles, Trash2, X, Youtube,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/components/cornet-music.css";

export const Route = createFileRoute("/music")({ component: MusicPage });

type Track = { id: string; title: string; artist: string; url: string; addedAt: number };
type Playlist = { id: string; name: string; trackIds: string[]; createdAt: number };
type Section = "home" | "search" | "library" | "downloads" | "now-playing";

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

  const currentId = current?.id ?? "";
  const thumbnail = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
  const embed = useMemo(() => currentId
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(currentId)}?autoplay=1&playsinline=1&rel=0`
    : "", [currentId]);

  const openYouTubeSearch = (term: string) => {
    const value = term.trim();
    if (!value) return;
    window.open(`https://music.youtube.com/search?q=${encodeURIComponent(value)}`, "_blank", "noopener,noreferrer");
  };

  const startTrack = (track: Track, addToHistory = true) => {
    setCurrent(track);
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
    const existing = [...tracks, ...history].find((track) => track.id === id);
    const track: Track = existing ?? {
      id,
      title: "Nueva canción",
      artist: "YouTube",
      url: `https://music.youtube.com/watch?v=${id}`,
      addedAt: Date.now(),
    };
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
    else {
      setSection("search");
      openYouTubeSearch(value);
    }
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
    <AppShell fullscreen>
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
            {playlists.map((playlist) => (
              <button key={playlist.id} className={activePlaylist === playlist.id ? "is-active" : ""} onClick={() => { setActivePlaylist(playlist.id); setSection("library"); }}>
                <span className="cnm-playlist-thumb"><ListMusic /></span><span className="cnm-playlist-name">{playlist.name}<small>{playlist.trackIds.length} canciones</small></span>
              </button>
            ))}
            {!playlists.length && <p className="cnm-sidebar-empty">Crea una playlist para organizar tu música.</p>}
          </div>
          <a className="cnm-youtube-link" href="https://music.youtube.com/" target="_blank" rel="noreferrer"><Youtube />Abrir YouTube Music <ArrowUpRight /></a>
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
            <a href="https://music.youtube.com/" target="_blank" rel="noreferrer" className="cnm-account-link" aria-label="Abrir YouTube Music"><ExternalLink /></a>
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
                <div><span>DESCUBRE MÁS</span><h2>Explora millones de canciones</h2><p>La búsqueda y el catálogo pertenecen a YouTube Music. Abre su experiencia para encontrar música y vuelve aquí para reproducir enlaces compatibles.</p></div>
                <a href="https://music.youtube.com/" target="_blank" rel="noreferrer">Explorar catálogo <ArrowUpRight /></a>
              </section>
            </div>
          )}

          {section === "search" && (
            <div className="cnm-page-content">
              <div className="cnm-page-title"><div><span className="cnm-kicker">ENCUENTRA TU PRÓXIMA CANCIÓN</span><h1>Buscar música</h1><p>Busca en YouTube Music o pega un enlace para reproducirlo aquí.</p></div></div>
              <form className="cnm-search-large" onSubmit={submitSearch}><Search /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Canciones, artistas, álbumes o enlaces…" /><Button type="submit">Buscar en YouTube Music <ArrowUpRight /></Button></form>
              <form className="cnm-paste-card" onSubmit={(event) => { event.preventDefault(); addTrackFromUrl(pasteUrl); }}><div><Youtube /><span><b>Reproducir desde un enlace</b><small>Admite enlaces de YouTube, YouTube Music y youtu.be.</small></span></div><Input value={pasteUrl} onChange={(event) => setPasteUrl(event.target.value)} placeholder="https://music.youtube.com/watch?v=…" /><Button type="submit">Reproducir <Play /></Button></form>
            </div>
          )}

          {section === "library" && (
            <div className="cnm-page-content">
              <div className="cnm-page-title"><div><span className="cnm-kicker">TU COLECCIÓN PERSONAL</span><h1>{selectedPlaylist?.name ?? "Tu biblioteca"}</h1><p>{selectedPlaylist ? `${playlistTracks.length} canciones en esta playlist` : `${tracks.length} favoritos · ${history.length} reproducciones recientes`}</p></div><Button onClick={createPlaylist} className="cnm-accent-button"><Plus /> Nueva playlist</Button></div>
              {selectedPlaylist && <button className="cnm-back-link" onClick={() => setActivePlaylist(null)}><ChevronDown /> Volver a biblioteca</button>}
              <section className="cnm-section"><div className="cnm-section-heading"><div><span>GUARDADAS</span><h2>{selectedPlaylist ? "Canciones de la playlist" : "Me gusta"}</h2></div></div>
                {(selectedPlaylist ? playlistTracks : tracks).length ? <div className="cnm-list-table">{(selectedPlaylist ? playlistTracks : tracks).map((track, index) => <div className="cnm-list-row" key={track.id}><span className="cnm-row-index">{String(index + 1).padStart(2, "0")}</span><img src={thumbnail(track.id)} alt="" /><button className="cnm-row-track" onClick={() => startTrack(track)}><b>{track.title}</b><small>{track.artist}</small></button><span className="cnm-row-source">YouTube</span><button className="cnm-icon-button" onClick={() => toggleSaved(track)} title="Quitar de Me gusta"><Heart /></button></div>)}</div> : <div className="cnm-empty-state"><Heart /><b>Tu biblioteca está esperando.</b><p>Reproduce una canción desde un enlace y guárdala para encontrarla aquí.</p><Button onClick={() => setSection("search")}>Buscar música <Search /></Button></div>}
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
                <div className="cnm-now-art-column"><div className="cnm-now-art"><img src={thumbnail(current.id)} alt={current.title} /></div><div className="cnm-now-track"><div><b>{current.title}</b><span>{current.artist}</span></div><button className={saved ? "is-liked" : ""} onClick={() => toggleSaved(current)} aria-label="Me gusta"><Heart fill={saved ? "currentColor" : "none"} /></button></div><div className="cnm-now-player"><iframe key={current.id} src={embed} title="Reproductor oficial de YouTube" allow="autoplay; encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div><div className="cnm-now-actions"><button onClick={playPrevious}><SkipBack />Anterior</button><button onClick={shuffleQueue}><Shuffle />Aleatorio</button><button onClick={playNext}>Siguiente<SkipForward /></button></div></div>
                <div className="cnm-now-side"><div className="cnm-lyrics-heading"><span>LETRAS Y DETALLES</span><MoreHorizontal /></div><div className="cnm-lyrics-placeholder"><AudioLines /><b>Deja que la música hable.</b><p>Las letras sincronizadas no están disponibles mediante el reproductor insertado. Puedes consultar la información de la canción en YouTube Music.</p><a href={current.url} target="_blank" rel="noreferrer">Abrir canción en YouTube Music <ArrowUpRight /></a></div><div className="cnm-queue-card"><div><b>Tu cola</b><span>{queue.length} canciones</span></div>{queue.slice(0, 5).map((track, index) => <button key={track.id} onClick={() => startTrack(track)}><img src={thumbnail(track.id)} alt="" /><span><b>{track.title}</b><small>{track.artist}</small></span>{index === queue.findIndex((item) => item.id === current.id) ? <AudioLines /> : <Play />}</button>)}</div></div>
              </div>
            </div>
          )}
        </main>

        {current && <div className="cnm-mini-player">
          <button className="cnm-mini-current" onClick={() => setSection("now-playing")}><img src={thumbnail(current.id)} alt="" /><span><b>{current.title}</b><small>{current.artist}</small></span></button>
          <div className="cnm-mini-center"><button onClick={playPrevious} aria-label="Anterior"><SkipBack /></button><button className="cnm-mini-open" onClick={() => setSection("now-playing")} aria-label="Abrir reproductor"><Play fill="currentColor" /></button><button onClick={playNext} aria-label="Siguiente"><SkipForward /></button></div>
          <div className="cnm-mini-right"><button onClick={() => toggleSaved(current)} aria-label="Me gusta"><Heart fill={saved ? "currentColor" : "none"} /></button><button onClick={() => setExpanded(true)} aria-label="Ampliar reproductor"><Sparkles /></button><a href={current.url} target="_blank" rel="noreferrer" aria-label="Abrir en YouTube Music"><ExternalLink /></a></div>
          <button className="cnm-mini-expand" onClick={() => setSection("now-playing")} aria-label="Ver ahora suena"><ChevronDown /></button>
        </div>}

        {expanded && current && <div className="cnm-immersive" role="dialog" aria-modal="true" aria-label="Reproductor ampliado">
          <button className="cnm-immersive-close" onClick={() => setExpanded(false)} aria-label="Cerrar"><X /></button>
          <div className="cnm-immersive-backdrop" style={{ backgroundImage: `linear-gradient(90deg,rgba(10,10,13,.92),rgba(10,10,13,.54)),url(${thumbnail(current.id)})` }} />
          <div className="cnm-immersive-content"><img src={thumbnail(current.id)} alt="" /><div><span>AHORA SUENA</span><h2>{current.title}</h2><p>{current.artist}</p><div className="cnm-immersive-lyrics"><b>La música en primer plano.</b><small>Las letras no se pueden extraer del reproductor de YouTube.</small></div><div className="cnm-immersive-controls"><button onClick={playPrevious}><SkipBack /></button><button onClick={() => setExpanded(false)}><Pause /></button><button onClick={playNext}><SkipForward /></button></div><a href={current.url} target="_blank" rel="noreferrer">Abrir en YouTube Music <ArrowUpRight /></a></div></div>
        </div>}
      </div>
    </AppShell>
  );
}
