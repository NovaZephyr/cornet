import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ExternalLink, Heart, ListMusic, Music2, Play, Search, SkipBack,
  SkipForward, Youtube,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/components/cornet-music.css";

export const Route = createFileRoute("/music")({ component: MusicPage });

type SavedTrack = { id: string; title: string; url: string; savedAt: number };

function getYouTubeId(value: string): string | null {
  const input = value.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0]?.slice(0, 11) ?? null;
    if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
      const fromQuery = url.searchParams.get("v");
      if (fromQuery) return fromQuery.slice(0, 11);
      const parts = url.pathname.split("/").filter(Boolean);
      const marker = parts.findIndex((part) => ["embed", "shorts", "live"].includes(part));
      if (marker >= 0 && parts[marker + 1]) return parts[marker + 1].slice(0, 11);
    }
  } catch {
    return null;
  }
  return null;
}

function MusicPage() {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [videoId, setVideoId] = useState("");
  const [title, setTitle] = useState("");
  const [saved, setSaved] = useState<SavedTrack[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("cornet-music-library-v1");
      if (raw) setSaved(JSON.parse(raw) as SavedTrack[]);
    } catch {
      setSaved([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem("cornet-music-library-v1", JSON.stringify(saved));
  }, [saved, ready]);

  const embedUrl = useMemo(
    () => videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0` : "",
    [videoId],
  );

  const openSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    window.open(`https://music.youtube.com/search?q=${encodeURIComponent(clean)}`, "_blank", "noopener,noreferrer");
  };

  const playSource = (value: string, label?: string) => {
    const id = getYouTubeId(value);
    if (!id) {
      setQuery(value);
      openSearch(value);
      return;
    }
    setSource(value);
    setVideoId(id);
    setTitle(label || "Reproducción de YouTube");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = source.trim() || query.trim();
    if (!value) return;
    if (getYouTubeId(value)) playSource(value);
    else openSearch(value);
  };

  const saveCurrent = () => {
    if (!videoId) return;
    const url = source || `https://music.youtube.com/watch?v=${videoId}`;
    setSaved((items) => items.some((item) => item.id === videoId)
      ? items
      : [{ id: videoId, title: title || "Mi canción", url, savedAt: Date.now() }, ...items]);
  };

  const isSaved = saved.some((item) => item.id === videoId);

  return (
    <AppShell>
      <main className="cn-music-page">
        <header className="cn-music-heading">
          <div className="cn-music-heading-icon"><Music2 /></div>
          <div>
            <p className="cn-music-eyebrow">CORNET · AUDIO</p>
            <h1>Cornet Music</h1>
            <p>Tu espacio para descubrir y escuchar música.</p>
          </div>
        </header>

        <form className="cn-music-search" onSubmit={handleSubmit}>
          <Search aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca una canción, artista o pega un enlace de YouTube Music"
            aria-label="Buscar música o pegar enlace de YouTube"
          />
          <Button type="submit" className="rounded-full"><Search className="mr-2 h-4 w-4" />Buscar</Button>
        </form>

        <div className="cn-music-content">
          <section className="cn-music-main-column">
            <div className="cn-music-section-heading">
              <div><span>REPRODUCTOR</span><h2>Escuchando ahora</h2></div>
              {videoId && <Button variant="ghost" size="sm" onClick={saveCurrent} disabled={isSaved}><Heart className="mr-2 h-4 w-4" />{isSaved ? "Guardado" : "Guardar"}</Button>}
            </div>

            <div className="cn-music-player-card">
              {embedUrl ? (
                <>
                  <div className="cn-music-embed-wrap">
                    <iframe
                      key={videoId}
                      src={embedUrl}
                      title="Reproductor de YouTube para Cornet Music"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                  <div className="cn-music-now-playing">
                    <div className="cn-music-artwork"><Music2 /></div>
                    <div className="cn-music-track-copy"><strong>{title || "Reproducción de YouTube"}</strong><span>Reproduciendo mediante el reproductor oficial de YouTube</span></div>
                    <Button variant="ghost" size="icon" aria-label="Guardar canción" onClick={saveCurrent} disabled={isSaved}><Heart className={isSaved ? "fill-current text-primary" : ""} /></Button>
                  </div>
                </>
              ) : (
                <div className="cn-music-empty-player">
                  <div className="cn-music-empty-art"><Music2 /></div>
                  <h3>¿Qué quieres escuchar?</h3>
                  <p>Busca en YouTube Music o pega aquí el enlace de una canción, álbum o video musical.</p>
                  <Button onClick={() => openSearch(query || "música")} className="rounded-full"><Youtube className="mr-2 h-4 w-4" />Explorar YouTube Music</Button>
                </div>
              )}
              <div className="cn-music-player-footer">
                <span><span className="cn-music-live-dot" /> {videoId ? "REPRODUCTOR ACTIVO" : "LISTO PARA REPRODUCIR"}</span>
                <span>Contenido servido por YouTube</span>
              </div>
            </div>

            <section className="cn-music-tip">
              <Youtube />
              <div><strong>Conecta con YouTube Music</strong><p>Busca música en YouTube Music y abre una canción. Copia su enlace para reproducirla aquí con el reproductor oficial.</p></div>
              <a href="https://music.youtube.com/" target="_blank" rel="noreferrer">Abrir <ExternalLink /></a>
            </section>
          </section>

          <aside className="cn-music-library">
            <div className="cn-music-section-heading">
              <div><span>TU COLECCIÓN</span><h2><ListMusic className="inline h-5 w-5 mr-2" />Biblioteca</h2></div>
              <span className="cn-music-count">{saved.length}</span>
            </div>
            {saved.length ? (
              <div className="cn-music-saved-list">
                {saved.map((track) => (
                  <article className="cn-music-saved-track" key={track.id}>
                    <button className="cn-music-saved-play" onClick={() => playSource(track.url, track.title)} aria-label={`Reproducir ${track.title}`}><Play /></button>
                    <div><strong>{track.title}</strong><span>YouTube Music</span></div>
                    <button className="cn-music-remove" onClick={() => setSaved((items) => items.filter((item) => item.id !== track.id))} aria-label={`Quitar ${track.title}`}>×</button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="cn-music-library-empty"><Heart /><strong>Tus favoritos aparecerán aquí</strong><p>Cuando estés reproduciendo una canción, pulsa Guardar para añadirla a tu biblioteca.</p></div>
            )}
          </aside>
        </div>

        <footer className="cn-music-disclaimer">
          <span> <SkipBack /> </span>
          <p>Cornet Music utiliza el reproductor insertado de YouTube. La disponibilidad, anuncios, restricciones de reproducción y controles dependen de YouTube.</p>
          <span><SkipForward /></span>
        </footer>
      </main>
    </AppShell>
  );
}
