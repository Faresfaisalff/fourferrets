// The public website's help chatbot ("Ask us"). It answers visitors' questions from the site's
// PUBLIC information only (the site texts, branches, FAQ, upcoming trips, current offers, Hajj
// packages) through an AI service with an OpenAI-style API (Google Gemini or Groq, free tiers).
//
// Privacy: free AI tiers may keep what is sent to them, so nothing private is ever sent: no client,
// contract or booking data, and numbers or emails a visitor types are removed first (redact()).
// Conversations are not saved or logged.
//
// Settings (backend/.env); without AI_API_KEY the chatbot is off and its button stays hidden:
//   AI_API_KEY   the service's key (Google AI Studio, or console.groq.com)
//   AI_BASE_URL  default Google Gemini: https://generativelanguage.googleapis.com/v1beta/openai/
//                Groq: https://api.groq.com/openai/v1
//   AI_MODEL     default gemini-flash-latest (Groq e.g. llama-3.3-70b-versatile)
//   AI_DAILY_MAX most questions per day for the whole site (default 500; keeps inside the free quota)

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const BASE = () => (process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai/').replace(/\/*$/, '/');
const MODEL = () => process.env.AI_MODEL || 'gemini-flash-latest';
const enabled = () => !!process.env.AI_API_KEY;

/** Removes what could identify a person before anything leaves the server. */
// Phone, ID and passport numbers: 7 or more digits in a run (Western or Arabic digits, with spaces or
// dashes). Dates such as 2026-12-01 or 1/12/2026 stay, so visitors can ask about trip dates.
const DATE_LIKE = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})$/;
function redact(text) {
  return String(text || '')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email removed]')
    .replace(/[+\d٠-٩][\d٠-٩\s\-/.()]{5,}[\d٠-٩]/g, (m) => {
      const western = m.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
      if (DATE_LIKE.test(western.trim())) return m;
      return western.replace(/\D/g, '').length >= 7 ? '[number removed]' : m;
    });
}

// The site's own bilingual texts (frontend/js/i18n.js), read once: the same words visitors see.
let siteText = null;
function loadSiteText() {
  if (siteText) return siteText;
  try {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'js', 'i18n.js'), 'utf8');
    siteText = vm.runInNewContext(src + '\n;({ ABOUT_LIST, LOCATIONS, FAQS, STRINGS })', {}, { timeout: 1000 });
  } catch (e) {
    console.warn('Chatbot: could not read the site texts:', e.message);
    siteText = { ABOUT_LIST: [], LOCATIONS: [], FAQS: [], STRINGS: { en: {}, ar: {} } };
  }
  return siteText;
}

