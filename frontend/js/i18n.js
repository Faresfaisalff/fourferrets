/* ============================================================
   i18n.js — bilingual (EN/AR) content and translation strings
   for the Four Ferrets website. Edit the text in here to update
   copy in either language; no other file needs to change.
   ============================================================ */

let LANG = 'en';

/* ============================================================
   CONTENT DATA (bilingual)
   ============================================================ */
const ABOUT_LIST = [
  {en:'Dedicated consultant from booking to landing back home', ar:'مستشار سفر مخصص من الحجز وحتى العودة للمنزل'},
  {en:'Transparent contracts with fixed installment plans', ar:'عقود واضحة بخطط تقسيط ثابتة'},
  {en:'24/7 support line while you are travelling', ar:'خط دعم متاح على مدار الساعة أثناء سفرك'},
  {en:'Specialized Hajj & Umrah programs alongside leisure travel', ar:'برامج متخصصة للحج والعمرة إلى جانب رحلات السياحة العامة'}
];

const LOCATIONS = [
  {pin:{en:'Head office',ar:'المركز الرئيسي'}, name:{en:'Mohsen Rashdy',ar:'محسن رشدي'}, addr:{en:'2 Mohsen Rashdy St., 8th District, opposite the Faculty of Al-Alsun, Nasr City, Cairo, 2nd & 3rd floor',ar:'٢ محسن رشدي المنطقه الثامنه امام معهد الالسن مدينة نصر القاهره الدور الثاني والثالث'}, mapUrl:'https://maps.app.goo.gl/wACmD2jTCCacccGS9?g_st=iw'},
  {pin:{en:'Branch',ar:'فرع'}, name:{en:'Makram',ar:'مكرم'}, addr:{en:'1 Abdel Hamid Lotfy St., off Samir Abdel Raouf, Makram Ebeid Extension, Nasr City, Cairo',ar:'١ عبدالحميد لطفي من سمير عبدالرؤوف امتداد مكرم عبيد مدينة نصر القاهره'}, mapUrl:'https://maps.app.goo.gl/D67UkqPxrjbZG8sK8?g_st=iw'},
  {pin:{en:'Branch',ar:'فرع'}, name:{en:'Al-Alsun',ar:'الالسن'}, addr:{en:'2 Mohsen Rashdy St., 8th District, opposite the Faculty of Al-Alsun, Nasr City, Cairo, 4th floor',ar:'٢ محسن رشدي المنطقه الثامنه امام معهد الالسن مدينة نصر القاهره الدور الرابع'}, mapUrl:'https://maps.app.goo.gl/wACmD2jTCCacccGS9?g_st=iw'},
  {pin:{en:'Branch',ar:'فرع'}, name:{en:'Alexandria',ar:'اسكندرية'}, addr:{en:'650 Abu Qir St., Gianaclis, Alexandria',ar:'٦٥٠ ابوقير جناكليس'}, mapUrl:'https://www.google.com/maps/place/31%C2%B014%2736.3%22N+29%C2%B058%2712.3%22E/@31.2434202,29.9675019,17z/data=!3m1!4b1!4m4!3m3!8m2!3d31.2434202!4d29.9700768?entry=ttu'},
  {pin:{en:'Branch',ar:'فرع'}, name:{en:'Mostafa El-Nahas',ar:'مصطفي النحاس'}, addr:{en:'3 Ahmed El-Sayfy St., off Mostafa El-Nahas St.',ar:'٣ ش احمد الصيفي متفرع من مصطفي النحاس'}, mapUrl:'https://maps.app.goo.gl/XGtXRzy9sNrGz8M58'}
];

const FAQS = [
  {q:{en:'How do I see my contract and trip details?',ar:'كيف أرى تفاصيل عقدي ورحلتي؟'}, a:{en:'Create a free account in the Portal. Once your consultant links your booking, your contract terms and itinerary appear automatically in your dashboard.',ar:'أنشئ حسابًا مجانيًا في البوابة. بمجرد أن يربط مستشارك حجزك، ستظهر تفاصيل عقدك وبرنامج رحلتك تلقائيًا في لوحتك.'}},
  {q:{en:'Can I pay in installments?',ar:'هل يمكنني الدفع بالتقسيط؟'}, a:{en:'Yes. Most packages, including Hajj and Umrah programs, support flexible installment plans written directly into your contract.',ar:'نعم، تدعم معظم البرامج، بما فيها برامج الحج والعمرة، خطط تقسيط مرنة مكتوبة مباشرة في عقدك.'}},
  {q:{en:'Is Four Ferrets licensed for Hajj and Umrah?',ar:'هل فور فيرتس مرخصة لتنظيم الحج والعمرة؟'}, a:{en:'Yes. Four Ferrets holds Egyptian Ministry of Tourism license No. 2283/2011 (Category A) and is licensed for religious tourism.',ar:'نعم. تحمل فور فيرتس ترخيص وزارة السياحة المصرية رقم ٢٢٨٣ لسنة ٢٠١١ (فئة أ) ومرخصة للسياحة الدينية.'}},
  {q:{en:'What if I need to change my travel dates?',ar:'ماذا لو احتجت لتغيير موعد سفري؟'}, a:{en:'Contact your consultant through the Contact section below, or call any branch. Changes are reflected in your portal once confirmed.',ar:'تواصل مع مستشارك عبر قسم التواصل أدناه، أو اتصل بأي فرع. ستنعكس التغييرات في بوابتك بمجرد التأكيد.'}}
];

