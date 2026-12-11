import { getGlassEngine, type GlassEngine, type GlassLens, type GlassView, type Rgb } from "../../engine";
import type { LensState } from "./physics";
import { glassTokens, type GlassTokens } from "./tokens";

export type GlassViewStats = { renders: number; ms: number };

export type GlassCanvasLens = LensState;

export type GlassViewSpec = {
  width: number;
  height: number;
  unit: number;
  cursorLight: boolean;
  step: (dt: number, reducedMotion: boolean) => boolean;
  draw: (
    background: CanvasRenderingContext2D,
    foreground: CanvasRenderingContext2D,
    tokens: GlassTokens,
  ) => GlassCanvasLens | null;
};

export type GlassViewHandle = {
  dispose: () => void;
  invalidate: () => void;
  stats: () => GlassViewStats;
};

function readTokens(canvas: HTMLCanvasElement): GlassTokens {
  const themed = canvas.closest<HTMLElement>("[data-theme]")?.getAttribute("data-theme");
  if (themed === "light" || themed === "dark") return glassTokens[themed];

  const dark =
    canvas.closest<HTMLElement>(".dark") !== null ||
    document.documentElement.classList.contains("dark") ||
    document.body.classList.contains("dark");
  return glassTokens[dark ? "dark" : "light"];
}

function toRgb(engine: GlassEngine, color: string): Rgb {
  const [red, green, blue] = engine.resolveColor(color);
  return [red, green, blue];
}

