// S0-54 (Thu 8 Oct 2026): the full USJ logo (letters, banyan square with 1875, "Université Saint-Joseph de Beyrouth";
// the student's reference image, unaltered, a canvas asset only) with the car at its original size (36 % of the logo
// width) on the taupe road across the whole logo. Used for the splash; the app icon stays U3 (letters + car).
// S0-57 (Thu 8 Oct 2026): the splash is USJ's logo ALONE (no car, no road, no CoUSJ name), drawn by plainLogoSvg below;
// fullComposition is kept only to redraw the retired S0-54 splash for the record.
// S0-55 (Thu 8 Oct 2026): this image prints its navy as #0A1A72, far from the token #232C69 (ΔE76 ≈ 20), so the car takes
// the image's own navy and reads as one mark with the letters; the road stays the token taupe (the image prints #A59481).
import { car, TAUPE, RED, WHITE } from './u3.mjs';

// the logo box inside the 625 x 269 image (opaque white ground), with 2 px of air
const LB = { x: 116, y: 77, w: 398, h: 162 };
export const FULL_AR = LB.h / LB.w;
export const LOGO_NAVY = '#0A1A72';   // measured in usj-logo-fr-colour.png (S0-55)
const C = { body: LOGO_NAVY, glass: WHITE, rim: TAUPE, lamp: TAUPE, tail: RED };

// the composition in a W-unit-wide box: returns its height and a draw(top) function (units)
export function fullComposition(href, W, { share = 0.36, fill = 1 } = {}) {
  const L = W * fill, x0 = (W - L) / 2, lh = L * FULL_AR;
  const cw = L * share, ch = (cw * 48) / 120;
  const road = Math.max(1.6, L * 0.012), gap = road * 1.6;
  const logo = (y) => `<svg x="${x0.toFixed(2)}" y="${y.toFixed(2)}" width="${L.toFixed(2)}" height="${lh.toFixed(2)}" viewBox="${LB.x} ${LB.y} ${LB.w} ${LB.h}"><image href="${href}" width="625" height="269"/></svg>`;
  return {
    height: ch + road + gap + lh,
    draw: (top) => `${car(x0 + (L - cw) / 2, top, cw, C)}<rect x="${x0.toFixed(2)}" y="${(top + ch).toFixed(2)}" width="${L.toFixed(2)}" height="${road.toFixed(2)}" fill="${TAUPE}"/>${logo(top + ch + road + gap)}`,
  };
}

// S0-57: USJ's full logo alone, unaltered: the logo box of the image, nothing drawn on it
export function plainLogoSvg(href, widthPx, label = 'Université Saint-Joseph de Beyrouth') {
  return `<svg width="${widthPx}" height="${(widthPx * FULL_AR).toFixed(1)}" viewBox="${LB.x} ${LB.y} ${LB.w} ${LB.h}" role="img" aria-label="${label}" style="display: block; flex-shrink: 0"><image href="${href}" width="625" height="269"/></svg>`;
}

// the composition as a standalone <svg> of a given CSS width
export function fullLogoSvg(href, widthPx, opts = {}) {
  const c = fullComposition(href, 600, opts);
  return `<svg width="${widthPx}" height="${((widthPx * c.height) / 600).toFixed(1)}" viewBox="0 0 600 ${c.height.toFixed(2)}" role="img" aria-label="CoUSJ, Université Saint-Joseph de Beyrouth" style="display: block; flex-shrink: 0">${c.draw(0)}</svg>`;
}
