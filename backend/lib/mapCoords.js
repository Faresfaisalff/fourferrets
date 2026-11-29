// Reads a location (latitude, longitude) out of a Google Maps link. Short links (maps.app.goo.gl)
// are opened to see where they lead (only Google addresses are followed).

const GOOGLE = /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl|app\.goo\.gl|googleusercontent\.com)(\/|$)/i;

/** Coordinates written in a Google Maps address, or null. */
function parseCoords(url) {
  const s = decodeURIComponent(String(url || ''));
  const pats = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,              // the place's own pin
    /[?&](?:q|query|ll|center|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/                    // the map's centre
  ];
  for (const re of pats) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat: round(lat), lng: round(lng) };
    }
  }
  return null;
}
const round = (n) => Math.round(n * 1e6) / 1e6;

/** The coordinates of a Google Maps link (following short links). null if none were found. */
async function coordsFromLink(url) {
  let u = String(url || '').trim();
  if (!GOOGLE.test(u)) return null;
  for (let hop = 0; hop < 5; hop++) {
    const found = parseCoords(u);
    if (found) return found;
    let res;
    try {
      res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (FourFerrets)' } });
    } catch (e) { return null; }
    const next = res.headers.get('location');
    if (!next) {
      // A page that shows the place: look for coordinates in it.
      const text = res.status === 200 ? (await res.text().catch(() => '')).slice(0, 500000) : '';
      return parseCoords(text.match(/https:\/\/www\.google\.[a-z.]+\/maps[^"'\s<>]+/i)?.[0] || '') || null;
    }
    u = new URL(next, u).toString();
    if (!GOOGLE.test(u)) return null;
  }
  return null;
}

module.exports = { parseCoords, coordsFromLink };