const STRINGS = {
  en: {
    'nav.about':'About', 'nav.locations':'Locations', 'nav.schedule':'Schedule', 'nav.contact':'Contact', 'nav.portal':'Sign up / login',
    'nav.login':'Log in', 'nav.signup':'Sign up',
    'hero.eyebrow':'Licensed travel agency in Cairo since 2011',
    'hero.title':'Four journeys.<br>One <em>promise</em>.<br>We handle the rest.',
    'hero.lede':'Four Ferrets designs and manages every detail of your trip, from Hajj and Umrah programs to leisure travel, with a written contract and a private portal to track it all.',
    'hero.cta1':'Access my account', 'hero.cta2':'View schedule',
    'stats.founded':'Founded', 'stats.branches':'Branches in Egypt', 'stats.license':'Ministry of Tourism category', 'stats.licenseValue':'A', 'stats.rating':'Rating on Google',
    'about.tag':'About us', 'about.heading':'A licensed agency built on trust since 2011',
    'about.p1':'Four Ferrets Travel was founded in 2011 in Nasr City, Cairo, and holds Egyptian Ministry of Tourism license No. 2283/2011 (Category A), licensed for religious tourism (Hajj and Umrah) as well as general leisure travel.',
    'about.p2':'Every client gets a dedicated consultant, a written contract with clear terms, and a private portal to track their itinerary, payments and gifts. No surprises, no chasing paperwork.',
    'about.stampLine':'Licensed since 2011, Cairo, Egypt',
    'locations.tag':'Locations', 'locations.heading':'Come see us in person', 'locations.openMap':'Open location',
    'locations.sub':'Our consultants are available at every branch for walk-in planning sessions, contract signing, and document pickup',
    'schedule.tag':'Travel schedule', 'schedule.heading':'Upcoming departures',
    'schedule.sub':'Seats are limited on every escorted departure, including Hajj and Umrah groups. Sign in to the portal to check your own itinerary.',
    'faq.tag':'FAQ', 'faq.heading':'Good to know',
    'contact.tag':'Contact', 'contact.heading':'Plan your Umrah, Hajj or trip', 'contact.sub':"Tell us where you'd like to go and a consultant replies within one business day",
    'contact.phone':'Phone', 'contact.whatsapp':'WhatsApp', 'contact.email':'Email', 'contact.headoffice':'Head office',
    'contact.headofficeAddr':'2 Mohsen Roshdy St., Nasr City, Cairo',
    'contact.formName':'Full name', 'contact.formEmail':'Email', 'contact.formPhone':'Phone', 'contact.formMessage':'Message',
    'contact.formPlaceholder':"Tell us about the trip you're dreaming of...", 'contact.formSend':'Send message',
    'contact.formSuccess':"Thanks — we've received your message and will reply within one business day",
    'footer.text':'· Ministry of Tourism license No. 2283/2011 (Category A) · Cairo, Egypt',
    'portal.defaultTitle':'Sign up / login', 'portal.back':'← Back to site', 'portal.logout':'Log out',
    'portal.loginTab':'Log in', 'portal.signupTab':'Create account',
    'portal.username':'Username', 'portal.password':'Password', 'portal.loginBtn':'Log in',
    'portal.newHere':'New here?', 'portal.createAccountLink':'Create an account →',
    'portal.fullname':'Full name', 'portal.email':'Email', 'portal.phone':'Phone number', 'portal.address':'Address',
    'portal.accountType':'Account type', 'portal.roleClient':'Client', 'portal.roleManager':'Manager', 'portal.roleSupport':'Customer service',
    'portal.staffCode':'Staff access code', 'portal.staffCodeNote':'Ask the Admin for the Manager access code. Your account will also need Admin approval before you can log in.',
    'portal.passwordHint':'At least 8 characters, with uppercase, lowercase, a number and a special character',
    'portal.signupBtn':'Create account', 'portal.haveAccount':'Already have an account?', 'portal.loginLink':'Log in →',
    'portal.welcome':'Welcome back', 'portal.staffTitle':'Dashboard', 'portal.clientTitle':'My account',
    'dash.myContract':'My contract', 'dash.myTrips':'My trips', 'dash.groupDepartures':'Group departures',
    'dash.noContract':"There's no contract on your account yet. If you have one with us, link it below",
    'dash.noTrips':'No trips booked yet. Once your consultant confirms a booking, it will appear here.',
    'dash.daysUntil':'Days until departure',
    'dash.tel1':'Telephone 1', 'dash.tel2':'Telephone 2', 'dash.startDate':'Start date', 'dash.endDate':'End date',
    'dash.gifts':'Gifts', 'dash.installments':'Installments', 'dash.contract':'Contract', 'dash.trip':'Trip',
    'dash.departs':'Departs', 'dash.returns':'Returns',
    'dash.reserve':'Reserve this trip', 'dash.soldOut':'Sold out', 'dash.reserveConfirm':'Book this trip? Your seat is confirmed straight away.',
    'dash.myReservations':'My reservations', 'dash.noReservations':'No reservations yet',
    'reservation.pending':'Pending approval', 'reservation.confirmed':'Confirmed', 'reservation.rejected':'Cancelled', 'admin.cancelBooking':'Cancel booking', 'admin.cancelConfirm':'Cancel this booking? The seats go back to the trip.',
    'admin.tabReservations':'Reservations', 'admin.reservationsHeading':'Client reservations', 'admin.noReservations':'No reservation requests yet',
    'admin.confirm':'Confirm', 'admin.reject':'Decline',
    'dash.reserveSuccess':'Your trip is booked and confirmed. You can see it under My Trips.',
    'dash.chatTitle':'Chat with customer service', 'dash.chatPlaceholder':'Type a message...', 'dash.chatSend':'Send', 'dash.chatEmpty':'No messages yet. Say hello.',
    'widget.greeting':'Hello {name}, how can I help you today?',
    'support.conversations':'Conversations', 'support.selectConvo':'Select a conversation', 'support.selectConvoHint':'Choose a client from the list to view and reply to their messages', 'support.noConversations':'No conversations yet',
    'status.upcoming':'Upcoming', 'status.completed':'Completed', 'status.active':'Active', 'status.inprogress':'In progress',
    'admin.tabClients':'Client users', 'admin.tabSchedule':'Schedule', 'admin.tabInbox':'Inbox', 'admin.tabStaff':'Staff',
    'admin.clientsHeading':'Clients', 'admin.selectClient':'Select a client', 'admin.selectClientHint':'Choose a client from the list to manage their contract and trips',
    'admin.manageTitle':'· Contract & trips',
    'admin.contractDetails':'Contract details', 'admin.name':'Name', 'admin.status':'Status',
    'admin.statusActive':'Active', 'admin.statusUpcoming':'Upcoming', 'admin.statusCompleted':'Completed',
    'admin.tel1':'Telephone 1', 'admin.tel2':'Telephone 2', 'admin.startDate':'Start date', 'admin.endDate':'End date',
    'admin.gifts':'Count of Gifts', 'admin.installments':'Installments', 'admin.notes':'Notes', 'admin.saveContract':'Save contract',
    'admin.addTrip':'Add a Trip', 'admin.destination':'Destination', 'admin.description':'Description', 'admin.notesOptional':'Notes (optional)',
    'admin.tripStart':'Start date', 'admin.tripEnd':'End date', 'admin.addTripBtn':'Add trip', 'admin.existingTrips':'Existing trips', 'admin.noTrips':'No trips yet',
    'admin.remove':'Remove', 'admin.noClients':'No client accounts yet',
    'admin.addDeparture':'Add departure', 'admin.editDeparture':'Edit departure', 'admin.saveDeparture':'Save changes', 'admin.cancelEdit':'Cancel edit', 'admin.edit':'Edit', 'admin.departDate':'Depart date', 'admin.returnDate':'Return date',
    'admin.seatsLeft':'Seats left', 'admin.priceFrom':'Price from (EGP)', 'admin.addToSchedule':'Add to Schedule',
    'admin.currentDepartures':'Current departures', 'admin.noDepartures':'No departures yet', 'admin.seatsLeftLabel':'seats left', 'admin.departed':'Departed · hidden from the website',
    'admin.contactMessages':'Contact messages', 'admin.noMessages':'No messages yet',
    'admin.staffHeading':'Staff accounts (Manager, customer service, HR)', 'admin.staffHint':'All employee accounts. Remove an account to stop that person logging in. Older accounts marked "Pending approval" need Approve before they can log in.',
    'admin.noStaff':'No manager accounts yet', 'admin.bootstrapAccount':'Built-in Admin account (always available)',
    'admin.approve':'Approve', 'admin.pending':'Pending approval', 'admin.approved':'Approved',
    'admin.tabContracts':'Contracts',
    'admin.linkedContracts':'Linked contracts', 'admin.noLinked':'No contracts linked to this account yet',
    'admin.suggestedContracts':'Suggested contracts (phone number matches)', 'admin.linkByNo':'Link a contract by number',
    'admin.contractNoPh':'Contract no., e.g. 24343', 'admin.openContract':'Open', 'admin.linkBtn':'Link', 'admin.unlink':'Unlink',
    'ct.currency':'EGP',
    'ct.total':'Contracts', 'ct.sold':'Total sold', 'ct.deposits':'Deposits', 'ct.collected':'Collected', 'ct.ofSold':'of total sold',
    'ct.outstanding':'Outstanding installments', 'ct.overdueContracts':'{n} contract behind|{n} contracts behind', 'ct.noOverdue':'No overdue installments',
    'ct.nights':'Nights remaining', 'ct.nightsUsed':'Used',
    'ct.status.active':'Active', 'ct.status.paid':'Fully paid', 'ct.status.expired':'Expired', 'ct.status.cancelled':'Cancelled',
    'ct.type.installments':'Installments', 'ct.type.cash':'Cash',
    'ct.umrah.booked':'Booked', 'ct.umrah.used':'Used',
    'ct.search':'Search by name, phone, contract no. or ref', 'ct.refShort':'Ref', 'ct.allStatuses':'All statuses', 'ct.allOffices':'All offices',
    'ct.allTypes':'All payment types', 'ct.allUmrah':'Any Umrah status',
    'ct.field.all':'All', 'ct.field.contractNo':'Contract no.', 'ct.field.ref':'Ref', 'ct.field.name':'Name', 'ct.field.phone':'Mobile',
    'ct.searchBy.contractNo':'Type a contract number…', 'ct.searchBy.ref':'Type a Ref…', 'ct.searchBy.name':'Type a client or spouse name…', 'ct.searchBy.phone':'Type a mobile number…',
    'ct.dupFound':'{n} contract has the same {what}|{n} contracts have the same {what}', 'ct.dupCompare':'Open & switch between them', 'ct.matchesFor':'{n} result for “{q}”|{n} results for “{q}”',
    'ct.what.phone':'mobile number', 'ct.what.name':'name', 'ct.what.contractNo':'contract number', 'ct.what.ref':'Ref', 'ct.what.search':'value',
    'ct.allTrips':'Any trip booking', 'ct.tripAny':'Has a trip booked', 'ct.tripNone':'No trip booked', 'ct.tripOne':'Booked on this trip',
    'ct.tripDeparted':'departed', 'ct.filters':'Filters', 'ct.filtersOn':'{n} filter on|{n} filters on', 'ct.tripContracts':'{n} contract|{n} contracts', 'ct.overdueOnly':'Overdue only',
    'ct.import':'Import Excel', 'ct.export':'Export Excel',
    'ct.results':'{n} contract|{n} contracts', 'ct.noResults':'No contracts match these filters',
    'ct.noContracts':'No contracts yet. Import the Excel sheet to get started.',
    'ct.page':'Page {p} of {n}', 'ct.prev':'← Previous', 'ct.next':'Next →',
    'ct.col.no':'Contract', 'ct.col.client':'Client', 'ct.col.office':'Office', 'ct.col.type':'Payment', 'ct.col.price':'Price',
    'ct.col.paid':'Paid', 'ct.col.balance':'Balance', 'ct.col.nights':'Nights left', 'ct.col.umrah':'Umrah', 'ct.col.end':'Ends', 'ct.col.status':'Status',
    'ct.overdueN':'{n} overdue',
    'ct.sec.client':'Client', 'ct.sec.contract':'Contract', 'ct.sec.payments':'Payments', 'ct.sec.nights':'Nights & trips',
    'ct.sec.team':'Team & office', 'ct.sec.cancel':'Cancellation', 'ct.sec.notes':'Notes', 'ct.sec.link':'Website account',
    'ct.f.name':'Name', 'ct.f.spouse':'Spouse', 'ct.f.job':'Job', 'ct.f.nationality':'Nationality', 'ct.f.address':'Address',
    'ct.f.area':'Area', 'ct.f.email':'Email', 'ct.f.phones':'Phones', 'ct.f.id':'ID (staff only)',
    'ct.f.contractDate':'Contract date', 'ct.f.report':'Report no. · date', 'ct.f.hotels':'Hotels', 'ct.f.pax':'Persons per trip', 'cd.paxSingle':'one person, can share a room',
    'ct.status.gift':'Gift guest', 'gift.label':'Gift', 'gift.addBtn':'New gift guest (no contract)', 'gift.newTitle':'New gift guest',
    'gift.newHint':'For someone without a contract who is given a trip. They get a number like GIFT-0001.',
    'gift.name':'Full name *', 'gift.phone':'Mobile (optional)', 'gift.nationality':'Nationality (optional)', 'gift.note':'Gift note: why, or from whom (optional)',
    'gift.save':'Save guest', 'gift.no':'Gift no.',
    'ct.f.years':'Years', 'ct.f.end':'End of contract', 'ct.f.delivery':'Contract delivery', 'ct.f.ref':'Ref',
    'ct.f.type':'Payment type', 'ct.f.price':'Purchase price', 'ct.f.deposit':'Deposit', 'ct.f.collectedShort':'collected',
    'ct.f.depositCollected':'Deposit collected',
    'ct.f.plan':'Installment plan', 'ct.f.every':'Frequency', 'ct.everyN':'Every month|Every {n} months', 'ct.f.firstDue':'First due date', 'ct.f.lastDue':'Last due date',
    'ct.f.totalInst':'Installments total', 'ct.f.instCollected':'Installments collected', 'ct.f.paidCount':'Installments paid (count)',
    'ct.f.discounts':'Discounts', 'ct.f.totalPaid':'Total paid', 'ct.f.balance':'Balance', 'ct.f.nextDue':'Next due', 'ct.f.overdue':'Overdue',
    'ct.f.schedule':'Installment schedule',
    'ct.sched.due':'Due date', 'ct.sched.amount':'Amount', 'ct.sched.paid':'Paid', 'ct.sched.state':'State',
    'ct.state.paid':'Paid', 'ct.state.overdue':'Overdue', 'ct.state.partial':'Partly paid', 'ct.state.upcoming':'Upcoming',
    'ct.f.nights':'Nights purchased', 'ct.f.nightsUsed':'Nights used', 'ct.f.nightsBalance':'Nights remaining', 'ct.f.reserved':'Reserved nights',
    'ct.f.umrahCount':'Umrah trips included', 'ct.f.umrahStatus':'Umrah status', 'ct.f.lastTrip':'Last trip', 'ct.f.lastUse':'Last use',
    'ct.f.umrahFees':'Umrah fees (paid / total)', 'ct.f.hajj':'Hajj (used / balance)',
    'ct.f.office':'Sales office', 'ct.f.csOffice':'Customer service office', 'ct.f.supervisor':'Collection supervisor',
    'ct.f.collector':'Collector', 'ct.f.sales':'Sales', 'ct.f.owner':'Account owner', 'ct.f.sentToAlex':'Sent to Alexandria',
    'ct.f.active':'Active', 'ct.f.flags':'Sheet flags', 'ct.f.markCancelled':'Cancelled (CXL)',
    'ct.f.cancelReason':'Reason', 'ct.f.cancelPaid':'Paid before cancelling', 'ct.f.cancelFees':'Cancellation fees',
    'ct.f.refunded':'Refunded', 'ct.f.usedNightsCost':'Used nights cost',
    'ct.f.remarks':'Remarks', 'ct.f.sheetNotes':'Sheet notes',
    'ct.yes':'Yes', 'ct.no':'No',
    'ct.linkedTo':'Linked to', 'ct.notLinked':'This contract is not linked to a website account yet',
    'ct.suggested':'Suggested (phone matches):', 'ct.pickAccount':'Choose a client account…',
    'ct.unlinkConfirm':'Unlink this contract from the client account? The client will no longer see it.',
    'ct.edit':'Edit', 'ct.save':'Save changes', 'ct.cancelEdit':'Cancel', 'ct.phonesHint':'Separate numbers with commas',
    'ct.importOverwrites':'Note: importing the Excel sheet again replaces these values with the ones in the sheet',
    'imp.title':'Import contracts from Excel',
    'imp.hint':"Upload the contracts sheet (.xlsx). Contracts are matched by ContractNo, and nothing is ever deleted. You'll see a preview before anything is saved.",
    'imp.reading':'Reading the file…', 'imp.confirm':'Import now', 'imp.importing':'Importing…', 'imp.done':'Import complete',
    'imp.toCreate':'New', 'imp.toUpdate':'Updated', 'imp.unchanged':'Unchanged', 'imp.skipped':'Skipped rows', 'imp.warnings':'Warnings',
    'imp.row':'Row', 'imp.message':'Message', 'imp.nothing':'Nothing to import, everything is already up to date', 'imp.pick':'Choose a file first',
    'ct.new':'+ New contract', 'ct.form.title':'New contract', 'ct.form.sub':'Fields marked * are required. The others can be left empty.',
    'ct.form.autoHint':'Filled in for you. Change it if needed.',
    'ct.f.contractNo':'Contract number', 'ct.f.clientType':'Client type', 'ct.clientType.contract':'Contract', 'ct.clientType.individual':'Individual',
    'ct.f.reportNo':'Report no.', 'ct.f.reportDate':'Report date', 'ct.f.deliveryDate':'Delivery date',
    'ct.f.idType':'ID type', 'ct.f.idNumber':'ID number', 'ct.f.phone1':'Phone 1', 'ct.f.phone2':'Phone 2', 'ct.f.phone3':'Phone 3',
    'ct.form.depColHint':'Leave empty if the whole deposit was paid', 'ct.form.cashNote':'Cash contracts are paid in full, so the deposit equals the price',
    'ct.form.addRow':'+ Add row', 'ct.form.removeRow':'Remove row', 'ct.form.planCount':'No. of installments', 'ct.form.planAmount':'Amount of each', 'intro.l1':'Hajj', 'intro.l2':'Umrah', 'intro.l3':'Travel', 'pf.title':'Profile photo', 'pf.add':'Add photo', 'pf.change':'Change photo', 'pf.remove':'Remove photo', 'pf.removeConfirm':'Remove this photo?', 'pf.bad':'This photo could not be read. Try another one (JPG or PNG).', 'ct.form.planCountBig':'This box is the number of installments (e.g. 12 or 36), not the money. Write the amount of each installment in the next box.',
    'ct.form.planTotal':'Installments total', 'ct.form.planShould':'price − deposit', 'ct.form.planInfo':'{n} installments, last one on {d}',
    'ct.f.umrahFeesTotal':'Umrah fees (total)', 'ct.f.umrahFeesPaid':'Umrah fees (paid)', 'ct.f.hajjUsed':'Hajj used', 'ct.f.hajjBalance':'Hajj balance',
    'ct.form.ownerHint':'Leave empty to use your own username',
    'ct.form.save':'Save contract', 'ct.form.saving':'Saving…', 'ct.form.required':'Required', 'ct.form.fix':'Please fix the highlighted fields',
    'ct.form.discard':'Close this form? What you typed will be lost.',
    'ct.addedBy':'Added on the website by {u}', 'ct.editedBy':'Last edited by {u}',
    'ct.editAll':'Edit all details', 'ct.quickEdit':'Quick edit',
    'ct.form.editTitle':'Edit contract {n}', 'ct.form.noLocked':'The contract number can\'t be changed',
    'ct.form.notYours':'You can only edit contracts you added yourself',
    'menu.roleHr':'HR',
    'admin.createStaff':'Create staff account', 'admin.createStaffBtn':'Create account', 'admin.staffRole':'Role',
    'admin.staffCreated':'Account created. The employee can log in now with this username and password.',
    'admin.createStaffHint':'Only the Admin can create employee accounts. Public sign-up is open to everyone and makes client accounts.',
    'admin.roleNote.support':'Customer Service: chats with clients. Contract access is set in Department Access below.',
    'admin.roleNote.hr':'HR: works with contracts. What they can read, add or edit is set in Department Access below.',
    'admin.roleNote.sales':'Sales: works with contracts. What they can read, add or edit is set in Department Access below.',
    'admin.roleNote.manager':'Manager: clients and trips, reservations, schedule and inbox. Contract access is set in Department Access below.',
    'menu.roleSales':'Sales',
    'dept.noAccess':"Your department doesn't have access to contracts yet. Ask the Admin to turn it on.",
    'ct.searchNoPhone':'Search by name, contract no. or ref',
    'ct.ownOnlyNote':'You can see the contracts you added yourself',
    'da.title':'Department access',
    'da.hint':'Choose what each department can do with contracts. Changes apply as soon as you save, without anyone logging out. Importing, exporting, linking accounts and the money summary stay with the Admin.',
    'da.read':'Can read contracts', 'da.add':'Can add contracts', 'da.edit':'Can edit:',
    'da.edit.none':'No', 'da.edit.own':'Only contracts they added', 'da.edit.all':'All contracts',
    'da.canRead':'What they can read',
    'da.sec.client':'Client details (phones, address, spouse…)', 'da.sec.idNumber':'ID number', 'da.sec.contract':'Contract details (dates, hotels, delivery)',
    'da.sec.payments':'Payments & installments', 'da.sec.nights':'Nights & trips', 'da.sec.team':'Team & office',
    'da.sec.cancellation':'Cancellation', 'da.sec.notes':'Notes & remarks', 'da.sec.account':'Linked website account',
    'da.always':'Contract no., Ref, client name and status are always shown to anyone who can read. People always see contracts they added themselves in full. Editing all contracts includes reading everything.',
    'da.save':'Save', 'da.saved':'Saved', 'da.unsaved':'Not saved yet',
    'menu.roleCollection':'Collection', 'menu.roleAccounting':'Accounting',
    'admin.roleNote.collection':'Collection: what they can see and do is set in Department Access below',
    'admin.roleNote.accounting':'Accounting: what they can see and do is set in Department Access below',
    'da.x.reserve':'Make reservations for clients (book any client on any trip)', 'da.sum.x.reserve':'Books trips',
    'da.x.discount':'Ask for discounts on booking extras (the Admin approves)', 'da.sum.x.discount':'Asks for discounts',
    'dr.title':'Discount requests', 'dr.hint':'Employees ask for a discount on a booking\'s extras. You can change the amount before approving.',
    'dr.none':'No discount requests waiting', 'dr.discount':'Discount', 'dr.toPay':'To pay',
    'pay.title':'Extras payments',
    'up.title':'Remaining extras',
    'rm.title':'Shared rooms', 'rm.hint':'For clients whose contract covers one person: put them together, {n} to a room. Adding a client books them on the trip on their own contract.',
    'rm.sizeLabel':'People per room', 'rm.newMen':'+ Room for men', 'rm.newWomen':'+ Room for women', 'rm.seatsLeft':'{n} seat left|{n} seats left',
    'rm.noTrips':'No upcoming trips', 'rm.none':'No shared rooms on this trip yet. Add a room for men or for women.',
    'rm.rooms':'room(s)', 'rm.placesFilled':'places filled', 'rm.freeN':'{n} free place|{n} free places', 'rm.g.men':'Men', 'rm.g.women':'Women',
    'rm.room':'Room {n}', 'rm.full':'Full', 'rm.deleteRoom':'Delete this empty room', 'rm.addClient':'Add a client', 'rm.remove':'Take out of the room',
    'rm.removeConfirm':'Take this client out of the room? Their booking on this trip will be cancelled and the seat given back.',
    'rm.searchPh':'Search a 1-person contract: name, contract no. or mobile…', 'rm.noCandidates':'No 1-person contract found that is free on this trip',
    'rm.addToRoom':'Add to room & book', 'rm.other':'Choose someone else', 'up.hint':'Bookings whose extras aren\'t fully paid yet. Click a booking to record a payment.',
    'up.search':'Client, contract no. or traveller…', 'up.sort.start':'Trip date (soonest first)', 'up.sort.remaining':'Most remaining first',
    'up.sort.last':'Longest without payment', 'up.allTrips':'All trips', 'up.bookings':'Bookings', 'up.departedN':'{n} trip already left|{n} trips already left',
    'up.none':'Nothing left to collect. Every booking\'s extras are paid.', 'up.noMatch':'No unpaid bookings match', 'up.lastPayment':'Last payment',
    'up.departed':'Trip left', 'up.never':'No payment yet', 'up.more':'Showing {n} of {t}. Search or pick a trip to narrow it down.', 'pay.add':'Record a payment', 'pay.due':'Should be paid', 'pay.paid':'Paid', 'pay.remaining':'Remaining',
    'pay.fullyPaid':'Extras fully paid', 'pay.date':'Date paid', 'pay.amount':'Amount', 'pay.method':'Method', 'pay.note':'Note', 'pay.by':'Entered by',
    'pay.notePh':'Receipt no., who paid…', 'pay.save':'Save payment', 'pay.allLeft':'All that\'s left ({n})',
    'pay.m.cash':'Cash', 'pay.m.card':'Card', 'pay.m.transfer':'Bank transfer', 'pay.m.other':'Other', 'pay.m.visa':'Visa', 'pay.m.instapay':'InstaPay', 'pay.m.vc':'Vodafone Cash (VC)',
    'pay.delete':'Delete this payment', 'pay.deleteConfirm':'Delete this payment? The remaining amount goes back up.',
    'da.x.payment':'Record payments on booking extras (what the client paid)', 'da.sum.x.payment':'Records payments', 'dr.pendingShort':'Discount requested',
    'dr.onExtras':'Discount on extras', 'dr.ask':'Request a discount', 'dr.value':'Discount', 'dr.reason':'Reason',
    'dr.reasonPh':'Why should the client get this discount?', 'dr.send':'Send to the Admin',
    'dr.extrasAre':'Extras on this booking: {n}', 'dr.previewTxt':'= {off} off · client pays {pay}', 'dr.tooMuch':'More than the extras ({n})',
    'dr.state.pending':'Waiting for the Admin', 'dr.state.approved':'Approved', 'dr.state.rejected':'Rejected',
    'dr.askedBy':'Asked by {u}', 'dr.decidedBy':'answered by {u}', 'dr.asked':'Asked for', 'dr.current':'Current discount',
    'dr.approveAmount':'Discount to approve', 'dr.notePh':'Reply to the employee (optional)', 'dr.approve':'Approve', 'dr.reject':'Reject',
    'pr.print':'Print', 'pr.subtitle':'Contract details', 'pr.trip':'Trip', 'pr.printedOn':'Printed {d} by {u}',
    'ct.close':'Close',
    'bk.tab':'Bookings', 'bk.title':'Bookings for Clients', 'bk.new':'+ Book a trip for a client',
    'bk.hint':'Book any client onto a trip. Your bookings are confirmed straight away; bookings clients make themselves wait for approval here.',
    'bk.none':"You haven't booked any trips for clients yet",
    'bk.modalTitle':'Book a trip for a client', 'bk.pickClient':'Choose the client', 'bk.pickTrip':'Choose the trip',
    'bk.searchClient':'Search by name, username or phone', 'bk.noClients':'No client accounts match',
    'bk.noTrips':'There are no upcoming trips', 'bk.notes':'Notes (optional)', 'bk.notesPh':'Anything the team should know about this booking',
    'bk.confirm':'Book the trip', 'bk.doneTitle':'Trip booked',
    'bk.doneText':'The booking is confirmed. No approval needed.',
    'bk.doneTextConfirmed':'The booking is confirmed. No approval needed.',
    'bk.hintConfirmed':'Book any client onto a trip. Your bookings are confirmed straight away.',
    'bk.another':'Book another', 'bk.bookedBy':'Booked by {u}', 'bk.forThisClient':'Book a trip for this client',
    'bk.pickContract':'Choose the contract', 'bk.searchContract':'Search by client name, phone, contract no. or ref',
    'bk.typeToSearch':'Start typing to find the contract', 'bk.change':'Change', 'bk.pickContractFirst':'Choose the contract first. The number of travellers comes from it.',
    'bk.noAccountNote':'No website account. That\'s fine: the booking is kept on the contract.',
    'bk.bookTrip':'Book a trip', 'bk.backToContract':'Back to the contract',
    'cd.tab.bookings':'Bookings', 'cd.bookingsHint':'Trips booked on this contract', 'cd.noBookings':'No trips booked on this contract yet',
    'bk.travelers':'Travellers', 'bk.pickClientFirst':'Choose the client first. The number of travellers comes from their contract.',
    'bk.howMany':'Number of travellers', 'bk.contractCovers':'Contract {c} covers {n} person per trip.|Contract {c} covers {n} people per trip',
    'bk.noContract':'No linked contract. You can book up to {n} traveller.|No linked contract. You can book up to {n} travellers.', 'bk.paxHint':'{n} person(s) · contract {c}',
    'bk.travName':'Traveller name', 'bk.travNamePh':'Name of traveller {n}', 'bk.allOf':'Tick {x} for everyone',
    'bk.x.breakfast':'Breakfast', 'bk.x.lunch':'Lunch', 'bk.x.dinner':'Dinner', 'bk.x.train':'Train', 'bk.x.visa':'Visa, flight & barcode',
    'bk.fees':'Fees', 'bk.totalFees':'Total extra fees', 'cr.extras':'Extras',
    'offers.tag':'Offers', 'offers.heading':'Special offers', 'offers.sub':'Limited-time deals on Hajj, Umrah and leisure trips', 'offers.more':'Learn more',
    'admin.tabOffers':'Offers',
    'of.new':'New offer', 'of.edit':'Edit offer', 'of.titleEn':'Title (English)', 'of.titleAr':'Title (Arabic)',
    'of.textEn':'Text (English)', 'of.textAr':'Text (Arabic)', 'of.badgeEn':'Badge (English), e.g. -20%', 'of.badgeAr':'Badge (Arabic)',
    'of.ctaEn':'Button text (English)', 'of.ctaAr':'Button text (Arabic)', 'of.link':'Button link',
    'of.linkHint':'A web address (https://…) or a part of this page: #schedule, #contact, #locations',
    'of.image':'Picture (optional, up to 4 MB)', 'of.noImage':'No picture', 'of.removeImage':'Remove the picture',
    'of.start':'Show from (optional)', 'of.end':'Show until (optional)', 'of.order':'Order (lower shows first)', 'of.active':'Show on the homepage',
    'of.save':'Save offer', 'of.cancel':'Cancel edit', 'of.list':'Your offers', 'of.none':'No offers yet. Add your first one with the form.',
    'of.state.live':'Live', 'of.state.hidden':'Hidden', 'of.state.scheduled':'Not started', 'of.state.ended':'Ended',
    'of.hide':'Hide', 'of.show':'Show', 'of.saved':'Saved. The homepage is updated.', 'of.deleteConfirm':'Delete this offer? This cannot be undone.',
    'ep.title':'Prices for booking extras', 'ep.save':'Save prices', 'ep.perTraveler':'per traveller',
    'ep.hint':'The fee added for each traveller who has the option ticked. Only the Admin can change these. Existing bookings keep the prices they were booked with.',
    'bk.travelersN':'{n} traveller|{n} travellers', 'bk.namesNeeded':'Enter the name of every traveller', 'bk.notEnough':'not enough seats',
    'da.extras':'Extra powers',
    'da.x.import':'Import Excel', 'da.x.export':'Export Excel (only the sections they can read)',
    'da.x.link':'Link contracts to client accounts', 'da.x.summary':'See the money summary (totals for all contracts)',
    'da.sum.x.import':'Imports', 'da.sum.x.export':'Exports', 'da.sum.x.link':'Links accounts', 'da.sum.x.summary':'Sees totals',
    'cd.tab.overview':'Overview', 'cd.tab.account':'Account',
    'cd.tab.sheet':'Sheet data', 'cd.sheetHint':'The imported Excel row exactly as it is in the file ({n} column with data).|The imported Excel row exactly as it is in the file ({n} columns with data)',
    'cd.sheetSearch':'Find a column or value…', 'cd.sheetCol':'Column', 'cd.sheetVal':'Value', 'cd.noContractNo':'No contract no. in sheet', 'cd.tab.notesCancel':'Notes & cancellation',
    'cd.personal':'Personal', 'cd.contact':'Contact', 'cd.amounts':'Amounts', 'cd.installments':'Installments', 'cd.subtotal':'Subtotal',
    'cd.nights':'Nights', 'cd.trips':'Trips', 'cd.office':'Office', 'cd.people':'People', 'cd.status':'Status',
    'cd.overdueAlert':'{n} installment overdue|{n} installments overdue', 'cd.cancelAlert':'This contract is cancelled. See "Notes & cancellation".',
    'ct.noOverdueShort':'Nothing overdue', 'ct.yearsN':'{n}-year contract',
    'da.sum.read':'Reads {n} of {t} sections', 'da.sum.add':'Adds', 'da.sum.edit.own':'Edits own', 'da.sum.edit.all':'Edits all', 'da.sum.none':'No access to contracts',
    'portal.clientOnlyNote':'Sign-up is open to everyone. Four Ferrets staff accounts are created by the Admin.',
    'dash.ct.paidProgress':'Payments', 'dash.ct.nightsLeft':'Nights remaining', 'dash.ct.of':'of {n}', 'dash.ct.umrahTrips':'Umrah trips',
    'dash.ct.balance':'Remaining installments', 'dash.ct.nextDue':'Next installment', 'dash.ct.ends':'Contract ends', 'dash.ct.hotels':'Hotels',
    'dash.ct.lastTrip':'Last trip', 'dash.ct.overdue':'installment(s) overdue. Please contact your consultant.', 'dash.ct.allPaid':'All installments are paid. Thank you.',
    'err.loginFailed':'Incorrect username or password', 'err.usernameRequired':'Username and password are required',
    'err.reservedUsername':'That username is reserved', 'err.usernameTaken':'That username is already taken',
    'err.staffCodeWrong':'Incorrect staff access code for that role',
    'err.weakPassword':'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character',
    'menu.dashboard':'My dashboard', 'menu.accountSettings':'Account settings', 'menu.privacy':'Privacy', 'menu.logout':'Log out',
    'menu.roleClient':'Client', 'menu.roleManager':'Manager', 'menu.roleAdmin':'Admin', 'menu.roleSupport':'Customer service',
    'settings.title':'Account settings', 'settings.saveProfile':'Save changes',
    'settings.changePassword':'Change password', 'settings.currentPassword':'Current password', 'settings.newPassword':'New password',
    'settings.changePasswordBtn':'Update password', 'settings.profileSuccess':'Your details have been updated',
    'settings.passwordSuccess':'Your password has been changed',
    'settings.builtInAdminNote':'This is the built-in Admin account. Edit BOOTSTRAP_ADMIN_USERNAME/PASSWORD in your .env file instead.',
    'privacy.title':'Privacy', 'privacy.body':'We only use your information (name, contact details, contract and trip details) to manage your bookings and communicate with you about your travel. We do not sell your data to third parties. You can update or correct your details at any time from Account Settings.'
  },
  ar: {
    'nav.about':'من نحن', 'nav.locations':'الفروع', 'nav.schedule':'برنامج الرحلات', 'nav.contact':'تواصل معنا', 'nav.portal':'تسجيل الدخول / حساب جديد',
    'nav.login':'تسجيل الدخول', 'nav.signup':'حساب جديد',
    'hero.eyebrow':'وكالة سياحة مرخصة في القاهرة منذ ٢٠١١',
    'hero.title':'أربع رحلات.<br>وعد <em>واحد</em>.<br>نحن نتولى الباقي.',
    'hero.lede':'فور فيرتس تصمم وتدير كل تفاصيل رحلتك، من برامج الحج والعمرة إلى السياحة الترفيهية، بعقد مكتوب وبوابة خاصة لمتابعة كل شيء',
    'hero.cta1':'الدخول إلى حسابي', 'hero.cta2':'مشاهدة برنامج الرحلات',
    'stats.founded':'تأسست', 'stats.branches':'فرع في مصر', 'stats.license':'فئة ترخيص وزارة السياحة', 'stats.licenseValue':'أ', 'stats.rating':'التقييم على جوجل',
    'about.tag':'من نحن', 'about.heading':'وكالة مرخصة قائمة على الثقة منذ ٢٠١١',
    'about.p1':'تأسست شركة فور فيرتس للسياحة عام ٢٠١١ بمدينة نصر، القاهرة، وتحمل ترخيص وزارة السياحة المصرية رقم ٢٢٨٣ لسنة ٢٠١١ (فئة أ)، ومرخصة للسياحة الدينية (الحج والعمرة) بالإضافة إلى السياحة العامة.',
    'about.p2':'كل عميل يحصل على مستشار مخصص، وعقد مكتوب بشروط واضحة، وبوابة خاصة لمتابعة برنامج رحلته ومدفوعاته وهداياه، بلا مفاجآت وبلا جري وراء الأوراق',
    'about.stampLine':'مرخصة منذ ٢٠١١، القاهرة، مصر',
    'locations.tag':'الفروع', 'locations.heading':'تفضلوا بزيارتنا', 'locations.openMap':'فتح الموقع على الخريطة',
    'locations.sub':'مستشارونا متواجدون في كل فرع لجلسات التخطيط الحضورية، توقيع العقود، واستلام المستندات',
    'schedule.tag':'برنامج الرحلات', 'schedule.heading':'الرحلات القادمة',
    'schedule.sub':'المقاعد محدودة في كل رحلة جماعية، بما في ذلك مجموعات الحج والعمرة. سجّل دخولك للبوابة لمتابعة برنامج رحلتك.',
    'faq.tag':'أسئلة شائعة', 'faq.heading':'معلومات مفيدة',
    'contact.tag':'تواصل معنا', 'contact.heading':'خطط لعمرتك أو حجك أو رحلتك', 'contact.sub':'أخبرنا إلى أين تريد الذهاب، وسيرد عليك مستشار خلال يوم عمل واحد',
    'contact.phone':'الهاتف', 'contact.whatsapp':'واتساب', 'contact.email':'البريد الإلكتروني', 'contact.headoffice':'المقر الرئيسي',
    'contact.headofficeAddr':'٢ شارع محسن رشدي، مدينة نصر، القاهرة',
    'contact.formName':'الاسم بالكامل', 'contact.formEmail':'البريد الإلكتروني', 'contact.formPhone':'رقم الهاتف', 'contact.formMessage':'رسالتك',
    'contact.formPlaceholder':'أخبرنا عن الرحلة التي تحلم بها...', 'contact.formSend':'إرسال الرسالة',
    'contact.formSuccess':'شكرًا، تم استلام رسالتك وسنرد عليك خلال يوم عمل واحد',
    'footer.text':'، ترخيص وزارة السياحة رقم ٢٢٨٣/٢٠١١ (فئة أ)، القاهرة، مصر',
    'portal.defaultTitle':'تسجيل الدخول / حساب جديد', 'portal.back':'→ العودة للموقع', 'portal.logout':'تسجيل الخروج',
    'portal.loginTab':'تسجيل الدخول', 'portal.signupTab':'إنشاء حساب',
    'portal.username':'اسم المستخدم', 'portal.password':'كلمة المرور', 'portal.loginBtn':'تسجيل الدخول',
    'portal.newHere':'جديد هنا؟', 'portal.createAccountLink':'إنشاء حساب ←',
    'portal.fullname':'الاسم بالكامل', 'portal.email':'البريد الإلكتروني', 'portal.phone':'رقم الهاتف', 'portal.address':'العنوان',
    'portal.accountType':'نوع الحساب', 'portal.roleClient':'عميل', 'portal.roleManager':'مدير', 'portal.roleSupport':'خدمة العملاء',
    'portal.staffCode':'كود دخول الموظفين', 'portal.staffCodeNote':'اطلب كود دخول المدير من الأدمن. سيحتاج حسابك أيضًا لموافقة الأدمن قبل تسجيل الدخول.',
    'portal.passwordHint':'٨ أحرف على الأقل، تشمل حرف كبير وحرف صغير ورقم ورمز خاص',
    'portal.signupBtn':'إنشاء حساب', 'portal.haveAccount':'لديك حساب بالفعل؟', 'portal.loginLink':'تسجيل الدخول ←',
    'portal.welcome':'مرحبًا بعودتك', 'portal.staffTitle':'لوحة العمل', 'portal.clientTitle':'حسابي',
    'dash.myContract':'عقدي', 'dash.myTrips':'رحلاتي', 'dash.groupDepartures':'الرحلات الجماعية',
    'dash.noContract':'لا يوجد عقد في حسابك بعد. إذا كان لديك عقد معنا فاربطه بالأسفل',
    'dash.noTrips':'لا توجد رحلات محجوزة بعد. بمجرد تأكيد مستشارك للحجز، ستظهر هنا.',
    'dash.daysUntil':'الأيام المتبقية للسفر',
    'dash.tel1':'هاتف ١', 'dash.tel2':'هاتف ٢', 'dash.startDate':'تاريخ البداية', 'dash.endDate':'تاريخ النهاية',
    'dash.gifts':'الهدايا', 'dash.installments':'الأقساط', 'dash.contract':'عقد', 'dash.trip':'رحلة',
    'dash.departs':'المغادرة', 'dash.returns':'العودة',
    'dash.reserve':'احجز هذه الرحلة', 'dash.soldOut':'اكتملت المقاعد', 'dash.reserveConfirm':'هل تريد حجز هذه الرحلة؟ سيتم تأكيد مقعدك فورًا.',
    'dash.myReservations':'حجوزاتي', 'dash.noReservations':'لا توجد حجوزات بعد',
    'reservation.pending':'بانتظار الموافقة', 'reservation.confirmed':'تم التأكيد', 'reservation.rejected':'ملغي', 'admin.cancelBooking':'إلغاء الحجز', 'admin.cancelConfirm':'إلغاء هذا الحجز؟ ستعود المقاعد إلى الرحلة.',
    'admin.tabReservations':'طلبات الحجز', 'admin.reservationsHeading':'طلبات حجز العملاء', 'admin.noReservations':'لا توجد طلبات حجز بعد',
    'admin.confirm':'تأكيد', 'admin.reject':'رفض',
    'dash.reserveSuccess':'تم حجز رحلتك وتأكيدها. ستجدها ضمن رحلاتي.',
    'dash.chatTitle':'الدردشة مع خدمة العملاء', 'dash.chatPlaceholder':'اكتب رسالتك...', 'dash.chatSend':'إرسال', 'dash.chatEmpty':'لا توجد رسائل بعد. قل مرحبًا.',
    'widget.greeting':'مرحبًا {name}، كيف يمكنني مساعدتك اليوم؟',
    'support.conversations':'المحادثات', 'support.selectConvo':'اختر محادثة', 'support.selectConvoHint':'اختر عميلًا من القائمة لعرض رسائله والرد عليها', 'support.noConversations':'لا توجد محادثات بعد',
    'status.upcoming':'قادمة', 'status.completed':'منتهية', 'status.active':'نشطة', 'status.inprogress':'جارية',
    'admin.tabClients':'مستخدمو العملاء', 'admin.tabSchedule':'برنامج الرحلات', 'admin.tabInbox':'الرسائل', 'admin.tabStaff':'الموظفون',
    'admin.clientsHeading':'العملاء', 'admin.selectClient':'اختر عميلًا', 'admin.selectClientHint':'اختر عميلًا من القائمة لإدارة عقده ورحلاته',
    'admin.manageTitle':'، العقد والرحلات',
    'admin.contractDetails':'تفاصيل العقد', 'admin.name':'الاسم', 'admin.status':'الحالة',
    'admin.statusActive':'نشط', 'admin.statusUpcoming':'قادم', 'admin.statusCompleted':'منتهي',
    'admin.tel1':'هاتف ١', 'admin.tel2':'هاتف ٢', 'admin.startDate':'تاريخ البداية', 'admin.endDate':'تاريخ النهاية',
    'admin.gifts':'عدد الهدايا', 'admin.installments':'عدد الأقساط', 'admin.notes':'ملاحظات', 'admin.saveContract':'حفظ العقد',
    'admin.addTrip':'إضافة رحلة', 'admin.destination':'الوجهة', 'admin.description':'وصف مختصر', 'admin.notesOptional':'ملاحظات (اختياري)',
    'admin.tripStart':'تاريخ البداية', 'admin.tripEnd':'تاريخ النهاية', 'admin.addTripBtn':'إضافة الرحلة', 'admin.existingTrips':'الرحلات الحالية', 'admin.noTrips':'لا توجد رحلات بعد',
    'admin.remove':'حذف', 'admin.noClients':'لا يوجد عملاء بعد',
    'admin.addDeparture':'إضافة رحلة جماعية', 'admin.editDeparture':'تعديل الرحلة', 'admin.saveDeparture':'حفظ التغييرات', 'admin.cancelEdit':'إلغاء التعديل', 'admin.edit':'تعديل', 'admin.departDate':'تاريخ المغادرة', 'admin.returnDate':'تاريخ العودة',
    'admin.seatsLeft':'المقاعد المتاحة', 'admin.priceFrom':'السعر يبدأ من (جنيه)', 'admin.addToSchedule':'إضافة للبرنامج',
    'admin.currentDepartures':'الرحلات الحالية', 'admin.noDepartures':'لا توجد رحلات بعد', 'admin.seatsLeftLabel':'مقعد متاح', 'admin.departed':'غادرت، مخفية من الموقع',
    'admin.contactMessages':'رسائل التواصل', 'admin.noMessages':'لا توجد رسائل بعد',
    'admin.staffHeading':'حسابات الموظفين (مدير، خدمة العملاء، موارد بشرية)', 'admin.staffHint':'كل حسابات الموظفين. احذف الحساب لمنع صاحبه من تسجيل الدخول. الحسابات القديمة المكتوب عليها "بانتظار الموافقة" تحتاج للموافقة قبل تسجيل الدخول.',
    'admin.noStaff':'لا توجد حسابات مدير بعد', 'admin.bootstrapAccount':'حساب الأدمن المدمج (متاح دائمًا)',
    'admin.approve':'موافقة', 'admin.pending':'بانتظار الموافقة', 'admin.approved':'تمت الموافقة',
    'admin.tabContracts':'العقود',
    'admin.linkedContracts':'العقود المرتبطة', 'admin.noLinked':'لا توجد عقود مرتبطة بهذا الحساب بعد',
    'admin.suggestedContracts':'عقود مقترحة (رقم الهاتف مطابق)', 'admin.linkByNo':'ربط عقد برقمه',
    'admin.contractNoPh':'رقم العقد، مثل 24343', 'admin.openContract':'فتح', 'admin.linkBtn':'ربط', 'admin.unlink':'إلغاء الربط',
    'ct.currency':'ج.م',
    'ct.total':'العقود', 'ct.sold':'إجمالي المبيعات', 'ct.deposits':'المقدمات', 'ct.collected':'المحصّل', 'ct.ofSold':'من إجمالي المبيعات',
    'ct.outstanding':'الأقساط المتبقية', 'ct.overdueContracts':'عقد واحد متأخر|عقدان متأخران|{n} عقود متأخرة|{n} عقدًا متأخرًا|{n} عقد متأخر', 'ct.noOverdue':'لا توجد أقساط متأخرة',
    'ct.nights':'الليالي المتبقية', 'ct.nightsUsed':'المستخدم',
    'ct.status.active':'ساري', 'ct.status.paid':'مسدد بالكامل', 'ct.status.expired':'منتهي', 'ct.status.cancelled':'ملغي',
    'ct.type.installments':'تقسيط', 'ct.type.cash':'كاش',
    'ct.umrah.booked':'حجز', 'ct.umrah.used':'تم الاستخدام',
    'ct.search':'ابحث بالاسم أو الهاتف أو رقم العقد أو المرجع', 'ct.refShort':'مرجع', 'ct.allStatuses':'كل الحالات', 'ct.allOffices':'كل الفروع',
    'ct.allTypes':'كل طرق الدفع', 'ct.allUmrah':'كل حالات العمرة',
    'ct.field.all':'الكل', 'ct.field.contractNo':'رقم العقد', 'ct.field.ref':'المرجع', 'ct.field.name':'الاسم', 'ct.field.phone':'الموبايل',
    'ct.searchBy.contractNo':'اكتب رقم العقد…', 'ct.searchBy.ref':'اكتب رقم المرجع…', 'ct.searchBy.name':'اكتب اسم العميل أو الزوج/الزوجة…', 'ct.searchBy.phone':'اكتب رقم الموبايل…',
    'ct.dupFound':'عقد واحد له نفس {what}|عقدان لهما نفس {what}|{n} عقود لها نفس {what}|{n} عقدًا لها نفس {what}|{n} عقد لها نفس {what}', 'ct.dupCompare':'افتحها وتنقل بينها', 'ct.matchesFor':'نتيجة واحدة لـ «{q}»|نتيجتان لـ «{q}»|{n} نتائج لـ «{q}»|{n} نتيجة لـ «{q}»|{n} نتيجة لـ «{q}»',
    'ct.what.phone':'رقم الموبايل', 'ct.what.name':'الاسم', 'ct.what.contractNo':'رقم العقد', 'ct.what.ref':'المرجع', 'ct.what.search':'القيمة',
    'ct.allTrips':'كل حجوزات الرحلات', 'ct.tripAny':'لديه رحلة محجوزة', 'ct.tripNone':'بدون رحلة محجوزة', 'ct.tripOne':'محجوز على هذه الرحلة',
    'ct.tripDeparted':'غادرت', 'ct.filters':'الفلاتر', 'ct.filtersOn':'فلتر واحد مفعّل|فلتران مفعّلان|{n} فلاتر مفعّلة|{n} فلترًا مفعّلًا|{n} فلتر مفعّل', 'ct.tripContracts':'عقد واحد|عقدان|{n} عقود|{n} عقدًا|{n} عقد', 'ct.overdueOnly':'المتأخر فقط',
    'ct.import':'استيراد إكسل', 'ct.export':'تصدير إكسل',
    'ct.results':'عقد واحد|عقدان|{n} عقود|{n} عقدًا|{n} عقد', 'ct.noResults':'لا توجد عقود مطابقة لهذه الفلاتر',
    'ct.noContracts':'لا توجد عقود بعد. استورد ملف الإكسل للبدء.',
    'ct.page':'صفحة {p} من {n}', 'ct.prev':'→ السابق', 'ct.next':'التالي ←',
    'ct.col.no':'العقد', 'ct.col.client':'العميل', 'ct.col.office':'الفرع', 'ct.col.type':'الدفع', 'ct.col.price':'السعر',
    'ct.col.paid':'المدفوع', 'ct.col.balance':'المتبقي', 'ct.col.nights':'الليالي المتبقية', 'ct.col.umrah':'العمرة', 'ct.col.end':'ينتهي', 'ct.col.status':'الحالة',
    'ct.overdueN':'{n} متأخر',
    'ct.sec.client':'العميل', 'ct.sec.contract':'العقد', 'ct.sec.payments':'المدفوعات', 'ct.sec.nights':'الليالي والرحلات',
    'ct.sec.team':'الفريق والفرع', 'ct.sec.cancel':'الإلغاء', 'ct.sec.notes':'ملاحظات', 'ct.sec.link':'الحساب على الموقع',
    'ct.f.name':'الاسم', 'ct.f.spouse':'الزوج / الزوجة', 'ct.f.job':'الوظيفة', 'ct.f.nationality':'الجنسية', 'ct.f.address':'العنوان',
    'ct.f.area':'المنطقة', 'ct.f.email':'البريد الإلكتروني', 'ct.f.phones':'الهواتف', 'ct.f.id':'الهوية (للموظفين فقط)',
    'ct.f.contractDate':'تاريخ العقد', 'ct.f.report':'رقم التقرير، التاريخ', 'ct.f.hotels':'الفنادق', 'ct.f.pax':'عدد الأفراد في الرحلة', 'cd.paxSingle':'فرد واحد، يمكن تسكينه في غرفة مشتركة',
    'ct.status.gift':'ضيف هدية', 'gift.label':'هدية', 'gift.addBtn':'ضيف هدية جديد (بدون عقد)', 'gift.newTitle':'ضيف هدية جديد',
    'gift.newHint':'لشخص ليس لديه عقد ومُهدى له رحلة. سيحصل على رقم مثل GIFT-0001.',
    'gift.name':'الاسم بالكامل *', 'gift.phone':'الموبايل (اختياري)', 'gift.nationality':'الجنسية (اختياري)', 'gift.note':'ملاحظة الهدية: السبب أو من (اختياري)',
    'gift.save':'حفظ الضيف', 'gift.no':'رقم الهدية',
    'ct.f.years':'عدد السنوات', 'ct.f.end':'نهاية العقد', 'ct.f.delivery':'تسليم العقد', 'ct.f.ref':'المرجع',
    'ct.f.type':'طريقة الدفع', 'ct.f.price':'سعر الشراء', 'ct.f.deposit':'المقدم', 'ct.f.collectedShort':'المحصّل',
    'ct.f.depositCollected':'المقدم المحصّل',
    'ct.f.plan':'خطة الأقساط', 'ct.f.every':'التكرار', 'ct.everyN':'كل شهر|كل شهرين|كل {n} أشهر|كل {n} شهرًا|كل {n} شهر', 'ct.f.firstDue':'تاريخ أول قسط', 'ct.f.lastDue':'تاريخ آخر قسط',
    'ct.f.totalInst':'إجمالي الأقساط', 'ct.f.instCollected':'الأقساط المحصّلة', 'ct.f.paidCount':'عدد الأقساط المدفوعة',
    'ct.f.discounts':'الخصومات', 'ct.f.totalPaid':'إجمالي المدفوع', 'ct.f.balance':'المتبقي', 'ct.f.nextDue':'القسط القادم', 'ct.f.overdue':'المتأخر',
    'ct.f.schedule':'جدول الأقساط',
    'ct.sched.due':'تاريخ الاستحقاق', 'ct.sched.amount':'المبلغ', 'ct.sched.paid':'المدفوع', 'ct.sched.state':'الحالة',
    'ct.state.paid':'مدفوع', 'ct.state.overdue':'متأخر', 'ct.state.partial':'مدفوع جزئيًا', 'ct.state.upcoming':'قادم',
    'ct.f.nights':'الليالي المشتراة', 'ct.f.nightsUsed':'الليالي المستخدمة', 'ct.f.nightsBalance':'الليالي المتبقية', 'ct.f.reserved':'الليالي المحجوزة',
    'ct.f.umrahCount':'عدد العمرات', 'ct.f.umrahStatus':'حالة العمرة', 'ct.f.lastTrip':'آخر رحلة', 'ct.f.lastUse':'آخر استخدام',
    'ct.f.umrahFees':'رسوم العمرة (المدفوع / الإجمالي)', 'ct.f.hajj':'الحج (المستخدم / المتبقي)',
    'ct.f.office':'فرع البيع', 'ct.f.csOffice':'فرع خدمة العملاء', 'ct.f.supervisor':'مشرف التحصيل',
    'ct.f.collector':'المحصّل', 'ct.f.sales':'المبيعات', 'ct.f.owner':'مسؤول الحساب', 'ct.f.sentToAlex':'مرسل للإسكندرية',
    'ct.f.active':'نشط', 'ct.f.flags':'علامات الشيت', 'ct.f.markCancelled':'ملغي (CXL)',
    'ct.f.cancelReason':'السبب', 'ct.f.cancelPaid':'المدفوع قبل الإلغاء', 'ct.f.cancelFees':'رسوم الإلغاء',
    'ct.f.refunded':'المبلغ المسترد', 'ct.f.usedNightsCost':'تكلفة الليالي المستخدمة',
    'ct.f.remarks':'ملاحظات', 'ct.f.sheetNotes':'ملاحظات الشيت',
    'ct.yes':'نعم', 'ct.no':'لا',
    'ct.linkedTo':'مرتبط بـ', 'ct.notLinked':'هذا العقد غير مرتبط بحساب على الموقع بعد',
    'ct.suggested':'مقترح (الهاتف مطابق):', 'ct.pickAccount':'اختر حساب عميل…',
    'ct.unlinkConfirm':'هل تريد إلغاء ربط هذا العقد بحساب العميل؟ لن يتمكن العميل من رؤيته بعد ذلك.',
    'ct.edit':'تعديل', 'ct.save':'حفظ التغييرات', 'ct.cancelEdit':'إلغاء', 'ct.phonesHint':'افصل بين الأرقام بفاصلة',
    'ct.importOverwrites':'ملاحظة: استيراد ملف الإكسل مرة أخرى يستبدل هذه القيم بالقيم الموجودة في الشيت',
    'imp.title':'استيراد العقود من ملف إكسل',
    'imp.hint':'ارفع شيت العقود (.xlsx). تتم مطابقة العقود برقم العقد، ولا يتم حذف أي عقد. ستظهر لك معاينة قبل حفظ أي شيء.',
    'imp.reading':'جاري قراءة الملف…', 'imp.confirm':'استيراد الآن', 'imp.importing':'جاري الاستيراد…', 'imp.done':'تم الاستيراد بنجاح',
    'imp.toCreate':'جديد', 'imp.toUpdate':'محدّث', 'imp.unchanged':'بدون تغيير', 'imp.skipped':'صفوف متجاهلة', 'imp.warnings':'تحذيرات',
    'imp.row':'صف', 'imp.message':'الرسالة', 'imp.nothing':'لا يوجد ما يتم استيراده، كل البيانات محدّثة بالفعل', 'imp.pick':'اختر ملفًا أولًا',
    'ct.new':'+ عقد جديد', 'ct.form.title':'عقد جديد', 'ct.form.sub':'الحقول المميزة بـ * مطلوبة. يمكن ترك الباقي فارغًا.',
    'ct.form.autoHint':'تم ملؤه تلقائيًا. يمكنك تغييره عند الحاجة.',
    'ct.f.contractNo':'رقم العقد', 'ct.f.clientType':'نوع العميل', 'ct.clientType.contract':'تعاقد', 'ct.clientType.individual':'فردي',
    'ct.f.reportNo':'رقم التقرير', 'ct.f.reportDate':'تاريخ التقرير', 'ct.f.deliveryDate':'تاريخ التسليم',
    'ct.f.idType':'نوع الهوية', 'ct.f.idNumber':'رقم الهوية', 'ct.f.phone1':'هاتف ١', 'ct.f.phone2':'هاتف ٢', 'ct.f.phone3':'هاتف ٣',
    'ct.form.depColHint':'اتركه فارغًا إذا تم دفع المقدم بالكامل', 'ct.form.cashNote':'عقود الكاش مدفوعة بالكامل، لذلك المقدم يساوي السعر',
    'ct.form.addRow':'+ إضافة صف', 'ct.form.removeRow':'حذف الصف', 'ct.form.planCount':'عدد الأقساط', 'ct.form.planAmount':'قيمة القسط', 'intro.l1':'حج', 'intro.l2':'عمرة', 'intro.l3':'سياحة', 'pf.title':'الصورة الشخصية', 'pf.add':'إضافة صورة', 'pf.change':'تغيير الصورة', 'pf.remove':'حذف الصورة', 'pf.removeConfirm':'حذف هذه الصورة؟', 'pf.bad':'تعذّر قراءة الصورة. جرّب صورة أخرى (JPG أو PNG).', 'ct.form.planCountBig':'هذه الخانة لعدد الأقساط (مثل 12 أو 36) وليست للمبلغ. اكتب قيمة القسط في الخانة التالية.',
    'ct.form.planTotal':'إجمالي الأقساط', 'ct.form.planShould':'السعر − المقدم', 'ct.form.planInfo':'{n} قسط، آخرها في {d}',
    'ct.f.umrahFeesTotal':'رسوم العمرة (الإجمالي)', 'ct.f.umrahFeesPaid':'رسوم العمرة (المدفوع)', 'ct.f.hajjUsed':'الحج المستخدم', 'ct.f.hajjBalance':'رصيد الحج',
    'ct.form.ownerHint':'اتركه فارغًا لاستخدام اسم المستخدم الخاص بك',
    'ct.form.save':'حفظ العقد', 'ct.form.saving':'جاري الحفظ…', 'ct.form.required':'مطلوب', 'ct.form.fix':'برجاء تصحيح الحقول المحددة',
    'ct.form.discard':'إغلاق النموذج؟ سيتم فقدان ما كتبته.',
    'ct.addedBy':'أُضيف من الموقع بواسطة {u}', 'ct.editedBy':'آخر تعديل بواسطة {u}',
    'ct.editAll':'تعديل كل البيانات', 'ct.quickEdit':'تعديل سريع',
    'ct.form.editTitle':'تعديل العقد {n}', 'ct.form.noLocked':'لا يمكن تغيير رقم العقد',
    'ct.form.notYours':'يمكنك تعديل العقود التي أضفتها بنفسك فقط',
    'menu.roleHr':'الموارد البشرية',
    'admin.createStaff':'إنشاء حساب موظف', 'admin.createStaffBtn':'إنشاء الحساب', 'admin.staffRole':'الدور',
    'admin.staffCreated':'تم إنشاء الحساب. يمكن للموظف تسجيل الدخول الآن باسم المستخدم وكلمة المرور.',
    'admin.createStaffHint':'الأدمن فقط يمكنه إنشاء حسابات الموظفين. التسجيل العام متاح للجميع وينشئ حسابات عملاء.',
    'admin.roleNote.support':'خدمة العملاء: الدردشة مع العملاء. صلاحيات العقود تُحدد في صلاحيات الأقسام بالأسفل.',
    'admin.roleNote.hr':'الموارد البشرية: العمل على العقود. ما يمكنهم قراءته أو إضافته أو تعديله يُحدد في صلاحيات الأقسام بالأسفل.',
    'admin.roleNote.sales':'المبيعات: العمل على العقود. ما يمكنهم قراءته أو إضافته أو تعديله يُحدد في صلاحيات الأقسام بالأسفل.',
    'admin.roleNote.manager':'المدير: العملاء والرحلات، طلبات الحجز، برنامج الرحلات والرسائل. صلاحيات العقود تُحدد في صلاحيات الأقسام بالأسفل.',
    'menu.roleSales':'المبيعات',
    'dept.noAccess':'قسمك ليس لديه صلاحية على العقود بعد. اطلب من الأدمن تفعيلها.',
    'ct.searchNoPhone':'ابحث بالاسم أو رقم العقد أو المرجع',
    'ct.ownOnlyNote':'يمكنك رؤية العقود التي أضفتها بنفسك',
    'da.title':'صلاحيات الأقسام',
    'da.hint':'اختر ما يمكن لكل قسم فعله في العقود. التغييرات تُطبق فور الحفظ دون الحاجة لتسجيل الخروج. الاستيراد والتصدير وربط الحسابات وملخص الأموال تبقى للأدمن فقط.',
    'da.read':'يمكنه قراءة العقود', 'da.add':'يمكنه إضافة عقود', 'da.edit':'يمكنه التعديل:',
    'da.edit.none':'لا', 'da.edit.own':'العقود التي أضافها فقط', 'da.edit.all':'كل العقود',
    'da.canRead':'ما يمكنهم قراءته',
    'da.sec.client':'بيانات العميل (الهواتف، العنوان، الزوج/الزوجة…)', 'da.sec.idNumber':'رقم الهوية', 'da.sec.contract':'بيانات العقد (التواريخ، الفنادق، التسليم)',
    'da.sec.payments':'المدفوعات والأقساط', 'da.sec.nights':'الليالي والرحلات', 'da.sec.team':'الفريق والفرع',
    'da.sec.cancellation':'الإلغاء', 'da.sec.notes':'الملاحظات', 'da.sec.account':'الحساب المرتبط على الموقع',
    'da.always':'رقم العقد والمرجع واسم العميل والحالة تظهر دائمًا لمن لديه صلاحية القراءة. يرى الموظف دائمًا العقود التي أضافها بالكامل. تعديل كل العقود يشمل قراءة كل شيء.',
    'da.save':'حفظ', 'da.saved':'تم الحفظ', 'da.unsaved':'لم يتم الحفظ بعد',
    'menu.roleCollection':'التحصيل', 'menu.roleAccounting':'الحسابات',
    'admin.roleNote.collection':'التحصيل: ما يمكنهم رؤيته وفعله يُحدد في صلاحيات الأقسام بالأسفل',
    'admin.roleNote.accounting':'الحسابات: ما يمكنهم رؤيته وفعله يُحدد في صلاحيات الأقسام بالأسفل',
    'da.x.reserve':'حجز رحلات للعملاء (حجز أي عميل على أي رحلة)', 'da.sum.x.reserve':'يحجز رحلات',
    'da.x.discount':'طلب خصم على إضافات الحجز (بموافقة المدير)', 'da.sum.x.discount':'يطلب خصومات',
    'dr.title':'طلبات الخصم', 'dr.hint':'يطلب الموظفون خصمًا على إضافات الحجز. يمكنك تعديل المبلغ قبل الموافقة.',
    'dr.none':'لا توجد طلبات خصم في الانتظار', 'dr.discount':'الخصم', 'dr.toPay':'المطلوب دفعه',
    'pay.title':'مدفوعات الإضافات',
    'up.title':'الإضافات المتبقية',
    'rm.title':'الغرف المشتركة', 'rm.hint':'للعملاء الذين يغطي عقدهم فردًا واحدًا: اجمعهم معًا، {n} في كل غرفة. إضافة العميل تحجزه على الرحلة على عقده هو.',
    'rm.sizeLabel':'عدد الأفراد في الغرفة', 'rm.newMen':'+ غرفة رجال', 'rm.newWomen':'+ غرفة سيدات', 'rm.seatsLeft':'مقعد واحد متاح|مقعدان متاحان|{n} مقاعد متاحة|{n} مقعدًا متاحًا|{n} مقعد متاح',
    'rm.noTrips':'لا توجد رحلات قادمة', 'rm.none':'لا توجد غرف مشتركة على هذه الرحلة بعد. أضف غرفة رجال أو سيدات.',
    'rm.rooms':'غرفة', 'rm.placesFilled':'مكان مشغول', 'rm.freeN':'مكان واحد فارغ|مكانان فارغان|{n} أماكن فارغة|{n} مكانًا فارغًا|{n} مكان فارغ', 'rm.g.men':'رجال', 'rm.g.women':'سيدات',
    'rm.room':'غرفة {n}', 'rm.full':'ممتلئة', 'rm.deleteRoom':'حذف هذه الغرفة الفارغة', 'rm.addClient':'إضافة عميل', 'rm.remove':'إخراج من الغرفة',
    'rm.removeConfirm':'إخراج هذا العميل من الغرفة؟ سيتم إلغاء حجزه على هذه الرحلة وإرجاع المقعد.',
    'rm.searchPh':'ابحث عن عقد فرد واحد: الاسم أو رقم العقد أو الموبايل…', 'rm.noCandidates':'لا يوجد عقد فرد واحد متاح على هذه الرحلة',
    'rm.addToRoom':'أضف للغرفة واحجز', 'rm.other':'اختر شخصًا آخر', 'up.hint':'الحجوزات التي لم تُدفع إضافاتها بالكامل بعد. اضغط على الحجز لتسجيل دفعة.',
    'up.search':'العميل أو رقم العقد أو المسافر…', 'up.sort.start':'تاريخ الرحلة (الأقرب أولًا)', 'up.sort.remaining':'الأكثر متبقيًا أولًا',
    'up.sort.last':'الأطول بدون دفع', 'up.allTrips':'كل الرحلات', 'up.bookings':'الحجوزات', 'up.departedN':'رحلة واحدة غادرت بالفعل|رحلتان غادرتا بالفعل|{n} رحلات غادرت بالفعل|{n} رحلة غادرت بالفعل|{n} رحلة غادرت بالفعل',
    'up.none':'لا يوجد شيء للتحصيل. كل إضافات الحجوزات مدفوعة.', 'up.noMatch':'لا توجد حجوزات غير مدفوعة مطابقة', 'up.lastPayment':'آخر دفعة',
    'up.departed':'الرحلة غادرت', 'up.never':'لا توجد دفعات بعد', 'up.more':'عرض {n} من {t}. ابحث أو اختر رحلة لتضييق النتائج.', 'pay.add':'تسجيل دفعة', 'pay.due':'المطلوب دفعه', 'pay.paid':'المدفوع', 'pay.remaining':'المتبقي',
    'pay.fullyPaid':'تم دفع الإضافات بالكامل', 'pay.date':'تاريخ الدفع', 'pay.amount':'المبلغ', 'pay.method':'طريقة الدفع', 'pay.note':'ملاحظة', 'pay.by':'سجّلها',
    'pay.notePh':'رقم الإيصال، من دفع…', 'pay.save':'حفظ الدفعة', 'pay.allLeft':'كل المتبقي ({n})',
    'pay.m.cash':'نقدي', 'pay.m.card':'بطاقة', 'pay.m.transfer':'تحويل بنكي', 'pay.m.other':'أخرى', 'pay.m.visa':'فيزا', 'pay.m.instapay':'إنستاباي', 'pay.m.vc':'فودافون كاش',
    'pay.delete':'حذف هذه الدفعة', 'pay.deleteConfirm':'حذف هذه الدفعة؟ سيزيد المبلغ المتبقي.',
    'da.x.payment':'تسجيل مدفوعات إضافات الحجز (ما دفعه العميل)', 'da.sum.x.payment':'يسجل المدفوعات', 'dr.pendingShort':'تم طلب خصم',
    'dr.onExtras':'خصم على الإضافات', 'dr.ask':'طلب خصم', 'dr.value':'الخصم', 'dr.reason':'السبب',
    'dr.reasonPh':'لماذا يستحق العميل هذا الخصم؟', 'dr.send':'إرسال للمدير',
    'dr.extrasAre':'إضافات هذا الحجز: {n}', 'dr.previewTxt':'= خصم {off}، يدفع العميل {pay}', 'dr.tooMuch':'أكثر من قيمة الإضافات ({n})',
    'dr.state.pending':'في انتظار المدير', 'dr.state.approved':'تمت الموافقة', 'dr.state.rejected':'مرفوض',
    'dr.askedBy':'طلبه {u}', 'dr.decidedBy':'رد عليه {u}', 'dr.asked':'المطلوب', 'dr.current':'الخصم الحالي',
    'dr.approveAmount':'الخصم المعتمد', 'dr.notePh':'رد على الموظف (اختياري)', 'dr.approve':'موافقة', 'dr.reject':'رفض',
    'pr.print':'طباعة', 'pr.subtitle':'تفاصيل العقد', 'pr.trip':'الرحلة', 'pr.printedOn':'طُبع في {d} بواسطة {u}',
    'ct.close':'إغلاق',
    'bk.tab':'الحجوزات', 'bk.title':'حجوزات للعملاء', 'bk.new':'+ حجز رحلة لعميل',
    'bk.hint':'احجز أي عميل على رحلة. حجوزاتك تتأكد فورًا، وحجوزات العملاء من حساباتهم تنتظر الموافقة هنا.',
    'bk.none':'لم تقم بحجز أي رحلات للعملاء بعد',
    'bk.modalTitle':'حجز رحلة لعميل', 'bk.pickClient':'اختر العميل', 'bk.pickTrip':'اختر الرحلة',
    'bk.searchClient':'ابحث بالاسم أو اسم المستخدم أو الهاتف', 'bk.noClients':'لا توجد حسابات عملاء مطابقة',
    'bk.noTrips':'لا توجد رحلات قادمة', 'bk.notes':'ملاحظات (اختياري)', 'bk.notesPh':'أي شيء يجب أن يعرفه الفريق عن هذا الحجز',
    'bk.confirm':'احجز الرحلة', 'bk.doneTitle':'تم حجز الرحلة',
    'bk.doneText':'تم تأكيد الحجز، بدون الحاجة لموافقة',
    'bk.doneTextConfirmed':'تم تأكيد الحجز، بدون الحاجة لموافقة',
    'bk.hintConfirmed':'احجز أي عميل على رحلة. حجوزاتك تتأكد فورًا.',
    'bk.another':'حجز آخر', 'bk.bookedBy':'حجزه {u}', 'bk.forThisClient':'حجز رحلة لهذا العميل',
    'bk.pickContract':'اختر العقد', 'bk.searchContract':'ابحث باسم العميل أو الهاتف أو رقم العقد أو المرجع',
    'bk.typeToSearch':'ابدأ الكتابة للعثور على العقد', 'bk.change':'تغيير', 'bk.pickContractFirst':'اختر العقد أولًا. عدد المسافرين يأتي منه.',
    'bk.noAccountNote':'لا يوجد حساب على الموقع. لا مشكلة: الحجز محفوظ على العقد.',
    'bk.bookTrip':'حجز رحلة', 'bk.backToContract':'العودة للعقد',
    'cd.tab.bookings':'الحجوزات', 'cd.bookingsHint':'الرحلات المحجوزة على هذا العقد', 'cd.noBookings':'لا توجد رحلات محجوزة على هذا العقد بعد',
    'bk.travelers':'المسافرون', 'bk.pickClientFirst':'اختر العميل أولًا. عدد المسافرين يأتي من عقده.',
    'bk.howMany':'عدد المسافرين', 'bk.contractCovers':'العقد {c} يغطي فردًا واحدًا في الرحلة.|العقد {c} يغطي فردين في الرحلة.|العقد {c} يغطي {n} أفراد في الرحلة.|العقد {c} يغطي {n} فردًا في الرحلة.|العقد {c} يغطي {n} فرد في الرحلة.',
    'bk.noContract':'لا يوجد عقد مرتبط. يمكنك حجز مسافر واحد.|لا يوجد عقد مرتبط. يمكنك حجز حتى مسافرَين.|لا يوجد عقد مرتبط. يمكنك حجز حتى {n} مسافرين.|لا يوجد عقد مرتبط. يمكنك حجز حتى {n} مسافرًا.|لا يوجد عقد مرتبط. يمكنك حجز حتى {n} مسافر.', 'bk.paxHint':'{n} فرد، عقد {c}',
    'bk.travName':'اسم المسافر', 'bk.travNamePh':'اسم المسافر {n}', 'bk.allOf':'تحديد {x} للجميع',
    'bk.x.breakfast':'إفطار', 'bk.x.lunch':'غداء', 'bk.x.dinner':'عشاء', 'bk.x.train':'قطار', 'bk.x.visa':'تأشيرة وطيران وباركود',
    'bk.fees':'الرسوم', 'bk.totalFees':'إجمالي الرسوم الإضافية', 'cr.extras':'الإضافات',
    'offers.tag':'العروض', 'offers.heading':'عروض خاصة', 'offers.sub':'عروض لفترة محدودة على الحج والعمرة والرحلات السياحية', 'offers.more':'اعرف المزيد',
    'admin.tabOffers':'العروض',
    'of.new':'عرض جديد', 'of.edit':'تعديل العرض', 'of.titleEn':'العنوان (إنجليزي)', 'of.titleAr':'العنوان (عربي)',
    'of.textEn':'النص (إنجليزي)', 'of.textAr':'النص (عربي)', 'of.badgeEn':'الشارة (إنجليزي)، مثل -20%', 'of.badgeAr':'الشارة (عربي)',
    'of.ctaEn':'نص الزر (إنجليزي)', 'of.ctaAr':'نص الزر (عربي)', 'of.link':'رابط الزر',
    'of.linkHint':'عنوان موقع (https://…) أو جزء من هذه الصفحة: #schedule أو #contact أو #locations',
    'of.image':'صورة (اختياري، حتى ٤ ميجا)', 'of.noImage':'لا توجد صورة', 'of.removeImage':'حذف الصورة',
    'of.start':'يظهر من (اختياري)', 'of.end':'يظهر حتى (اختياري)', 'of.order':'الترتيب (الأقل يظهر أولًا)', 'of.active':'إظهار في الصفحة الرئيسية',
    'of.save':'حفظ العرض', 'of.cancel':'إلغاء التعديل', 'of.list':'عروضك', 'of.none':'لا توجد عروض بعد. أضف أول عرض من النموذج.',
    'of.state.live':'معروض', 'of.state.hidden':'مخفي', 'of.state.scheduled':'لم يبدأ', 'of.state.ended':'انتهى',
    'of.hide':'إخفاء', 'of.show':'إظهار', 'of.saved':'تم الحفظ. تم تحديث الصفحة الرئيسية.', 'of.deleteConfirm':'حذف هذا العرض؟ لا يمكن التراجع.',
    'ep.title':'أسعار الإضافات في الحجز', 'ep.save':'حفظ الأسعار', 'ep.perTraveler':'لكل مسافر',
    'ep.hint':'الرسوم المضافة لكل مسافر تم اختيار الإضافة له. الأدمن فقط يمكنه تغييرها. الحجوزات الحالية تحتفظ بالأسعار التي حُجزت بها.',
    'bk.travelersN':'مسافر واحد|مسافران|{n} مسافرين|{n} مسافرًا|{n} مسافر', 'bk.namesNeeded':'أدخل اسم كل مسافر', 'bk.notEnough':'المقاعد غير كافية',
    'da.extras':'صلاحيات إضافية',
    'da.x.import':'استيراد ملف إكسل', 'da.x.export':'تصدير إكسل (الأقسام المسموح بقراءتها فقط)',
    'da.x.link':'ربط العقود بحسابات العملاء', 'da.x.summary':'رؤية ملخص الأموال (إجماليات كل العقود)',
    'da.sum.x.import':'يستورد', 'da.sum.x.export':'يصدّر', 'da.sum.x.link':'يربط الحسابات', 'da.sum.x.summary':'يرى الإجماليات',
    'cd.tab.overview':'نظرة عامة', 'cd.tab.account':'الحساب',
    'cd.tab.sheet':'بيانات الشيت', 'cd.sheetHint':'صف الإكسل المستورد كما هو في الملف تمامًا (عمود واحد به بيانات).|صف الإكسل المستورد كما هو في الملف تمامًا (عمودان بهما بيانات).|صف الإكسل المستورد كما هو في الملف تمامًا ({n} أعمدة بها بيانات).|صف الإكسل المستورد كما هو في الملف تمامًا ({n} عمودًا بها بيانات).|صف الإكسل المستورد كما هو في الملف تمامًا ({n} عمود بها بيانات).',
    'cd.sheetSearch':'ابحث عن عمود أو قيمة…', 'cd.sheetCol':'العمود', 'cd.sheetVal':'القيمة', 'cd.noContractNo':'بدون رقم عقد في الشيت', 'cd.tab.notesCancel':'الملاحظات والإلغاء',
    'cd.personal':'البيانات الشخصية', 'cd.contact':'التواصل', 'cd.amounts':'المبالغ', 'cd.installments':'الأقساط', 'cd.subtotal':'الإجمالي الفرعي',
    'cd.nights':'الليالي', 'cd.trips':'الرحلات', 'cd.office':'الفرع', 'cd.people':'الأشخاص', 'cd.status':'الحالة',
    'cd.overdueAlert':'قسط واحد متأخر|قسطان متأخران|{n} أقساط متأخرة|{n} قسطًا متأخرًا|{n} قسط متأخر', 'cd.cancelAlert':'هذا العقد ملغي. راجع "الملاحظات والإلغاء".',
    'ct.noOverdueShort':'لا يوجد متأخرات', 'ct.yearsN':'عقد سنة واحدة|عقد سنتين|عقد {n} سنوات|عقد {n} سنة|عقد {n} سنة',
    'da.sum.read':'يقرأ {n} من {t} أقسام', 'da.sum.add':'يضيف', 'da.sum.edit.own':'يعدل ما أضافه', 'da.sum.edit.all':'يعدل الكل', 'da.sum.none':'بدون صلاحية على العقود',
    'portal.clientOnlyNote':'التسجيل متاح للجميع. حسابات موظفي فور فيرتس ينشئها الأدمن.',
    'dash.ct.paidProgress':'المدفوعات', 'dash.ct.nightsLeft':'الليالي المتبقية', 'dash.ct.of':'من {n}', 'dash.ct.umrahTrips':'عدد العمرات',
    'dash.ct.balance':'الأقساط المتبقية', 'dash.ct.nextDue':'القسط القادم', 'dash.ct.ends':'نهاية العقد', 'dash.ct.hotels':'الفنادق',
    'dash.ct.lastTrip':'آخر رحلة', 'dash.ct.overdue':'قسط متأخر. برجاء التواصل مع مستشارك.', 'dash.ct.allPaid':'تم سداد جميع الأقساط. شكرًا لك.',
    'err.loginFailed':'اسم المستخدم أو كلمة المرور غير صحيحة', 'err.usernameRequired':'اسم المستخدم وكلمة المرور مطلوبان',
    'err.reservedUsername':'اسم المستخدم هذا محجوز', 'err.usernameTaken':'اسم المستخدم هذا مستخدم بالفعل',
    'err.staffCodeWrong':'كود دخول الموظفين غير صحيح لهذا الدور',
    'err.weakPassword':'يجب أن تتكون كلمة المرور من ٨ أحرف على الأقل وتشمل حرفًا كبيرًا وحرفًا صغيرًا ورقمًا ورمزًا خاصًا',
    'menu.dashboard':'لوحتي', 'menu.accountSettings':'إعدادات الحساب', 'menu.privacy':'الخصوصية', 'menu.logout':'تسجيل الخروج',
    'menu.roleClient':'عميل', 'menu.roleManager':'مدير', 'menu.roleAdmin':'أدمن', 'menu.roleSupport':'خدمة العملاء',
    'settings.title':'إعدادات الحساب', 'settings.saveProfile':'حفظ التغييرات',
    'settings.changePassword':'تغيير كلمة المرور', 'settings.currentPassword':'كلمة المرور الحالية', 'settings.newPassword':'كلمة المرور الجديدة',
    'settings.changePasswordBtn':'تحديث كلمة المرور', 'settings.profileSuccess':'تم تحديث بياناتك',
    'settings.passwordSuccess':'تم تغيير كلمة المرور',
    'settings.builtInAdminNote':'هذا حساب الأدمن المدمج. عدّل BOOTSTRAP_ADMIN_USERNAME/PASSWORD في ملف .env بدلاً من ذلك.',
    'privacy.title':'الخصوصية', 'privacy.body':'نستخدم بياناتك (الاسم، بيانات التواصل، تفاصيل العقد والرحلة) فقط لإدارة حجوزاتك والتواصل معك بخصوص سفرك. لا نبيع بياناتك لأي طرف ثالث. يمكنك تحديث أو تصحيح بياناتك في أي وقت من إعدادات الحساب.'
  }
};

