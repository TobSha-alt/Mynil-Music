const paletteCache = new Map();

function clamp255(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function liftDarkRgb(r, g, b, minPeak = 110) {
  const peak = Math.max(r, g, b);
  if (peak <= 0) return [minPeak, minPeak, minPeak];
  if (peak < minPeak) {
    const scale = minPeak / peak;
    return [clamp255(r * scale), clamp255(g * scale), clamp255(b * scale)];
  }
  return [clamp255(r), clamp255(g), clamp255(b)];
}

function rgbDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export async function extractAlbumPalette(imageUrl, fallback = ['16, 185, 129', '52, 211, 153']) {
  if (!imageUrl) return fallback;
  if (paletteCache.has(imageUrl)) return paletteCache.get(imageUrl);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const buckets = new Map();
        let totalPixels = 0;
        let satSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;
          const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
          totalPixels++;
          satSum += sat;

          if (lum < 20 || lum > 240) continue;

          // Quantize into 20-step color bins so dominant area + vibrance wins (never single noisy pixels)
          const kr = Math.round(r / 20) * 20;
          const kg = Math.round(g / 20) * 20;
          const kb = Math.round(b / 20) * 20;
          const key = `${kr},${kg},${kb}`;
          const weight = 0.28 + Math.pow(sat, 1.35) * 2.6 + (1 - Math.abs(lum - 132) / 132) * 0.55;

          const cur = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0, satSum: 0, cnt: 0 };
          cur.w += weight;
          cur.r += r * weight;
          cur.g += g * weight;
          cur.b += b * weight;
          cur.satSum += sat;
          cur.cnt += 1;
          buckets.set(key, cur);
        }

        const avgImageSat = totalPixels > 0 ? satSum / totalPixels : 0;
        const sorted = [...buckets.values()]
          .map((bk) => ({
            w: bk.w,
            avgSat: bk.satSum / Math.max(1, bk.cnt),
            rgb: liftDarkRgb(bk.r / bk.w, bk.g / bk.w, bk.b / bk.w, 118),
          }))
          .sort((a, b) => b.w - a.w);

        if (sorted.length === 0 || (avgImageSat < 0.08 && sorted[0].avgSat < 0.14)) {
          const monoPalette = ['228, 228, 234', '161, 161, 170'];
          paletteCache.set(imageUrl, monoPalette);
          resolve(monoPalette);
          return;
        }

        const primary = sorted[0].rgb;
        const secondaryMatch = sorted.find((c) => rgbDist(c.rgb, primary) >= 58);
        const secondary = secondaryMatch
          ? secondaryMatch.rgb
          : [clamp255(primary[0] * 0.72 + 45), clamp255(primary[1] * 0.72 + 45), clamp255(primary[2] * 0.72 + 45)];

        const palette = [
          `${primary[0]}, ${primary[1]}, ${primary[2]}`,
          `${secondary[0]}, ${secondary[1]}, ${secondary[2]}`,
        ];
        paletteCache.set(imageUrl, palette);
        resolve(palette);
      } catch {
        resolve(fallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = imageUrl;
  });
}

export async function extractDominantColor(imageUrl, fallback = '16, 185, 129') {
  const [primary] = await extractAlbumPalette(imageUrl, [fallback, fallback]);
  return primary || fallback;
}
