export type YouTubePlayerState = -1 | 0 | 1 | 2 | 3 | 5;

export type YouTubePlayerEvent = { target: YouTubePlayer };
export type YouTubeStateEvent = YouTubePlayerEvent & { data: YouTubePlayerState };
export type YouTubePlayer = {
  loadVideoById(videoId: string): void;
  cueVideoById(videoId: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): YouTubePlayerState;
  destroy(): void;
};
export type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: YouTubePlayerEvent) => void;
        onStateChange?: (event: YouTubeStateEvent) => void;
        onError?: (event: YouTubePlayerEvent & { data: number }) => void;
      };
    },
  ) => YouTubePlayer;
};
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YouTubeApi> | null = null;

/** Loads the official IFrame Player API once per page. */
export function loadYouTubeIframeApi(): Promise<YouTubeApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("YouTube solo está disponible en el navegador."));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      apiPromise = null;
      reject(new Error("YouTube tardó demasiado en cargar. Comprueba tu conexión e inténtalo de nuevo."));
    }, 15000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      previousCallback?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error("La API de reproducción de YouTube no está disponible."));
    };

    const existing = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        apiPromise = null;
        reject(new Error("No se pudo cargar el reproductor de YouTube."));
      };
      document.head.appendChild(script);
    }
  });
  return apiPromise;
}
