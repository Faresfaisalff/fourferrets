// WhatsApp: opens WhatsApp (app or web) with a ready message to the client; staff check it and press send.
// Same numbers rule and the same Arabic messages as the first dashboard (frontend/staff/js/app.js@before-staff-switch 7130-7185).
import { html } from '../../../js/core/html.js';
import { tr } from '../../../js/core/i18n.js';
import { icon } from '../../../js/ui/icons.js';
import { extrasMoney } from '../core/booking-money.js';

export function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (/^(20|966|971|965|974|973|968|962)/.test(d) && d.length >= 11) return d;   // already with a country code
  if (/^05\d{8}$/.test(d)) return '966' + d.slice(1);                             // Saudi mobile 05xxxxxxxx
  if (/^5\d{8}$/.test(d)) return '966' + d;
  if (d.startsWith('0')) return '20' + d.slice(1);                                // Egyptian 01xxxxxxxxx
  return '20' + d;
}
export const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`;

/** A green WhatsApp button (nothing when the number isn't usable). */
export const waBtn = (phone, text) => (waNumber(phone)
  ? html`<a class="sx-wa" href="${waLink(phone, text)}" target="_blank" rel="noopener" title="${tr('wa.send')}">${icon('whatsapp')}<span>${tr('wa.label')}</span></a>` : '');

const waMoney = (n) => `${Math.round(Number(n) || 0).toLocaleString('ar-EG')} ج.م`;
const waDate = (d) => { if (!d) return ''; const x = new Date(d + 'T00:00:00'); return isNaN(x) ? d : x.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); };
export const waHello = (name) => `السلام عليكم ${name ? String(name).split(/\s+/)[0] : ''}، معك فور فيرتس.`;

export const WA = {
  contract(c) {
    const comp = c.computed || {};
    let m = `${waHello(c.client && c.client.name)}\nبخصوص عقدك رقم ${c.contractNo}`;
    if (comp.overdueCount > 0) m += `: لديك ${comp.overdueCount.toLocaleString('ar-EG')} قسط متأخر بإجمالي ${waMoney(comp.overdueAmount)}. برجاء التفضل بالسداد في أقرب فرع.`;
    else if (comp.nextDue) m += `: القسط القادم ${waMoney(comp.nextDue.amount)} بتاريخ ${waDate(comp.nextDue.date)}.`;
    else m += '.';
    return m;
  },
  booking(r) {
    const mm = extrasMoney(r);
    let m = `${waHello(r.clientName)}\nتم تأكيد حجز رحلتك (${r.destination}) يوم ${waDate(r.start)} لعدد ${(r.travelers || []).length || r.seats || 1} مسافر.`;
    if (mm.due) m += `\nالإضافات: ${waMoney(mm.due)} — المدفوع ${waMoney(mm.paid)} — المتبقي ${waMoney(mm.remaining)}.`;
    return m;
  },
  hajj(a) {
    const name = a.applicants[0] && a.applicants[0].name;
    let m = `${waHello(name)}\nبخصوص طلب الحج رقم ${a.appNo}:`;
    if (a.docsMissing) m += ' برجاء استكمال أوراق الهوية الناقصة (البطاقة أو الجواز وصورة ٤×٦ بخلفية بيضاء).';
    else if (a.status === 'won') m += ` مبروك! تم اختياركم في قرعة الوزارة. المتبقي للسداد ${waMoney(a.remaining)}.`;
    else if (a.status === 'lost') m += ' للأسف لم يتم الاختيار في قرعة الوزارة هذه المرة.';
    else if (a.status === 'booked') m += ` تم حجز الحج المباشر. المتبقي للسداد ${waMoney(a.remaining)}.`;
    else if (a.status === 'registered') m += ' تم تسجيلكم في القرعة، وسنبلغكم بالنتيجة فور إعلانها.';
    return m;
  },
  login(r, name) {
    return `${waHello(name)}\nتم إنشاء حسابك على موقع Four Ferrets لمتابعة عقدك وحجز رحلاتك.\nالرابط: ${location.origin}\nاسم المستخدم: ${r.username}\nكلمة المرور المؤقتة: ${r.password}\nعند أول دخول سيُطلب منك اختيار اسم مستخدم وكلمة مرور جديدين.`;
  }
};