/* Ages, extras list, trip details, nights, rooms, blocking/archiving and reports
   (features carried over from the old system). */
Object.assign(STRINGS.en, {
  'age.adult':'Adult', 'age.child':'Child', 'age.infant':'Infant', 'bk.age':'Age',
  'bk.nightsN':'{n} nights', 'bk.extraNightsN':'{n} extra', 'bk.extraNights':'Extra nights (for extras charged per night)',
  'bk.extraPerson':'Extra person', 'bk.extraPersonN':'{n} extra person|{n} extra people',
  'bk.extraPersonHint':'More travellers can be added; each one above the contract pays the "Extra person" fee ({p} EGP for an adult)',
  'bk.nightsLeft':'{n} of {t} left', 'bk.nightsShort':'The contract has {n} night(s) left; this trip uses {t}. You can still book.',
  'bk.nightsWent':'Not enough nights on the contract: it now has {n} left',
  'bk.rooms':'Rooms at the hotels', 'bk.places':'Beds', 'bk.sameRooms':'Same rooms in Madinah as in Makkah',
  'bk.roomsShort':'Fewer beds than travellers in {c}',
  'city.makkah':'Makkah', 'city.madinah':'Madinah',
  'rm.beds':'Beds in the room', 'rm.bedsN':'{n}-bed',
  'air.egyptair':'EgyptAir', 'air.saudia':'Saudia',
  'ep.title':'Booking extras & prices', 'ep.save':'Save', 'ep.on':'On', 'ep.icon':'Icon', 'ep.nameEn':'Name (English)', 'ep.nameAr':'Name (Arabic)',
  'ep.unit':'Charged', 'ep.perTrip':'Per trip', 'ep.perNight':'Per extra night', 'ep.night':'night', 'ep.add':'Add an extra', 'ep.delete':'Delete',
  'ep.needName':'Give every new extra a name', 'ep.autoHint':'Added automatically for each traveller above the contract',
  'ep.hint':'Turn extras on or off, rename them, add your own, and set the price for an adult, a child and an infant. Existing bookings keep the prices they were booked with.',
  'pay.receipt':'Receipt no.', 'pay.receiptPh':'e.g. 10234', 'pay.notePh':'Anything to remember',
  'ct.f.websiteNights':'Nights booked on the website', 'ct.f.hajjType':'Hajj type',
  'ct.status.blocked':'Blocked', 'ct.status.archived':'Archived',
  'blk.badge':'Blocked', 'blk.isBlocked':'Blocked: no new bookings', 'blk.block':'Block', 'blk.unblock':'Unblock',
  'blk.reasonPrompt':'Why is this contract blocked? (no new trips can be booked on it)', 'blk.unblockConfirm':'Allow bookings on this contract again?',
  'blk.cantBook':'This contract is blocked. Ask the Admin.',
  'arc.badge':'Archived', 'arc.archive':'Archive', 'arc.restore':'Restore',
  'arc.confirm':'Archive this contract? It is kept, but only shows in the list when searched for or with the "Archived" filter.',
  'arc.restoreConfirm':'Bring this contract back to the list?',
  'sc.tripNo':'Trip no.', 'sc.airline':'Airline', 'sc.level':'Hotels (stars)', 'sc.flight':'Flights (numbers, times)',
  'sc.hotel':'Hotel', 'sc.nights':'Nights', 'sc.checkIn':'Check-in', 'sc.tripNights':'Nights taken from the contract', 'sc.tripLength':'Trip length', 'sc.pickLength':'Choose…', 'sc.nights9':'9 nights', 'sc.nights18':'18 nights',
  'sc.tripNightsHint':'Leave empty to use Makkah + Madinah nights (or the days between the dates)', 'sc.nightsAuto':'{n} (worked out)',
  'rp.tab':'Reports', 'rp.title':'Reports', 'rp.hint':'Pick a report, set the filters, then print it or download it for Excel',
  'rp.grp.contracts':'Contracts', 'rp.grp.money':'Money', 'rp.grp.trips':'Trips & bookings',
  'rp.r.contracts':'Contracts summary', 'rp.d.contracts':'Contracts, persons, nights and money, grouped the way you choose (status, UC / Full / PC / CXL, office, year, nights…)',
  'rp.r.expiring':'Contracts ending', 'rp.d.expiring':'Contracts that end soon (or ended lately), with the nights they still have, to call the clients',
  'rp.r.overdue':'Overdue installments', 'rp.d.overdue':'Late installments by office, collector, supervisor or sales person, or contract by contract',
  'rp.r.dueSchedule':'Installments to collect', 'rp.d.dueSchedule':'Money still to collect from installments, month by month (late ones first)',
  'rp.r.revenue':'Revenue from expired contracts', 'rp.d.revenue':'Expired contracts: what was collected becomes revenue, and the nights that were never used',
  'rp.r.cancellations':'Cancellations', 'rp.d.cancellations':'Cancelled contracts: paid, cancellation fees, refunded and used nights cost',
  'rp.r.trips':'Trips overview', 'rp.d.trips':'Each trip: seats left, bookings, travellers by age, shared rooms and the extras money',
  'rp.r.manifest':'Passenger list', 'rp.d.manifest':'Everyone on a trip with their age, extras, who arranges the visa and their room',
  'rp.r.rooming':'Rooms needed', 'rp.d.rooming':'How many rooms of each size are needed at the Makkah and Madinah hotels',
  'rp.r.extras':'Extras by type', 'rp.d.extras':'Each extra (visa, meals, transport…): travellers by age and the money, with discounts and payments',
  'rp.r.bookings':'Bookings made', 'rp.d.bookings':'Bookings by employee, month, trip or status',
  'rp.r.payments':'Payments received', 'rp.d.payments':'Payments on extras with receipt numbers, as a list or added up by day, month, method or employee',
  'rp.r.remaining':'Extras still to pay', 'rp.d.remaining':'Bookings whose extras aren\'t fully paid',
  'rp.r.discounts':'Discounts', 'rp.d.discounts':'Discount requests and what the Admin decided',
  'rp.r.gifts':'Gift guests', 'rp.d.gifts':'Gift guests and the trips they were given',
  'rp.f.trip':'Trip', 'rp.f.allTrips':'All trips', 'rp.f.from':'From', 'rp.f.to':'To', 'rp.f.contractFrom':'Contract date from', 'rp.f.endFrom':'Ended from',
  'rp.f.groupBy':'Group by', 'rp.f.days':'Period', 'rp.f.nextDays':'Next day|Next {n} days', 'rp.f.pastDays':'Last day|Last {n} days', 'rp.f.months':'Period', 'rp.f.nextMonths':'Next month|Next {n} months',
  'rp.g.group':'Group', 'rp.g.status':'Status', 'rp.g.flag':'UC / Full / PC / CXL', 'rp.g.office':'Office', 'rp.g.csOffice':'CS office', 'rp.g.sales':'Sales person',
  'rp.g.collector':'Collector', 'rp.g.supervisor':'Collection supervisor', 'rp.g.year':'Contract year', 'rp.g.endYear':'Year it ends', 'rp.g.endMonth':'Month it ends',
  'rp.g.hotelsLevel':'Hotels level', 'rp.g.clientType':'Client type', 'rp.g.years':'Contract years', 'rp.g.nights':'Nights bought', 'rp.g.pax':'Persons',
  'rp.g.purchaseType':'Cash / installments', 'rp.g.umrahStatus':'Umrah status', 'rp.g.contract':'Each contract', 'rp.g.staff':'Employee',
  'rp.g.month':'Month', 'rp.g.trip':'Trip', 'rp.g.none':'List every payment', 'rp.g.day':'Day', 'rp.g.method':'Method',
  'rp.flag.UC':'UC (under collection)', 'rp.flag.Full':'Full (fully paid)', 'rp.flag.PC':'PC (partly cancelled)', 'rp.flag.CXL':'CXL (cancelled)', 'rp.flag.none':'No flag',
  'rp.st.pending':'Waiting', 'rp.st.approved':'Approved', 'rp.st.rejected':'Rejected', 'rp.st.confirmed':'Confirmed',
  'rp.visaBy.ff':'Four Ferrets', 'rp.visaBy.client':'Client', 'rp.overdue':'Overdue now', 'rp.byClient':'Client (website)',
  'rp.c.contracts':'Contracts', 'rp.c.pax':'Persons', 'rp.c.umrah':'Umrahs', 'rp.c.nights':'Nights', 'rp.c.nightsUsed':'Used (sheet)', 'rp.c.websiteNights':'Booked (website)',
  'rp.c.nightsBalance':'Nights left', 'rp.c.price':'Sales value', 'rp.c.collected':'Collected', 'rp.c.paidPct':'Paid %', 'rp.c.remaining':'Remaining',
  'rp.c.overdueContracts':'Late contracts', 'rp.c.overdueAmount':'Late amount', 'rp.c.overdueCount':'Late installments', 'rp.c.firstDue':'Late since',
  'rp.c.contractNo':'Contract no.', 'rp.c.client':'Client', 'rp.c.phone':'Mobile', 'rp.c.office':'Office', 'rp.c.collector':'Collector',
  'rp.c.endOfContract':'Ends', 'rp.c.daysLeft':'Days left', 'rp.c.umrahStatus':'Umrah', 'rp.c.status':'Status', 'rp.c.withNightsLeft':'With nights left',
  'rp.c.installments':'Installments', 'rp.c.amount':'Amount', 'rp.c.revenue':'Revenue (collected)', 'rp.c.unpaid':'Never paid', 'rp.c.unusedNights':'Unused nights',
  'rp.c.contractDate':'Contract date', 'rp.c.totalPaid':'Paid', 'rp.c.fees':'Cancellation fees', 'rp.c.refunded':'Refunded', 'rp.c.usedNightsCost':'Used nights cost', 'rp.c.reason':'Reason',
  'rp.c.trip':'Trip', 'rp.c.tripNo':'Trip no.', 'rp.c.start':'Departs', 'rp.c.end':'Returns', 'rp.c.airline':'Airline', 'rp.c.makkahHotel':'Makkah hotel', 'rp.c.madinahHotel':'Madinah hotel',
  'rp.c.seatsLeft':'Seats left', 'rp.c.bookings':'Bookings', 'rp.c.travelers':'Travellers', 'rp.c.adults':'Adults', 'rp.c.children':'Children', 'rp.c.infants':'Infants',
  'rp.c.sharedRooms':'Shared rooms', 'rp.c.sharedPeople':'In shared rooms', 'rp.c.due':'To pay', 'rp.c.paid':'Paid',
  'rp.c.no':'#', 'rp.c.name':'Traveller', 'rp.c.age':'Age', 'rp.c.nationality':'Nationality', 'rp.c.extras':'Extras', 'rp.c.visaBy':'Visa by', 'rp.c.room':'Shared room',
  'rp.c.gift':'Gift', 'rp.c.bookedBy':'Booked by', 'rp.c.visaByClient':'Visa by client',
  'rp.c.city':'City', 'rp.c.hotel':'Hotel', 'rp.c.beds':'Beds per room', 'rp.c.rooms':'Rooms', 'rp.c.places':'Beds', 'rp.c.noRoomPlan':'Travellers without a room plan',
  'rp.c.extra':'Extra', 'rp.c.extrasTotal':'Extras', 'rp.c.discount':'Discount', 'rp.c.cancelled':'Cancelled',
  'rp.c.date':'Date', 'rp.c.receiptNo':'Receipt no.', 'rp.c.method':'Method', 'rp.c.recordedBy':'Entered by', 'rp.c.note':'Note', 'rp.c.payments':'Payments',
  'rp.c.lastPayment':'Last payment', 'rp.c.asked':'Asked', 'rp.c.approved':'Approved', 'rp.c.requestedBy':'Asked by', 'rp.c.decidedBy':'Decided by',
  'rp.c.requests':'Requests', 'rp.c.pending':'Waiting', 'rp.c.approvedCount':'Approved requests', 'rp.c.createdBy':'Added by', 'rp.c.trips':'Trips', 'rp.c.lastTrip':'Last trip',
  'rp.loading':'Working it out…', 'rp.empty':'Nothing to show for these filters', 'rp.none':'No reports are open to your department',
  'rp.total':'Total', 'rp.rowsN':'{n} row|{n} rows', 'rp.truncated':'only the first 5,000 rows are shown; narrow the filters', 'rp.download':'Download for Excel',
  'da.x.reports':'Open the Reports tab (each report only shows the sections they can read)', 'da.sum.x.reports':'Sees reports'
});
Object.assign(STRINGS.ar, {
  'age.adult':'بالغ', 'age.child':'طفل', 'age.infant':'رضيع', 'bk.age':'السن',
  'bk.nightsN':'{n} ليالٍ', 'bk.extraNightsN':'{n} إضافية', 'bk.extraNights':'ليالٍ إضافية (للإضافات المحسوبة بالليلة)',
  'bk.extraPerson':'فرد إضافي', 'bk.extraPersonN':'فرد إضافي واحد|فردان إضافيان|{n} أفراد إضافيين|{n} فردًا إضافيًا|{n} فرد إضافي',
  'bk.extraPersonHint':'يمكن إضافة مسافرين أكثر؛ كل مسافر زيادة عن العقد يدفع رسوم "فرد إضافي" ({p} ج.م للبالغ)',
  'bk.nightsLeft':'متبقٍ {n} من {t}', 'bk.nightsShort':'العقد متبقٍ له {n} ليلة؛ وهذه الرحلة {t}. يمكنك الحجز رغم ذلك.',
  'bk.nightsWent':'ليالي العقد غير كافية: أصبح المتبقي {n}',
  'bk.rooms':'الغرف في الفنادق', 'bk.places':'الأسرّة', 'bk.sameRooms':'نفس الغرف في المدينة كما في مكة',
  'bk.roomsShort':'عدد الأسرّة أقل من المسافرين في {c}',
  'city.makkah':'مكة', 'city.madinah':'المدينة',
  'rm.beds':'عدد الأسرّة في الغرفة', 'rm.bedsN':'سرير واحد|سريران|{n} أسرّة|{n} سريرًا|{n} سرير',
  'air.egyptair':'مصر للطيران', 'air.saudia':'السعودية',
  'ep.title':'إضافات الحجز وأسعارها', 'ep.save':'حفظ', 'ep.on':'مفعّل', 'ep.icon':'رمز', 'ep.nameEn':'الاسم (إنجليزي)', 'ep.nameAr':'الاسم (عربي)',
  'ep.unit':'الحساب', 'ep.perTrip':'لكل رحلة', 'ep.perNight':'لكل ليلة إضافية', 'ep.night':'ليلة', 'ep.add':'إضافة جديدة', 'ep.delete':'حذف',
  'ep.needName':'اكتب اسمًا لكل إضافة جديدة', 'ep.autoHint':'تُضاف تلقائيًا لكل مسافر زيادة عن العقد',
  'ep.hint':'فعّل الإضافات أو أوقفها، وغيّر أسماءها، وأضف إضافاتك، وحدد السعر للبالغ والطفل والرضيع. الحجوزات الحالية تحتفظ بأسعارها.',
  'pay.receipt':'رقم الإيصال', 'pay.receiptPh':'مثال: 10234', 'pay.notePh':'أي ملاحظة',
  'ct.f.websiteNights':'ليالٍ محجوزة على الموقع', 'ct.f.hajjType':'نوع الحج',
  'ct.status.blocked':'محظور', 'ct.status.archived':'مؤرشف',
  'blk.badge':'محظور', 'blk.isBlocked':'محظور: لا حجوزات جديدة', 'blk.block':'حظر', 'blk.unblock':'إلغاء الحظر',
  'blk.reasonPrompt':'لماذا يُحظر هذا العقد؟ (لن يمكن حجز رحلات عليه)', 'blk.unblockConfirm':'السماح بالحجز على هذا العقد مرة أخرى؟',
  'blk.cantBook':'هذا العقد محظور. راجع المدير.',
  'arc.badge':'مؤرشف', 'arc.archive':'أرشفة', 'arc.restore':'استعادة',
  'arc.confirm':'أرشفة هذا العقد؟ سيبقى محفوظًا، لكنه يظهر في القائمة فقط عند البحث عنه أو بفلتر "مؤرشف".',
  'arc.restoreConfirm':'إرجاع هذا العقد إلى القائمة؟',
  'sc.tripNo':'رقم الرحلة', 'sc.airline':'شركة الطيران', 'sc.level':'الفنادق (نجوم)', 'sc.flight':'الرحلات الجوية (أرقام ومواعيد)',
  'sc.hotel':'الفندق', 'sc.nights':'الليالي', 'sc.checkIn':'الدخول', 'sc.tripNights':'الليالي المخصومة من العقد', 'sc.tripLength':'مدة الرحلة', 'sc.pickLength':'اختر…', 'sc.nights9':'٩ ليالٍ', 'sc.nights18':'١٨ ليلة',
  'sc.tripNightsHint':'اتركها فارغة لاستخدام ليالي مكة + المدينة (أو الأيام بين التاريخين)', 'sc.nightsAuto':'{n} (محسوبة)',
  'rp.tab':'التقارير', 'rp.title':'التقارير', 'rp.hint':'اختر تقريرًا وحدد الفلاتر، ثم اطبعه أو نزّله لإكسل',
  'rp.grp.contracts':'العقود', 'rp.grp.money':'الأموال', 'rp.grp.trips':'الرحلات والحجوزات',
  'rp.r.contracts':'ملخص العقود', 'rp.d.contracts':'العقود والأفراد والليالي والأموال، مجمعة كما تختار (الحالة، UC / Full / PC / CXL، الفرع، السنة، الليالي…)',
  'rp.r.expiring':'عقود تنتهي', 'rp.d.expiring':'عقود تنتهي قريبًا (أو انتهت مؤخرًا) ومعها الليالي المتبقية، للاتصال بالعملاء',
  'rp.r.overdue':'الأقساط المتأخرة', 'rp.d.overdue':'الأقساط المتأخرة حسب الفرع أو المحصل أو المشرف أو البائع، أو عقدًا عقدًا',
  'rp.r.dueSchedule':'أقساط مطلوب تحصيلها', 'rp.d.dueSchedule':'المبالغ المتبقية من الأقساط شهرًا بشهر (المتأخر أولًا)',
  'rp.r.revenue':'إيراد العقود المنتهية', 'rp.d.revenue':'العقود المنتهية: ما تم تحصيله يصبح إيرادًا، والليالي التي لم تُستخدم',
  'rp.r.cancellations':'الإلغاءات', 'rp.d.cancellations':'العقود الملغاة: المدفوع ورسوم الإلغاء والمرتجع وتكلفة الليالي المستخدمة',
  'rp.r.trips':'نظرة على الرحلات', 'rp.d.trips':'كل رحلة: المقاعد المتبقية والحجوزات والمسافرون حسب السن والغرف المشتركة وأموال الإضافات',
  'rp.r.manifest':'كشف المسافرين', 'rp.d.manifest':'كل من في الرحلة بسنه وإضافاته ومن يستخرج التأشيرة وغرفته',
  'rp.r.rooming':'الغرف المطلوبة', 'rp.d.rooming':'عدد الغرف المطلوبة من كل حجم في فنادق مكة والمدينة',
  'rp.r.extras':'الإضافات حسب النوع', 'rp.d.extras':'كل إضافة (تأشيرة، وجبات، انتقالات…): المسافرون حسب السن والأموال مع الخصومات والمدفوعات',
  'rp.r.bookings':'الحجوزات', 'rp.d.bookings':'الحجوزات حسب الموظف أو الشهر أو الرحلة أو الحالة',
  'rp.r.payments':'المدفوعات المستلمة', 'rp.d.payments':'مدفوعات الإضافات بأرقام الإيصالات، كقائمة أو مجمعة حسب اليوم أو الشهر أو الطريقة أو الموظف',
  'rp.r.remaining':'إضافات لم تُدفع', 'rp.d.remaining':'حجوزات لم تُدفع إضافاتها بالكامل',
  'rp.r.discounts':'الخصومات', 'rp.d.discounts':'طلبات الخصم وقرار المدير فيها',
  'rp.r.gifts':'ضيوف الهدايا', 'rp.d.gifts':'ضيوف الهدايا والرحلات التي أُهديت لهم',
  'rp.f.trip':'الرحلة', 'rp.f.allTrips':'كل الرحلات', 'rp.f.from':'من', 'rp.f.to':'إلى', 'rp.f.contractFrom':'تاريخ العقد من', 'rp.f.endFrom':'انتهى من',
  'rp.f.groupBy':'التجميع حسب', 'rp.f.days':'الفترة', 'rp.f.nextDays':'اليوم القادم|اليومان القادمان|الـ {n} أيام القادمة|الـ {n} يومًا القادمة|الـ {n} يوم القادمة', 'rp.f.pastDays':'آخر يوم|آخر يومين|آخر {n} أيام|آخر {n} يومًا|آخر {n} يوم', 'rp.f.months':'الفترة', 'rp.f.nextMonths':'الشهر القادم|الشهران القادمان|الـ {n} أشهر القادمة|الـ {n} شهرًا القادمة|الـ {n} شهر القادمة',
  'rp.g.group':'المجموعة', 'rp.g.status':'الحالة', 'rp.g.flag':'UC / Full / PC / CXL', 'rp.g.office':'الفرع', 'rp.g.csOffice':'فرع خدمة العملاء', 'rp.g.sales':'البائع',
  'rp.g.collector':'المحصل', 'rp.g.supervisor':'مشرف التحصيل', 'rp.g.year':'سنة العقد', 'rp.g.endYear':'سنة الانتهاء', 'rp.g.endMonth':'شهر الانتهاء',
  'rp.g.hotelsLevel':'مستوى الفنادق', 'rp.g.clientType':'نوع العميل', 'rp.g.years':'سنوات العقد', 'rp.g.nights':'الليالي المشتراة', 'rp.g.pax':'الأفراد',
  'rp.g.purchaseType':'كاش / تقسيط', 'rp.g.umrahStatus':'حالة العمرة', 'rp.g.contract':'كل عقد', 'rp.g.staff':'الموظف',
  'rp.g.month':'الشهر', 'rp.g.trip':'الرحلة', 'rp.g.none':'كل دفعة على حدة', 'rp.g.day':'اليوم', 'rp.g.method':'طريقة الدفع',
  'rp.flag.UC':'UC (تحت التحصيل)', 'rp.flag.Full':'Full (مدفوع بالكامل)', 'rp.flag.PC':'PC (ملغي جزئيًا)', 'rp.flag.CXL':'CXL (ملغي)', 'rp.flag.none':'بدون علامة',
  'rp.st.pending':'في الانتظار', 'rp.st.approved':'موافق عليه', 'rp.st.rejected':'مرفوض', 'rp.st.confirmed':'مؤكد',
  'rp.visaBy.ff':'فور فيرتس', 'rp.visaBy.client':'العميل', 'rp.overdue':'متأخر الآن', 'rp.byClient':'العميل (الموقع)',
  'rp.c.contracts':'العقود', 'rp.c.pax':'الأفراد', 'rp.c.umrah':'العمرات', 'rp.c.nights':'الليالي', 'rp.c.nightsUsed':'المستخدم (الشيت)', 'rp.c.websiteNights':'المحجوز (الموقع)',
  'rp.c.nightsBalance':'الليالي المتبقية', 'rp.c.price':'قيمة المبيعات', 'rp.c.collected':'المحصّل', 'rp.c.paidPct':'نسبة السداد', 'rp.c.remaining':'المتبقي',
  'rp.c.overdueContracts':'عقود متأخرة', 'rp.c.overdueAmount':'المبلغ المتأخر', 'rp.c.overdueCount':'أقساط متأخرة', 'rp.c.firstDue':'متأخر منذ',
  'rp.c.contractNo':'رقم العقد', 'rp.c.client':'العميل', 'rp.c.phone':'الموبايل', 'rp.c.office':'الفرع', 'rp.c.collector':'المحصل',
  'rp.c.endOfContract':'ينتهي', 'rp.c.daysLeft':'أيام متبقية', 'rp.c.umrahStatus':'العمرة', 'rp.c.status':'الحالة', 'rp.c.withNightsLeft':'لها ليالٍ متبقية',
  'rp.c.installments':'الأقساط', 'rp.c.amount':'المبلغ', 'rp.c.revenue':'الإيراد (المحصّل)', 'rp.c.unpaid':'لم يُدفع', 'rp.c.unusedNights':'ليالٍ لم تُستخدم',
  'rp.c.contractDate':'تاريخ العقد', 'rp.c.totalPaid':'المدفوع', 'rp.c.fees':'رسوم الإلغاء', 'rp.c.refunded':'المرتجع', 'rp.c.usedNightsCost':'تكلفة الليالي المستخدمة', 'rp.c.reason':'السبب',
  'rp.c.trip':'الرحلة', 'rp.c.tripNo':'رقم الرحلة', 'rp.c.start':'السفر', 'rp.c.end':'العودة', 'rp.c.airline':'الطيران', 'rp.c.makkahHotel':'فندق مكة', 'rp.c.madinahHotel':'فندق المدينة',
  'rp.c.seatsLeft':'مقاعد متبقية', 'rp.c.bookings':'الحجوزات', 'rp.c.travelers':'المسافرون', 'rp.c.adults':'بالغون', 'rp.c.children':'أطفال', 'rp.c.infants':'رضّع',
  'rp.c.sharedRooms':'غرف مشتركة', 'rp.c.sharedPeople':'في الغرف المشتركة', 'rp.c.due':'المطلوب', 'rp.c.paid':'المدفوع',
  'rp.c.no':'#', 'rp.c.name':'المسافر', 'rp.c.age':'السن', 'rp.c.nationality':'الجنسية', 'rp.c.extras':'الإضافات', 'rp.c.visaBy':'التأشيرة بواسطة', 'rp.c.room':'الغرفة المشتركة',
  'rp.c.gift':'هدية', 'rp.c.bookedBy':'حجز بواسطة', 'rp.c.visaByClient':'تأشيرة بواسطة العميل',
  'rp.c.city':'المدينة', 'rp.c.hotel':'الفندق', 'rp.c.beds':'أسرّة الغرفة', 'rp.c.rooms':'الغرف', 'rp.c.places':'الأسرّة', 'rp.c.noRoomPlan':'مسافرون بدون خطة غرف',
  'rp.c.extra':'الإضافة', 'rp.c.extrasTotal':'الإضافات', 'rp.c.discount':'الخصم', 'rp.c.cancelled':'ملغاة',
  'rp.c.date':'التاريخ', 'rp.c.receiptNo':'رقم الإيصال', 'rp.c.method':'الطريقة', 'rp.c.recordedBy':'سجّلها', 'rp.c.note':'ملاحظة', 'rp.c.payments':'الدفعات',
  'rp.c.lastPayment':'آخر دفعة', 'rp.c.asked':'المطلوب', 'rp.c.approved':'الموافق عليه', 'rp.c.requestedBy':'طلبه', 'rp.c.decidedBy':'قرر',
  'rp.c.requests':'الطلبات', 'rp.c.pending':'في الانتظار', 'rp.c.approvedCount':'طلبات موافق عليها', 'rp.c.createdBy':'أضافه', 'rp.c.trips':'الرحلات', 'rp.c.lastTrip':'آخر رحلة',
  'rp.loading':'جارٍ الحساب…', 'rp.empty':'لا يوجد ما يُعرض لهذه الفلاتر', 'rp.none':'لا توجد تقارير متاحة لقسمك',
  'rp.total':'الإجمالي', 'rp.rowsN':'صف واحد|صفان|{n} صفوف|{n} صفًا|{n} صف', 'rp.truncated':'يظهر أول ٥٠٠٠ صف فقط، ضيّق الفلاتر', 'rp.download':'تنزيل لإكسل',
  'da.x.reports':'فتح تبويب التقارير (كل تقرير يعرض الأقسام المسموح بقراءتها فقط)', 'da.sum.x.reports':'يرى التقارير'
});

