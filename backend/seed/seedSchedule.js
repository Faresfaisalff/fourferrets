const Schedule = require('../models/Schedule');

// Only runs once: if the schedule collection is already empty, it adds a
// starter list of departures so the site isn't blank on first launch.
// Feel free to delete this file's contents (or the whole collection) and
// manage the schedule entirely from the Admin/Manager dashboard instead.
async function seedScheduleIfEmpty() {
  const count = await Schedule.countDocuments();
  if (count > 0) return;

  await Schedule.insertMany([
    {
      destination: { en: 'Umrah — Ramadan Program', ar: 'عمرة — برنامج رمضان' },
      description: { en: '5 nights Makkah, 4 nights Madinah, 4-star hotels', ar: '٥ ليالي مكة، ٤ ليالي المدينة، فنادق ٤ نجوم' },
      start: '2026-09-18',
      end: '2026-09-27',
      seats: 14,
      price: 950
    },
    {
      destination: { en: 'Bali, Indonesia', ar: 'بالي، إندونيسيا' },
      description: { en: 'Rice terraces, temples & surf breaks', ar: 'مدرجات الأرز، المعابد، وشواطئ ركوب الأمواج' },
      start: '2026-10-05',
      end: '2026-10-14',
      seats: 9,
      price: 820
    },
    {
      destination: { en: 'Hajj 1447H / 2026', ar: 'حج ١٤٤٧هـ / ٢٠٢٦' },
      description: { en: 'Full Hajj program with experienced supervisors', ar: 'برنامج حج متكامل مع مشرفين ذوي خبرة' },
      start: '2026-11-02',
      end: '2026-11-20',
      seats: 4,
      price: 3200
    },
    {
      destination: { en: 'Dubai, UAE', ar: 'دبي، الإمارات' },
      description: { en: 'Desert safaris & skyline luxury', ar: 'سفاري صحراوي وفخامة ناطحات السحاب' },
      start: '2026-12-20',
      end: '2026-12-27',
      seats: 12,
      price: 680
    }
  ]);

  console.log('Seeded default schedule with 4 sample departures.');
}

module.exports = seedScheduleIfEmpty;
