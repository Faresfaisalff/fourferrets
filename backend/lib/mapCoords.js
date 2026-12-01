// Reads a location (latitude, longitude) out of a Google Maps link. Short links (maps.app.goo.gl)
// are opened to see where they lead (only Google addresses are followed).

// Google's own host names are compared whole (not just how the text starts), so look-alikes such as
// google.attacker.example or www.google.com@attacker.example are refused.
// google.com, google.com.eg, google.co.uk, google.ae ... and their sub-domains (www., maps., consent.).
const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})$/;
/** The address as a URL if it is a plain https address (no user name, password or port), else null. */
function httpsUrl(u) {
  try {
    const x = new URL(String(u || '').trim());
    return x.protocol === 'https:' && !x.username && !x.password && !x.port ? x : null;
  } catch (e) { return null; }
}
/** A Google address the server may open while following a short link. */
function isGoogleAddress(u) {
  const x = httpsUrl(u); if (!x) return false;
  const h = x.hostname.toLowerCase();
  return GOOGLE_HOST.test(h) || h === 'goo.gl' || h === 'maps.app.goo.gl' || /^(?:[a-z0-9-]+\.)*googleusercontent\.com$/.test(h);
}
/** A Google Maps link that may be saved: google.<country>/maps..., maps.google.<country>/...,
    maps.app.goo.gl/..., goo.gl/maps/... */
function isMapsLink(u) {
  const x = httpsUrl(u); if (!x) return false;
  const h = x.hostname.toLowerCase();
  if (h === 'maps.app.goo.gl') return true;
  if (h === 'goo.gl') return x.pathname.startsWith('/maps');
  if (!GOOGLE_HOST.test(h)) return false;
  if (/^maps\.google\./.test(h)) return true;
  return /^(?:www\.)?google\./.test(h) && x.pathname.startsWith('/maps');
}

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
  if (!isGoogleAddress(u)) return null;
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
    if (!isGoogleAddress(u)) return null;
  }
  return null;
}

module.exports = { parseCoords, coordsFromLink, isMapsLink, isGoogleAddress };