/* Hajj: the lottery and direct Hajj */
Object.assign(STRINGS.en, {
  'nav.hajj':'Hajj', 'hj.tag':'Hajj', 'hj.heading':'Hajj with Four Ferrets', 'hj.tab':'Hajj', 'hj.myHajj':'Hajj',
  'hj.sub':'Enter the Hajj lottery or book your Hajj directly. Register yourself and your family in a few minutes.',
  'hj.season':'Hajj season', 'hj.allSeasons':'All seasons', 'hj.lottery':'Hajj lottery', 'hj.direct':'Direct Hajj',
  'hj.lotteryText':'Register for the lottery. If you win, you pay for your package and travel with us.',
  'hj.directText':'Skip the lottery: book a place in a Hajj package straight away while places last',
  'hj.lotteryShort':'Register, then wait for the draw', 'hj.directShort':'Book a place now',
  'hj.registration':'Registration', 'hj.drawDate':'Draw date', 'hj.placesN':'{n} place|{n} places', 'hj.fee':'Registration fee', 'hj.free':'Free',
  'hj.perPerson':'per person', 'hj.open':'Registration open', 'hj.closed':'Registration closed', 'hj.noLottery':'No lottery this season',
  'hj.enterLottery':'Enter the lottery', 'hj.bookDirect':'Book direct Hajj', 'hj.seatsLeftN':'{n} place left|{n} places left',
  'hj.loginFirst':'Please log in (or create an account) first, so your application is saved to your account',
  'hj.noneYet':'You have no Hajj applications yet', 'hj.noSeason':'There is no Hajj season open right now',
  'hj.wonNote':'Congratulations, you won the lottery. Please complete the payment for your package.',
  'hj.lostNote':'Not chosen in the lottery this time', 'hj.cancelMine':'Cancel application', 'hj.cancelConfirm':'Cancel this Hajj application?',
  'hj.formTitle':'Hajj application', 'hj.closedNote':'The lottery registration is closed', 'hj.closedStaff':'The lottery registration is closed (only the Admin can still register people)',
  'hj.pickPackage':'Choose the Hajj package', 'hj.noPackages':'No packages available', 'hj.people':'Who is going',
  'hj.peopleHint':'Add yourself and anyone travelling with you. Names exactly as on the ID. Birth date and gender are read from the national ID.',
  'hj.personN':'Person {n}', 'hj.fullName':'Full name', 'hj.fullNamePh':'At least three names, as on the ID', 'hj.idType':'ID', 'hj.nationalId':'National ID',
  'hj.passport':'Passport', 'hj.nationalIdNo':'National ID number (14 digits)', 'hj.passportNo':'Passport number', 'hj.birthDate':'Date of birth',
  'hj.gender':'Gender', 'hj.male':'Male', 'hj.female':'Female', 'hj.mobile':'Mobile', 'hj.optional':'optional', 'hj.relation':'Relation',
  'hj.rel.self':'Applicant', 'hj.rel.spouse':'Spouse', 'hj.rel.parent':'Parent', 'hj.rel.child':'Son / daughter', 'hj.rel.sibling':'Brother / sister', 'hj.rel.mahram':'Mahram', 'hj.rel.other':'Other',
  'hj.addPerson':'Add a person', 'hj.more':'A few more details', 'hj.performedBefore':'Has performed Hajj before',
  'hj.contractNo':'Contract no.', 'hj.clientAccount':'Client website account (username)', 'hj.notesPh':'Notes (optional)',
  'hj.terms':'Conditions', 'hj.agree':'I have read and accept the conditions', 'hj.feeNow':'Registration fee', 'hj.ifWin':'If you win', 'hj.total':'Total',
  'hj.submitLottery':'Enter the lottery', 'hj.submitDirect':'Book direct Hajj',
  'hj.doneLottery':'You are registered in the Hajj lottery', 'hj.doneDirect':'Your Hajj booking request is sent. We will confirm it soon', 'hj.doneNo':'Application number: {n}. We will contact you.',
  'hj.donePay':'Amount to pay: {n}. You can pay at any branch.',
  'hj.st.registered':'Waiting for the lottery', 'hj.st.waitConfirm':'Waiting for confirmation', 'hj.confirm':'Confirm booking', 'hj.st.won':'Won', 'hj.st.lost':'Not won', 'hj.st.booked':'Booked', 'hj.st.cancelled':'Cancelled',
  'hj.staffTitle':'Hajj: lottery & direct Hajj', 'hj.staffHint':'Everyone who entered the lottery or booked direct Hajj. Click a row to see the people, mark winners and record payments.',
  'hj.registerBtn':'+ Register someone', 'hj.editSeasonBtn':'Edit season', 'hj.newSeasonBtn':'+ New season', 'hj.hidden':'hidden', 'hj.noSeasonStaff':'No Hajj season yet. The Admin can add one with "+ New season".',
  'hj.directOn':'Direct Hajj on', 'hj.directOff':'Direct Hajj off', 'hj.lastDraw':'Last draw {d}: {n} person won|Last draw {d}: {n} people won', 'hj.allPackages':'All packages',
  'hj.t.waiting':'Waiting (people)', 'hj.t.won':'Won', 'hj.t.lost':'Not won', 'hj.t.booked':'Direct booked',
  'hj.drawTitle':'Lottery draw', 'hj.drawHint':'{n} person is waiting. Winners are picked at random; a family is drawn together.|{n} people are waiting. Winners are picked at random; a family is drawn together.', 'hj.drawPlaces':'People who can win',
  'hj.drawOthers':'Everyone else', 'hj.others.keep':'Keep waiting', 'hj.others.lost':'Mark as not won', 'hj.drawRun':'Run the draw',
  'hj.drawNeedPlaces':'Enter how many people can win', 'hj.drawConfirm':'Run the lottery draw for {n} place now? This can\'t be undone automatically.|Run the lottery draw for {n} places now? This can\'t be undone automatically.',
  'hj.drawDone':'{w} applications won ({p} people)', 'hj.searchPh':'Name, mobile, application no., last 4 of ID…',
  'hj.allWays':'Lottery & direct', 'hj.allStatuses':'All statuses', 'hj.noApps':'No applications match',
  'hj.appNo':'No.', 'hj.applicant':'Applicant', 'hj.way':'Type', 'hj.package':'Package', 'hj.date':'Applied', 'hj.online':'Online', 'hj.byDraw':'Won in the draw',
  'hj.idNo':'ID number', 'hj.age':'Age', 'hj.decidedBy':'Decided by {u}', 'hj.idsHidden':'ID numbers are partly hidden for your department',
  'hj.markWon':'Mark as won', 'hj.markLost':'Mark as not won', 'hj.reopen':'Back to waiting', 'hj.cancel':'Cancel application',
  'hj.cancelReason':'Why is this application cancelled?', 'hj.confirm.won':'Mark this application as WON? Places are taken from the package.', 'hj.confirm.confirm':'Confirm this booking? Places are taken from the package.',
  'hj.confirm.lost':'Mark this application as NOT WON?', 'hj.confirm.reopen':'Put this application back to waiting for the lottery?',
  'hj.payments':'Payments', 'hj.noPayments':'No payments yet', 'hj.nothingDue':'Nothing to pay yet',
  'hj.editSeason':'Edit Hajj season', 'hj.newSeason':'New Hajj season', 'hj.year':'Hajj year', 'hj.titleEn':'Title (English)', 'hj.titleAr':'Title (Arabic)',
  'hj.showOnSite':'Show on the website', 'hj.opensAt':'Registration opens', 'hj.closesAt':'Registration closes', 'hj.lotteryPlaces':'Lottery places (people)',
  'hj.feePerPerson':'Registration fee per person', 'hj.directAllowed':'Allow direct Hajj bookings', 'hj.packages':'Hajj packages', 'hj.level':'Level',
  'hj.pricePerPerson':'Price per person', 'hj.seats':'Places', 'hj.takenN':'{n} taken', 'hj.descEn':'Short description (English)', 'hj.descAr':'Short description (Arabic)',
  'hj.addPackage':'Add a package', 'hj.termsEn':'Conditions (English)', 'hj.termsAr':'Conditions (Arabic)', 'hj.deleteSeason':'Delete season',
  'hj.deleteConfirm':'Delete this season? (Only possible when nobody has applied.)',
  'rp.grp.hajj':'Hajj', 'rp.r.hajj':'Hajj applications', 'rp.d.hajj':'Lottery entries and direct Hajj: people and money by package, status, type, month or employee, or every person',
  'rp.g.package':'Package', 'rp.g.type':'Lottery / direct', 'rp.g.list':'Every person', 'rp.g.hajjPackage':'Package', 'rp.g.hajjType':'Lottery / direct',
  'rp.c.applications':'Applications', 'rp.c.persons':'People', 'rp.c.appNo':'No.', 'rp.c.hajjType':'Type', 'rp.c.hajjPackage':'Package', 'rp.c.idNumber':'ID number',
  'rp.c.ageYears':'Age', 'rp.c.gender':'Gender', 'rp.c.relation':'Relation', 'rp.c.hajjRegistered':'Waiting', 'rp.c.hajjWon':'Won', 'rp.c.hajjLost':'Not won', 'rp.c.hajjBooked':'Direct booked',
  'da.x.hajj':'Hajj: register people for the lottery or direct Hajj, mark winners, cancel', 'da.sum.x.hajj':'Handles Hajj'
});
Object.assign(STRINGS.ar, {
  'nav.hajj':'الحج', 'hj.tag':'الحج', 'hj.heading':'الحج مع فور فيرتس', 'hj.tab':'الحج', 'hj.myHajj':'الحج',
  'hj.sub':'سجّل في قرعة الحج أو احجز حجك مباشرة. سجّل نفسك وأسرتك في دقائق.',
  'hj.season':'موسم الحج', 'hj.allSeasons':'كل المواسم', 'hj.lottery':'قرعة الحج', 'hj.direct':'حج مباشر',
  'hj.lotteryText':'سجّل في القرعة. إذا فزت، تدفع قيمة برنامجك وتسافر معنا.',
  'hj.directText':'بدون قرعة: احجز مكانك في برنامج حج فورًا حتى نفاد الأماكن',
  'hj.lotteryShort':'سجّل ثم انتظر السحب', 'hj.directShort':'احجز مكانك الآن',
  'hj.registration':'التسجيل', 'hj.drawDate':'موعد السحب', 'hj.placesN':'مكان واحد|مكانان|{n} أماكن|{n} مكانًا|{n} مكان', 'hj.fee':'رسوم التسجيل', 'hj.free':'مجانًا',
  'hj.perPerson':'للفرد', 'hj.open':'التسجيل مفتوح', 'hj.closed':'التسجيل مغلق', 'hj.noLottery':'لا توجد قرعة هذا الموسم',
  'hj.enterLottery':'سجّل في القرعة', 'hj.bookDirect':'احجز حج مباشر', 'hj.seatsLeftN':'متبقٍ مكان واحد|متبقٍ مكانان|متبقٍ {n} أماكن|متبقٍ {n} مكانًا|متبقٍ {n} مكان',
  'hj.loginFirst':'برجاء تسجيل الدخول (أو إنشاء حساب) أولًا ليُحفظ طلبك في حسابك',
  'hj.noneYet':'لا توجد لديك طلبات حج بعد', 'hj.noSeason':'لا يوجد موسم حج مفتوح حاليًا',
  'hj.wonNote':'مبروك، لقد فزت في القرعة. برجاء استكمال دفع قيمة البرنامج.',
  'hj.lostNote':'لم يتم الاختيار في القرعة هذه المرة', 'hj.cancelMine':'إلغاء الطلب', 'hj.cancelConfirm':'إلغاء طلب الحج هذا؟',
  'hj.formTitle':'طلب حج', 'hj.closedNote':'التسجيل في القرعة مغلق', 'hj.closedStaff':'التسجيل في القرعة مغلق (المدير فقط يمكنه التسجيل)',
  'hj.pickPackage':'اختر برنامج الحج', 'hj.noPackages':'لا توجد برامج متاحة', 'hj.people':'المسافرون',
  'hj.peopleHint':'أضف نفسك ومن سيسافر معك. الأسماء كما في البطاقة. تاريخ الميلاد والنوع يُقرآن من الرقم القومي.',
  'hj.personN':'الشخص {n}', 'hj.fullName':'الاسم بالكامل', 'hj.fullNamePh':'ثلاثة أسماء على الأقل كما في البطاقة', 'hj.idType':'الهوية', 'hj.nationalId':'بطاقة رقم قومي',
  'hj.passport':'جواز سفر', 'hj.nationalIdNo':'الرقم القومي (١٤ رقمًا)', 'hj.passportNo':'رقم الجواز', 'hj.birthDate':'تاريخ الميلاد',
  'hj.gender':'النوع', 'hj.male':'ذكر', 'hj.female':'أنثى', 'hj.mobile':'الموبايل', 'hj.optional':'اختياري', 'hj.relation':'صلة القرابة',
  'hj.rel.self':'مقدم الطلب', 'hj.rel.spouse':'الزوج / الزوجة', 'hj.rel.parent':'الأب / الأم', 'hj.rel.child':'ابن / ابنة', 'hj.rel.sibling':'أخ / أخت', 'hj.rel.mahram':'محرم', 'hj.rel.other':'أخرى',
  'hj.addPerson':'إضافة شخص', 'hj.more':'تفاصيل إضافية', 'hj.performedBefore':'أدى فريضة الحج من قبل',
  'hj.contractNo':'رقم العقد', 'hj.clientAccount':'حساب العميل على الموقع (اسم المستخدم)', 'hj.notesPh':'ملاحظات (اختياري)',
  'hj.terms':'الشروط', 'hj.agree':'قرأت الشروط وأوافق عليها', 'hj.feeNow':'رسوم التسجيل', 'hj.ifWin':'عند الفوز', 'hj.total':'الإجمالي',
  'hj.submitLottery':'سجّل في القرعة', 'hj.submitDirect':'احجز حج مباشر',
  'hj.doneLottery':'تم تسجيلك في قرعة الحج', 'hj.doneDirect':'تم إرسال طلب حجز الحج، وسنؤكده قريبًا', 'hj.doneNo':'رقم الطلب: {n}. سنتواصل معك.',
  'hj.donePay':'المبلغ المطلوب: {n}. يمكنك الدفع في أي فرع.',
  'hj.st.registered':'في انتظار القرعة', 'hj.st.waitConfirm':'في انتظار التأكيد', 'hj.confirm':'تأكيد الحجز', 'hj.st.won':'فاز', 'hj.st.lost':'لم يفز', 'hj.st.booked':'محجوز', 'hj.st.cancelled':'ملغي',
  'hj.staffTitle':'الحج: القرعة والحج المباشر', 'hj.staffHint':'كل من سجّل في القرعة أو حجز حجًا مباشرًا. اضغط على صف لرؤية الأشخاص وتحديد الفائزين وتسجيل المدفوعات.',
  'hj.registerBtn':'+ تسجيل شخص', 'hj.editSeasonBtn':'تعديل الموسم', 'hj.newSeasonBtn':'+ موسم جديد', 'hj.hidden':'مخفي', 'hj.noSeasonStaff':'لا يوجد موسم حج بعد. يمكن للمدير إضافته من "+ موسم جديد".',
  'hj.directOn':'الحج المباشر متاح', 'hj.directOff':'الحج المباشر غير متاح', 'hj.lastDraw':'آخر سحب {d}: فاز شخص واحد|آخر سحب {d}: فاز شخصان|آخر سحب {d}: فاز {n} أشخاص|آخر سحب {d}: فاز {n} شخصًا|آخر سحب {d}: فاز {n} شخص', 'hj.allPackages':'كل البرامج',
  'hj.t.waiting':'في الانتظار (أشخاص)', 'hj.t.won':'فازوا', 'hj.t.lost':'لم يفوزوا', 'hj.t.booked':'حج مباشر',
  'hj.drawTitle':'سحب القرعة', 'hj.drawHint':'شخص واحد في الانتظار. يُختار الفائزون عشوائيًا؛ والأسرة تُسحب معًا.|شخصان في الانتظار. يُختار الفائزون عشوائيًا؛ والأسرة تُسحب معًا.|{n} أشخاص في الانتظار. يُختار الفائزون عشوائيًا؛ والأسرة تُسحب معًا.|{n} شخصًا في الانتظار. يُختار الفائزون عشوائيًا؛ والأسرة تُسحب معًا.|{n} شخص في الانتظار. يُختار الفائزون عشوائيًا؛ والأسرة تُسحب معًا.', 'hj.drawPlaces':'عدد الفائزين (أشخاص)',
  'hj.drawOthers':'الباقون', 'hj.others.keep':'يبقون في الانتظار', 'hj.others.lost':'يُعتبرون لم يفوزوا', 'hj.drawRun':'إجراء السحب',
  'hj.drawNeedPlaces':'اكتب عدد من يمكنهم الفوز', 'hj.drawConfirm':'إجراء سحب القرعة على مكان واحد الآن؟|إجراء سحب القرعة على مكانين الآن؟|إجراء سحب القرعة على {n} أماكن الآن؟|إجراء سحب القرعة على {n} مكانًا الآن؟|إجراء سحب القرعة على {n} مكان الآن؟',
  'hj.drawDone':'فاز {w} طلب ({p} شخص)', 'hj.searchPh':'الاسم أو الموبايل أو رقم الطلب أو آخر ٤ أرقام من الهوية…',
  'hj.allWays':'القرعة والمباشر', 'hj.allStatuses':'كل الحالات', 'hj.noApps':'لا توجد طلبات مطابقة',
  'hj.appNo':'رقم', 'hj.applicant':'مقدم الطلب', 'hj.way':'النوع', 'hj.package':'البرنامج', 'hj.date':'تاريخ التقديم', 'hj.online':'من الموقع', 'hj.byDraw':'فاز في السحب',
  'hj.idNo':'رقم الهوية', 'hj.age':'السن', 'hj.decidedBy':'قرر {u}', 'hj.idsHidden':'أرقام الهوية مخفية جزئيًا لقسمك',
  'hj.markWon':'تحديد كفائز', 'hj.markLost':'تحديد كغير فائز', 'hj.reopen':'إرجاع للانتظار', 'hj.cancel':'إلغاء الطلب',
  'hj.cancelReason':'لماذا يُلغى هذا الطلب؟', 'hj.confirm.won':'تحديد هذا الطلب كفائز؟ ستُخصم الأماكن من البرنامج.', 'hj.confirm.confirm':'تأكيد هذا الحجز؟ ستُخصم الأماكن من البرنامج.',
  'hj.confirm.lost':'تحديد هذا الطلب كغير فائز؟', 'hj.confirm.reopen':'إرجاع هذا الطلب لانتظار القرعة؟',
  'hj.payments':'المدفوعات', 'hj.noPayments':'لا توجد مدفوعات بعد', 'hj.nothingDue':'لا يوجد مبلغ مطلوب بعد',
  'hj.editSeason':'تعديل موسم الحج', 'hj.newSeason':'موسم حج جديد', 'hj.year':'سنة الحج', 'hj.titleEn':'العنوان (إنجليزي)', 'hj.titleAr':'العنوان (عربي)',
  'hj.showOnSite':'إظهار على الموقع', 'hj.opensAt':'بداية التسجيل', 'hj.closesAt':'نهاية التسجيل', 'hj.lotteryPlaces':'أماكن القرعة (أشخاص)',
  'hj.feePerPerson':'رسوم التسجيل للفرد', 'hj.directAllowed':'السماح بحجز الحج المباشر', 'hj.packages':'برامج الحج', 'hj.level':'المستوى',
  'hj.pricePerPerson':'السعر للفرد', 'hj.seats':'الأماكن', 'hj.takenN':'{n} محجوز', 'hj.descEn':'وصف قصير (إنجليزي)', 'hj.descAr':'وصف قصير (عربي)',
  'hj.addPackage':'إضافة برنامج', 'hj.termsEn':'الشروط (إنجليزي)', 'hj.termsAr':'الشروط (عربي)', 'hj.deleteSeason':'حذف الموسم',
  'hj.deleteConfirm':'حذف هذا الموسم؟ (ممكن فقط إذا لم يتقدم أحد.)',
  'rp.grp.hajj':'الحج', 'rp.r.hajj':'طلبات الحج', 'rp.d.hajj':'القرعة والحج المباشر: الأشخاص والأموال حسب البرنامج أو الحالة أو النوع أو الشهر أو الموظف، أو كل شخص',
  'rp.g.package':'البرنامج', 'rp.g.type':'قرعة / مباشر', 'rp.g.list':'كل شخص', 'rp.g.hajjPackage':'البرنامج', 'rp.g.hajjType':'قرعة / مباشر',
  'rp.c.applications':'الطلبات', 'rp.c.persons':'الأشخاص', 'rp.c.appNo':'رقم', 'rp.c.hajjType':'النوع', 'rp.c.hajjPackage':'البرنامج', 'rp.c.idNumber':'رقم الهوية',
  'rp.c.ageYears':'السن', 'rp.c.gender':'النوع', 'rp.c.relation':'صلة القرابة', 'rp.c.hajjRegistered':'في الانتظار', 'rp.c.hajjWon':'فازوا', 'rp.c.hajjLost':'لم يفوزوا', 'rp.c.hajjBooked':'حج مباشر',
  'da.x.hajj':'الحج: تسجيل الأشخاص في القرعة أو الحج المباشر وتحديد الفائزين والإلغاء', 'da.sum.x.hajj':'يتولى الحج'
});

/* Hotel choices on trips, and Hajj ID papers */
Object.assign(STRINGS.en, {
  'sc.hotels':'Hotels to choose from', 'sc.hotelDefault':'Hotel name (the default)', 'sc.hotelName':'Another hotel', 'sc.stars':'Stars',
  'sc.extra':'Extra price per traveller (EGP)', 'sc.extraPh':'+ EGP', 'sc.addHotel':'Add a hotel',
  'bk.hotelsN':'{n} hotels to choose from', 'bk.hotelsRooms':'Hotels & rooms', 'bk.pickTripFirst':'Choose the trip first to pick the hotels',
  'bk.hotelIn.makkah':'Hotel in Makkah', 'bk.hotelIn.madinah':'Hotel in Madinah', 'bk.perTraveller':'per traveller', 'bk.hotelExtra':'Hotel extra (infants free)',
  'hj.doc.idFront':'ID front', 'hj.doc.idBack':'ID back', 'hj.doc.passport':'Passport page', 'hj.doc.photo':'Personal photo',
  'hj.view':'View', 'hj.upload':'Upload', 'hj.replace':'Replace', 'hj.fileTooBig':'The file is too big (6 MB at most)',
  'hj.docDeleteConfirm':'Remove this file?', 'hj.fileNotFound':'File not found', 'hj.papers':'ID papers', 'hj.chooseFile':'Choose a photo or PDF',
  'hj.uploading':'Uploading the papers…', 'hj.papersSent':'{n} file uploaded.|{n} files uploaded', 'hj.papersLater':'You can upload the ID papers later from your Hajj card',
  'hj.papersMissing':'{n} paper still to upload|{n} papers still to upload', 'hj.papersDone':'All ID papers uploaded', 'hj.idCheck':'Check ID: also on another application', 'hj.idCheckHint':'An ID number on this application is also on another one this season. It stays out of the draw until one of them is cancelled.',
  'hj.peopleHint':'Add yourself and anyone travelling with you. Names exactly as on the ID. Birth date and gender are read from the national ID. Upload a photo of both sides of each ID (or the passport page) and a personal photo; you can also do it later.'
});
Object.assign(STRINGS.ar, {
  'sc.hotels':'الفنادق المتاحة للاختيار', 'sc.hotelDefault':'اسم الفندق (الافتراضي)', 'sc.hotelName':'فندق آخر', 'sc.stars':'النجوم',
  'sc.extra':'سعر إضافي لكل مسافر (ج.م)', 'sc.extraPh':'+ ج.م', 'sc.addHotel':'إضافة فندق',
  'bk.hotelsN':'{n} فنادق للاختيار', 'bk.hotelsRooms':'الفنادق والغرف', 'bk.pickTripFirst':'اختر الرحلة أولًا لاختيار الفنادق',
  'bk.hotelIn.makkah':'الفندق في مكة', 'bk.hotelIn.madinah':'الفندق في المدينة', 'bk.perTraveller':'لكل مسافر', 'bk.hotelExtra':'فرق الفندق (الرضّع مجانًا)',
  'hj.doc.idFront':'وجه البطاقة', 'hj.doc.idBack':'ظهر البطاقة', 'hj.doc.passport':'صفحة الجواز', 'hj.doc.photo':'صورة شخصية',
  'hj.view':'عرض', 'hj.upload':'رفع', 'hj.replace':'استبدال', 'hj.fileTooBig':'الملف كبير جدًا (٦ ميجابايت كحد أقصى)',
  'hj.docDeleteConfirm':'حذف هذا الملف؟', 'hj.fileNotFound':'الملف غير موجود', 'hj.papers':'أوراق الهوية', 'hj.chooseFile':'اختر صورة أو ملف PDF',
  'hj.uploading':'جارٍ رفع الأوراق…', 'hj.papersSent':'تم رفع ملف واحد.|تم رفع ملفين.|تم رفع {n} ملفات.|تم رفع {n} ملفًا.|تم رفع {n} ملف', 'hj.papersLater':'يمكنك رفع أوراق الهوية لاحقًا من بطاقة الحج',
  'hj.papersMissing':'متبقٍ رفع ورقة واحدة|متبقٍ رفع ورقتين|متبقٍ رفع {n} أوراق|متبقٍ رفع {n} ورقة|متبقٍ رفع {n} ورقة', 'hj.papersDone':'تم رفع كل أوراق الهوية', 'hj.idCheck':'راجع الهوية: مسجلة في طلب آخر', 'hj.idCheckHint':'رقم هوية في هذا الطلب مسجل أيضًا في طلب آخر هذا الموسم. لا يدخل القرعة حتى يُلغى أحدهما.',
  'hj.peopleHint':'أضف نفسك ومن سيسافر معك. الأسماء كما في البطاقة. تاريخ الميلاد والنوع يُقرآن من الرقم القومي. ارفع صورة وجه وظهر كل بطاقة (أو صفحة الجواز) وصورة شخصية؛ ويمكنك ذلك لاحقًا أيضًا.'
});

/* One kind of employee: a position + the access the Admin gives */
Object.assign(STRINGS.en, {
  'st.position':'Position', 'st.positionPh':'e.g. Customer service, accountant, sales', 'st.positionNeeded':"Write the employee's position", 'st.noPosition':'No position',
  'st.jobTitle':'Position', 'st.created':'Account created. Now tick what this person can do, then save.',
  'st.createHint':"Only the Admin can create employee accounts. Write the person's position, then choose their access.",
  'st.hint':'Every employee has their own access. Open "Access" to choose exactly what each person can see and do. Stop an account to block logging in without deleting it.'
});
Object.assign(STRINGS.ar, {
  'st.position':'الوظيفة', 'st.positionPh':'مثال: خدمة العملاء، محاسب، مبيعات', 'st.positionNeeded':'اكتب وظيفة الموظف', 'st.noPosition':'بدون وظيفة',
  'st.jobTitle':'الوظيفة', 'st.created':'تم إنشاء الحساب. حدد الآن ما يمكن لهذا الشخص فعله ثم احفظ.',
  'st.createHint':'المدير فقط ينشئ حسابات الموظفين. اكتب وظيفة الشخص ثم اختر صلاحياته.',
  'st.hint':'لكل موظف صلاحياته الخاصة. افتح "الصلاحيات" لتحدد بالضبط ما يراه ويفعله كل شخص. أوقف الحساب لمنع الدخول دون حذفه.'
});

/* Access chosen while creating the employee */
Object.assign(STRINGS.en, {
  'st.accessTitle':'What this person can do', 'st.accessHint':'Tick everything this employee needs. You can change it any time from "Access" in the list above.',
  'st.noAccessConfirm':'You didn\u2019t tick any access. Create the account anyway? (The employee will see nothing until you give access.)',
  'st.createdWithAccess':'Account @{u} created with the access you ticked',
  'st.createHint':"Only the Admin can create employee accounts. Fill in the person's details and position, then tick their access below."
});
Object.assign(STRINGS.ar, {
  'st.accessTitle':'ما يمكن لهذا الشخص فعله', 'st.accessHint':'حدد كل ما يحتاجه هذا الموظف. يمكنك تغييره في أي وقت من "الصلاحيات" في القائمة بالأعلى.',
  'st.noAccessConfirm':'لم تحدد أي صلاحيات. هل تريد إنشاء الحساب على أي حال؟ (لن يرى الموظف شيئًا حتى تعطيه صلاحيات.)',
  'st.createdWithAccess':'تم إنشاء الحساب @{u} بالصلاحيات التي حددتها',
  'st.createHint':'المدير فقط ينشئ حسابات الموظفين. املأ بيانات الشخص ووظيفته، ثم حدد صلاحياته بالأسفل.'
});

/* Staff alerts */
Object.assign(STRINGS.en, { 'al.chat':'{n} conversation waiting for an answer|{n} conversations waiting for an answer', 'al.discounts':'{n} discount request waiting|{n} discount requests waiting', 'al.bookings':'{n} client booking waiting for approval|{n} client bookings waiting for approval', 'al.inbox':'{n} new message|{n} new messages', 'al.hajj':'{n} new online Hajj application|{n} new online Hajj applications' });
Object.assign(STRINGS.ar, { 'al.chat':'محادثة واحدة في انتظار الرد|محادثتان في انتظار الرد|{n} محادثات في انتظار الرد|{n} محادثة في انتظار الرد|{n} محادثة في انتظار الرد', 'al.discounts':'طلب خصم واحد في الانتظار|طلبا خصم في الانتظار|{n} طلبات خصم في الانتظار|{n} طلب خصم في الانتظار|{n} طلب خصم في الانتظار', 'al.bookings':'حجز عميل واحد بانتظار الموافقة|حجزان بانتظار الموافقة|{n} حجوزات عملاء بانتظار الموافقة|{n} حجزًا بانتظار الموافقة|{n} حجز بانتظار الموافقة', 'al.inbox':'رسالة جديدة واحدة|رسالتان جديدتان|{n} رسائل جديدة|{n} رسالة جديدة|{n} رسالة جديدة', 'al.hajj':'طلب حج جديد من الموقع|طلبا حج جديدان من الموقع|{n} طلبات حج جديدة من الموقع|{n} طلب حج جديد من الموقع|{n} طلب حج جديد من الموقع' });

/* Trip photos */
Object.assign(STRINGS.en, { 'ph.title':'Trip photos', 'ph.count':'{n} photo|{n} photos', 'ph.view':'See the trip photos', 'ph.add':'Add photos', 'ph.captionPh':'Caption for the photos (optional)',
  'ph.uploading':'Uploading {i} of {n}…', 'ph.deleteConfirm':'Remove this photo?', 'ph.saveFirst':'Save the trip first, then edit it to add photos (up to 20)' });
Object.assign(STRINGS.ar, { 'ph.title':'صور الرحلة', 'ph.count':'صورة واحدة|صورتان|{n} صور|{n} صورة|{n} صورة', 'ph.view':'عرض صور الرحلة', 'ph.add':'إضافة صور', 'ph.captionPh':'وصف للصور (اختياري)',
  'ph.uploading':'جارٍ رفع {i} من {n}…', 'ph.deleteConfirm':'حذف هذه الصورة؟', 'ph.saveFirst':'احفظ الرحلة أولًا ثم عدّلها لإضافة الصور (حتى ٢٠ صورة)' });

/* Backups */
Object.assign(STRINGS.en, { 'bu.title':'Backups', 'bu.hint':'A copy of the whole database is saved automatically every day (the last 30 are kept, encrypted). Download one now and then and keep it somewhere safe.',
  'bu.now':'Back up now', 'bu.working':'Saving a copy…', 'bu.done':'Backup saved', 'bu.none':'No backups yet. The first one is made a minute after the server starts.', 'bu.date':'Made', 'bu.size':'Size', 'bu.download':'Download' });
Object.assign(STRINGS.ar, { 'bu.title':'النسخ الاحتياطية', 'bu.hint':'تُحفظ نسخة من قاعدة البيانات كاملة تلقائيًا كل يوم (يُحتفظ بآخر ٣٠ نسخة، مشفّرة). نزّل نسخة من وقت لآخر واحفظها في مكان آمن.',
  'bu.now':'نسخة احتياطية الآن', 'bu.working':'جارٍ حفظ النسخة…', 'bu.done':'تم حفظ النسخة', 'bu.none':'لا توجد نسخ بعد. تُعمل أول نسخة بعد دقيقة من تشغيل السيرفر.', 'bu.date':'التاريخ', 'bu.size':'الحجم', 'bu.download':'تنزيل' });

/* WhatsApp */
Object.assign(STRINGS.en, {
  'ask.title':'Ask Four Ferrets', 'ask.open':'Ask us a question', 'ask.close':'Close',
  'ask.greeting':'Hello. Ask me about our trips, Umrah and Hajj programs, branches or how to book.',
  'ask.placeholder':'Ask about trips, Hajj or branches',
  'ask.note':"An AI assistant answers from our public information and can make mistakes. Please don't write ID or phone numbers here.",
  'ask.thinking':'Writing an answer', 'ask.failed':'The assistant is not available right now. Please contact us on WhatsApp.'
});
Object.assign(STRINGS.ar, {
  'ask.title':'اسأل فور فيرتس', 'ask.open':'اسألنا سؤالًا', 'ask.close':'إغلاق',
  'ask.greeting':'أهلًا بك. اسألني عن رحلاتنا وبرامج العمرة والحج وفروعنا وطريقة الحجز.',
  'ask.placeholder':'اسأل عن الرحلات أو الحج أو الفروع',
  'ask.note':'يجيب مساعد ذكي من معلوماتنا المنشورة وقد يخطئ. من فضلك لا تكتب أرقام البطاقة أو الهاتف هنا.',
  'ask.thinking':'جارٍ كتابة الإجابة', 'ask.failed':'المساعد غير متاح الآن. من فضلك تواصل معنا على واتساب.'
});
Object.assign(STRINGS.en, { 'wa.label':'WhatsApp', 'wa.send':'Send a WhatsApp message to the client (opens WhatsApp with the message ready)', 'wa.fab':'Chat with us on WhatsApp' });
Object.assign(STRINGS.ar, { 'wa.label':'واتساب', 'wa.send':'إرسال رسالة واتساب للعميل (يفتح واتساب والرسالة جاهزة)', 'wa.fab':'تواصل معنا على واتساب' });

/* Forgot password */
Object.assign(STRINGS.en, {
  'fp.link':'Forgot your password?', 'fp.title':'Forgot your password', 'fp.hint':'Enter the email of your account. We\'ll send you a link to choose a new password (valid for one hour).',
  'fp.send':'Send the link', 'fp.sent':'If an account uses this email, a reset link is on its way. Check your inbox (and spam).',
  'fp.newTitle':'Choose a new password', 'fp.repeat':'New password again', 'fp.save':'Save the new password', 'fp.mismatch':'The two passwords are different',
  'fp.done':'Your password was changed. You can log in now.'
});
Object.assign(STRINGS.ar, {
  'fp.link':'نسيت كلمة المرور؟', 'fp.title':'نسيت كلمة المرور', 'fp.hint':'اكتب البريد الإلكتروني لحسابك. سنرسل لك رابطًا لاختيار كلمة مرور جديدة (صالح لمدة ساعة).',
  'fp.send':'أرسل الرابط', 'fp.sent':'إذا كان هناك حساب بهذا البريد فالرابط في طريقه إليك. راجع البريد الوارد (والرسائل غير المرغوبة).',
  'fp.newTitle':'اختر كلمة مرور جديدة', 'fp.repeat':'كلمة المرور الجديدة مرة أخرى', 'fp.save':'حفظ كلمة المرور الجديدة', 'fp.mismatch':'كلمتا المرور مختلفتان',
  'fp.done':'تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.'
});

