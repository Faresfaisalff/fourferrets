// A starting list for the Makkah & Madinah guide, added once when the guide is empty.
// Well-known places only, without addresses or phone numbers that could be wrong (the map button
// searches Google Maps by name). The Admin checks, edits, hides or adds places in the Trip follow-up tab.

const P = (city, category, ar, en, aboutAr, aboutEn, phone) => ({ city, category, name: { ar, en }, about: { ar: aboutAr || '', en: aboutEn || '' }, ...(phone ? { phone } : {}) });

const PLACES = [
  // ---- emergency (both cities) ----
  P('both', 'emergency', 'الإسعاف (الهلال الأحمر)', 'Ambulance (Red Crescent)', 'اتصل فورًا في أي حالة طبية طارئة.', 'Call straight away for any medical emergency.', '997'),
  P('both', 'emergency', 'رقم الطوارئ الموحد', 'Unified emergency number', 'شرطة وإسعاف ودفاع مدني من رقم واحد.', 'Police, ambulance and civil defence from one number.', '911'),
  P('both', 'emergency', 'الشرطة', 'Police', '', '', '999'),
  P('both', 'emergency', 'الدفاع المدني', 'Civil defence', 'حرائق وحوادث.', 'Fires and accidents.', '998'),

  // ---- Makkah: places to visit ----
  P('makkah', 'visit', 'المسجد الحرام', 'Masjid al-Haram', 'الكعبة المشرفة والطواف والسعي.', 'The Kaaba, Tawaf and Sa\'i.'),
  P('makkah', 'visit', 'جبل النور (غار حراء)', 'Jabal al-Nour (Cave of Hira)', 'مكان نزول الوحي. الصعود شاق: اذهب مبكرًا ومعك ماء.', 'Where the first revelation came. A steep climb: go early and take water.'),
  P('makkah', 'visit', 'جبل ثور', 'Jabal Thawr', 'الغار الذي اختبأ فيه النبي ﷺ وأبو بكر في الهجرة.', 'The cave where the Prophet ﷺ and Abu Bakr sheltered during the Hijrah.'),
  P('makkah', 'visit', 'مسجد السيدة عائشة (التنعيم)', 'Masjid Aisha (Al-Tan\'eem)', 'أقرب ميقات للحرم لمن يريد عمرة جديدة.', 'The nearest miqat to the Haram for a new Umrah.'),
  P('makkah', 'visit', 'عرفات وجبل الرحمة', 'Arafat and Jabal al-Rahmah', 'من مشاعر الحج.', 'One of the sites of Hajj.'),
  P('makkah', 'visit', 'منى والمزدلفة', 'Mina and Muzdalifah', 'من مشاعر الحج.', 'Sites of Hajj.'),
  P('makkah', 'visit', 'معرض عمارة الحرمين الشريفين', 'Exhibition of the Two Holy Mosques Architecture', 'تاريخ وعمارة الحرمين.', 'The history and architecture of the two Holy Mosques.'),
  P('makkah', 'visit', 'مجمع الملك عبدالعزيز لكسوة الكعبة', 'King Abdulaziz Complex for the Kaaba Kiswa', 'صناعة كسوة الكعبة. الزيارة غالبًا بترتيب مسبق.', 'Where the Kaaba cover is made. Visits usually need arranging beforehand.'),

  // ---- Madinah: places to visit ----
  P('madinah', 'visit', 'المسجد النبوي', 'The Prophet\'s Mosque', 'زيارة الروضة الشريفة بموعد من تطبيق نسك.', 'Visiting the Rawdah needs a booking in the Nusuk app.'),
  P('madinah', 'visit', 'مسجد قباء', 'Quba Mosque', 'أول مسجد في الإسلام، والصلاة فيه كعمرة.', 'The first mosque in Islam; praying there is like an Umrah.'),
  P('madinah', 'visit', 'جبل أحد ومقبرة الشهداء', 'Mount Uhud and the Martyrs\' cemetery', 'موقع غزوة أحد.', 'Where the Battle of Uhud took place.'),
  P('madinah', 'visit', 'مسجد القبلتين', 'Masjid al-Qiblatayn', 'المسجد الذي تحولت فيه القبلة.', 'The mosque where the qiblah was changed.'),
  P('madinah', 'visit', 'البقيع', 'Al-Baqi\' cemetery', 'بجوار المسجد النبوي.', 'Next to the Prophet\'s Mosque.'),
  P('madinah', 'visit', 'المساجد السبعة (الخندق)', 'The Seven Mosques (Al-Khandaq)', 'موقع غزوة الخندق.', 'Where the Battle of the Trench took place.'),
  P('madinah', 'visit', 'مجمع الملك فهد لطباعة المصحف الشريف', 'King Fahd Complex for Printing the Holy Quran', '', ''),
  P('madinah', 'visit', 'متحف دار المدينة', 'Dar Al Madinah Museum', 'تاريخ المدينة المنورة.', 'The history of Madinah.'),

  // ---- hospitals ----
  P('makkah', 'hospital', 'مستشفى أجياد للطوارئ', 'Ajyad Emergency Hospital', 'بجوار المسجد الحرام.', 'Next to the Grand Mosque.'),
  P('makkah', 'hospital', 'مدينة الملك عبدالله الطبية', 'King Abdullah Medical City', '', ''),
  P('makkah', 'hospital', 'مستشفى النور التخصصي', 'Al Noor Specialist Hospital', '', ''),
  P('makkah', 'hospital', 'مستشفى الملك فيصل بمكة', 'King Faisal Hospital (Makkah)', '', ''),
  P('madinah', 'hospital', 'مستشفى الأنصار', 'Al Ansar Hospital', 'قريب من المسجد النبوي.', 'Close to the Prophet\'s Mosque.'),
  P('madinah', 'hospital', 'مستشفى الملك فهد بالمدينة', 'King Fahd Hospital (Madinah)', '', ''),
  P('madinah', 'hospital', 'مستشفى أحد', 'Ohud Hospital', '', ''),

  // ---- restaurants (chains found in both cities; the Admin adds favourites near the hotels) ----
  P('both', 'restaurant', 'البيك', 'Al Baik', 'وجبات دجاج سعودية مشهورة، فروع كثيرة في مكة والمدينة.', 'Famous Saudi fried chicken, many branches in Makkah and Madinah.'),
  P('both', 'restaurant', 'الطازج', 'Al Tazaj', 'دجاج مشوي.', 'Grilled chicken.'),
  P('makkah', 'restaurant', 'مطاعم أبراج البيت (برج الساعة)', 'Abraj Al Bait (Clock Tower) food court', 'مطاعم متنوعة بجوار الحرم.', 'Many restaurants right next to the Haram.')
];