async function createView(
  canvas: HTMLCanvasElement,
  readSpec: () => GlassViewSpec,
): Promise<GlassViewHandle> {
  const context = canvas.getContext("2d");
  const backgroundCanvas = document.createElement("canvas");
  const foregroundCanvas = document.createElement("canvas");
  const background = backgroundCanvas.getContext("2d");
  const foreground = foregroundCanvas.getContext("2d");
  if (!context || !background || !foreground) throw new Error("Canvas rendering is unavailable");

  const engine = getGlassEngine();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let view: GlassView | null = null;
  let fallback = engine === null;
  let disposed = false;
  let contentDirty = true;
  let pixelRatio = Math.max(1, window.devicePixelRatio || 1);
  let cssWidth = 0;
  let cssHeight = 0;
  let tokens = readTokens(canvas);
  let lensState: GlassCanvasLens | null = null;
  let renders = 0;
  let renderMs = 0;
  let fallbackFrame = 0;
  let lastFrameTime = 0;

  const fitCanvases = (spec: GlassViewSpec) => {
    const width = Number.isFinite(spec.width) ? Math.max(0, spec.width) : 0;
    const height = Number.isFinite(spec.height) ? Math.max(0, spec.height) : 0;
    const nextRatio = Math.max(1, window.devicePixelRatio || 1);
    const bitmapWidth = Math.max(1, Math.round(width * nextRatio));
    const bitmapHeight = Math.max(1, Math.round(height * nextRatio));
    const changed =
      cssWidth !== width ||
      cssHeight !== height ||
      pixelRatio !== nextRatio ||
      canvas.width !== bitmapWidth ||
      canvas.height !== bitmapHeight;

    cssWidth = width;
    cssHeight = height;
    pixelRatio = nextRatio;
    if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
    if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
    if (backgroundCanvas.width !== bitmapWidth) backgroundCanvas.width = bitmapWidth;
    if (backgroundCanvas.height !== bitmapHeight) backgroundCanvas.height = bitmapHeight;
    if (foregroundCanvas.width !== bitmapWidth) foregroundCanvas.width = bitmapWidth;
    if (foregroundCanvas.height !== bitmapHeight) foregroundCanvas.height = bitmapHeight;

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    background.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    foreground.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (changed) contentDirty = true;
  };

  const paintLayers = () => {
    const spec = readSpec();
    fitCanvases(spec);
    const nextTokens = readTokens(canvas);
    if (nextTokens !== tokens) {
      tokens = nextTokens;
      contentDirty = true;
    }

    if (contentDirty) {
      const start = performance.now();
      background.clearRect(0, 0, cssWidth, cssHeight);
      foreground.clearRect(0, 0, cssWidth, cssHeight);
      lensState = cssWidth > 0 && cssHeight > 0 ? spec.draw(background, foreground, tokens) : null;
      renderMs = performance.now() - start;
      renders += 1;
      contentDirty = false;
    }

    return { spec, tokens, state: lensState, width: cssWidth, height: cssHeight };
  };

  const drawFallback = () => {
    const snapshot = paintLayers();
    const { state, spec, width, height, tokens: currentTokens } = snapshot;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    context.drawImage(backgroundCanvas, 0, 0, width, height);
    if (state && state.visible !== false) {
      const unit = Math.max(spec.unit, 0.001);
      const shapeWidth = Math.max(0, state.hx * unit * 2 * state.stretchX);
      const shapeHeight = Math.max(0, state.hy * unit * 2 * state.stretchY);
      if (shapeWidth > 0 && shapeHeight > 0) {
        const x = state.x * unit - shapeWidth / 2 + state.shiftX * unit;
        const y = state.y * unit - shapeHeight / 2;
        const radius = Math.max(0, Math.min(state.radius * unit, shapeHeight / 2));
        const gradient = context.createLinearGradient(x, y, x, y + shapeHeight);
        gradient.addColorStop(0, state.frostCenter ?? currentTokens.frostCenter);
        gradient.addColorStop(1, state.frostEdge ?? currentTokens.frostEdge);

        context.save();
        context.globalAlpha = 0.28 + Math.min(1, Math.max(0, state.frost)) * 0.5;
        context.shadowColor = currentTokens.well;
        context.shadowBlur = Math.max(0, state.shadowSoftness * unit);
        context.shadowOffsetY = state.shadowOffset * unit;
        context.fillStyle = gradient;
        context.beginPath();
        context.roundRect(x, y, shapeWidth, shapeHeight, radius);
        context.fill();
        context.restore();
      }
    }
    context.drawImage(foregroundCanvas, 0, 0, width, height);
  };

  const scheduleFallback = () => {
    if (disposed || !fallback || fallbackFrame) return;
    fallbackFrame = requestAnimationFrame(advanceFallback);
  };

  function advanceFallback(time: number) {
    fallbackFrame = 0;
    if (disposed || !fallback) return;
    const dt = lastFrameTime === 0 ? 0 : Math.min((time - lastFrameTime) / 1000, 0.05);
    lastFrameTime = time;
    const moving = readSpec().step(dt, reducedMotion.matches);
    if (moving) contentDirty = true;
    if (contentDirty) drawFallback();
    if (moving) scheduleFallback();
    else lastFrameTime = 0;
  }

  const invalidate = () => {
    if (disposed) return;
    contentDirty = true;
    if (view) view.dirty = true;
    if (fallback) scheduleFallback();
    else engine?.wake();
  };

  const activeView: GlassView = {
    canvas,
    ctx: context,
    dirty: true,
    visible: true,
    step: (dt, motionReduced) => {
      const moving = readSpec().step(dt, motionReduced || reducedMotion.matches);
      if (moving) contentDirty = true;
      return moving;
    },
    lens: () => {
      if (!engine || fallback) return null;
      const snapshot = paintLayers();
      const { spec, state, tokens: currentTokens, width, height } = snapshot;
      if (!state || state.visible === false || width <= 0 || height <= 0) return null;

      const unit = Math.max(spec.unit, 0.001);
      const cx = state.x * unit + state.shiftX * unit;
      const cy = state.y * unit;
      const rect = canvas.getBoundingClientRect();
      const surface = toRgb(engine, currentTokens.surface);
      const frost = toRgb(engine, state.frostCenter ?? currentTokens.surface);
      const edge = toRgb(engine, state.frostEdge ?? currentTokens.frostEdge);
      const halfWidth = Math.max(0, state.hx * unit * state.stretchX);
      const halfHeight = Math.max(0, state.hy * unit * state.stretchY);

      const lens: GlassLens = {
        left: 0,
        top: 0,
        width,
        height,
        unit,
        cx,
        cy,
        hx: halfWidth,
        hy: halfHeight,
        radius: Math.max(0, Math.min(state.radius * unit, halfHeight)),
        bodyX: state.shiftX * unit,
        bevel: state.bevel,
        shadow: state.shadowOpacity,
        shadowSoftness: state.shadowSoftness,
        shadowOffset: state.shadowOffset,
        strength: 1,
        color: frost,
        surface,
        edgeClear: 0,
        border: edge,
        borderAlpha: 0.35,
        borderWidth: 0.8,
        refraction: {
          paint: (back, front) => {
            back.clearRect(0, 0, width, height);
            front.clearRect(0, 0, width, height);
            back.drawImage(backgroundCanvas, 0, 0, width, height);
            front.drawImage(foregroundCanvas, 0, 0, width, height);
          },
          refract: state.refract,
          magnify: state.mag,
          dispersion: state.disp,
          blurCenter: state.blurCenter,
          blurEdge: state.blurEdge,
          frost: state.frost,
        },
        cursorLight: spec.cursorLight,
        pointerLight: spec.cursorLight,
        tune: {
          rim: state.rim,
          inner: state.inner,
          reflection: state.topRefl,
          caustic: state.caustic,
        },
        screenX: rect.left + cx,
        screenY: rect.top + cy,
      };
      return lens;
    },
    lost: () => {
      fallback = true;
      drawFallback();
      scheduleFallback();
    },
  };
  view = activeView;

  const resizeObserver = new ResizeObserver(() => {
    fitCanvases(readSpec());
    invalidate();
  });
  resizeObserver.observe(canvas);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

  const intersectionObserver = new IntersectionObserver((entries) => {
    const entry = entries[0];
    if (!entry || !view) return;
    view.visible = entry.isIntersecting;
    if (entry.isIntersecting) invalidate();
  });
  intersectionObserver.observe(canvas);

  const themeObserver = new MutationObserver(invalidate);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  if (document.body) {
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"] });
  }

  if (engine) engine.add(activeView);
  fitCanvases(readSpec());
  invalidate();

  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (fallbackFrame) cancelAnimationFrame(fallbackFrame);
      if (engine && view) engine.remove(view);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      context.clearRect(0, 0, cssWidth, cssHeight);
      background.clearRect(0, 0, cssWidth, cssHeight);
      foreground.clearRect(0, 0, cssWidth, cssHeight);
      view = null;
    },
    invalidate,
    stats: () => ({ renders, ms: renderMs }),
  };
}

const glassRuntime = { createView };

export function getGlassRuntime() {
  return glassRuntime;
}