/* Clients: link a contract, book trips with photos */
Object.assign(STRINGS.en, {
  'cl.linkTitle':'Link your contract', 'cl.linkHint':'Enter the contract number, the contract owner\'s name and a mobile number written in the contract',
  'cl.linkNo':'Contract number', 'cl.linkName':'Contract owner\'s name', 'cl.linkPhone':'Mobile number in the contract', 'cl.linkBtn':'Link my contract',
  'cl.linkAnother':'Link another contract',
  'cb.title':'Book a trip', 'cb.needContract':'To book, first link your contract to your account', 'cb.contract':'Book on contract',
  'cb.people':'Who is travelling', 'cb.upTo':'up to {n}', 'cb.nameAsPassport':'Full name (as in the passport)',
  'cb.photoHint':'For every traveller: a 4x6 photo with a white background and the passport photo page (photo or PDF)',
  'cb.photos':'Photos', 'cb.doc.photo':'4x6 photo, white background', 'cb.doc.passport':'Passport photo page',
  'cb.photosRequired':'Add the 4x6 photo and the passport page for every traveller', 'cb.submit':'Book the trip',
  'cb.done':'Booking request sent', 'cb.doneFees':'Extras to pay: {n}. You can pay at any branch.', 'cb.uploadLater':'You can upload these from "My Reservations"',
  'cb.missingN':'{n} photo still to upload|{n} photos still to upload', 'cb.allPhotos':'All photos uploaded'
});
Object.assign(STRINGS.ar, {
  'cl.linkTitle':'اربط عقدك', 'cl.linkHint':'اكتب رقم العقد واسم صاحب العقد ورقم موبايل مكتوب في العقد',
  'cl.linkNo':'رقم العقد', 'cl.linkName':'اسم صاحب العقد', 'cl.linkPhone':'رقم الموبايل المكتوب في العقد', 'cl.linkBtn':'اربط عقدي',
  'cl.linkAnother':'ربط عقد آخر',
  'cb.title':'حجز رحلة', 'cb.needContract':'للحجز، اربط عقدك بحسابك أولًا', 'cb.contract':'الحجز على العقد',
  'cb.people':'المسافرون', 'cb.upTo':'حتى {n}', 'cb.nameAsPassport':'الاسم بالكامل (كما في الجواز)',
  'cb.photoHint':'لكل مسافر: صورة ٤×٦ بخلفية بيضاء وصفحة صورة الجواز (صورة أو PDF)',
  'cb.photos':'الصور', 'cb.doc.photo':'صورة ٤×٦ بخلفية بيضاء', 'cb.doc.passport':'صفحة صورة الجواز',
  'cb.photosRequired':'أضف الصورة ٤×٦ وصفحة الجواز لكل مسافر', 'cb.submit':'احجز الرحلة',
  'cb.done':'تم إرسال طلب الحجز', 'cb.doneFees':'الإضافات المطلوبة: {n}. يمكنك الدفع في أي فرع.', 'cb.uploadLater':'يمكنك رفعها من "حجوزاتي"',
  'cb.missingN':'متبقٍ رفع صورة واحدة|متبقٍ رفع صورتين|متبقٍ رفع {n} صور|متبقٍ رفع {n} صورة|متبقٍ رفع {n} صورة', 'cb.allPhotos':'تم رفع كل الصور'
});

/* Contract payments on the website, extensions, receipts */
Object.assign(STRINGS.en, {
  'cpay.title':'Payments received (website)', 'cpay.add':'Record a payment', 'cpay.kind':'For', 'cpay.k.deposit':'Deposit', 'cpay.k.installment':'Installments',
  'cpay.k.extension':'Extension fee', 'cpay.allLeft':'Everything left', 'cpay.receiptAuto':'The receipt number is given automatically when you save (e.g. 1-2027).', 'cpay.none':'No payments recorded on the website yet (earlier payments come from the Excel sheet)',
  'cext.title':'Contract extension', 'cext.btn':'Extend the contract', 'cext.newEnd':'New end date', 'cext.fee':'Extension fee', 'cext.save':'Extend',
  'cext.from':'Old end', 'cext.to':'New end', 'cext.none':'Not extended. When the contract ends, the client can pay a fee to extend it.',
  'cext.undo':'Undo the last extension', 'cext.undoConfirm':'Undo the last extension and remove its fee?',
  'cx.parts':'Refund in how many parts', 'cx.firstDate':'First refund date', 'cx.every':'Months between parts', 'cx.plan':'Refund parts',
  'cx.printOrders':'Print all payment orders', 'cx.orderNo':'Order no.', 'cx.payOn':'Pay on', 'cx.printOne':'Print order', 'cx.paidOut':'Paid to client', 'cx.notPaid':'Not yet', 'cx.markPaid':'Mark as paid', 'cx.markPaidConfirm':'Was part {n} ({amount}) paid to the client today? A receipt for the client to sign will print.', 'cx.printReceipt':'Print receipt', 'cx.unpaid':'Undo paid', 'cx.unpaidConfirm':'Mark this part as not paid?',
  'cpay.manual':'Manual receipt (I gave the client a paper receipt; type its number)',
  'cs.tab':'Collection sheets', 'cs.paper':'Collection sheet', 'cs.dept':'Collection department', 'cs.collector':'Collector', 'cs.day':'Collection date', 'cs.everyone':'Everyone',
  'cs.n':'No.', 'cs.clientNo':'Client no.', 'cs.clientName':'Client name', 'cs.amount':'Installment amount', 'cs.dueDate':'Installment date', 'cs.total':'Total', 'cs.sign':'Receiver signature',
  'cs.manual':'manual', 'cs.sheetNo':'Sheet no. {n}', 'cs.open':'Open', 'cs.closed':'Printed and closed', 'cs.printedN':'printed {n} times',
  'cs.printClose':'Print and close', 'cs.printAgain':'Print again', 'cs.printHint':'Installments on this sheet stay pending until it is printed; then they count as paid. After printing, no more payments go on this sheet: the next payment today starts a new sheet.', 'cs.remove':'Remove payment', 'cs.removeConfirm':'Remove this payment from the sheet? It is also removed from the contract and no longer counts as paid.', 'cs.removed':'Payment removed', 'cpay.pending':'Pending', 'cpay.pendingHint':'Counts as paid when its collection sheet is printed',
  'cs.empty':'No payments recorded on this day.',
  'cpay.k.upgrade':'Upgrade payment', 'cup.title':'Upgrade / downgrade', 'cup.btn':'Upgrade or downgrade', 'cup.type':'Change', 'cup.t.upgrade':'Upgrade', 'cup.t.downgrade':'Downgrade',
  'cup.newPrice':'New contract price', 'cup.priceNow':'Price now: {p}', 'cup.paidNow':'Paid now', 'cup.paidNowHint':'What is not paid now stays owed as the upgrade balance.', 'cup.save':'Save the change',
  'cup.from':'Before', 'cup.to':'After', 'cup.diff':'Price difference', 'cup.none':'No upgrades or downgrades yet.', 'cup.nightsShort':'nights', 'cup.yearsShort':'years',
  'cup.undo':'Undo the last change', 'cup.undoConfirm':'Undo the last upgrade or downgrade? The old hotel level, nights, years and price come back, and any money paid with it is removed.',
  'cup.balance':'Upgrade balance', 'cup.refund':'Refund due to the client', 'rc.upFor':'Contract upgrade: from {from} to {to}',
  'rc.title':'Payment receipt', 'rc.instPaid':'Installment paid', 'rc.extFor':'Contract extension: from {from} to {to}', 'rc.instDue':'No. {n}, due {d}', 'rc.print':'Print receipt', 'rc.from':'Received from', 'rc.for':'For', 'rc.left':'Still to pay', 'rc.by':'Received by',
  'rc.signReceiver':'Received by (signature)', 'rc.signClient':'Client (signature)', 'rc.forExtras':'Trip extras', 'rc.forHajj':'Hajj', 'rc.partInst':'Part of an installment of the contract',
  'da.x.installments':'Record contract payments (deposit, installments) and extensions', 'da.sum.x.installments':'Records installments'
});
Object.assign(STRINGS.ar, {
  'cpay.title':'المدفوعات المستلمة (على الموقع)', 'cpay.add':'تسجيل دفعة', 'cpay.kind':'عن', 'cpay.k.deposit':'المقدم', 'cpay.k.installment':'الأقساط',
  'cpay.k.extension':'رسوم التمديد', 'cpay.allLeft':'كل المتبقي', 'cpay.receiptAuto':'رقم الإيصال يُعطى تلقائيًا عند الحفظ (مثال: 1-2027).', 'cpay.none':'لا توجد مدفوعات مسجلة على الموقع بعد (المدفوعات السابقة من شيت الإكسل)',
  'cext.title':'تمديد العقد', 'cext.btn':'تمديد العقد', 'cext.newEnd':'تاريخ الانتهاء الجديد', 'cext.fee':'رسوم التمديد', 'cext.save':'تمديد',
  'cext.from':'الانتهاء القديم', 'cext.to':'الانتهاء الجديد', 'cext.none':'لم يُمدد. عند انتهاء العقد يمكن للعميل دفع رسوم لتمديده.',
  'cext.undo':'إلغاء آخر تمديد', 'cext.undoConfirm':'إلغاء آخر تمديد وحذف رسومه؟',
  'cx.parts':'عدد دفعات الاسترداد', 'cx.firstDate':'تاريخ أول دفعة', 'cx.every':'عدد الشهور بين الدفعات', 'cx.plan':'دفعات الاسترداد',
  'cx.printOrders':'طباعة كل أوامر الدفع', 'cx.orderNo':'رقم الأمر', 'cx.payOn':'يُصرف في', 'cx.printOne':'طباعة الأمر', 'cx.paidOut':'صُرف للعميل', 'cx.notPaid':'لم يُصرف', 'cx.markPaid':'تم الصرف', 'cx.markPaidConfirm':'هل صُرفت الدفعة {n} ({amount}) للعميل اليوم؟ سيُطبع إيصال يوقّع عليه العميل.', 'cx.printReceipt':'طباعة الإيصال', 'cx.unpaid':'إلغاء الصرف', 'cx.unpaidConfirm':'إرجاع هذه الدفعة إلى غير مصروفة؟',
  'cpay.manual':'إيصال يدوي (أعطيت العميل إيصالًا ورقيًا؛ اكتب رقمه)',
  'cs.tab':'كشوف التحصيل', 'cs.paper':'كشف تحصيل', 'cs.dept':'إدارة التحصيل', 'cs.collector':'اسم المحصل', 'cs.day':'تاريخ التحصيل', 'cs.everyone':'الكل',
  'cs.n':'م', 'cs.clientNo':'رقم العميل', 'cs.clientName':'اسم العميل', 'cs.amount':'قيمة القسط', 'cs.dueDate':'تاريخ القسط', 'cs.total':'الإجمالي', 'cs.sign':'توقيع المستلم',
  'cs.manual':'يدوي', 'cs.sheetNo':'كشف رقم {n}', 'cs.open':'مفتوح', 'cs.closed':'طُبع وأُغلق', 'cs.printedN':'طُبع {n} مرات',
  'cs.printClose':'طباعة وإغلاق', 'cs.printAgain':'طباعة مرة أخرى', 'cs.printHint':'الأقساط في هذا الكشف معلّقة حتى تتم طباعته، ثم تُحسب مدفوعة. بعد الطباعة لا تُضاف مدفوعات أخرى لهذا الكشف: أول دفعة بعدها اليوم تبدأ كشفًا جديدًا.', 'cs.remove':'حذف الدفعة', 'cs.removeConfirm':'حذف هذه الدفعة من الكشف؟ ستُحذف من العقد أيضًا ولن تُحسب مدفوعة.', 'cs.removed':'تم حذف الدفعة', 'cpay.pending':'معلّق', 'cpay.pendingHint':'يُحسب مدفوعًا عند طباعة كشف التحصيل الخاص به',
  'cs.empty':'لا توجد مدفوعات مسجلة في هذا اليوم.',
  'cpay.k.upgrade':'دفعة ترقية', 'cup.title':'ترقية / تخفيض', 'cup.btn':'ترقية أو تخفيض العقد', 'cup.type':'نوع التغيير', 'cup.t.upgrade':'ترقية', 'cup.t.downgrade':'تخفيض',
  'cup.newPrice':'سعر العقد الجديد', 'cup.priceNow':'السعر الحالي: {p}', 'cup.paidNow':'المدفوع الآن', 'cup.paidNowHint':'ما لم يُدفع الآن يبقى مستحقًا كمتبقي الترقية.', 'cup.save':'حفظ التغيير',
  'cup.from':'قبل', 'cup.to':'بعد', 'cup.diff':'فرق السعر', 'cup.none':'لا توجد ترقية أو تخفيض بعد.', 'cup.nightsShort':'ليلة', 'cup.yearsShort':'سنوات',
  'cup.undo':'إلغاء آخر تغيير', 'cup.undoConfirm':'إلغاء آخر ترقية أو تخفيض؟ يعود مستوى الفنادق والليالي والسنوات والسعر القديم، ويُحذف أي مبلغ دُفع معه.',
  'cup.balance':'متبقي الترقية', 'cup.refund':'مبلغ مستحق للعميل', 'rc.upFor':'ترقية العقد: من {from} إلى {to}',
  'rc.title':'إيصال استلام نقدية', 'rc.instPaid':'القسط المدفوع', 'rc.extFor':'تمديد العقد: من {from} إلى {to}', 'rc.instDue':'رقم {n}، المستحق في {d}', 'rc.print':'طباعة إيصال', 'rc.from':'استلمنا من', 'rc.for':'وذلك عن', 'rc.left':'المتبقي', 'rc.by':'المستلم',
  'rc.signReceiver':'توقيع المستلم', 'rc.signClient':'توقيع العميل', 'rc.forExtras':'إضافات الرحلة', 'rc.forHajj':'الحج', 'rc.partInst':'جزء من قسط في العقد',
  'da.x.installments':'تسجيل مدفوعات العقود (المقدم والأقساط) والتمديد', 'da.sum.x.installments':'يسجل الأقساط'
});

/* Trip names in both languages */
Object.assign(STRINGS.en, { 'sc.destEn':'Destination (English)', 'sc.destAr':'Destination (Arabic)', 'sc.descEn':'Description (English)', 'sc.descAr':'Description (Arabic)' });
Object.assign(STRINGS.ar, { 'sc.destEn':'الوجهة (إنجليزي)', 'sc.destAr':'الوجهة (عربي)', 'sc.descEn':'الوصف (إنجليزي)', 'sc.descAr':'الوصف (عربي)' });

/* Hajj: Ministry lottery, papers required */
Object.assign(STRINGS.en, {
  'hj.lotteryText':'The Hajj lottery is run by the Ministry. Register with us; if the Ministry picks you, you pay for your package and travel with us. Any registration fee is refunded by the Ministry, not by us.',
  'hj.papersRequired':'Person {n}: choose all the ID papers first (ID or passport, and a 4x6 photo with a white background)',
  'hj.doc.photo':'4x6 photo, white background', 'hj.doc.passport':'Passport photo page',
  'hj.lostNote':'Not chosen in the Ministry lottery this time. Any fee is refunded by the Ministry.',
  'hj.confirm.won':'Mark this application as WON in the Ministry lottery? Places are taken from the package.'
});
Object.assign(STRINGS.ar, {
  'hj.lotteryText':'قرعة الحج تجريها الوزارة. سجّل معنا؛ وإذا اختارتك الوزارة تدفع قيمة برنامجك وتسافر معنا. أي رسوم تسجيل تردها الوزارة وليس نحن.',
  'hj.papersRequired':'الشخص {n}: اختر كل أوراق الهوية أولًا (البطاقة أو الجواز، وصورة ٤×٦ بخلفية بيضاء)',
  'hj.doc.photo':'صورة ٤×٦ بخلفية بيضاء', 'hj.doc.passport':'صفحة صورة الجواز',
  'hj.lostNote':'لم يتم الاختيار في قرعة الوزارة هذه المرة. أي رسوم تردها الوزارة.',
  'hj.confirm.won':'تحديد هذا الطلب كفائز في قرعة الوزارة؟ ستُخصم الأماكن من البرنامج.'
});

/* Finished contracts, client installments */
Object.assign(STRINGS.en, { 'gift.ofContract':'Comes with contract no. (optional, up to 3 per contract)', 'gift.withContract':'with contract', 'gift.guestsOf':'Gift guests', 'bk.nightsUse':'Uses {n} of the contract', 'bk.nightsNotEnough':'Not enough nights: the contract has {n} left and this booking needs {t}. Fewer rooms or another contract.', 'bk.contractFinished':'This contract is finished: all its nights are used', 'ct.status.finished':'Finished (nights used)', 'cl.allInstallments':'All installments ({n})' });
Object.assign(STRINGS.ar, { 'gift.ofContract':'تابع للعقد رقم (اختياري، حتى ٣ لكل عقد)', 'gift.withContract':'مع العقد', 'gift.guestsOf':'ضيوف الهدية', 'bk.nightsUse':'يستخدم {n} من العقد', 'bk.nightsNotEnough':'الليالي غير كافية: المتبقي في العقد {n} وهذا الحجز يحتاج {t}. قلل الغرف أو استخدم عقدًا آخر.', 'bk.contractFinished':'هذا العقد منتهي: استُخدمت كل لياليه', 'ct.status.finished':'منتهي (استُخدمت الليالي)', 'cl.allInstallments':'كل الأقساط ({n})' });

/* Employees with their own access (no departments) */
Object.assign(STRINGS.en, {
  'menu.roleStaff':'Employee', 'st.title':'Employees', 'st.noAccess':'Your account doesn\'t have any access yet. Ask the Admin to give you access.',
  'st.hint':'Every employee has their own access. Open "Access" to choose exactly what each person can see and do. Stop an account to block logging in without deleting it.',
  'st.createHint':'Only the Admin can create employee accounts. Pick a template to tick the usual boxes, then adjust the access for this person.',
  'st.jobTitle':'Job title (shown only)', 'st.template':'Start the access from', 'st.presetNone':'Nothing (I\'ll choose)',
  'st.preset.support':'Customer service', 'st.preset.accounting':'Accounting', 'st.preset.hr':'HR', 'st.preset.sales':'Sales', 'st.preset.collection':'Collection', 'st.preset.manager':'Manager',
  'st.adminAll':'Everything', 'st.builtIn':'Built-in login', 'st.stopped':'Stopped', 'st.access':'Access', 'st.details':'Details',
  'st.stop':'Stop account', 'st.activate':'Allow again', 'st.startFrom':'Fill from a template:', 'st.clearAll':'Clear all',
  'st.contracts':'Contracts', 'st.group.contracts':'Contracts: more', 'st.group.bookings':'Bookings & money', 'st.group.work':'Other work',
  'st.adminOnly':'Always Admin only: offers, employees, extras prices, approving discounts, blocking/archiving contracts, Hajj seasons and the draw, and removing payments',
  'st.newPassword':'New password', 'st.newPasswordPh':'Leave empty to keep it', 'st.created':'Account created. Check the access below, then save.',
  'st.stopConfirm':'Stop this account? The employee won\'t be able to log in until you allow it again.', 'st.activateConfirm':'Allow this employee to log in again?',
  'st.removeConfirm':'Remove this employee account for good?',
  'da.x.bookings':'Archive: see every booking, cancel bookings and give the final approval', 'da.sum.x.bookings':'Archive (all bookings)',
  'da.x.schedule':'Manage trips (Schedule)', 'da.sum.x.schedule':'Manages trips',
  'da.x.clients':'Client website accounts and their trips', 'da.sum.x.clients':'Manages client accounts',
  'da.x.chat':'Answer client conversations', 'da.sum.x.chat':'Answers chats',
  'da.x.inbox':'Read contact-form messages (Inbox)', 'da.sum.x.inbox':'Reads the inbox',
  'da.sum.read':'Reads {n} of {t} parts'
});
Object.assign(STRINGS.ar, {
  'menu.roleStaff':'موظف', 'st.title':'الموظفون', 'st.noAccess':'حسابك ليس له أي صلاحيات بعد. اطلب من المدير إعطاءك الصلاحيات.',
  'st.hint':'لكل موظف صلاحياته الخاصة. افتح "الصلاحيات" لتحدد بالضبط ما يراه ويفعله كل شخص. أوقف الحساب لمنع الدخول دون حذفه.',
  'st.createHint':'المدير فقط ينشئ حسابات الموظفين. اختر قالبًا لتحديد الصلاحيات المعتادة، ثم عدّلها لهذا الشخص.',
  'st.jobTitle':'المسمى الوظيفي (للعرض فقط)', 'st.template':'ابدأ الصلاحيات من', 'st.presetNone':'لا شيء (سأختار)',
  'st.preset.support':'خدمة العملاء', 'st.preset.accounting':'الحسابات', 'st.preset.hr':'الموارد البشرية', 'st.preset.sales':'المبيعات', 'st.preset.collection':'التحصيل', 'st.preset.manager':'مدير',
  'st.adminAll':'كل شيء', 'st.builtIn':'حساب مدمج', 'st.stopped':'موقوف', 'st.access':'الصلاحيات', 'st.details':'البيانات',
  'st.stop':'إيقاف الحساب', 'st.activate':'السماح مرة أخرى', 'st.startFrom':'املأ من قالب:', 'st.clearAll':'مسح الكل',
  'st.contracts':'العقود', 'st.group.contracts':'العقود: المزيد', 'st.group.bookings':'الحجوزات والأموال', 'st.group.work':'أعمال أخرى',
  'st.adminOnly':'للمدير فقط دائمًا: العروض، الموظفون، أسعار الإضافات، الموافقة على الخصومات، حظر وأرشفة العقود، مواسم الحج والسحب، وحذف المدفوعات',
  'st.newPassword':'كلمة مرور جديدة', 'st.newPasswordPh':'اتركها فارغة للإبقاء عليها', 'st.created':'تم إنشاء الحساب. راجع الصلاحيات بالأسفل ثم احفظ.',
  'st.stopConfirm':'إيقاف هذا الحساب؟ لن يتمكن الموظف من الدخول حتى تسمح له مرة أخرى.', 'st.activateConfirm':'السماح لهذا الموظف بالدخول مرة أخرى؟',
  'st.removeConfirm':'حذف حساب هذا الموظف نهائيًا؟',
  'da.x.bookings':'الأرشيف: رؤية كل الحجوزات وإلغاؤها والموافقة النهائية', 'da.sum.x.bookings':'الأرشيف (كل الحجوزات)',
  'da.x.schedule':'إدارة الرحلات (برنامج الرحلات)', 'da.sum.x.schedule':'يدير الرحلات',
  'da.x.clients':'حسابات العملاء على الموقع ورحلاتهم', 'da.sum.x.clients':'يدير حسابات العملاء',
  'da.x.chat':'الرد على محادثات العملاء', 'da.sum.x.chat':'يرد على المحادثات',
  'da.x.inbox':'قراءة رسائل نموذج التواصل (الرسائل)', 'da.sum.x.inbox':'يقرأ الرسائل',
  'da.sum.read':'يقرأ {n} من {t} أقسام'
});


// Hotels per booking, money still owed, contract comments
Object.assign(STRINGS.en, {
  'bk.hotelIn.makkah': 'Makkah hotel', 'bk.hotelIn.madinah': 'Madinah hotel',
  'hn.ph': 'Hotel name', 'hn.add': 'Another hotel', 'hn.edit': 'Hotels', 'hn.addHotels': 'Add the hotels', 'hn.save': 'Save hotels',
  'hn.none': 'No hotels yet', 'hn.roomNote': 'Everyone in this room gets these hotels on their booking',
  'owe.title': 'This contract still owes money', 'owe.titleGift': 'Contract {no} (this gift comes with it) still owes money',
  'owe.inst': 'Installments left: {a}', 'owe.overdue': '{n} overdue ({a})', 'owe.instNoAmount': 'Installments are not fully paid',
  'owe.extras': 'Unpaid extra fees from trips: {a}', 'owe.extrasNoAmount': 'Extra fees from trips are not fully paid',
  'owe.hint': 'You can still book. The contract is finished only when the nights are used and everything is paid.',
  'owe.short': 'The contract still owes money', 'owe.shortGift': "The gift's contract still owes money",
  'owe.nightsUsed': 'All the nights are used, but the contract is not finished: installments or extra fees are still unpaid',
  'cm.tab': 'Comments', 'cm.ph': 'Write a comment on this contract…', 'cm.add': 'Add comment', 'cm.none': 'No comments yet',
  'cm.delConfirm': 'Remove this comment?'
});
Object.assign(STRINGS.ar, {
  'bk.hotelIn.makkah': 'فندق مكة', 'bk.hotelIn.madinah': 'فندق المدينة',
  'hn.ph': 'اسم الفندق', 'hn.add': 'فندق آخر', 'hn.edit': 'الفنادق', 'hn.addHotels': 'إضافة الفنادق', 'hn.save': 'حفظ الفنادق',
  'hn.none': 'لا توجد فنادق بعد', 'hn.roomNote': 'كل من في هذه الغرفة تُسجَّل له هذه الفنادق في حجزه',
  'owe.title': 'هذا العقد عليه مبالغ لم تُدفع', 'owe.titleGift': 'العقد {no} (الهدية تابعة له) عليه مبالغ لم تُدفع',
  'owe.inst': 'الأقساط المتبقية: {a}', 'owe.overdue': '{n} متأخر ({a})', 'owe.instNoAmount': 'الأقساط لم تُدفع بالكامل',
  'owe.extras': 'رسوم إضافية غير مدفوعة من الرحلات: {a}', 'owe.extrasNoAmount': 'الرسوم الإضافية للرحلات لم تُدفع بالكامل',
  'owe.hint': 'يمكنك الحجز. العقد لا يُعتبر منتهيًا إلا بعد استخدام الليالي ودفع كل المبالغ.',
  'owe.short': 'العقد عليه مبالغ لم تُدفع', 'owe.shortGift': 'عقد الهدية عليه مبالغ لم تُدفع',
  'owe.nightsUsed': 'تم استخدام كل الليالي، لكن العقد لم ينتهِ: توجد أقساط أو رسوم إضافية لم تُدفع',
  'cm.tab': 'التعليقات', 'cm.ph': 'اكتب تعليقًا على هذا العقد…', 'cm.add': 'إضافة تعليق', 'cm.none': 'لا توجد تعليقات بعد',
  'cm.delConfirm': 'حذف هذا التعليق؟'
});


// Booking without names / photos (added later)
Object.assign(STRINGS.en, {
  'bk.nameLater': 'Name to add', 'bk.namesLaterNote': 'Some names are empty. You can add them later on the booking.',
  'bk.addNames': 'Add the missing names', 'bk.editNames': 'Names', 'bk.saveNames': 'Save names',
  'cb.photoHint': 'For every traveller: a 4x6 photo with a white background and the passport photo page (photo or PDF). You can also add them later from My reservations.',
  'cb.photosLater': 'You can upload the missing photos later from My reservations'
});
Object.assign(STRINGS.ar, {
  'bk.nameLater': 'الاسم لم يُكتب بعد', 'bk.namesLaterNote': 'بعض الأسماء فارغة. يمكنك إضافتها لاحقًا في الحجز.',
  'bk.addNames': 'إضافة الأسماء الناقصة', 'bk.editNames': 'الأسماء', 'bk.saveNames': 'حفظ الأسماء',
  'cb.photoHint': 'لكل مسافر: صورة ٤×٦ بخلفية بيضاء وصفحة صورة الجواز (صورة أو PDF). يمكنك أيضًا إضافتها لاحقًا من حجوزاتي.',
  'cb.photosLater': 'يمكنك رفع الصور الناقصة لاحقًا من حجوزاتي'
});


// Passport / photo brought to the office
Object.assign(STRINGS.en, {
  'bk.brought.passport': 'Passport', 'bk.brought.photo': 'Photo', 'bk.brought.yes': 'brought', 'bk.uploaded': 'uploaded', 'bk.brought.no': 'not brought yet',
  'bk.editNames': 'Names, passport & photo'
});
Object.assign(STRINGS.ar, {
  'bk.brought.passport': 'الجواز', 'bk.brought.photo': 'الصورة', 'bk.brought.yes': 'تم الاستلام', 'bk.uploaded': 'تم الرفع', 'bk.brought.no': 'لم يُستلم بعد',
  'bk.editNames': 'الأسماء والجواز والصورة'
});


// Client bookings waiting for approval; no prices in the client's booking window
Object.assign(STRINGS.en, {
  'aw.title': 'Client bookings waiting for approval',
  'aw.hint': 'Clients booked these trips from their account. Each needs two approvals: Customer Service first, then the Archive. Seats and nights are held until then.',
  'aw.approve': 'Approve', 'aw.approveFinal': 'Final approval', 'aw.stage1': 'Waiting for Customer Service', 'aw.stage2': 'Waiting for the final approval', 'aw.csOk': 'Approved by {u}', 'aw.notYou': 'You gave the first approval: the final approval comes from another person in the Archive.', 'aw.sentOn': 'Approved: sent to the Archive for the final approval', 'reservation.pending2': 'Approved by Customer Service: waiting for the final approval',
  'al.finalApprovals': '{n} booking waiting for the final approval|{n} bookings waiting for the final approval', 'sx.wait.finalApprovals': 'Bookings waiting for the final approval',
  'aw.decline': 'Decline', 'aw.declineAsk': 'Why is this booking declined? The client will see this reason. (optional: the seats and nights go back)',
  'cb.waitApproval': 'Your booking was sent. Customer Service will review it and confirm it soon.',
  'reservation.pending': 'Waiting for approval'
});
Object.assign(STRINGS.ar, {
  'aw.title': 'حجوزات العملاء بانتظار الموافقة',
  'aw.hint': 'العملاء حجزوا هذه الرحلات من حساباتهم. كل حجز يحتاج موافقتين: خدمة العملاء أولًا، ثم الأرشيف. المقاعد والليالي محجوزة حتى ذلك.',
  'aw.approve': 'موافقة', 'aw.approveFinal': 'الموافقة النهائية', 'aw.stage1': 'بانتظار خدمة العملاء', 'aw.stage2': 'بانتظار الموافقة النهائية', 'aw.csOk': 'وافق عليه {u}', 'aw.notYou': 'أنت أعطيت الموافقة الأولى: الموافقة النهائية من شخص آخر في الأرشيف.', 'aw.sentOn': 'تمت الموافقة: أُرسل إلى الأرشيف للموافقة النهائية', 'reservation.pending2': 'وافقت خدمة العملاء: بانتظار الموافقة النهائية',
  'al.finalApprovals': 'حجز واحد بانتظار الموافقة النهائية|حجزان بانتظار الموافقة النهائية|{n} حجوزات بانتظار الموافقة النهائية|{n} حجزًا بانتظار الموافقة النهائية|{n} حجز بانتظار الموافقة النهائية', 'sx.wait.finalApprovals': 'حجوزات بانتظار الموافقة النهائية',
  'aw.decline': 'رفض', 'aw.declineAsk': 'سبب رفض هذا الحجز؟ سيظهر هذا السبب للعميل. (اختياري: تعود المقاعد والليالي)',
  'cb.waitApproval': 'تم إرسال حجزك. ستراجعه خدمة العملاء وتؤكده قريبًا.',
  'reservation.pending': 'بانتظار الموافقة'
});


// Client logins made from the contract; first login
Object.assign(STRINGS.en, {
  'lg.create': 'Create login', 'lg.createHint': 'Username = the contract number, with a random temporary password shown here once. The client chooses their own at the first login.',
  'lg.reset': 'New password', 'lg.resetConfirm': 'Give this client a new random temporary password? The client will choose their own again at the next login.',
  'lg.ready': 'Login ready. Give it to the client:', 'lg.tempPassword': 'Temporary password',
  'lg.onceNote': 'This password is shown only now. If it is lost, use "New password".',
  'lg.copy': 'Copy', 'lg.copied': 'Copied', 'lg.print': 'Print', 'lg.linkedTo': 'This client already has a login ({u}); this contract was added to it',
  'fl.title': 'Choose your own username and password', 'fl.hint': 'You entered with a temporary login. Choose your own username and password to continue. Your contracts stay in your account.',
  'fl.username': 'New username', 'fl.usernameShort': 'Username', 'fl.usernameHint': '3 to 30 English letters or numbers, no spaces',
  'fl.password': 'New password', 'fl.password2': 'Repeat the new password', 'fl.save': 'Save and continue',
  'fl.mismatch': 'The two passwords are not the same', 'fl.done': 'Saved. From now on log in with: {u}'
});
Object.assign(STRINGS.ar, {
  'lg.create': 'إنشاء حساب دخول', 'lg.createHint': 'اسم المستخدم = رقم العقد، مع كلمة مرور مؤقتة عشوائية تظهر هنا مرة واحدة. العميل يختار بياناته عند أول دخول.',
  'lg.reset': 'كلمة مرور جديدة', 'lg.resetConfirm': 'إعطاء هذا العميل كلمة مرور مؤقتة عشوائية جديدة؟ سيختار العميل بياناته مرة أخرى عند الدخول.',
  'lg.ready': 'الحساب جاهز. أعطه للعميل:', 'lg.tempPassword': 'كلمة المرور المؤقتة',
  'lg.onceNote': 'تظهر كلمة المرور الآن فقط. إذا ضاعت استخدم "كلمة مرور جديدة".',
  'lg.copy': 'نسخ', 'lg.copied': 'تم النسخ', 'lg.print': 'طباعة', 'lg.linkedTo': 'هذا العميل لديه حساب بالفعل ({u})؛ تمت إضافة هذا العقد إليه',
  'fl.title': 'اختر اسم المستخدم وكلمة المرور الخاصة بك', 'fl.hint': 'دخلت ببيانات مؤقتة. اختر اسم مستخدم وكلمة مرور خاصة بك للمتابعة. عقودك تبقى في حسابك.',
  'fl.username': 'اسم مستخدم جديد', 'fl.usernameShort': 'اسم المستخدم', 'fl.usernameHint': 'من ٣ إلى ٣٠ حرفًا إنجليزيًا أو رقمًا، بدون مسافات',
  'fl.password': 'كلمة مرور جديدة', 'fl.password2': 'أعد كتابة كلمة المرور الجديدة', 'fl.save': 'حفظ ومتابعة',
  'fl.mismatch': 'كلمتا المرور غير متطابقتين', 'fl.done': 'تم الحفظ. من الآن ادخل باسم المستخدم: {u}'
});


// Admin: logins for all clients + Excel
Object.assign(STRINGS.en, {
  'bl.btn': 'Client logins', 'bl.title': 'Logins for all clients',
  'bl.hint': 'Creates a website login for every client who doesn\u2019t have one, and downloads an Excel list to send them',
  'bl.p1': 'Username = the contract number. A client with several contracts (same national ID) gets one login for all of them.',
  'bl.p2': 'Each new login gets a random temporary password, listed in the Excel file. At the first login the client must choose their own username and password.',
  'bl.p3': 'Gift guests are skipped. Clients who already have a login keep it (listed in the file without a password).',
  'bl.reset': 'Also give new temporary passwords to logins that were never used (e.g. if the old list was lost)',
  'bl.warn': 'The Excel file holds every client\u2019s temporary password. Keep it safe, and delete it after sending. It can be downloaded for one hour only.',
  'bl.start': 'Create logins and download Excel', 'bl.confirm': 'Create logins for all clients now?',
  'bl.working': 'Creating logins…', 'bl.done': 'Done: {a} clients in the list, {n} new logins, {r} new passwords',
  'bl.download': 'Download the Excel again', 'bl.keep': 'If the download did not start, click the button. The file is kept for one hour.',
  'bl.old': '{n} client logins were never used and still have the old starting password (@ + the contract number). Anyone who knows the contract number could log in to them.',
  'bl.oldBtn': 'Give them new passwords', 'bl.oldTitle': 'New passwords for old starting logins',
  'bl.oldHint': 'Gives a new random temporary password to every login that was never used and still has the old password, and downloads an Excel list to send to those clients. Logins already in use are not touched.',
  'bl.oldConfirm': 'Give these logins new passwords now? The old passwords stop working at once.', 'bl.oldStart': 'Make new passwords and download Excel'
});
Object.assign(STRINGS.ar, {
  'bl.btn': 'حسابات العملاء', 'bl.title': 'حسابات دخول لكل العملاء',
  'bl.hint': 'ينشئ حساب دخول على الموقع لكل عميل ليس لديه حساب، ويحمّل ملف Excel بالبيانات لإرسالها لهم',
  'bl.p1': 'اسم المستخدم = رقم العقد. العميل الذي لديه أكثر من عقد (نفس الرقم القومي) يحصل على حساب واحد لكل عقوده.',
  'bl.p2': 'كل حساب جديد يحصل على كلمة مرور مؤقتة عشوائية مكتوبة في ملف الإكسل. عند أول دخول يجب على العميل اختيار اسم مستخدم وكلمة مرور خاصة به.',
  'bl.p3': 'ضيوف الهدايا لا يُنشأ لهم حساب. العملاء الذين لديهم حساب يحتفظون به (يظهرون في الملف بدون كلمة مرور).',
  'bl.reset': 'أيضًا أعطِ كلمات مرور مؤقتة جديدة للحسابات التي لم تُستخدم بعد (مثلًا إذا ضاع الملف القديم)',
  'bl.warn': 'ملف Excel يحتوي على كلمات المرور المؤقتة لكل العملاء. احفظه بأمان واحذفه بعد الإرسال. يمكن تحميله لمدة ساعة فقط.',
  'bl.start': 'إنشاء الحسابات وتحميل Excel', 'bl.confirm': 'إنشاء حسابات دخول لكل العملاء الآن؟',
  'bl.working': 'جارٍ إنشاء الحسابات…', 'bl.done': 'تم: {a} عميل في الملف، {n} حساب جديد، {r} كلمة مرور جديدة',
  'bl.download': 'تحميل ملف Excel مرة أخرى', 'bl.keep': 'إذا لم يبدأ التحميل اضغط الزر. الملف متاح لمدة ساعة.',
  'bl.old': '{n} من حسابات العملاء لم تُستخدم بعد وما زالت بكلمة المرور القديمة (@ + رقم العقد). أي شخص يعرف رقم العقد يمكنه الدخول إليها.',
  'bl.oldBtn': 'إعطاؤها كلمات مرور جديدة', 'bl.oldTitle': 'كلمات مرور جديدة لحسابات الدخول القديمة',
  'bl.oldHint': 'يعطي كلمة مرور مؤقتة عشوائية جديدة لكل حساب لم يُستخدم وما زال بكلمة المرور القديمة، ويحمّل ملف Excel لإرساله لهؤلاء العملاء. الحسابات المستخدمة لا تتغير.',
  'bl.oldConfirm': 'إعطاء هذه الحسابات كلمات مرور جديدة الآن؟ تتوقف كلمات المرور القديمة فورًا.', 'bl.oldStart': 'إنشاء كلمات المرور وتحميل Excel'
});