// Locations of the starter places (from OpenStreetMap; checked to be the right place in the right city).
const COORDS = {
 "Masjid al-Haram": {
  "lat": 21.424559,
  "lng": 39.824871
 },
 "Jabal al-Nour (Cave of Hira)": {
  "lat": 21.457371,
  "lng": 39.859195
 },
 "Jabal Thawr": {
  "lat": 21.377001,
  "lng": 39.849868
 },
 "Masjid Aisha (Al-Tan'eem)": {
  "lat": 21.46771,
  "lng": 39.80137
 },
 "Arafat and Jabal al-Rahmah": {
  "lat": 21.3548,
  "lng": 39.984102
 },
 "Mina and Muzdalifah": {
  "lat": 21.415356,
  "lng": 39.892506
 },
 "Exhibition of the Two Holy Mosques Architecture": {
  "lat": 21.433834,
  "lng": 39.754368
 },
 "King Abdulaziz Complex for the Kaaba Kiswa": {
  "lat": 21.434255,
  "lng": 39.756369
 },
 "The Prophet's Mosque": {
  "lat": 24.46868,
  "lng": 39.611162
 },
 "Quba Mosque": {
  "lat": 24.439423,
  "lng": 39.617459
 },
 "Mount Uhud and the Martyrs' cemetery": {
  "lat": 24.503739,
  "lng": 39.611751
 },
 "Masjid al-Qiblatayn": {
  "lat": 24.48416,
  "lng": 39.57886
 },
 "Al-Baqi' cemetery": {
  "lat": 24.466749,
  "lng": 39.616172
 },
 "The Seven Mosques (Al-Khandaq)": {
  "lat": 24.477208,
  "lng": 39.594973
 },
 "King Fahd Complex for Printing the Holy Quran": {
  "lat": 24.515953,
  "lng": 39.541382
 },
 "Dar Al Madinah Museum": {
  "lat": 24.476673,
  "lng": 39.687688
 },
 "Ajyad Emergency Hospital": {
  "lat": 21.41972,
  "lng": 39.826384
 },
 "King Abdullah Medical City": {
  "lat": 21.381157,
  "lng": 39.881306
 },
 "King Fahd Hospital (Madinah)": {
  "lat": 24.495092,
  "lng": 39.560891
 },
 "Ohud Hospital": {
  "lat": 24.47036,
  "lng": 39.546963
 },
 "Abraj Al Bait (Clock Tower) food court": {
  "lat": 21.418858,
  "lng": 39.825382
 },
 "Al Noor Specialist Hospital": {
  "lat": 21.38487,
  "lng": 39.86052
 }
};
PLACES.forEach((p) => { const c = COORDS[p.name.en]; if (c) Object.assign(p, c); });

/** Places saved before locations existed: add the starter location when they have none. */
async function fillStarterLocations() {
  const GuidePlace = require('../models/GuidePlace');
  for (const [en, c] of Object.entries(COORDS)) {
    await GuidePlace.updateOne({ 'name.en': en, lat: { $exists: false } }, { $set: c });
  }
}

async function seedGuideIfEmpty() {
  const GuidePlace = require('../models/GuidePlace');
  if (await GuidePlace.estimatedDocumentCount()) return fillStarterLocations();
  await GuidePlace.insertMany(PLACES.map((p, i) => ({ ...p, order: i, updatedBy: 'starter list' })));
  console.log(`Makkah & Madinah guide: added ${PLACES.length} starter places (check them in the Trip follow-up tab).`);
}

module.exports = { seedGuideIfEmpty };