let cached = { at: 0, text: '' };
/** Everything the chatbot may know, in plain text (rebuilt every 5 minutes). */
async function knowledge() {
  if (Date.now() - cached.at < 5 * 60 * 1000 && cached.text) return cached.text;
  const Schedule = require('../models/Schedule');
  const Offer = require('../models/Offer');
  const HajjSeason = require('../models/HajjSeason');
  const { todayStr } = require('./contractCalc');
  const { ABOUT_LIST, LOCATIONS, FAQS, STRINGS } = loadSiteText();
  const en = STRINGS.en || {};
  const both = (o) => (o ? [o.en, o.ar].filter(Boolean).join(' / ') : '');
  const today = todayStr();

  const trips = await Schedule.find({ start: { $gte: today } }).sort({ start: 1 }).limit(15)
    .select('destination description start end nights seats hotelsLevel makkah.nights madinah.nights').lean();
  const offers = (await Offer.find({ active: true }).select('title text startDate endDate').lean())
    .filter((o) => (!o.startDate || o.startDate <= today) && (!o.endDate || o.endDate >= today));
  const seasons = await HajjSeason.find({ active: true }).select('title year lottery.opensAt lottery.closesAt packages.name packages.level packages.price packages.active').lean();

  const lines = [
    `Today is ${today}.`,
    'COMPANY: ' + [en['hero.lede'], en['about.p1'], en['about.p2']].filter(Boolean).join(' '),
    'WHY US: ' + ABOUT_LIST.map((x) => x.en).join('; '),
    'CONTACT: phone and WhatsApp +20 103 322 1266, email info@fourferrets.net. ' + (en['contact.sub'] || ''),
    'BRANCHES: ' + LOCATIONS.map((l) => `${both(l.name)} (${l.pin.en}): ${l.addr.en}`).join(' | '),
    'FAQ: ' + FAQS.map((f) => `Q: ${f.q.en} A: ${f.a.en}`).join(' '),
    'HOW TO BOOK: create a free account (Sign up), link your contract, then book a trip from your account; or contact a branch or WhatsApp.',
    'UPCOMING TRIPS: ' + (trips.length ? trips.map((t) => `${both(t.destination)} ${t.start} to ${t.end}` +
      `${Schedule.tripNights(t) ? `, ${Schedule.tripNights(t)} nights` : ''}${t.makkah && t.makkah.nights ? `, Makkah ${t.makkah.nights} nights` : ''}${t.madinah && t.madinah.nights ? `, Madinah ${t.madinah.nights} nights` : ''}` +
      `${t.hotelsLevel ? `, ${t.hotelsLevel}-star hotels` : ''}, ${t.seats > 0 ? `${t.seats} seats left` : 'full'}`).join(' | ') : 'none listed right now'),
    'CURRENT OFFERS: ' + (offers.length ? offers.map((o) => `${both(o.title)}${o.text ? ': ' + (o.text.en || o.text.ar) : ''}${o.endDate ? ` (until ${o.endDate})` : ''}`).join(' | ') : 'none right now'),
    'HAJJ: ' + (seasons.length ? seasons.map((s) => `${both(s.title) || 'Hajj ' + (s.year || '')}` +
      `${s.lottery && s.lottery.opensAt ? `, lottery registration ${s.lottery.opensAt} to ${s.lottery.closesAt || '?'}` : ''}; packages: ` +
      (s.packages || []).filter((p) => p.active).map((p) => `${both(p.name)}${p.level ? ` (${p.level})` : ''}${p.price ? ` ${p.price} EGP` : ''}`).join(', ')).join(' | ') : 'no Hajj season open right now')
  ];
  cached = { at: Date.now(), text: lines.join('\n') };
  return cached.text;
}

const RULES = `You are the help assistant on the Four Ferrets website, a licensed Egyptian travel agency for Umrah, Hajj and leisure trips.
Answer ONLY from the information below. If the answer is not there, say you are not sure and suggest WhatsApp or calling +20 103 322 1266.
Never invent prices, dates, seats or rules. Never ask for or repeat personal details (ID numbers, phone numbers, passwords, contract numbers).
You cannot see anyone's account, contract, booking or payments: for those, the visitor should log in to their account or contact a branch.
You cannot book or change anything yourself. Reply in the visitor's language (Egyptian-friendly Arabic or English), briefly and politely, in plain text without markdown.`;

/** The reply to a short conversation: [{ role: 'user'|'assistant', text }]. Throws { status } on failure. */
async function ask(messages) {
  const info = await knowledge();
  const body = {
    model: MODEL(),
    max_tokens: 400,
    temperature: 0.3,
    messages: [
      { role: 'system', content: `${RULES}\n\nINFORMATION:\n${info}` },
      ...messages.map((m) => ({ role: m.role, content: redact(m.text) }))
    ]
  };
  let res;
  try {
    res = await fetch(BASE() + 'chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000)
    });
  } catch (e) { throw Object.assign(new Error('The assistant did not answer in time.'), { status: 504 }); }
  if (!res.ok) {
    console.warn('Chatbot: the AI service answered', res.status); // the status only, never the conversation
    throw Object.assign(new Error(res.status === 429 ? 'The assistant is busy. Please try again in a minute.' : 'The assistant is not available right now.'), { status: res.status === 429 ? 429 : 502 });
  }
  const data = await res.json().catch(() => null);
  const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!reply || typeof reply !== 'string') throw Object.assign(new Error('The assistant is not available right now.'), { status: 502 });
  return reply.trim().slice(0, 2000);
}

module.exports = { enabled, ask, redact, knowledge };