// App mode (home screen): bottom tabs, install banner
Object.assign(STRINGS.en, {
  'an.nav': 'App sections',
  'an.home': 'Home', 'an.trips': 'Trips', 'an.contact': 'Contact', 'an.account': 'My account', 'an.dashboard': 'Dashboard',
  'ib.title': 'Install the Four Ferrets app', 'ib.hint': 'Open it from your home screen like any app', 'ib.btn': 'Install',
  'ib.ios': 'Tap the Share button, then "Add to Home Screen"'
});
Object.assign(STRINGS.ar, {
  'an.nav': 'أقسام التطبيق',
  'an.home': 'الرئيسية', 'an.trips': 'الرحلات', 'an.contact': 'تواصل', 'an.account': 'حسابي', 'an.dashboard': 'لوحة التحكم',
  'ib.title': 'ثبّت تطبيق Four Ferrets', 'ib.hint': 'افتحه من الشاشة الرئيسية مثل أي تطبيق', 'ib.btn': 'تثبيت',
  'ib.ios': 'اضغط زر المشاركة ثم "إضافة إلى الشاشة الرئيسية"'
});


// More access options (jobs that were Admin-only)
Object.assign(STRINGS.en, {
  'st.group.manage': 'Managing (usually the Admin)',
  'da.x.approve': 'Approve or decline bookings clients make themselves', 'da.sum.x.approve': 'Approves client bookings',
  'da.x.logins': 'Create client logins and give new passwords', 'da.sum.x.logins': 'Client logins',
  'da.x.block': 'Block / unblock and archive contracts', 'da.sum.x.block': 'Blocks & archives',
  'da.x.approveDiscount': 'Approve or reject discount requests', 'da.sum.x.approveDiscount': 'Approves discounts',
  'da.x.deletePayments': 'Remove recorded payments and undo extensions', 'da.sum.x.deletePayments': 'Removes payments', 'da.x.editSheets': 'Edit collection sheets (remove a payment; it leaves the contract too)', 'da.sum.x.editSheets': 'Edits collection sheets',
  'da.x.prices': 'Change extras prices and the shared-room size', 'da.sum.x.prices': 'Extras prices',
  'da.x.offers': 'Manage the offers on the website', 'da.sum.x.offers': 'Offers',
  'da.x.hajjSeasons': 'Create and edit Hajj seasons, record the draw', 'da.sum.x.hajjSeasons': 'Hajj seasons',
  'da.x.backups': 'Make and download database backups', 'da.sum.x.backups': 'Backups',
  'st.adminOnly': 'Always Admin only: employees and their access, and the Excel list of all client logins'
});
Object.assign(STRINGS.ar, {
  'st.group.manage': 'الإدارة (عادةً للمدير)',
  'da.x.approve': 'الموافقة على حجوزات العملاء من حساباتهم أو رفضها', 'da.sum.x.approve': 'يوافق على حجوزات العملاء',
  'da.x.logins': 'إنشاء حسابات دخول للعملاء وإعطاء كلمات مرور جديدة', 'da.sum.x.logins': 'حسابات العملاء',
  'da.x.block': 'حظر / فك حظر وأرشفة العقود', 'da.sum.x.block': 'الحظر والأرشفة',
  'da.x.approveDiscount': 'الموافقة على طلبات الخصم أو رفضها', 'da.sum.x.approveDiscount': 'يوافق على الخصومات',
  'da.x.deletePayments': 'حذف المدفوعات المسجلة وإلغاء التمديد', 'da.sum.x.deletePayments': 'يحذف المدفوعات', 'da.x.editSheets': 'تعديل كشوف التحصيل (حذف دفعة، وتُحذف من العقد أيضًا)', 'da.sum.x.editSheets': 'يعدّل كشوف التحصيل',
  'da.x.prices': 'تغيير أسعار الإضافات وحجم الغرف المشتركة', 'da.sum.x.prices': 'أسعار الإضافات',
  'da.x.offers': 'إدارة العروض على الموقع', 'da.sum.x.offers': 'العروض',
  'da.x.hajjSeasons': 'إنشاء وتعديل مواسم الحج وتسجيل القرعة', 'da.sum.x.hajjSeasons': 'مواسم الحج',
  'da.x.backups': 'عمل وتحميل نسخ احتياطية من قاعدة البيانات', 'da.sum.x.backups': 'النسخ الاحتياطية',
  'st.adminOnly': 'للمدير فقط دائمًا: الموظفون وصلاحياتهم، وملف Excel بحسابات كل العملاء'
});


// One-person contracts go into shared rooms
Object.assign(STRINGS.en, {
  'sr.title': 'Shared room', 'sr.hint': 'One-person contract: they go into a shared room on this trip (a free bed, or a new room)',
  'sr.fromId': 'Chosen from the national ID; change it if needed', 'sr.needGender': 'Choose Men or Women for the shared room', 'sr.who': 'Room for'
});
Object.assign(STRINGS.ar, {
  'sr.title': 'غرفة مشتركة', 'sr.hint': 'عقد لفرد واحد: يُسكَّن في غرفة مشتركة في هذه الرحلة (سرير فارغ، أو غرفة جديدة)',
  'sr.fromId': 'تم الاختيار من الرقم القومي؛ غيّره إذا لزم', 'sr.needGender': 'اختر رجال أو سيدات للغرفة المشتركة', 'sr.who': 'غرفة'
});


// Extras prices per trip
Object.assign(STRINGS.en, {
  'ep.pricesFor': 'Prices for:', 'ep.allTrips': 'All trips (general prices)', 'ep.extra': 'Extra',
  'ep.allHint': 'These prices are used on every trip that has no price of its own',
  'ep.tripHint': 'Type the price for this trip. Leave a box empty to use the general price (shown in grey). Bookings already made keep their prices.',
  'ep.leaveUnsaved': 'You have prices that are not saved. Leave without saving?'
});
Object.assign(STRINGS.ar, {
  'ep.pricesFor': 'الأسعار لـ:', 'ep.allTrips': 'كل الرحلات (الأسعار العامة)', 'ep.extra': 'الإضافة',
  'ep.allHint': 'تُستخدم هذه الأسعار في كل رحلة ليس لها سعر خاص',
  'ep.tripHint': 'اكتب سعر هذه الرحلة. اترك الخانة فارغة لاستخدام السعر العام (الظاهر باللون الرمادي). الحجوزات السابقة تحتفظ بأسعارها.',
  'ep.leaveUnsaved': 'لديك أسعار لم تُحفظ. هل تريد الخروج بدون حفظ؟'
});


// The website's own message boxes and form checks
Object.assign(STRINGS.en, {
  'dlg.ok': 'OK', 'dlg.cancel': 'Cancel',
  'v.required': 'Please fill in this field', 'v.tick': 'Please tick this box', 'v.file': 'Please choose a file', 'v.choose': 'Please choose one',
  'v.email': 'Enter a correct email address', 'v.format': 'This is not written correctly', 'v.tooShort': 'Too short: at least {n} characters',
  'v.min': 'The smallest allowed is {n}', 'v.max': 'The largest allowed is {n}', 'v.number': 'Enter a correct number'
});
Object.assign(STRINGS.ar, {
  'dlg.ok': 'موافق', 'dlg.cancel': 'إلغاء',
  'v.required': 'من فضلك املأ هذه الخانة', 'v.tick': 'من فضلك علّم على هذا المربع', 'v.file': 'من فضلك اختر ملفًا', 'v.choose': 'من فضلك اختر واحدًا',
  'v.email': 'اكتب بريدًا إلكترونيًا صحيحًا', 'v.format': 'هذا غير مكتوب بشكل صحيح', 'v.tooShort': 'قصير جدًا: {n} أحرف على الأقل',
  'v.min': 'أقل قيمة مسموحة {n}', 'v.max': 'أكبر قيمة مسموحة {n}', 'v.number': 'اكتب رقمًا صحيحًا'
});


// Gifts per contract
Object.assign(STRINGS.en, {
  'ct.f.gifts': 'Gifts with the contract', 'ct.f.giftsHint': 'How many gift guests this contract can bring (0 = none)',
  'gift.ofSearch': 'Comes with contract: type the number, name or phone (optional)',
  'gift.usedOf': '{u} of {n} gift used|{u} of {n} gifts used', 'gift.afterThis': 'this will be gift {u} of {n}',
  'gift.allUsed': 'all gifts used', 'gift.none': 'no gifts in this contract', 'gift.noMatch': 'No contract found'
});
Object.assign(STRINGS.ar, {
  'ct.f.gifts': 'عدد الهدايا مع العقد', 'ct.f.giftsHint': 'عدد ضيوف الهدية المسموح بهم مع هذا العقد (٠ = لا يوجد)',
  'gift.ofSearch': 'تابع للعقد: اكتب الرقم أو الاسم أو الهاتف (اختياري)',
  'gift.usedOf': 'استُخدمت {u} من هدية واحدة|استُخدمت {u} من هديتين|استُخدمت {u} من {n} هدايا|استُخدمت {u} من {n} هدية|استُخدمت {u} من {n} هدية', 'gift.afterThis': 'ستكون هذه الهدية {u} من {n}',
  'gift.allUsed': 'استُخدمت كل الهدايا', 'gift.none': 'لا توجد هدايا في هذا العقد', 'gift.noMatch': 'لا يوجد عقد مطابق'
});


Object.assign(STRINGS.en, { 'gift.change': 'Change the number of gifts', 'gift.changeAsk': 'How many gift guests can this contract bring?', 'gift.changeBad': 'Enter a whole number from 0 to 20' });
Object.assign(STRINGS.ar, { 'gift.change': 'تغيير عدد الهدايا', 'gift.changeAsk': 'كم عدد ضيوف الهدية المسموح بهم مع هذا العقد؟', 'gift.changeBad': 'اكتب رقمًا صحيحًا من ٠ إلى ٢٠' });


// New contract: automatic Ref
Object.assign(STRINGS.en, { 'ct.f.refHint': 'Filled automatically: the largest Ref + 1' });
Object.assign(STRINGS.ar, { 'ct.f.refHint': 'يُملأ تلقائيًا: أكبر رقم Ref + ١' });


// Client bookings: no fees shown
Object.assign(STRINGS.en, { 'cr.feesByCs': 'Customer Service will tell you the fees for the extras' });
Object.assign(STRINGS.ar, { 'cr.feesByCs': 'ستبلغك خدمة العملاء برسوم الإضافات' });
Object.assign(STRINGS.en, {
  'cr.declineReason': 'Reason:',
  'cr.declineNoReason': 'Contact Customer Service to know the reason',
  'admin.cancelReasonAsk': 'Why is this booking cancelled? The client will see this reason. (optional)'
});
Object.assign(STRINGS.ar, {
  'cr.declineReason': 'السبب:',
  'cr.declineNoReason': 'تواصل مع خدمة العملاء لمعرفة السبب',
  'admin.cancelReasonAsk': 'سبب إلغاء هذا الحجز؟ سيظهر هذا السبب للعميل. (اختياري)'
});


// Dropdown lists (Admin)
Object.assign(STRINGS.en, {
 "dd.title": "Dropdown lists",
 "dd.hint": "Choose a list, then add, rename, hide or reorder its options. Forms use the new options right away.",
 "dd.list": "List",
 "dd.option": "Option",
 "dd.number": "Number",
 "dd.default": "Original name",
 "dd.nameEn": "Name in English",
 "dd.nameAr": "Name in Arabic",
 "dd.show": "Show",
 "dd.add": "Add option",
 "dd.save": "Save list",
 "dd.reset": "Back to original",
 "dd.resetAsk": "Put this list back to its original options?",
 "dd.saved": "Saved.",
 "dd.unsaved": "Not saved yet",
 "dd.leave": "You have changes that are not saved. Leave without saving?",
 "dd.new": "New",
 "dd.up": "Move up",
 "dd.down": "Move down",
 "dd.l.payMethod": "Payment methods",
 "dd.l.clientType": "Client type",
 "dd.l.purchaseType": "Kind of purchase",
 "dd.l.installmentEvery": "Installment every (months)",
 "dd.l.hotelsLevel": "Hotels level (stars)",
 "dd.l.nationality": "Nationality",
 "dd.l.idType": "ID type (contracts)",
 "dd.l.delivery": "Contract delivery",
 "dd.l.office": "Offices",
 "dd.l.age": "Age groups",
 "dd.l.roomGender": "Shared rooms: men / women",
 "dd.l.hajjIdType": "Hajj: ID type",
 "dd.l.hajjGender": "Hajj: gender",
 "dd.l.hajjRelation": "Hajj: relation",
 "dd.w.payMethod": "Used when recording any payment (contracts, extras, Hajj), in reports and on receipts.",
 "dd.w.clientType": "New contract form.",
 "dd.w.purchaseType": "New contract form and the contracts filter.",
 "dd.w.installmentEvery": "New contract form (installments).",
 "dd.w.hotelsLevel": "New contract form.",
 "dd.w.nationality": "Suggestions while typing in the New contract form.",
 "dd.w.idType": "Suggestions while typing in the New contract form.",
 "dd.w.delivery": "Suggestions while typing in the New contract form.",
 "dd.w.office": "Suggestions while typing in the New contract form (offices already on contracts are suggested too).",
 "dd.w.age": "Travellers on bookings.",
 "dd.w.roomGender": "Booking a shared room.",
 "dd.w.hajjIdType": "Hajj application form.",
 "dd.w.hajjGender": "Hajj application form.",
 "dd.w.hajjRelation": "Hajj application form.",
 "dd.k.text": "You can add, change, remove, hide and reorder the options.",
 "dd.k.number": "Whole numbers. You can add, change, remove, hide and reorder them; the names are optional.",
 "dd.k.coded": "You can rename, hide, reorder and add new options. Options are hidden instead of deleted, because saved records use them.",
 "dd.k.fixed": "The system works with exactly these options, so you can rename, hide and reorder them, but not add or delete."
});
Object.assign(STRINGS.ar, {
 "dd.title": "القوائم المنسدلة",
 "dd.hint": "اختر قائمة، ثم أضف أو أعد تسمية أو أخفِ أو رتّب اختياراتها. النماذج تستخدم الاختيارات الجديدة فورًا.",
 "dd.list": "القائمة",
 "dd.option": "الاختيار",
 "dd.number": "الرقم",
 "dd.default": "الاسم الأصلي",
 "dd.nameEn": "الاسم بالإنجليزية",
 "dd.nameAr": "الاسم بالعربية",
 "dd.show": "إظهار",
 "dd.add": "إضافة اختيار",
 "dd.save": "حفظ القائمة",
 "dd.reset": "استرجاع الأصل",
 "dd.resetAsk": "إرجاع هذه القائمة إلى اختياراتها الأصلية؟",
 "dd.saved": "تم الحفظ.",
 "dd.unsaved": "لم يُحفظ بعد",
 "dd.leave": "لديك تغييرات لم تُحفظ. هل تريد المغادرة بدون حفظ؟",
 "dd.new": "جديد",
 "dd.up": "لأعلى",
 "dd.down": "لأسفل",
 "dd.l.payMethod": "طرق الدفع",
 "dd.l.clientType": "نوع العميل",
 "dd.l.purchaseType": "نوع الشراء",
 "dd.l.installmentEvery": "القسط كل (شهور)",
 "dd.l.hotelsLevel": "مستوى الفنادق (نجوم)",
 "dd.l.nationality": "الجنسية",
 "dd.l.idType": "نوع الهوية (العقود)",
 "dd.l.delivery": "تسليم العقد",
 "dd.l.office": "المكاتب",
 "dd.l.age": "الفئات العمرية",
 "dd.l.roomGender": "الغرف المشتركة: رجال / سيدات",
 "dd.l.hajjIdType": "الحج: نوع الهوية",
 "dd.l.hajjGender": "الحج: النوع",
 "dd.l.hajjRelation": "الحج: صلة القرابة",
 "dd.w.payMethod": "تُستخدم عند تسجيل أي دفعة (العقود والإضافات والحج) وفي التقارير والإيصالات.",
 "dd.w.clientType": "نموذج العقد الجديد.",
 "dd.w.purchaseType": "نموذج العقد الجديد وفلتر العقود.",
 "dd.w.installmentEvery": "نموذج العقد الجديد (الأقساط).",
 "dd.w.hotelsLevel": "نموذج العقد الجديد.",
 "dd.w.nationality": "اقتراحات أثناء الكتابة في نموذج العقد الجديد.",
 "dd.w.idType": "اقتراحات أثناء الكتابة في نموذج العقد الجديد.",
 "dd.w.delivery": "اقتراحات أثناء الكتابة في نموذج العقد الجديد.",
 "dd.w.office": "اقتراحات أثناء الكتابة في نموذج العقد الجديد (المكاتب الموجودة في العقود تُقترح أيضًا).",
 "dd.w.age": "المسافرون في الحجوزات.",
 "dd.w.roomGender": "حجز غرفة مشتركة.",
 "dd.w.hajjIdType": "نموذج طلب الحج.",
 "dd.w.hajjGender": "نموذج طلب الحج.",
 "dd.w.hajjRelation": "نموذج طلب الحج.",
 "dd.k.text": "يمكنك إضافة الاختيارات وتغييرها وحذفها وإخفاؤها وترتيبها.",
 "dd.k.number": "أرقام صحيحة. يمكنك إضافتها وتغييرها وحذفها وإخفاؤها وترتيبها، والأسماء اختيارية.",
 "dd.k.coded": "يمكنك إعادة التسمية والإخفاء والترتيب وإضافة اختيارات جديدة. الاختيارات تُخفى ولا تُحذف لأن السجلات المحفوظة تستخدمها.",
 "dd.k.fixed": "النظام يعمل بهذه الاختيارات تحديدًا، لذلك يمكنك إعادة تسميتها وإخفاؤها وترتيبها، لكن لا يمكن الإضافة أو الحذف."
});

function t(key){
  // Options the Admin renamed in "Dropdown lists" (window.DD_T, set by app.js).
  const o = typeof window !== 'undefined' && window.DD_T && window.DD_T[key];
  if(o && o[LANG]) return o[LANG];
  return (STRINGS[LANG] && STRINGS[LANG][key]) || STRINGS.en[key] || key;
}
function loc(field){ if(field && typeof field === 'object') return field[LANG] || field.en; return field; }

Object.assign(STRINGS.en, {
  'da.x.bookingAlerts': 'Get a notification when a client asks for a seat on a trip (and see the waiting requests)', 'da.sum.x.bookingAlerts': 'Booking request alerts',
  'aw.viewOnly': 'Only employees with the "Approve or decline" access can answer these requests',
  'nb.title': 'New booking request', 'nb.titleMany': '{n} new booking requests', 'nb.seats': '{n} seat|{n} seats',
  'nb.open': 'Open requests', 'nb.close': 'Close', 'nb.desktop': 'Notify me even when the site is in the background'
});
Object.assign(STRINGS.ar, {
  'da.x.bookingAlerts': 'استلام إشعار عندما يطلب عميل مقعدًا في رحلة (ورؤية الطلبات المنتظرة)', 'da.sum.x.bookingAlerts': 'إشعارات طلبات الحجز',
  'aw.viewOnly': 'الرد على هذه الطلبات للموظفين الذين لديهم صلاحية "الموافقة أو الرفض" فقط',
  'nb.title': 'طلب حجز جديد', 'nb.titleMany': '{n} طلبات حجز جديدة', 'nb.seats': 'مقعد واحد|مقعدان|{n} مقاعد|{n} مقعدًا|{n} مقعد',
  'nb.open': 'فتح الطلبات', 'nb.close': 'إغلاق', 'nb.desktop': 'أبلغني حتى لو كان الموقع في الخلفية'
});

Object.assign(STRINGS.en, {
  'push.title': 'Phone notifications',
  'push.st.on': 'On for this device: you get a notification like any app when a client asks for a seat',
  'push.st.off': 'Get a notification on this phone or computer, like any app, when a client asks for a seat',
  'push.st.needHttps': 'Phones allow notifications only on a secure site (https). This will work once the site is online at fourferrets.net.',
  'push.st.iosInstall': 'On iPhone: tap Share → "Add to Home Screen", open Four Ferrets from the Home Screen, then turn notifications on here',
  'push.st.unsupported': 'This browser cannot show notifications. Use Chrome on Android or Safari on iPhone (from the Home Screen).',
  'push.st.blocked': 'Notifications are blocked for this site. Allow them in the browser / phone settings, then try again.',
  'push.on': 'Turn on for this device', 'push.off': 'Turn off', 'push.test': 'Send a test',
  'push.done': 'Done. You will get a notification for each new request.', 'push.testSent': 'Test sent. Check your notifications.',
  'push.fail': 'Could not turn on notifications on this device',
  'nb.desktop': 'Get these as phone / computer notifications'
});
Object.assign(STRINGS.ar, {
  'push.title': 'إشعارات الموبايل',
  'push.st.on': 'مفعّلة على هذا الجهاز: يصلك إشعار مثل أي تطبيق عندما يطلب عميل مقعدًا',
  'push.st.off': 'استلم إشعارًا على هذا الموبايل أو الكمبيوتر، مثل أي تطبيق، عندما يطلب عميل مقعدًا',
  'push.st.needHttps': 'الموبايل يسمح بالإشعارات على موقع آمن (https) فقط. ستعمل عندما يصبح الموقع على fourferrets.net.',
  'push.st.iosInstall': 'على الآيفون: اضغط مشاركة ← "إضافة إلى الشاشة الرئيسية"، افتح Four Ferrets من الشاشة الرئيسية، ثم فعّل الإشعارات من هنا',
  'push.st.unsupported': 'هذا المتصفح لا يدعم الإشعارات. استخدم Chrome على أندرويد أو Safari على الآيفون (من الشاشة الرئيسية).',
  'push.st.blocked': 'الإشعارات محظورة لهذا الموقع. اسمح بها من إعدادات المتصفح أو الموبايل ثم حاول مرة أخرى.',
  'push.on': 'تفعيل على هذا الجهاز', 'push.off': 'إيقاف', 'push.test': 'إرسال تجربة',
  'push.done': 'تم. سيصلك إشعار مع كل طلب جديد.', 'push.testSent': 'تم إرسال التجربة. راجع الإشعارات.',
  'push.fail': 'تعذر تفعيل الإشعارات على هذا الجهاز',
  'nb.desktop': 'استلمها كإشعارات على الموبايل / الكمبيوتر'
});

Object.assign(STRINGS.en, {
  'push.c.title': 'Booking notifications',
  'push.c.st.on': 'On for this phone: you get a notification when your booking request is approved or declined',
  'push.c.st.off': 'Get a notification on this phone when your booking request is approved or declined',
  'push.c.done': 'Done. We will notify you about your booking requests.'
});
Object.assign(STRINGS.ar, {
  'push.c.title': 'إشعارات الحجز',
  'push.c.st.on': 'مفعّلة على هذا الموبايل: يصلك إشعار عند الموافقة على طلب الحجز أو رفضه',
  'push.c.st.off': 'استلم إشعارًا على هذا الموبايل عند الموافقة على طلب الحجز أو رفضه',
  'push.c.done': 'تم. سنرسل لك إشعارًا بخصوص طلبات الحجز.'
});

Object.assign(STRINGS.en, {
  'push.c.title': 'Notifications',
  'push.c.st.on': 'On for this phone: you get a notification for everything new: bookings, payments, messages, Hajj, new trips and offers',
  'push.c.st.off': 'Get a notification on this phone for everything new: bookings, payments, messages from us, Hajj, new trips and offers',
  'push.c.done': 'Done. We will notify you about everything new.'
});
Object.assign(STRINGS.ar, {
  'push.c.title': 'الإشعارات',
  'push.c.st.on': 'مفعّلة على هذا الموبايل: يصلك إشعار بكل جديد: الحجوزات، الدفعات، الرسائل، الحج، الرحلات والعروض الجديدة',
  'push.c.st.off': 'استلم إشعارًا على هذا الموبايل بكل جديد: الحجوزات، الدفعات، رسائلنا، الحج، الرحلات والعروض الجديدة',
  'push.c.done': 'تم. سنرسل لك إشعارًا بكل جديد.'
});

Object.assign(STRINGS.en, {
  'rm.title': 'Rooms',
  'rm.hint': 'Every room on the trip: private rooms from contract bookings, and shared rooms for clients whose contract covers one person ({n} to a room)',
  'rm.totalRooms': 'rooms registered', 'rm.privateShort': 'private', 'rm.sharedShort': 'shared',
  'rm.privateTitle': 'Private rooms', 'rm.privateHint': '(booked on a contract, the room is theirs alone)',
  'rm.sharedTitle': 'Shared rooms', 'rm.noPrivate': 'No private rooms booked on this trip yet',
  'rm.privateLabel': 'Private', 'rm.roomsN': '{n} room|{n} rooms', 'rm.travN': '{n} traveller|{n} travellers', 'rm.noPlan': 'Room sizes not chosen',
  'rm.planLine': '{n} × {b} beds',
  'rm.move': 'Move to another room / swap', 'rm.moveTitle': 'Move {name} to:', 'rm.moveTo': 'Room {n} · {f} free bed(s)',
  'rm.swapGroup': 'Swap with someone in a full room', 'rm.swapWith': 'Swap with {name} (room {n})', 'rm.noOther': 'No other room for {g} on this trip',
  'rm.doMove': 'Move', 'rp.c.rooms': 'Rooms registered', 'rp.c.privateRooms': 'Private rooms'
});
Object.assign(STRINGS.ar, {
  'rm.title': 'الغرف',
  'rm.hint': 'كل غرف الرحلة: الغرف الخاصة من حجوزات العقود، والغرف المشتركة للعملاء الذين يغطي عقدهم فردًا واحدًا ({n} في كل غرفة)',
  'rm.totalRooms': 'غرفة مسجلة', 'rm.privateShort': 'خاصة', 'rm.sharedShort': 'مشتركة',
  'rm.privateTitle': 'الغرف الخاصة', 'rm.privateHint': '(محجوزة على عقد، والغرفة لهم وحدهم)',
  'rm.sharedTitle': 'الغرف المشتركة', 'rm.noPrivate': 'لا توجد غرف خاصة محجوزة على هذه الرحلة بعد',
  'rm.privateLabel': 'خاصة', 'rm.roomsN': 'غرفة واحدة|غرفتان|{n} غرف|{n} غرفة|{n} غرفة', 'rm.travN': 'مسافر واحد|مسافران|{n} مسافرين|{n} مسافرًا|{n} مسافر', 'rm.noPlan': 'لم يتم اختيار أحجام الغرف',
  'rm.planLine': '{n} × {b} سرير',
  'rm.move': 'نقل لغرفة أخرى / تبديل', 'rm.moveTitle': 'نقل {name} إلى:', 'rm.moveTo': 'غرفة {n}، {f} سرير فارغ',
  'rm.swapGroup': 'تبديل مع شخص في غرفة ممتلئة', 'rm.swapWith': 'تبديل مع {name} (غرفة {n})', 'rm.noOther': 'لا توجد غرفة أخرى لـ{g} على هذه الرحلة',
  'rm.doMove': 'نقل', 'rp.c.rooms': 'الغرف المسجلة', 'rp.c.privateRooms': 'غرف خاصة'
});

Object.assign(STRINGS.en, {
  'preq.ask': 'Ask the Admin for more places', 'preq.title': 'Ask for more places', 'preq.hint': 'This trip is full or doesn\'t have enough seats. The Admin gets your request and can add seats or open a new room.',
  'preq.leftN': '{n} seat left|{n} seats left', 'preq.kind.seats': 'More seats', 'preq.kind.room': 'A new shared room', 'preq.gender': 'Room for',
  'preq.places': 'How many places', 'preq.contract': 'For contract no. (optional)', 'preq.note': 'Note to the Admin (optional)', 'preq.send': 'Send the request',
  'preq.sentTitle': 'Request sent', 'preq.sent': 'The Admin was notified. You will get a notification with the answer, and it shows under "My requests" in the Reservations tab.',
  'preq.mineTitle': 'My requests for more places', 'preq.st.open': 'Waiting', 'preq.st.done': 'Approved', 'preq.st.declined': 'Declined',
  'preq.whatSeats': '{n} more seat|{n} more seats', 'preq.whatRoom': 'New room for {g} · {n} bed(s)',
  'preq.adminTitle': 'Requests for more places', 'preq.adminHint': 'Employees ask when a trip is full. Approving adds the seats to the trip (and makes the new shared room).',
  'preq.by': 'Asked by {u}', 'preq.addSeats': 'Seats to add', 'preq.approve': 'Add the seats', 'preq.approveRoom': 'Add seats & open the room',
  'preq.declineAsk': 'Why is this request declined? The employee will see it. (optional)', 'preq.none': 'No requests waiting',
  'preq.tripFull': 'This trip is full: no seats left for a new room', 'al.placeRequests': 'Requests for more places: {n}'
});
Object.assign(STRINGS.ar, {
  'preq.ask': 'اطلب من الأدمن أماكن إضافية', 'preq.title': 'طلب أماكن إضافية', 'preq.hint': 'هذه الرحلة ممتلئة أو لا يوجد بها مقاعد كافية. سيصل طلبك للأدمن ويمكنه إضافة مقاعد أو فتح غرفة جديدة.',
  'preq.leftN': 'متبقٍ مقعد واحد|متبقٍ مقعدان|متبقٍ {n} مقاعد|متبقٍ {n} مقعدًا|متبقٍ {n} مقعد', 'preq.kind.seats': 'مقاعد إضافية', 'preq.kind.room': 'غرفة مشتركة جديدة', 'preq.gender': 'الغرفة لـ',
  'preq.places': 'عدد الأماكن', 'preq.contract': 'لعقد رقم (اختياري)', 'preq.note': 'ملاحظة للأدمن (اختياري)', 'preq.send': 'إرسال الطلب',
  'preq.sentTitle': 'تم إرسال الطلب', 'preq.sent': 'تم إبلاغ الأدمن. سيصلك إشعار بالرد، ويظهر في "طلباتي" في تبويب الحجوزات.',
  'preq.mineTitle': 'طلباتي للأماكن الإضافية', 'preq.st.open': 'قيد الانتظار', 'preq.st.done': 'تمت الموافقة', 'preq.st.declined': 'مرفوض',
  'preq.whatSeats': 'مقعد إضافي واحد|مقعدان إضافيان|{n} مقاعد إضافية|{n} مقعدًا إضافيًا|{n} مقعد إضافي', 'preq.whatRoom': 'غرفة جديدة لـ{g}، سرير واحد|غرفة جديدة لـ{g}، سريران|غرفة جديدة لـ{g}، {n} أسرّة|غرفة جديدة لـ{g}، {n} سريرًا|غرفة جديدة لـ{g}، {n} سرير',
  'preq.adminTitle': 'طلبات الأماكن الإضافية', 'preq.adminHint': 'يطلب الموظفون عندما تمتلئ الرحلة. الموافقة تضيف المقاعد للرحلة (وتفتح الغرفة المشتركة الجديدة).',
  'preq.by': 'طلب من {u}', 'preq.addSeats': 'مقاعد للإضافة', 'preq.approve': 'إضافة المقاعد', 'preq.approveRoom': 'إضافة المقاعد وفتح الغرفة',
  'preq.declineAsk': 'سبب رفض الطلب؟ سيظهر للموظف. (اختياري)', 'preq.none': 'لا توجد طلبات منتظرة',
  'preq.tripFull': 'هذه الرحلة ممتلئة: لا توجد مقاعد لغرفة جديدة', 'al.placeRequests': 'طلبات أماكن إضافية: {n}'
});

Object.assign(STRINGS.en, {
  'rp.r.usage': 'Contract usage', 'rp.d.usage': 'Every contract that used its nights: when, and on which trip. The old system kept only the last use of each contract (last trip no. and dates); trips booked on this website are all listed (* = waiting for approval).',
  'rp.f.usedFrom': 'Used from', 'rp.c.ref': 'Ref', 'rp.c.usedWhen': 'Last used', 'rp.c.lastTripNo': 'Last trip no. (old system)', 'rp.c.lastTripDate': 'Last trip date (old system)',
  'rp.c.lastUse': 'Last use (old system)', 'rp.c.websiteTrips': 'Trips booked on the website', 'rp.c.nightsUsed': 'Nights used (old system)', 'rp.c.websiteNights': 'Nights used (website)',
  'rp.c.usedContracts': 'Contracts used', 'rp.c.withDate': 'With a date', 'rp.c.noDate': 'No date recorded', 'rp.c.withWebsite': 'Booked on the website', 'rp.c.bookedAhead': 'Trip booked, not used yet'
});
Object.assign(STRINGS.ar, {
  'rp.r.usage': 'استخدام العقود', 'rp.d.usage': 'كل عقد استخدم لياليه: متى، وفي أي رحلة. النظام القديم احتفظ فقط بآخر استخدام لكل عقد (رقم آخر رحلة وتواريخها)؛ الرحلات المحجوزة على هذا الموقع تظهر كلها (* = في انتظار الموافقة).',
  'rp.f.usedFrom': 'استُخدم من', 'rp.c.ref': 'Ref', 'rp.c.usedWhen': 'آخر استخدام', 'rp.c.lastTripNo': 'رقم آخر رحلة (النظام القديم)', 'rp.c.lastTripDate': 'تاريخ آخر رحلة (النظام القديم)',
  'rp.c.lastUse': 'آخر استخدام (النظام القديم)', 'rp.c.websiteTrips': 'رحلات محجوزة على الموقع', 'rp.c.nightsUsed': 'ليالٍ مستخدمة (النظام القديم)', 'rp.c.websiteNights': 'ليالٍ مستخدمة (الموقع)',
  'rp.c.usedContracts': 'عقود مستخدمة', 'rp.c.withDate': 'لها تاريخ', 'rp.c.noDate': 'بدون تاريخ مسجل', 'rp.c.withWebsite': 'محجوزة على الموقع', 'rp.c.bookedAhead': 'رحلة محجوزة لم تُستخدم بعد'
});

Object.assign(STRINGS.en, { 'cd.oldTrips': 'Trips before the website (old system)', 'cd.oldTripsHint': 'The old system kept only the last trip of each contract', 'cd.websiteTrips': 'Trips booked on the website' });
Object.assign(STRINGS.ar, { 'cd.oldTrips': 'الرحلات قبل الموقع (النظام القديم)', 'cd.oldTripsHint': 'النظام القديم احتفظ فقط بآخر رحلة لكل عقد', 'cd.websiteTrips': 'الرحلات المحجوزة على الموقع' });

Object.assign(STRINGS.en, {
  'dd.l.hotelMakkah': 'Hotels in Makkah', 'dd.l.hotelMadinah': 'Hotels in Madinah',
  'dd.w.hotelMakkah': 'Suggested when choosing the Makkah hotels of a booking or a shared room (first in the list)',
  'dd.w.hotelMadinah': 'Suggested when choosing the Madinah hotels of a booking or a shared room (first in the list)',
  'hn.notSet': 'Hotels not chosen yet'
});
Object.assign(STRINGS.ar, {
  'dd.l.hotelMakkah': 'فنادق مكة', 'dd.l.hotelMadinah': 'فنادق المدينة',
  'dd.w.hotelMakkah': 'تظهر كاقتراحات عند اختيار فنادق مكة لحجز أو لغرفة مشتركة (في أول القائمة)',
  'dd.w.hotelMadinah': 'تظهر كاقتراحات عند اختيار فنادق المدينة لحجز أو لغرفة مشتركة (في أول القائمة)',
  'hn.notSet': 'لم يتم اختيار الفنادق بعد'
});

Object.assign(STRINGS.en, {
  'ht.title': 'Hotels', 'ht.hint': 'Add every hotel here once. When booking a trip, staff choose the Makkah and Madinah hotels from these lists.',
  'ht.add': 'Add', 'ht.addPh': 'Hotel name', 'ht.none': 'No hotels yet', 'ht.exists': 'This hotel is already in the list',
  'ht.removeAsk': 'Remove "{n}" from the list? Bookings that already have it keep it.',
  'hn.choose': 'Choose the hotel', 'hn.empty': 'No hotels in the list yet. Ask the Admin to add them.', 'hn.emptyAdmin': 'No hotels in the list yet. Add them in the Staff tab → Hotels.'
});
Object.assign(STRINGS.ar, {
  'ht.title': 'الفنادق', 'ht.hint': 'أضف كل الفنادق هنا مرة واحدة. عند حجز رحلة يختار الموظف فندق مكة وفندق المدينة من هذه القوائم.',
  'ht.add': 'إضافة', 'ht.addPh': 'اسم الفندق', 'ht.none': 'لا توجد فنادق بعد', 'ht.exists': 'هذا الفندق موجود بالفعل في القائمة',
  'ht.removeAsk': 'حذف "{n}" من القائمة؟ الحجوزات التي بها هذا الفندق تحتفظ به.',
  'hn.choose': 'اختر الفندق', 'hn.empty': 'لا توجد فنادق في القائمة بعد. اطلب من الأدمن إضافتها.', 'hn.emptyAdmin': 'لا توجد فنادق في القائمة بعد. أضفها من تبويب الموظفين ← الفنادق.'
});

