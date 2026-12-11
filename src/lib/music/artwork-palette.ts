export async function extractArtworkPalette(source: string): Promise<string | null> {
  if (!source || typeof window === "undefined") return null;
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 32;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return resolve(null);
        context.drawImage(image, 0, 0, 32, 32);
        const pixels = context.getImageData(0, 0, 32, 32).data;
        let red = 0, green = 0, blue = 0, weightTotal = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          const alpha = pixels[index + 3] / 255;
          if (alpha < 0.5) continue;
          const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          const brightness = (r + g + b) / 3;
          const weight = alpha * (0.25 + saturation) * (0.35 + Math.min(brightness, 220) / 220);
          red += r * weight; green += g * weight; blue += b * weight; weightTotal += weight;
        }
        if (!weightTotal) return resolve(null);
        const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value / weightTotal)));
        resolve(`rgb(${channel(red)}, ${channel(green)}, ${channel(blue)})`);
      } catch {
        // Cross-origin images without canvas permission fall back to the default theme.
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = source;
  });
}