Object.assign(STRINGS.en, {
  'cd.cancelAlert': 'This contract is cancelled. See the "Cancellation" tab.',
  'cx.notCancelled': 'This contract is active. Cancel it here if the client asks to end it: write the reason and the refund, and every coming trip booking on it is cancelled too.',
  'cx.start': 'Cancel this contract…', 'cx.title': 'Cancel the contract', 'cx.date': 'Cancellation date', 'cx.reason': 'Reason for cancelling',
  'cx.reasonPh': 'e.g. the client asked to cancel', 'cx.paid': 'Paid on the contract', 'cx.fees': 'Cancellation fees', 'cx.usedNightsCost': 'Cost of the nights used',
  'cx.refund': 'Amount refunded to the client', 'cx.refundHint': 'Worked out as: paid − fees − used nights. You can change it.',
  'cx.nights': 'Nights used', 'cx.bookingsWarn': 'These coming trip bookings will be cancelled too (seats and nights given back):', 'cx.noBookings': 'No coming trip bookings on this contract',
  'cx.save': 'Cancel the contract', 'cx.back': 'Back', 'cx.confirm': 'Cancel contract {n}? No new bookings or payments can be made on it.',
  'cx.cancelled': 'Cancelled', 'cx.by': 'Cancelled by', 'cx.bookingsCancelled': 'Trip bookings cancelled with it', 'cx.fromSheet': 'Cancelled in the old system (from the Excel sheet)',
  'cx.undo': 'Undo the cancellation', 'cx.undoConfirm': 'Undo the cancellation of this contract? It becomes active again (cancelled trip bookings are not brought back).',
  'cx.hidden': 'This contract is cancelled',
  'da.x.cancelContract': 'Cancel contracts (reason, fees and refund)', 'da.sum.x.cancelContract': 'Cancels contracts',
  'rp.c.cancelledOn': 'Cancelled on', 'rp.c.cancelledBy': 'By'
});
Object.assign(STRINGS.ar, {
  'cd.cancelAlert': 'هذا العقد ملغي. راجع تبويب "الإلغاء".',
  'cx.notCancelled': 'هذا العقد ساري. إذا طلب العميل إنهاءه ألغِه من هنا: اكتب السبب والمبلغ المرتجع، وسيتم إلغاء كل حجوزات الرحلات القادمة عليه أيضًا.',
  'cx.start': 'إلغاء هذا العقد…', 'cx.title': 'إلغاء العقد', 'cx.date': 'تاريخ الإلغاء', 'cx.reason': 'سبب الإلغاء',
  'cx.reasonPh': 'مثال: العميل طلب الإلغاء', 'cx.paid': 'المدفوع على العقد', 'cx.fees': 'رسوم الإلغاء', 'cx.usedNightsCost': 'تكلفة الليالي المستخدمة',
  'cx.refund': 'المبلغ المرتجع للعميل', 'cx.refundHint': 'يُحسب كالتالي: المدفوع − الرسوم − الليالي المستخدمة. يمكنك تغييره.',
  'cx.nights': 'الليالي المستخدمة', 'cx.bookingsWarn': 'سيتم إلغاء حجوزات الرحلات القادمة هذه أيضًا (وترجع المقاعد والليالي):', 'cx.noBookings': 'لا توجد حجوزات رحلات قادمة على هذا العقد',
  'cx.save': 'إلغاء العقد', 'cx.back': 'رجوع', 'cx.confirm': 'إلغاء العقد {n}؟ لن يمكن عمل حجوزات أو تسجيل مدفوعات عليه بعد ذلك.',
  'cx.cancelled': 'ملغي', 'cx.by': 'ألغاه', 'cx.bookingsCancelled': 'حجوزات رحلات أُلغيت معه', 'cx.fromSheet': 'أُلغي في النظام القديم (من شيت الإكسل)',
  'cx.undo': 'التراجع عن الإلغاء', 'cx.undoConfirm': 'التراجع عن إلغاء هذا العقد؟ سيعود ساريًا (حجوزات الرحلات الملغاة لا ترجع).',
  'cx.hidden': 'هذا العقد ملغي',
  'da.x.cancelContract': 'إلغاء العقود (السبب والرسوم والمرتجع)', 'da.sum.x.cancelContract': 'يلغي العقود',
  'rp.c.cancelledOn': 'تاريخ الإلغاء', 'rp.c.cancelledBy': 'بواسطة'
});

Object.assign(STRINGS.en, {
  'nb.bell': 'Booking requests', 'nb.none': 'No booking requests waiting', 'nb.openAll': 'Open all booking requests',
  'nb.waitingN': '{n} waiting for an answer'
});
Object.assign(STRINGS.ar, {
  'nb.bell': 'طلبات الحجز', 'nb.none': 'لا توجد طلبات حجز في الانتظار', 'nb.openAll': 'فتح كل طلبات الحجز',
  'nb.waitingN': '{n} في انتظار الرد'
});

Object.assign(STRINGS.en, {
  'ct.search': 'Search by name, phone, contract no. or ref (* in front = numbers containing it)',
  'ct.searchNoPhone': 'Search by name, contract no. or ref (* in front = numbers containing it)',
  'ct.searchBy.contractNo': 'Type a contract number… (*301 = all containing 301)', 'ct.searchBy.ref': 'Type a Ref… (*301 = all containing 301)',
  'ct.searchBy.phone': 'Type the full mobile number… (*1234 = all containing 1234)'
});
Object.assign(STRINGS.ar, {
  'ct.search': 'ابحث بالاسم أو الهاتف أو رقم العقد أو المرجع (* قبل الرقم = كل ما يحتويه)',
  'ct.searchNoPhone': 'ابحث بالاسم أو رقم العقد أو المرجع (* قبل الرقم = كل ما يحتويه)',
  'ct.searchBy.contractNo': 'اكتب رقم العقد… (‎*301 = كل ما يحتوي 301)', 'ct.searchBy.ref': 'اكتب رقم المرجع… (‎*301 = كل ما يحتوي 301)',
  'ct.searchBy.phone': 'اكتب رقم الموبايل كاملًا… (‎*1234 = كل ما يحتوي 1234)'
});

Object.assign(STRINGS.en, {
  'ck.text': 'This site only uses the cookies it needs to work: keeping you logged in safely and remembering your language. No advertising or tracking.',
  'ck.ok': 'OK', 'ck.more': 'Privacy'
});
Object.assign(STRINGS.ar, {
  'ck.text': 'يستخدم هذا الموقع ملفات تعريف الارتباط (الكوكيز) الضرورية فقط لعمله: لإبقائك مسجلًا للدخول بأمان وتذكّر لغتك. لا إعلانات ولا تتبّع.',
  'ck.ok': 'حسنًا', 'ck.more': 'الخصوصية'
});

Object.assign(STRINGS.en, {
  'ns.title': 'This client already has a contract', 'ns.titleMany': 'This client already has {n} contracts',
  'ns.byId': 'same national ID', 'ns.byPhone': 'same mobile', 'ns.noAccount': 'no website account',
  'ns.useDetails': 'Use these details', 'ns.linkQ': 'Website account for the new contract:',
  'ns.linkTo': 'Link it to', 'ns.noLink': 'Don\u2019t link (add it later)',
  'ns.linkHint': 'The client will see the new contract in their account. Only link if it is really the same person.'
});
Object.assign(STRINGS.ar, {
  'ns.title': 'هذا العميل لديه عقد بالفعل', 'ns.titleMany': 'هذا العميل لديه عقد واحد بالفعل|هذا العميل لديه عقدان بالفعل|هذا العميل لديه {n} عقود بالفعل|هذا العميل لديه {n} عقدًا بالفعل|هذا العميل لديه {n} عقد بالفعل',
  'ns.byId': 'نفس الرقم القومي', 'ns.byPhone': 'نفس الموبايل', 'ns.noAccount': 'بدون حساب على الموقع',
  'ns.useDetails': 'استخدم هذه البيانات', 'ns.linkQ': 'حساب الموقع للعقد الجديد:',
  'ns.linkTo': 'اربطه بـ', 'ns.noLink': 'بدون ربط (يمكن ربطه لاحقًا)',
  'ns.linkHint': 'سيرى العميل العقد الجديد في حسابه. اربط فقط إذا كان نفس الشخص فعلًا.'
});

Object.assign(STRINGS.en, {
  'da.x.collector': 'Collector (shows in the Collector list on contracts)', 'da.sum.x.collector': 'Collector',
  'coll.choose': 'Choose the collector', 'coll.none': 'No collectors yet (Staff tab → access → Collector)',
  'coll.old': 'not in the staff list', 'coll.hint': 'Employees marked "Collector" in the Staff tab'
});
Object.assign(STRINGS.ar, {
  'da.x.collector': 'محصّل (يظهر في قائمة المحصلين في العقود)', 'da.sum.x.collector': 'محصّل',
  'coll.choose': 'اختر المحصّل', 'coll.none': 'لا يوجد محصّلون بعد (تبويب الموظفين ← الصلاحيات ← محصّل)',
  'coll.old': 'غير موجود في قائمة الموظفين', 'coll.hint': 'الموظفون المحدد لهم "محصّل" في تبويب الموظفين'
});

Object.assign(STRINGS.en, {
  'da.x.assignCollector': 'Collection supervisor: choose the collector of contracts (one by one or many at once)', 'da.sum.x.assignCollector': 'Assigns collectors',
  'cs.allCollectors': 'All collectors', 'cs.noCollector': 'Without a collector', 'cs.title': 'Assign a collector',
  'cs.selected': '{n} selected', 'cs.selectAll': 'Select all {n} results', 'cs.clear': 'Clear', 'cs.selectPage': 'Select this page',
  'cs.assign': 'Assign', 'cs.confirm': 'Give {n} contract to {c}?|Give {n} contracts to {c}?', 'cs.confirmClear': 'Remove the collector from {n} contract?|Remove the collector from {n} contracts?',
  'cs.done': '{n} contract now with {c}.|{n} contracts now with {c}', 'cs.nobody': 'no collector'
});
Object.assign(STRINGS.ar, {
  'da.x.assignCollector': 'مشرف تحصيل: اختيار المحصّل للعقود (عقد عقد أو عدة عقود مرة واحدة)', 'da.sum.x.assignCollector': 'يوزّع المحصلين',
  'cs.allCollectors': 'كل المحصلين', 'cs.noCollector': 'بدون محصّل', 'cs.title': 'تعيين محصّل',
  'cs.selected': '{n} محدد', 'cs.selectAll': 'تحديد كل النتائج ({n})', 'cs.clear': 'إلغاء التحديد', 'cs.selectPage': 'تحديد هذه الصفحة',
  'cs.assign': 'تعيين', 'cs.confirm': 'تسليم عقد واحد إلى {c}؟|تسليم عقدين إلى {c}؟|تسليم {n} عقود إلى {c}؟|تسليم {n} عقدًا إلى {c}؟|تسليم {n} عقد إلى {c}؟', 'cs.confirmClear': 'إزالة المحصّل من عقد واحد؟|إزالة المحصّل من عقدين؟|إزالة المحصّل من {n} عقود؟|إزالة المحصّل من {n} عقدًا؟|إزالة المحصّل من {n} عقد؟',
  'cs.done': 'عقد واحد أصبح مع {c}.|عقدان أصبحا مع {c}.|{n} عقود أصبحت مع {c}.|{n} عقدًا أصبحت مع {c}.|{n} عقد أصبحت مع {c}', 'cs.nobody': 'بدون محصّل'
});

Object.assign(STRINGS.en, {
  'em.pw': 'Password (to change your email)', 'em.pwHint': 'Needed only when you change your email.',
  'la.title': 'Log out on all devices', 'la.btn': 'Log out everywhere',
  'la.hint': 'Ends your login on every phone and browser, this one too, and stops their notifications. Use it if you lost a phone or logged in on someone else’s device.',
  'la.confirm': 'Log out on every phone and browser now? You will need to log in again here too.',
  'del.title': 'Delete my account', 'del.btn': 'Delete my account',
  'del.hint': 'Your login and website data (chat, notifications, saved trips) are deleted. Your contracts and bookings stay with Four Ferrets as company records.',
  'del.confirm': 'Delete your account for good? This cannot be undone.', 'del.done': 'Your account was deleted',
  'app.offline': 'No internet connection. Check your connection and try again.'
});
Object.assign(STRINGS.ar, {
  'em.pw': 'كلمة المرور (لتغيير البريد)', 'em.pwHint': 'مطلوبة فقط عند تغيير بريدك الإلكتروني.',
  'la.title': 'تسجيل الخروج من كل الأجهزة', 'la.btn': 'الخروج من كل الأجهزة',
  'la.hint': 'ينهي دخولك على كل هاتف ومتصفح، ومنها هذا الجهاز، ويوقف إشعاراتها. استخدمه إذا فقدت هاتفك أو دخلت من جهاز شخص آخر.',
  'la.confirm': 'هل تريد الخروج من كل الهواتف والمتصفحات الآن؟ ستحتاج إلى تسجيل الدخول هنا أيضًا.',
  'del.title': 'حذف حسابي', 'del.btn': 'حذف حسابي',
  'del.hint': 'سيتم حذف تسجيل الدخول وبياناتك على الموقع (المحادثات والإشعارات والرحلات المحفوظة). تبقى عقودك وحجوزاتك لدى فور فيريتس كسجلات للشركة.',
  'del.confirm': 'حذف حسابك نهائيًا؟ لا يمكن التراجع عن ذلك.', 'del.done': 'تم حذف حسابك',
  'app.offline': 'لا يوجد اتصال بالإنترنت. تحقق من الاتصال وحاول مرة أخرى.'
});

Object.assign(STRINGS.en, {
  'st.department': 'Department', 'st.level': 'Level', 'st.chooseDept': 'Choose the department', 'st.chooseLevel': 'Choose the level',
  'st.positionNeeded': "Choose the employee's department and level", 'st.oldTitle': 'Before: "{t}". Choose the department and level, then save.',
  'dept.cs': 'Customer Service', 'dept.sales': 'Sales', 'dept.accounting': 'Accounting', 'dept.collector': 'Collector', 'dept.archive': 'Archive',
  'lvl.owner': 'Owner', 'lvl.manager': 'Manager', 'lvl.employee': 'Employee', 'portal.sections': 'Dashboard sections',
  'sn.open': 'Open the menu', 'sn.menu': 'Menu', 'sn.home': 'Home', 'sn.settings': 'Settings', 'sn.language': 'Language', 'sn.notifications': 'Notifications', 'sn.support': 'Support', 'nf.none': 'Nothing is waiting. You are all caught up.', 'sn.waitingN': '{n} waiting|{n} waiting', 'hero.photoAlt': 'The Kaaba and Masjid al-Haram in Makkah at golden hour',
  'au.title': 'Security log', 'au.hint': 'Logins, wrong passwords, password and access changes, exports and backups. Kept for one year. Times are Egypt time.',
  'au.none': 'Nothing recorded yet', 'au.when': 'When', 'au.what': 'What happened', 'au.who': 'By', 'au.target': 'Account / item', 'au.detail': 'Details', 'au.ip': 'Network address',
  'au.k.all': 'All', 'au.k.login': 'Logins', 'au.k.password': 'Passwords', 'au.k.staff': 'Employees', 'au.k.data': 'Exports and backups',
  'au.a.login.ok': 'Employee logged in', 'au.a.login.fail': 'Wrong password', 'au.a.login.locked': 'Locked after wrong passwords', 'au.a.login.offHours': 'Login refused: outside working hours',
  'au.a.password.change': 'Changed own password', 'au.a.password.reset': 'Password reset by email', 'au.a.account.delete': 'Client deleted own account', 'au.a.account.logoutAll': 'Logged out on all devices', 'au.a.contract.link': 'Contract linked to an account', 'au.a.contract.unlink': 'Contract unlinked from an account', 'au.a.hajj.apply': 'Client applied for Hajj', 'au.a.hajj.seasonYear': 'Hajj season year changed', 'au.a.hajj.idElsewhere': 'Hajj apply: ID number already on another account', 'au.a.booking.paymentRemove': 'Booking payment removed', 'au.a.contract.cancel': 'Contract cancelled', 'au.a.contract.cancelUndo': 'Contract cancellation undone', 'au.a.contract.collector': 'Collector changed', 'au.a.contract.collectorBulk': 'Collector changed on many contracts', 'au.a.payment.remove': 'Payment removed', 'au.a.contract.extendUndo': 'Extension undone', 'au.a.hajj.paymentRemove': 'Hajj payment removed',
  'au.a.staff.create': 'Employee account created', 'au.a.staff.delete': 'Employee account removed', 'au.a.staff.access': 'Access changed', 'au.a.staff.stop': 'Account stopped',
  'au.a.staff.activate': 'Account allowed again', 'au.a.staff.password': 'New password set by the Admin', 'au.a.staff.hours': 'Working hours changed', 'au.a.staff.extraTime': 'Extra time given',
  'xt.title': 'Extra working time', 'xt.hint': 'Let an employee keep working after their hours end, starting now (Egypt time).', 'xt.none': 'No employees here.',
  'xt.hours': 'Extra hours', 'xt.give': 'Give extra time', 'xt.end': 'End extra time', 'xt.until': 'Extra time until {t}', 'xt.anyTime': 'Any time',
  'au.a.client.login': 'Client login created', 'au.a.client.newPassword': 'Client given a new password', 'au.a.client.loginsBulk': 'Logins made for many clients', 'au.a.client.loginsFile': 'Temporary passwords list downloaded',
  'au.a.collection.print': 'Collection sheet printed', 'au.a.collection.remove': 'Payment removed from a collection sheet', 'au.a.contract.upgrade': 'Contract upgraded', 'au.a.contract.downgrade': 'Contract downgraded', 'au.a.contract.upgradeUndo': 'Upgrade or downgrade undone', 'au.a.contract.refundPaid': 'Refund part paid to client', 'au.a.contract.refundUnpaid': 'Refund part set back to not paid', 'au.a.contracts.export': 'Contracts exported to Excel', 'au.a.contracts.import': 'Contracts imported from Excel', 'au.a.backup.create': 'Backup made', 'au.a.backup.download': 'Backup downloaded',
  'wh.title': 'Working hours', 'wh.hint': "Outside these hours this person can't log in or see the system (Egypt time). Leave the times empty for any time.",
  'wh.from': 'From', 'wh.to': 'To',
  'wh.off': 'Your working hours are {from} to {to}. You can log in again then.', 'wh.offPlain': 'You are outside your working hours. You can log in again then.',
  'wh.d0': 'Sun', 'wh.d1': 'Mon', 'wh.d2': 'Tue', 'wh.d3': 'Wed', 'wh.d4': 'Thu', 'wh.d5': 'Fri', 'wh.d6': 'Sat'
});
Object.assign(STRINGS.ar, {
  'st.department': 'القسم', 'st.level': 'المستوى', 'st.chooseDept': 'اختر القسم', 'st.chooseLevel': 'اختر المستوى',
  'st.positionNeeded': 'اختر قسم الموظف ومستواه', 'st.oldTitle': 'سابقًا: "{t}". اختر القسم والمستوى ثم احفظ.',
  'dept.cs': 'خدمة العملاء', 'dept.sales': 'المبيعات', 'dept.accounting': 'الحسابات', 'dept.collector': 'التحصيل', 'dept.archive': 'الأرشيف',
  'lvl.owner': 'مالك', 'lvl.manager': 'مدير', 'lvl.employee': 'موظف', 'portal.sections': 'أقسام لوحة العمل',
  'sn.open': 'فتح القائمة', 'sn.menu': 'القائمة', 'sn.home': 'الرئيسية', 'sn.settings': 'الإعدادات', 'sn.language': 'اللغة', 'sn.notifications': 'الإشعارات', 'sn.support': 'الدعم', 'nf.none': 'لا يوجد شيء في الانتظار', 'sn.waitingN': 'طلب واحد في الانتظار|طلبان في الانتظار|{n} طلبات في الانتظار|{n} طلبًا في الانتظار|{n} طلب في الانتظار', 'hero.photoAlt': 'الكعبة والمسجد الحرام في مكة المكرمة وقت الغروب',
  'au.title': 'سجل الأمان', 'au.hint': 'تسجيلات الدخول، كلمات المرور الخاطئة، تغيير كلمات المرور والصلاحيات، التصدير والنسخ الاحتياطية. يُحفظ لمدة سنة. الأوقات بتوقيت مصر.',
  'au.none': 'لا يوجد شيء مسجّل بعد', 'au.when': 'الوقت', 'au.what': 'ماذا حدث', 'au.who': 'بواسطة', 'au.target': 'الحساب / العنصر', 'au.detail': 'التفاصيل', 'au.ip': 'عنوان الشبكة',
  'au.k.all': 'الكل', 'au.k.login': 'الدخول', 'au.k.password': 'كلمات المرور', 'au.k.staff': 'الموظفون', 'au.k.data': 'التصدير والنسخ الاحتياطية',
  'au.a.login.ok': 'دخول موظف', 'au.a.login.fail': 'كلمة مرور خاطئة', 'au.a.login.locked': 'إيقاف مؤقت بعد كلمات مرور خاطئة', 'au.a.login.offHours': 'رفض الدخول: خارج مواعيد العمل',
  'au.a.password.change': 'غيّر كلمة مروره', 'au.a.password.reset': 'استعادة كلمة المرور بالبريد', 'au.a.account.delete': 'عميل حذف حسابه', 'au.a.account.logoutAll': 'خروج من كل الأجهزة', 'au.a.contract.link': 'ربط عقد بحساب', 'au.a.contract.unlink': 'فك ربط عقد من حساب', 'au.a.hajj.apply': 'عميل قدّم على الحج', 'au.a.hajj.seasonYear': 'تغيير سنة موسم الحج', 'au.a.hajj.idElsewhere': 'طلب حج: رقم الهوية مسجل على حساب آخر', 'au.a.booking.paymentRemove': 'حذف دفعة من حجز', 'au.a.contract.cancel': 'إلغاء عقد', 'au.a.contract.cancelUndo': 'التراجع عن إلغاء عقد', 'au.a.contract.collector': 'تغيير المحصّل', 'au.a.contract.collectorBulk': 'تغيير المحصّل لعدة عقود', 'au.a.payment.remove': 'حذف دفعة', 'au.a.contract.extendUndo': 'إلغاء تمديد', 'au.a.hajj.paymentRemove': 'حذف دفعة حج',
  'au.a.staff.create': 'إنشاء حساب موظف', 'au.a.staff.delete': 'حذف حساب موظف', 'au.a.staff.access': 'تغيير الصلاحيات', 'au.a.staff.stop': 'إيقاف الحساب',
  'au.a.staff.activate': 'إعادة تفعيل الحساب', 'au.a.staff.password': 'كلمة مرور جديدة من المدير', 'au.a.staff.hours': 'تغيير مواعيد العمل', 'au.a.staff.extraTime': 'منح وقت إضافي',
  'xt.title': 'وقت عمل إضافي', 'xt.hint': 'اسمح للموظف بمواصلة العمل بعد انتهاء مواعيده، بدءًا من الآن (بتوقيت مصر).', 'xt.none': 'لا يوجد موظفون هنا.',
  'xt.hours': 'الساعات الإضافية', 'xt.give': 'منح وقت إضافي', 'xt.end': 'إنهاء الوقت الإضافي', 'xt.until': 'وقت إضافي حتى {t}', 'xt.anyTime': 'في أي وقت',
  'au.a.client.login': 'إنشاء دخول لعميل', 'au.a.client.newPassword': 'كلمة مرور جديدة لعميل', 'au.a.client.loginsBulk': 'إنشاء دخول لعملاء كثيرين', 'au.a.client.loginsFile': 'تنزيل قائمة كلمات المرور المؤقتة',
  'au.a.collection.print': 'طباعة كشف تحصيل', 'au.a.collection.remove': 'حذف دفعة من كشف تحصيل', 'au.a.contract.upgrade': 'ترقية عقد', 'au.a.contract.downgrade': 'تخفيض عقد', 'au.a.contract.upgradeUndo': 'إلغاء ترقية أو تخفيض', 'au.a.contract.refundPaid': 'صرف دفعة رد للعميل', 'au.a.contract.refundUnpaid': 'إلغاء صرف دفعة رد', 'au.a.contracts.export': 'تصدير العقود إلى إكسل', 'au.a.contracts.import': 'استيراد العقود من إكسل', 'au.a.backup.create': 'عمل نسخة احتياطية', 'au.a.backup.download': 'تنزيل نسخة احتياطية',
  'wh.title': 'مواعيد العمل', 'wh.hint': 'خارج هذه المواعيد لا يستطيع الموظف تسجيل الدخول أو رؤية النظام (بتوقيت مصر). اترك الوقت فارغًا ليعمل في أي وقت.',
  'wh.from': 'من', 'wh.to': 'إلى',
  'wh.off': 'مواعيد عملك من {from} إلى {to}. يمكنك الدخول مرة أخرى في هذا الوقت.', 'wh.offPlain': 'أنت خارج مواعيد عملك. يمكنك الدخول مرة أخرى في وقت العمل.',
  'wh.d0': 'الأحد', 'wh.d1': 'الاثنين', 'wh.d2': 'الثلاثاء', 'wh.d3': 'الأربعاء', 'wh.d4': 'الخميس', 'wh.d5': 'الجمعة', 'wh.d6': 'السبت'
});

Object.assign(STRINGS.en, {
  'ts.office': 'Meeting at the office',
  'ts.airport': 'At the airport',
  'ts.flight': 'Flight took off',
  'ts.arrivedJeddah': 'Arrived in Jeddah',
  'ts.arrivedMadinahAirport': 'Arrived at Madinah airport',
  'ts.busMakkah': 'On the bus to Makkah',
  'ts.hotelMakkah': 'Arrived at the hotel in Makkah',
  'ts.umrah': 'Performing Umrah',
  'ts.haram': 'Prayer at the Grand Mosque',
  'ts.ziyaratMakkah': 'Visiting the holy sites of Makkah',
  'ts.rest': 'Free time / rest',
  'ts.busMadinah': 'On the bus to Madinah',
  'ts.hotelMadinah': 'Arrived at the hotel in Madinah',
  'ts.rawdah': 'Visiting the Rawdah',
  'ts.uhud': 'Going to Mount Uhud',
  'ts.quba': 'Visiting Quba Mosque',
  'ts.ziyaratMadinah': 'Visiting the holy sites of Madinah',
  'ts.checkout': 'Hotel check-out',
  'ts.busAirport': 'On the bus to the airport',
  'ts.flightHome': 'Flight home took off',
  'ts.arrivedHome': 'Arrived home safely',
  'tl.tab': 'Trip follow-up', 'tl.title': 'Trip follow-up',
  'tl.hint': "Send the trip's status or a message to every client on it, now or at a time you choose (it is sent automatically). Clients see it on their page with the tour guides' numbers.",
  'tl.noTrips': 'No current or coming trips', 'tl.people': '{n} traveller|{n} travellers', 'tl.bookings': '{n} booking|{n} bookings', 'tl.accounts': '{n} with a website account',
  'tl.withNotif': '{n} get notifications', 'tl.sendTitle': 'Send to everyone on the trip', 'tl.kStatus': 'Trip status', 'tl.kMessage': 'Message',
  'tl.status': 'Status', 'tl.chooseStatus': 'Choose the status (or write it below)', 'tl.note': 'Note (optional)', 'tl.notePh': 'e.g. The bus leaves from the hotel gate at 9:00',
  'tl.message': 'Message', 'tl.messagePh': 'Write the message to the travellers…', 'tl.now': 'Send now', 'tl.later': 'At a time',
  'tl.tz': "Times are this device's time", 'tl.sendNow': 'Send now', 'tl.schedule': 'Schedule',
  'tl.pickTime': 'Choose the date and time', 'tl.pastTime': 'Choose a time that has not passed yet',
  'tl.confirmNow': 'Send "{w}" now to the {n} client account on this trip?|Send "{w}" now to the {n} client accounts on this trip?', 'tl.doneNow': 'Sent to {a} client account(s) ({d} device(s) notified)',
  'tl.doneLater': 'Scheduled for {t}. It will be sent automatically.', 'tl.guides': 'Tour guides', 'tl.guidesHint': 'Clients on the trip see these numbers with Call and WhatsApp buttons',
  'tl.addGuide': 'Add a guide', 'tl.gName': 'Name', 'tl.gRole': 'Role (e.g. Trip leader)', 'tl.gPhone': 'Mobile (+966… or 01…)',
  'tl.waiting': 'Scheduled', 'tl.noWaiting': 'Nothing scheduled', 'tl.sent': 'Sent', 'tl.noSent': 'Nothing sent yet', 'tl.sending': 'sending…',
  'tl.reached': '{a} account(s), {d} device(s)', 'tl.cancel': 'Cancel', 'tl.remove': 'Remove from the clients\u2019 page',
  'tl.cancelConfirm': 'Cancel this scheduled update? It will not be sent.', 'tl.removeConfirm': 'Remove this update from the clients\u2019 page? (The notification was already sent.)',
  'tn.title': 'My trip now', 'tn.now': 'Now', 'tn.noStatus': 'Updates from your tour guide will appear here during the trip', 'tn.call': 'Call', 'tn.wa': 'WhatsApp',
  'tn.timeline': 'All updates', 'tn.justNow': 'just now', 'tn.minAgo': '{n} min ago', 'tn.hAgo': '{n} h ago', 'tn.waHello': 'Hello, I am on the {t} trip with Four Ferrets',
  'da.x.tripUpdates': 'Trip follow-up: send trip statuses and messages to travellers, and set the tour guides', 'da.sum.x.tripUpdates': 'Trip follow-up',
  'dd.l.tripStatus': 'Trip statuses', 'dd.w.tripStatus': 'Sent to travellers during a trip (Trip follow-up tab)'
});
Object.assign(STRINGS.ar, {
  'ts.office': 'التجمع في مقر الشركة',
  'ts.airport': 'في المطار',
  'ts.flight': 'أقلعت الطائرة',
  'ts.arrivedJeddah': 'الوصول إلى جدة',
  'ts.arrivedMadinahAirport': 'الوصول إلى مطار المدينة',
  'ts.busMakkah': 'في الباص إلى مكة المكرمة',
  'ts.hotelMakkah': 'الوصول إلى فندق مكة',
  'ts.umrah': 'أداء مناسك العمرة',
  'ts.haram': 'الصلاة في المسجد الحرام',
  'ts.ziyaratMakkah': 'زيارة المزارات في مكة',
  'ts.rest': 'وقت حر / راحة',
  'ts.busMadinah': 'في الباص إلى المدينة المنورة',
  'ts.hotelMadinah': 'الوصول إلى فندق المدينة',
  'ts.rawdah': 'زيارة الروضة الشريفة',
  'ts.uhud': 'التوجه إلى جبل أحد',
  'ts.quba': 'زيارة مسجد قباء',
  'ts.ziyaratMadinah': 'زيارة المزارات في المدينة',
  'ts.checkout': 'مغادرة الفندق',
  'ts.busAirport': 'في الباص إلى المطار',
  'ts.flightHome': 'إقلاع طائرة العودة',
  'ts.arrivedHome': 'الوصول بحمد الله',
  'tl.tab': 'متابعة الرحلات', 'tl.title': 'متابعة الرحلات',
  'tl.hint': 'أرسل حالة الرحلة أو رسالة لكل العملاء على الرحلة، الآن أو في موعد تختاره (تُرسل تلقائيًا). يراها العملاء في صفحتهم مع أرقام المشرفين.',
  'tl.noTrips': 'لا توجد رحلات حالية أو قادمة', 'tl.people': 'مسافر واحد|مسافران|{n} مسافرين|{n} مسافرًا|{n} مسافر', 'tl.bookings': 'حجز واحد|حجزان|{n} حجوزات|{n} حجزًا|{n} حجز', 'tl.accounts': '{n} لديهم حساب على الموقع',
  'tl.withNotif': '{n} تصلهم الإشعارات', 'tl.sendTitle': 'إرسال لكل من على الرحلة', 'tl.kStatus': 'حالة الرحلة', 'tl.kMessage': 'رسالة',
  'tl.status': 'الحالة', 'tl.chooseStatus': 'اختر الحالة (أو اكتبها بالأسفل)', 'tl.note': 'ملاحظة (اختياري)', 'tl.notePh': 'مثال: الباص يتحرك من باب الفندق الساعة ٩:٠٠',
  'tl.message': 'الرسالة', 'tl.messagePh': 'اكتب الرسالة للمسافرين…', 'tl.now': 'إرسال الآن', 'tl.later': 'في موعد',
  'tl.tz': 'المواعيد بتوقيت هذا الجهاز', 'tl.sendNow': 'إرسال الآن', 'tl.schedule': 'جدولة',
  'tl.pickTime': 'اختر التاريخ والوقت', 'tl.pastTime': 'اختر وقتًا لم يمر بعد',
  'tl.confirmNow': 'إرسال "{w}" الآن إلى حساب عميل واحد على هذه الرحلة؟|إرسال "{w}" الآن إلى حسابَي عميلين على هذه الرحلة؟|إرسال "{w}" الآن إلى {n} حسابات عملاء على هذه الرحلة؟|إرسال "{w}" الآن إلى {n} حسابًا على هذه الرحلة؟|إرسال "{w}" الآن إلى {n} حساب على هذه الرحلة؟', 'tl.doneNow': 'تم الإرسال إلى {a} حساب عميل ({d} جهاز وصله الإشعار)',
  'tl.doneLater': 'تمت الجدولة في {t}. سيُرسل تلقائيًا.', 'tl.guides': 'مشرفو الرحلة', 'tl.guidesHint': 'يرى العملاء على الرحلة هذه الأرقام مع زر اتصال وزر واتساب',
  'tl.addGuide': 'إضافة مشرف', 'tl.gName': 'الاسم', 'tl.gRole': 'الدور (مثال: مشرف الرحلة)', 'tl.gPhone': 'الموبايل (+966… أو 01…)',
  'tl.waiting': 'مجدولة', 'tl.noWaiting': 'لا يوجد شيء مجدول', 'tl.sent': 'تم إرسالها', 'tl.noSent': 'لم يُرسل شيء بعد', 'tl.sending': 'جارٍ الإرسال…',
  'tl.reached': '{a} حساب، {d} جهاز', 'tl.cancel': 'إلغاء', 'tl.remove': 'حذف من صفحة العملاء',
  'tl.cancelConfirm': 'إلغاء هذا التحديث المجدول؟ لن يُرسل.', 'tl.removeConfirm': 'حذف هذا التحديث من صفحة العملاء؟ (الإشعار وصل بالفعل.)',
  'tn.title': 'رحلتي الآن', 'tn.now': 'الآن', 'tn.noStatus': 'ستظهر هنا تحديثات مشرف الرحلة أثناء الرحلة', 'tn.call': 'اتصال', 'tn.wa': 'واتساب',
  'tn.timeline': 'كل التحديثات', 'tn.justNow': 'الآن', 'tn.minAgo': 'منذ {n} د', 'tn.hAgo': 'منذ {n} س', 'tn.waHello': 'السلام عليكم، أنا على رحلة {t} مع فور فيريتس',
  'da.x.tripUpdates': 'متابعة الرحلات: إرسال حالة الرحلة ورسائل للمسافرين وتحديد المشرفين', 'da.sum.x.tripUpdates': 'متابعة الرحلات',
  'dd.l.tripStatus': 'حالات الرحلة', 'dd.w.tripStatus': 'تُرسل للمسافرين أثناء الرحلة (تبويب متابعة الرحلات)'
});

Object.assign(STRINGS.en, {
  'gd.title': 'Makkah & Madinah guide', 'gd.city.makkah': 'Makkah', 'gd.city.madinah': 'Madinah', 'gd.both': 'Both cities',
  'gd.cat.visit': 'Places to visit', 'gd.cat.restaurant': 'Restaurants', 'gd.cat.hospital': 'Hospitals', 'gd.cat.emergency': 'Emergency',
  'gd.cat.shopping': 'Shopping', 'gd.cat.transport': 'Transport',
  'gp.lede': 'Places to visit and what you will need in Makkah and Madinah, with directions', 'gp.directions': 'Directions', 'gp.none': 'No places here yet',
  'gp.logo': 'Logo', 'gp.addLogo': 'Add logo', 'gp.changeLogo': 'Change logo', 'gp.photos': 'Photos', 'gp.photosHint': 'Up to 10. The first one is the cover.',
  'gp.editorNote': 'You can add and edit places here. Hidden places are not shown to clients.', 'gp.addPhoto': 'Add photo', 'gp.uploading': 'Uploading…', 'gp.removeConfirm': 'Remove this picture?', 'gp.saveFirst': 'Save the place first, then add its logo and photos',
  'gd.map': 'Map', 'gd.none': 'Nothing here yet', 'gd.add': 'Add a place', 'gd.allCities': 'All cities', 'gd.allTypes': 'All types',
  'gd.hide': 'Hide', 'gd.show': 'Show', 'gd.hiddenTag': 'Hidden from clients', 'gd.city': 'City', 'gd.type': 'Type',
  'gd.nameAr': 'Name (Arabic)', 'gd.nameEn': 'Name (English)', 'gd.aboutAr': 'Short note (Arabic)', 'gd.aboutEn': 'Short note (English)',
  'gd.phone': 'Phone (optional)', 'gd.mapUrl': 'Google Maps link (optional)', 'gd.mapHint': 'Empty = the Map button searches Google Maps for the name',
  'gd.deleteConfirm': 'Delete this place from the guide?'
});
Object.assign(STRINGS.ar, {
  'gd.title': 'دليل مكة والمدينة', 'gd.city.makkah': 'مكة المكرمة', 'gd.city.madinah': 'المدينة المنورة', 'gd.both': 'المدينتان',
  'gd.cat.visit': 'أماكن للزيارة', 'gd.cat.restaurant': 'مطاعم', 'gd.cat.hospital': 'مستشفيات', 'gd.cat.emergency': 'طوارئ',
  'gd.cat.shopping': 'تسوق', 'gd.cat.transport': 'مواصلات',
  'gp.lede': 'أماكن للزيارة وكل ما ستحتاجه في مكة والمدينة، مع الاتجاهات', 'gp.directions': 'الاتجاهات', 'gp.none': 'لا توجد أماكن هنا بعد',
  'gp.logo': 'الشعار', 'gp.addLogo': 'إضافة شعار', 'gp.changeLogo': 'تغيير الشعار', 'gp.photos': 'الصور', 'gp.photosHint': 'حتى ١٠ صور. الأولى هي صورة الغلاف.',
  'gp.editorNote': 'يمكنك إضافة الأماكن وتعديلها من هنا. الأماكن المخفية لا تظهر للعملاء.', 'gp.addPhoto': 'إضافة صورة', 'gp.uploading': 'جارٍ الرفع…', 'gp.removeConfirm': 'حذف هذه الصورة؟', 'gp.saveFirst': 'احفظ المكان أولًا، ثم أضف الشعار والصور',
  'gd.map': 'الخريطة', 'gd.none': 'لا يوجد شيء هنا بعد', 'gd.add': 'إضافة مكان', 'gd.allCities': 'كل المدن', 'gd.allTypes': 'كل الأنواع',
  'gd.hide': 'إخفاء', 'gd.show': 'إظهار', 'gd.hiddenTag': 'مخفي عن العملاء', 'gd.city': 'المدينة', 'gd.type': 'النوع',
  'gd.nameAr': 'الاسم (عربي)', 'gd.nameEn': 'الاسم (إنجليزي)', 'gd.aboutAr': 'نبذة قصيرة (عربي)', 'gd.aboutEn': 'نبذة قصيرة (إنجليزي)',
  'gd.phone': 'الهاتف (اختياري)', 'gd.mapUrl': 'رابط خرائط جوجل (اختياري)', 'gd.mapHint': 'إذا تُرك فارغًا يبحث زر الخريطة عن الاسم في خرائط جوجل',
  'gd.deleteConfirm': 'حذف هذا المكان من الدليل؟'
});

Object.assign(STRINGS.en, {
  'gd.branches': 'Branches', 'gd.branchesHint': 'For a chain with several branches: each branch with its own city, phone and map link',
  'gd.addBranch': 'Add a branch', 'gd.branchesN': '{n} branch|{n} branches', 'gd.brAr': 'Branch name (Arabic), e.g. فرع العزيزية', 'gd.brEn': 'Branch name (English)'
});
Object.assign(STRINGS.ar, {
  'gd.branches': 'الفروع', 'gd.branchesHint': 'لسلسلة لها عدة فروع: لكل فرع مدينته وهاتفه ورابط الخريطة',
  'gd.addBranch': 'إضافة فرع', 'gd.branchesN': 'فرع واحد|فرعان|{n} فروع|{n} فرعًا|{n} فرع', 'gd.brAr': 'اسم الفرع (عربي)، مثال: فرع العزيزية', 'gd.brEn': 'اسم الفرع (إنجليزي)'
});

Object.assign(STRINGS.en, {
  'gd.near': 'Nearest to me', 'gd.sortedNear': 'Nearest to you first', 'gd.nearOff': 'Turn off', 'gd.locating': 'Finding your location…',
  'gd.locDenied': 'Location is off for this site/app. Allow location in your phone settings to see the nearest places.',
  'gd.locFail': 'Your location could not be found. Try again outside or near a window.',
  'gd.needHttps': 'Your location works on the secure site (https) and in the app',
  'gd.km': '{n} km', 'gd.m': '{n} m', 'gd.hasLoc': 'Location', 'gd.noLoc': 'No location',
  'gd.loc': 'Location on the map (latitude, longitude)', 'gd.locShort': 'Location (lat, lng)', 'gd.locHereBtn': 'Where I am now', 'gd.locLinkBtn': 'From the map link',
  'gd.locHint': 'Used for "Nearest to me". Standing at the place? Press "Where I am now". Or paste its Google Maps link above and press "From the map link".',
  'gd.locHere': 'Your current location was added', 'gd.locFromLink': 'Location read from the map link', 'gd.pasteLinkFirst': 'Paste the Google Maps link first',
  'gd.badLoc': 'Check the location: two numbers like 21.4225, 39.8262'
});
Object.assign(STRINGS.ar, {
  'gd.near': 'الأقرب إليّ', 'gd.sortedNear': 'الأقرب إليك أولًا', 'gd.nearOff': 'إيقاف', 'gd.locating': 'جارٍ تحديد موقعك…',
  'gd.locDenied': 'الموقع مغلق لهذا الموقع/التطبيق. اسمح بالوصول للموقع من إعدادات الهاتف لرؤية الأماكن الأقرب.',
  'gd.locFail': 'تعذّر تحديد موقعك. حاول مرة أخرى في مكان مفتوح أو قرب نافذة.',
  'gd.needHttps': 'تحديد الموقع يعمل على الموقع الآمن (https) وفي التطبيق',
  'gd.km': '{n} كم', 'gd.m': '{n} م', 'gd.hasLoc': 'الموقع', 'gd.noLoc': 'بدون موقع',
  'gd.loc': 'الموقع على الخريطة (خط العرض، خط الطول)', 'gd.locShort': 'الموقع (عرض، طول)', 'gd.locHereBtn': 'مكاني الآن', 'gd.locLinkBtn': 'من رابط الخريطة',
  'gd.locHint': 'يُستخدم لزر "الأقرب إليّ". واقف في المكان؟ اضغط "مكاني الآن". أو الصق رابط خرائط جوجل بالأعلى واضغط "من رابط الخريطة".',
  'gd.locHere': 'تمت إضافة موقعك الحالي', 'gd.locFromLink': 'تمت قراءة الموقع من رابط الخريطة', 'gd.pasteLinkFirst': 'الصق رابط خرائط جوجل أولًا',
  'gd.badLoc': 'راجع الموقع: رقمان مثل 21.4225, 39.8262'
});

// Short "nothing here" messages (no extra explanations).
Object.assign(STRINGS.en, {
  'dash.noTrips': 'No trips booked yet', 'dash.chatEmpty': 'No messages yet', 'ct.noContracts': 'No contracts yet',
  'rm.none': 'No shared rooms on this trip yet', 'up.none': 'Nothing left to collect', 'of.none': 'No offers yet',
  'hj.noSeasonStaff': 'No Hajj season yet', 'bu.none': 'No backups yet', 'tn.noStatus': 'No updates yet'
});
Object.assign(STRINGS.ar, {
  'dash.noTrips': 'لا توجد رحلات محجوزة بعد', 'dash.chatEmpty': 'لا توجد رسائل بعد', 'ct.noContracts': 'لا توجد عقود بعد',
  'rm.none': 'لا توجد غرف مشتركة على هذه الرحلة بعد', 'up.none': 'لا يوجد شيء للتحصيل', 'of.none': 'لا توجد عروض بعد',
  'hj.noSeasonStaff': 'لا يوجد موسم حج بعد', 'bu.none': 'لا توجد نسخ بعد', 'tn.noStatus': 'لا توجد تحديثات بعد'
});

/* ---- new site (frontend-next): texts added for the rebuild ---- */
Object.assign(STRINGS.en, {
  'nav.dashboard': 'Staff dashboard', 'nav.myAccount': 'My account', 'nx.accountMenu': 'Account',
  'nx.skip': 'Skip to content', 'nx.menu': 'Menu', 'nx.close': 'Close', 'nx.home': 'Home',
  'nx.accSections': 'Account sections', 'nx.allTrips': 'See all departures', 'nx.depart': 'Departure', 'nx.return': 'Return',
  'nx.seatsN': '{n} seat left|{n} seats left', 'nx.full': 'Fully booked',
  'nx.archTag': 'Licensed for Hajj and Umrah, Category A',
  'nx.footerLicence': 'Ministry of Tourism licence No. 2283/2011 (Category A), Cairo, Egypt',
  'nx.rights': '© {y} Four Ferrets Travel',
  'nx.loadFail': "This part didn't load. Check your connection and try again", 'nx.retry': 'Try again',
  'nx.faqMore': 'More questions? Message us on WhatsApp', 'nx.headOffice': 'Head office',
  'nx.trips.title': 'Upcoming departures', 'nx.trips.sub': 'Every escorted departure with seats still open. Sign in to book for your family',
  'api.offline': 'Could not reach the server. Check your internet and try again',
  'contact.formSuccess': "Thanks, we've received your message and will reply within one business day"
});
Object.assign(STRINGS.ar, {
  'nav.dashboard': 'لوحة الموظفين', 'nav.myAccount': 'حسابي', 'nx.accountMenu': 'الحساب',
  'nx.skip': 'انتقل إلى المحتوى', 'nx.menu': 'القائمة', 'nx.close': 'إغلاق', 'nx.home': 'الرئيسية',
  'nx.accSections': 'أقسام حسابك', 'nx.allTrips': 'كل الرحلات', 'nx.depart': 'الذهاب', 'nx.return': 'العودة',
  'nx.seatsN': 'مقعد واحد متبقٍ|مقعدان متبقيان|{n} مقاعد متبقية|{n} مقعدًا متبقيًا|{n} مقعد متبقٍ', 'nx.full': 'اكتمل الحجز',
  'nx.archTag': 'مرخصة للحج والعمرة، فئة أ',
  'nx.footerLicence': 'ترخيص وزارة السياحة رقم ٢٢٨٣ لسنة ٢٠١١ (فئة أ)، القاهرة، مصر',
  'nx.rights': '© {y} فور فيرتس للسياحة',
  'nx.loadFail': 'لم يتم تحميل هذا الجزء. تحقق من الاتصال وحاول مرة أخرى', 'nx.retry': 'حاول مرة أخرى',
  'nx.faqMore': 'عندك سؤال آخر؟ راسلنا على واتساب', 'nx.headOffice': 'المركز الرئيسي',
  'nx.trips.title': 'الرحلات القادمة', 'nx.trips.sub': 'كل الرحلات المصحوبة التي ما زالت بها أماكن. سجّل الدخول لتحجز لعائلتك',
  'api.offline': 'تعذر الوصول إلى الخادم. تحقق من الإنترنت وحاول مرة أخرى',
  'contact.formSuccess': 'شكرًا، وصلتنا رسالتك وسنرد عليك خلال يوم عمل واحد'
});

/* ---- new site, Stage 2: accounts and the client area ---- */
Object.assign(STRINGS.en, {
  'nx.auth.sideTitle': 'Your contract, trips and papers in one place',
  'nx.auth.sideText': 'Follow your installments, book trips for your family and get updates from your tour guide during the trip',
  'nx.auth.loginSub': 'Clients and staff log in here', 'nx.auth.signupSub': 'Free for everyone. Request a new contract from your account, or link the one you have',
  'nx.auth.toLogin': 'Back to log in', 'nx.auth.resetBad': 'This reset link is not complete. Ask for a new one',
  'nx.acc.overview': 'Overview', 'nx.acc.contract': 'Contract', 'nx.acc.tripNow': 'My trip now', 'nx.acc.alerts': 'Notifications', 'nx.acc.settings': 'Settings',
  'nx.acc.hello': 'Welcome, {name}', 'nx.acc.helloSub': 'Here is where your contract and trips stand today',
  'nx.acc.nextTrip': 'Your next trip', 'nx.acc.daysLeft': 'day to go|days to go', 'nx.acc.today': 'Today is the day',
  'nx.acc.seeContract': 'See the contract', 'nx.acc.price': 'Contract price', 'nx.acc.paid': 'Paid so far', 'nx.acc.status': 'Status',
  'nx.acc.schedule': 'Installments', 'nx.acc.no': 'No.', 'nx.acc.due': 'Due date', 'nx.acc.amount': 'Amount', 'nx.acc.paidCol': 'Paid', 'nx.acc.state': 'State',
  'nx.acc.linkAnother': 'Link another contract', 'nx.acc.linked': 'Contract {n} is now linked to your account',
  'nx.acc.noTripNow': 'Updates from your tour guide appear here from two weeks before your trip until it ends',
  'nx.acc.photo': 'Profile photo', 'nx.acc.photoChange': 'Change photo', 'nx.acc.photoAdd': 'Add a photo', 'nx.acc.photoRemove': 'Remove',
  'nx.acc.profile': 'Your details', 'nx.acc.passwordAgain': 'New password again', 'nx.acc.logout': 'Log out',
  'nx.acc.chat': 'Chat with customer service', 'nx.acc.deletePassword': 'Your password, to confirm',
  'nx.acc.staffGoing': 'Opening the staff dashboard…', 'nx.trip.done': 'Completed'
});
Object.assign(STRINGS.ar, {
  'nx.auth.sideTitle': 'عقدك ورحلاتك وأوراقك في مكان واحد',
  'nx.auth.sideText': 'تابع أقساطك، واحجز رحلات لعائلتك، وتلقَّ تحديثات مشرف الرحلة أثناء السفر',
  'nx.auth.loginSub': 'دخول العملاء والموظفين من هنا', 'nx.auth.signupSub': 'مجاني للجميع. اطلب عقدًا جديدًا من حسابك، أو اربط عقدك الحالي',
  'nx.auth.toLogin': 'العودة لتسجيل الدخول', 'nx.auth.resetBad': 'رابط إعادة التعيين غير مكتمل. اطلب رابطًا جديدًا',
  'nx.acc.overview': 'نظرة عامة', 'nx.acc.contract': 'العقد', 'nx.acc.tripNow': 'رحلتي الآن', 'nx.acc.alerts': 'الإشعارات', 'nx.acc.settings': 'الإعدادات',
  'nx.acc.hello': 'أهلًا {name}', 'nx.acc.helloSub': 'هذا وضع عقدك ورحلاتك اليوم',
  'nx.acc.nextTrip': 'رحلتك القادمة', 'nx.acc.daysLeft': 'يوم متبقٍ|يومان متبقيان|أيام متبقية|يومًا متبقيًا|يوم متبقٍ', 'nx.acc.today': 'اليوم موعد السفر',
  'nx.acc.seeContract': 'عرض العقد', 'nx.acc.price': 'سعر العقد', 'nx.acc.paid': 'المدفوع حتى الآن', 'nx.acc.status': 'الحالة',
  'nx.acc.schedule': 'الأقساط', 'nx.acc.no': 'رقم', 'nx.acc.due': 'تاريخ الاستحقاق', 'nx.acc.amount': 'المبلغ', 'nx.acc.paidCol': 'المدفوع', 'nx.acc.state': 'الحالة',
  'nx.acc.linkAnother': 'ربط عقد آخر', 'nx.acc.linked': 'تم ربط العقد {n} بحسابك',
  'nx.acc.noTripNow': 'تظهر هنا تحديثات مشرف رحلتك قبل السفر بأسبوعين وحتى نهاية الرحلة',
  'nx.acc.photo': 'الصورة الشخصية', 'nx.acc.photoChange': 'تغيير الصورة', 'nx.acc.photoAdd': 'إضافة صورة', 'nx.acc.photoRemove': 'حذف',
  'nx.acc.profile': 'بياناتك', 'nx.acc.passwordAgain': 'كلمة المرور الجديدة مرة أخرى', 'nx.acc.logout': 'تسجيل الخروج',
  'nx.acc.chat': 'الدردشة مع خدمة العملاء', 'nx.acc.deletePassword': 'كلمة المرور للتأكيد',
  'nx.acc.staffGoing': 'جارٍ فتح لوحة الموظفين…', 'nx.trip.done': 'انتهت'
});

/* ---- new site, Stage 3: booking, my bookings, Hajj, guide ---- */
Object.assign(STRINGS.en, {
  'nx.acc.bookings': 'My bookings', 'nx.acc.hajj': 'Hajj', 'nx.acc.guide': 'Guide',
  'nx.book.signIn': 'Sign in to book', 'nx.book.full': 'Fully booked', 'nx.book.back': 'Back to departures',
  'nx.book.review': 'Check and send', 'nx.book.notes': 'Notes for customer service (optional)',
  'nx.book.seeBookings': 'See my bookings', 'nx.book.none': 'No bookings yet. Pick a departure to book for your family',
  'nx.book.papers': 'Photo and passport', 'nx.hajj.apply': 'Apply for Hajj', 'nx.hajj.mine': 'My Hajj applications',
  'nx.hajj.signIn': 'Sign in to apply', 'nx.guide.signIn': 'Sign in to see the guide for Makkah and Madinah',
  'nx.remove': 'Remove', 'nx.cancel': 'Cancel', 'nx.close': 'Close'
});
Object.assign(STRINGS.ar, {
  'nx.acc.bookings': 'حجوزاتي', 'nx.acc.hajj': 'الحج', 'nx.acc.guide': 'الدليل',
  'nx.book.signIn': 'سجّل الدخول للحجز', 'nx.book.full': 'اكتمل الحجز', 'nx.book.back': 'العودة إلى الرحلات',
  'nx.book.review': 'المراجعة والإرسال', 'nx.book.notes': 'ملاحظات لخدمة العملاء (اختياري)',
  'nx.book.seeBookings': 'عرض حجوزاتي', 'nx.book.none': 'لا توجد حجوزات بعد. اختر رحلة لتحجز لعائلتك',
  'nx.book.papers': 'الصورة وجواز السفر', 'nx.hajj.apply': 'التقديم للحج', 'nx.hajj.mine': 'طلبات الحج الخاصة بي',
  'nx.hajj.signIn': 'سجّل الدخول للتقديم', 'nx.guide.signIn': 'سجّل الدخول لترى دليل مكة والمدينة',
  'nx.remove': 'حذف', 'nx.cancel': 'إلغاء', 'nx.close': 'إغلاق'
});

// ---------- the new staff dashboard (docs/designs/staff-rebuild.md), Stage 1 ----------
Object.assign(STRINGS.en, {
  'sx.today': 'Today', 'sx.morning': 'Good morning', 'sx.afternoon': 'Good afternoon', 'sx.evening': 'Good evening',
  'sx.waiting': 'Waiting for you', 'sx.contractsNow': 'Contracts now', 'sx.yourSections': 'Your sections',
  'sx.wait.bookings': 'Booking requests to approve', 'sx.wait.discounts': 'Discount requests',
  'sx.wait.chat': 'Conversations to answer', 'sx.wait.placeRequests': 'Requests for more places',
  'sx.wait.hajj': 'New Hajj applications', 'sx.wait.inbox': 'New messages',
  'sx.seeAll': 'See all', 'sx.agoMin': '{n} min ago', 'sx.agoHour': '{n} h ago',
  'sx.fold': 'Fold the menu', 'sx.optional': '(optional)', 'sx.builtInAdmin': 'This is the built-in Admin account: its name and password are set on the server, not here.', 'sx.unfold': 'Keep the menu open', 'sx.publicSite': 'The public site',
  'sx.noAccessHere': 'You don\'t have access to this section. Ask the Admin if you need it.',
  'sx.retry': 'Try again', 'sx.ok': 'OK', 'sx.cancel': 'Cancel', 'sx.reason': 'Reason', 'sx.reasonNeeded': 'Write the reason first',
  'sx.err.generic': 'Something went wrong. Try again.', 'sx.err.forbidden': 'You don\'t have access to do this.',
  'sx.err.conflict': 'Someone else changed this meanwhile. Reload to see the latest, then try again.',
  'sx.noResults': 'Nothing matches. Try other words or clear the filters.', 'sx.selectPage': 'Select all on this page', 'sx.selectRow': 'Select',
  'sx.pages': 'Pages', 'sx.prev': 'Previous page', 'sx.next': 'Next page', 'sx.total': '{n} in total'
});
Object.assign(STRINGS.ar, {
  'sx.today': 'اليوم', 'sx.morning': 'صباح الخير', 'sx.afternoon': 'مساء الخير', 'sx.evening': 'مساء الخير',
  'sx.waiting': 'في انتظارك', 'sx.contractsNow': 'العقود الآن', 'sx.yourSections': 'أقسامك',
  'sx.wait.bookings': 'طلبات حجز للموافقة', 'sx.wait.discounts': 'طلبات خصم',
  'sx.wait.chat': 'محادثات تنتظر الرد', 'sx.wait.placeRequests': 'طلبات أماكن إضافية',
  'sx.wait.hajj': 'طلبات حج جديدة', 'sx.wait.inbox': 'رسائل جديدة',
  'sx.seeAll': 'عرض الكل', 'sx.agoMin': 'منذ {n} د', 'sx.agoHour': 'منذ {n} س',
  'sx.fold': 'طي القائمة', 'sx.optional': '(اختياري)', 'sx.builtInAdmin': 'هذا حساب المسؤول الأساسي: اسمه وكلمة مروره يُضبطان على الخادم وليس هنا.', 'sx.unfold': 'إبقاء القائمة مفتوحة', 'sx.publicSite': 'الموقع العام',
  'sx.noAccessHere': 'ليس لديك صلاحية لهذا القسم. اطلبها من المدير إذا احتجتها.',
  'sx.retry': 'حاول مرة أخرى', 'sx.ok': 'موافق', 'sx.cancel': 'إلغاء', 'sx.reason': 'السبب', 'sx.reasonNeeded': 'اكتب السبب أولًا',
  'sx.err.generic': 'حدث خطأ. حاول مرة أخرى.', 'sx.err.forbidden': 'ليس لديك صلاحية لهذا الإجراء.',
  'sx.err.conflict': 'غيّر شخص آخر هذا في نفس الوقت. أعد التحميل لترى الأحدث ثم حاول مرة أخرى.',
  'sx.noResults': 'لا توجد نتائج. جرّب كلمات أخرى أو امسح الفلاتر.', 'sx.selectPage': 'تحديد كل ما في هذه الصفحة', 'sx.selectRow': 'تحديد',
  'sx.pages': 'الصفحات', 'sx.prev': 'الصفحة السابقة', 'sx.next': 'الصفحة التالية', 'sx.total': 'الإجمالي: {n}'
});

// ---------- the new staff dashboard, Stage 2: contracts ----------
Object.assign(STRINGS.en, {
  'sx.ct.all': 'All', 'sx.ct.searchIn': 'Search in', 'sx.ct.tools': 'More', 'sx.ct.clearFilters': 'Clear filters',
  'sx.ct.linked': 'Has a website account', 'sx.ct.parts': 'Parts of the contract', 'sx.ct.actions': 'Actions',
  'sx.ct.saved': 'Changes saved', 'sx.ct.added': 'Contract added', 'sx.ct.paySaved': 'Payment recorded', 'sx.ct.deleted': 'Payment removed',
  'sx.ct.bookingsStage3': 'Booking a trip, payments towards extras and discounts move here in stage 3. Until then:',
  'sx.ct.discardTitle': 'Leave without saving?', 'sx.ct.discardOk': 'Leave without saving',
  'sx.ct.bulkRunning': 'Logins are still being made. Closing this window doesn\'t stop it; you can download the list from the server later.',
  'sx.ct.impFile': 'Excel file (.xlsx)', 'sx.ct.impPreview': 'Check the file',
  'sx.ct.impHint': 'Nothing changes until you press "Import now": first you see what would be added, updated and skipped.'
});
Object.assign(STRINGS.ar, {
  'sx.ct.all': 'الكل', 'sx.ct.searchIn': 'البحث في', 'sx.ct.tools': 'المزيد', 'sx.ct.clearFilters': 'مسح الفلاتر',
  'sx.ct.linked': 'له حساب على الموقع', 'sx.ct.parts': 'أجزاء العقد', 'sx.ct.actions': 'الإجراءات',
  'sx.ct.saved': 'تم حفظ التغييرات', 'sx.ct.added': 'تمت إضافة العقد', 'sx.ct.paySaved': 'تم تسجيل الدفعة', 'sx.ct.deleted': 'تم حذف الدفعة',
  'sx.ct.bookingsStage3': 'حجز رحلة والدفعات على الإضافات والخصومات تنتقل إلى هنا في المرحلة ٣. حتى ذلك الحين:',
  'sx.ct.discardTitle': 'الخروج بدون حفظ؟', 'sx.ct.discardOk': 'الخروج بدون حفظ',
  'sx.ct.bulkRunning': 'لا يزال إنشاء الحسابات جاريًا. إغلاق هذه النافذة لا يوقفه.',
  'sx.ct.impFile': 'ملف إكسل (‎.xlsx‎)', 'sx.ct.impPreview': 'فحص الملف',
  'sx.ct.impHint': 'لا يتغير شيء حتى تضغط "استيراد الآن": سترى أولًا ما سيُضاف ويُحدَّث ويُتخطى.'
});

// ---------- the new staff dashboard, Stage 3: bookings ----------
Object.assign(STRINGS.en, {
  'sx.bk.mine': 'My bookings', 'sx.bk.rooms': 'Rooms', 'sx.bk.all': 'All bookings', 'sx.bk.sortBy': 'Sort by', 'sx.bk.note': 'Note to the employee',
  'sx.bk.approved': 'Booking approved', 'sx.bk.cancelled': 'Booking cancelled', 'sx.bk.discountSent': 'Discount request sent',
  'sx.bk.discountOk': 'Discount approved', 'sx.bk.discountNo': 'Discount declined'
});
Object.assign(STRINGS.ar, {
  'sx.bk.mine': 'حجوزاتي', 'sx.bk.rooms': 'الغرف', 'sx.bk.all': 'كل الحجوزات', 'sx.bk.sortBy': 'الترتيب حسب', 'sx.bk.note': 'ملاحظة للموظف',
  'sx.bk.approved': 'تمت الموافقة على الحجز', 'sx.bk.cancelled': 'تم إلغاء الحجز', 'sx.bk.discountSent': 'تم إرسال طلب الخصم',
  'sx.bk.discountOk': 'تمت الموافقة على الخصم', 'sx.bk.discountNo': 'تم رفض الخصم'
});

// ---------- the new staff dashboard, Stage 4: trips, follow-up, clients, chat, inbox, Hajj, reports ----------
Object.assign(STRINGS.en, {
  'sx.tr.departures': 'Departures', 'sx.tr.deleted': 'Trip removed', 'sx.tr.placesAdded': 'Places added', 'sx.tr.declined': 'Request declined',
  'sx.tr.deleteConfirm': 'Remove the trip {t}? Its bookings are cancelled with it. This can\'t be undone.',
  'sx.tl.empty': 'Choose a status or write a message first', 'sx.tl.scheduledN': '{n} planned|{n} planned',
  'sx.cl.search': 'Search by name or username', 'sx.cl.pick': 'Choose a client from the list to see their account', 'sx.cl.back': 'All client users', 'sx.ch.back': 'All conversations', 'sx.cl.more': 'Showing {n} of {t}. Search to find the others', 'sx.cl.linked': 'Contract linked',
  'sx.cl.tripDel': 'Remove this trip from the client\'s account?',
  'sx.ch.waiting': 'Waiting', 'sx.ch.send': 'Send', 'sx.ch.none': 'No messages yet', 'sx.hj.paperSaved': 'Paper saved'
});
Object.assign(STRINGS.ar, {
  'sx.tr.departures': 'الرحلات', 'sx.tr.deleted': 'تم حذف الرحلة', 'sx.tr.placesAdded': 'تمت إضافة الأماكن', 'sx.tr.declined': 'تم رفض الطلب',
  'sx.tr.deleteConfirm': 'حذف الرحلة {t}؟ تُلغى حجوزاتها معها. لا يمكن التراجع.',
  'sx.tl.empty': 'اختر حالة أو اكتب رسالة أولًا', 'sx.tl.scheduledN': 'مجدولة واحدة|مجدولتان|{n} مجدولة|{n} مجدولة|{n} مجدولة',
  'sx.cl.search': 'ابحث بالاسم أو اسم المستخدم', 'sx.cl.pick': 'اختر عميلًا من القائمة لترى حسابه', 'sx.cl.back': 'كل مستخدمي العملاء', 'sx.ch.back': 'كل المحادثات', 'sx.cl.more': 'يظهر {n} من {t}. ابحث للوصول إلى الباقي', 'sx.cl.linked': 'تم ربط العقد',
  'sx.cl.tripDel': 'حذف هذه الرحلة من حساب العميل؟',
  'sx.ch.waiting': 'في الانتظار', 'sx.ch.send': 'إرسال', 'sx.ch.none': 'لا توجد رسائل بعد', 'sx.hj.paperSaved': 'تم حفظ الورقة'
});

// ---------- the new staff dashboard, Stage 5: offers, staff, settings, guide ----------
Object.assign(STRINGS.en, {
  'of.hint': 'Offers show on the home page between their start and end dates, in the order you set.',
  'sx.of.deleted': 'Offer removed', 'sx.st.removed': 'Employee removed'
});
Object.assign(STRINGS.ar, {
  'of.hint': 'تظهر العروض في الصفحة الرئيسية بين تاريخ البداية والنهاية، بالترتيب الذي تحدده.',
  'sx.of.deleted': 'تم حذف العرض', 'sx.st.removed': 'تم حذف الموظف'
});
// Contract requests: anyone with an account asks for a new contract; Customer Service calls them back.
Object.assign(STRINGS.en, {
  'cr.button': 'Request a new contract', 'cr.cardTitle': 'Want a contract with us?',
  'cr.cardText': 'Choose the number of people, the hotels, how to pay and the years. Customer Service will call you to finish it',
  'cr.title': 'Request a contract', 'cr.hint': 'Customer Service will call you on the phone number in your account to finish the contract',
  'cr.persons': 'Number of people', 'cr.range': 'From {a} to {b}', 'cr.stars': 'Hotel stars', 'cr.starsN': '{n} stars',
  'cr.payment': 'Payment', 'cr.cash': 'Cash', 'cr.cashHint': 'The full price at once', 'cr.inst': 'Installments', 'cr.instHint': 'Pay over the years of the contract',
  'cr.years': 'Years of the contract', 'cr.yearsN': '{n} year|{n} years', 'cr.personsN': '{n} person|{n} people',
  'cr.send': 'Send the request', 'cr.sent': 'Request sent. We will call you soon', 'cr.mine': 'Your requests', 'cr.none': 'No requests yet',
  'cr.st.new': 'Sent', 'cr.st.contacted': 'We called you', 'cr.st.done': 'Contract made', 'cr.st.declined': 'Closed',
  'cr.withdraw': 'Withdraw', 'cr.withdrawAsk': 'Withdraw this request?', 'cr.withdrawn': 'Request withdrawn', 'cr.open': 'Your request is with Customer Service',
  'cr.tab': 'Contract requests', 'cr.messagesTab': 'Messages', 'cr.staffNone': 'No contract requests here',
  'cr.sst.new': 'New', 'cr.sst.contacted': 'Called', 'cr.sst.done': 'Contract made', 'cr.sst.declined': 'Closed', 'cr.all': 'All',
  'cr.markContacted': 'Mark as called', 'cr.markDone': 'Contract made', 'cr.markDeclined': 'Close', 'cr.reopen': 'Back to new',
  'cr.call': 'Call', 'cr.by': 'by @{u}', 'cr.emptyNew': 'No new requests', 'cr.emptyNewText': 'Requests sent from the client area show up here',
  'cr.less': 'One person fewer', 'cr.more': 'One person more', 'cr.sending': 'Sending…',
  'cr.errStars': 'Choose the hotel stars', 'cr.errPayment': 'Choose cash or installments', 'cr.errYears': 'Choose the years of the contract',
  'sx.wait.contractRequests': 'New contract requests', 'al.contractRequests': '{n} new contract request|{n} new contract requests'
});
Object.assign(STRINGS.ar, {
  'cr.button': 'اطلب عقدًا جديدًا', 'cr.cardTitle': 'تريد عقدًا معنا؟',
  'cr.cardText': 'اختر عدد الأفراد والفنادق وطريقة الدفع وعدد السنوات، وسيتصل بك فريق خدمة العملاء لإتمامه',
  'cr.title': 'طلب عقد', 'cr.hint': 'سيتصل بك فريق خدمة العملاء على رقم الهاتف المسجل في حسابك لإتمام العقد',
  'cr.persons': 'عدد الأفراد', 'cr.range': 'من {a} إلى {b}', 'cr.stars': 'نجوم الفندق', 'cr.starsN': '{n} نجوم',
  'cr.payment': 'طريقة الدفع', 'cr.cash': 'كاش', 'cr.cashHint': 'السعر كاملًا مرة واحدة', 'cr.inst': 'تقسيط', 'cr.instHint': 'ادفع على مدى سنوات العقد',
  'cr.years': 'عدد سنوات العقد', 'cr.yearsN': 'سنة واحدة|سنتان|{n} سنوات|{n} سنة|{n} سنة', 'cr.personsN': 'فرد واحد|فردان|{n} أفراد|{n} فردًا|{n} فرد',
  'cr.send': 'أرسل الطلب', 'cr.sent': 'تم إرسال الطلب. سنتصل بك قريبًا', 'cr.mine': 'طلباتك', 'cr.none': 'لا توجد طلبات بعد',
  'cr.st.new': 'تم الإرسال', 'cr.st.contacted': 'تم التواصل معك', 'cr.st.done': 'تم عمل العقد', 'cr.st.declined': 'مغلق',
  'cr.withdraw': 'سحب الطلب', 'cr.withdrawAsk': 'هل تريد سحب هذا الطلب؟', 'cr.withdrawn': 'تم سحب الطلب', 'cr.open': 'طلبك لدى خدمة العملاء',
  'cr.tab': 'طلبات العقود', 'cr.messagesTab': 'الرسائل', 'cr.staffNone': 'لا توجد طلبات عقود هنا',
  'cr.sst.new': 'جديد', 'cr.sst.contacted': 'تم الاتصال', 'cr.sst.done': 'تم عمل العقد', 'cr.sst.declined': 'مغلق', 'cr.all': 'الكل',
  'cr.markContacted': 'تم الاتصال', 'cr.markDone': 'تم عمل العقد', 'cr.markDeclined': 'إغلاق', 'cr.reopen': 'إرجاع إلى جديد',
  'cr.call': 'اتصال', 'cr.by': 'بواسطة @{u}', 'cr.emptyNew': 'لا توجد طلبات جديدة', 'cr.emptyNewText': 'تظهر هنا الطلبات المرسلة من حساب العميل',
  'cr.less': 'فرد أقل', 'cr.more': 'فرد إضافي', 'cr.sending': 'جارٍ الإرسال…',
  'cr.errStars': 'اختر نجوم الفندق', 'cr.errPayment': 'اختر كاش أو تقسيط', 'cr.errYears': 'اختر عدد سنوات العقد',
  'sx.wait.contractRequests': 'طلبات عقود جديدة', 'al.contractRequests': 'طلب عقد جديد واحد|طلبا عقد جديدان|{n} طلبات عقود جديدة|{n} طلب عقد جديد|{n} طلب عقد جديد'
});


Object.assign(STRINGS.en, {
  'tp.program': 'Program', 'tp.print': 'Print program', 'tp.printNow': 'Print',
  'tp.hint': 'Printed for every client on this trip. The flights are typed when you print.',
  'tp.rules': 'Instructions (one per line)', 'tp.repName': 'Customer service {n}: name', 'tp.repPhone': 'Customer service {n}: phone',
  'tp.notes': 'Notes', 'tp.save': 'Save program', 'tp.noTrip': 'The trip of this booking was not found',
  'tp.go': 'Outbound flight', 'tp.back': 'Return flight', 'tp.backFrom': 'Return from airport',
  'tp.day': 'Day', 'tp.flightNo': 'Flight no.', 'tp.time': 'Time',
  'tp.hotel': 'Hotel', 'tp.from': 'Check-in', 'tp.nights': 'Nights', 'tp.reps': 'Customer service in Saudi Arabia', 'tp.hall': 'Cairo airport hall', 'tp.meals': 'Meals',
  'bk.papers': 'Passport & photo', 'bk.papersHint': 'Drag a picture out to save it or send it, or use Download / Print.', 'bk.papersNoView': 'You can upload the papers; seeing them needs the "ID number" access.', 'bk.dragOut': 'Drag out to save or send', 'bk.paperMissing': 'not uploaded yet', 'bk.download': 'Download', 'bk.openIn': 'Open in…', 'pp.pdfInApp': 'This paper is a PDF, which the app can’t show or print. Tap “Open in…” to open it in another app, or open it on the website.', 'bk.papersHintApp': 'Tap View to see a paper, “Open in…” to open it in another app (to print or send it), or Print. Nothing is kept on this phone.', 'bk.print': 'Print', 'bk.noName': 'Name to add later',
  'tp.printed': 'Printed trip programs', 'tp.noneYet': 'No trip program printed for this trip yet', 'tp.open': 'Open', 'tp.printAgain': 'Print again',
  'tp.notKept': 'Printed, but not kept in Trip follow-up:',
  'tp.latest': 'Latest', 'tp.earlierN': '{n} earlier version|{n} earlier versions', 'tp.edit': 'Edit trip program', 'tp.editBtn': 'Edit',
  'al.staffBookings': '{n} new booking by staff|{n} new bookings by staff', 'sx.wait.staffBookings': 'New bookings by staff', 'sb.booked': '{u} booked'
});
Object.assign(STRINGS.ar, {
  'tp.program': 'البرنامج', 'tp.print': 'طباعة البرنامج', 'tp.printNow': 'طباعة',
  'tp.hint': 'يُطبع لكل عملاء هذه الرحلة. تُكتب بيانات الطيران عند الطباعة.',
  'tp.rules': 'التعليمات (كل تعليمة في سطر)', 'tp.repName': 'خدمة العملاء {n}: الاسم', 'tp.repPhone': 'خدمة العملاء {n}: الهاتف',
  'tp.notes': 'ملاحظات', 'tp.save': 'حفظ البرنامج', 'tp.noTrip': 'لم يتم العثور على رحلة هذا الحجز',
  'tp.go': 'رحلة الذهاب', 'tp.back': 'رحلة العودة', 'tp.backFrom': 'العودة من مطار',
  'tp.day': 'اليوم', 'tp.flightNo': 'رقم الرحلة', 'tp.time': 'الساعة',
  'tp.hotel': 'الفندق', 'tp.from': 'تاريخ الدخول', 'tp.nights': 'عدد الليالي', 'tp.reps': 'خدمة العملاء بالسعودية', 'tp.hall': 'الصالة بمطار القاهرة', 'tp.meals': 'الوجبات',
  'bk.papers': 'الجواز والصورة', 'bk.papersHint': 'اسحب الصورة لحفظها أو إرسالها، أو استخدم تنزيل / طباعة.', 'bk.papersNoView': 'يمكنك رفع الأوراق؛ عرضها يحتاج صلاحية "الرقم القومي".', 'bk.dragOut': 'اسحبها لحفظها أو إرسالها', 'bk.paperMissing': 'لم تُرفع بعد', 'bk.download': 'تنزيل', 'bk.openIn': 'فتح في…', 'pp.pdfInApp': 'هذه الورقة ملف PDF لا يستطيع التطبيق عرضه أو طباعته. اضغط «فتح في…» لفتحه في تطبيق آخر، أو افتحه من الموقع.', 'bk.papersHintApp': 'اضغط عرض لرؤية الورقة، أو «فتح في…» لفتحها في تطبيق آخر (للطباعة أو الإرسال)، أو طباعة. لا يُحفظ شيء على هذا الهاتف.', 'bk.print': 'طباعة', 'bk.noName': 'الاسم يضاف لاحقًا',
  'tp.printed': 'برامج الرحلة المطبوعة', 'tp.noneYet': 'لم يُطبع أي برنامج لهذه الرحلة بعد', 'tp.open': 'فتح', 'tp.printAgain': 'طباعة مرة أخرى',
  'tp.notKept': 'تمت الطباعة، لكن لم يُحفظ في متابعة الرحلة:',
  'tp.latest': 'الأحدث', 'tp.earlierN': 'نسخة سابقة واحدة|نسختان سابقتان|{n} نسخ سابقة|{n} نسخة سابقة|{n} نسخة سابقة', 'tp.edit': 'تعديل برنامج الرحلة', 'tp.editBtn': 'تعديل',
  'al.staffBookings': 'حجز جديد واحد من الموظفين|حجزان جديدان من الموظفين|{n} حجوزات جديدة من الموظفين|{n} حجزًا جديدًا من الموظفين|{n} حجز جديد من الموظفين', 'sx.wait.staffBookings': 'حجوزات جديدة من الموظفين', 'sb.booked': '{u} حجز لـ'
});
