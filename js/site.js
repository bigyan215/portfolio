/* Page behaviour: menu, contact form, English/Nepali switch, flow-duration chart, AI chat, quick commands. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var calm = matchMedia('(prefers-reduced-motion: reduce)');
$('year').textContent = new Date().getFullYear();

/* ---------- menu ---------- */
var bar = $('bar'), menuBtn = $('menuBtn');
function menu(open) { bar.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); }
menuBtn.addEventListener('click', function () { menu(!bar.classList.contains('open')); });
$('links').addEventListener('click', function () { menu(false); });
var links = [].slice.call($('links').querySelectorAll('a[href^="#"]'));
var spy = new IntersectionObserver(function (es) {
  es.forEach(function (e) {
    var a = links.filter(function (l) { return l.hash === '#' + e.target.id; })[0];
    if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -54% 0px' });
links.forEach(function (a) { spy.observe(document.querySelector(a.hash)); });

// Past the first screen the bar turns solid. The project and tools pages are always solid.
var heroEnd = document.querySelector('.intro .btns');
if (heroEnd) new IntersectionObserver(function (e) { document.body.classList.toggle('past', e[0].boundingClientRect.top < 0 && !e[0].isIntersecting); }).observe(heroEnd);

/* ---------- messages written without internet wait here (on this device only) and go out on the next visit with internet ---------- */
var OUT = 'outbox', outBusy = false;
function waiting() { try { var l = JSON.parse(localStorage.getItem(OUT)); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function keepOut(l) { try { if (l.length) localStorage.setItem(OUT, JSON.stringify(l)); else localStorage.removeItem(OUT); return true; } catch (e) { return false; } }
function sms(text) { return 'sms:+9779765411661?body=' + encodeURIComponent(text); }
async function post(data, signal) {
  var d = new FormData(); ['name', 'email', 'message'].forEach(function (k) { d.append(k, data.get(k)); });
  d.append('access_key', '37047a74-2b2f-463e-b204-fa181c8c36e2'); d.append('subject', 'New portfolio message from ' + data.get('name')); d.append('from_name', 'Portfolio contact form');
  var r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Accept': 'application/json' }, body: d, signal: signal }), res = await r.json();
  if (!r.ok || String(res.success) !== 'true') throw new Error(res.message || 'Message could not be sent.');
}
function park(data, form) {
  var l = waiting(), status = $('contactStatus'); l.push({ id: Date.now(), name: data.get('name'), email: data.get('email'), message: data.get('message') });
  if (l.length > 20 || !keepOut(l)) { status.className = 'note done'; status.textContent = tr(['This device could not keep the message. Please send it by SMS or call.', 'यो उपकरणले सन्देश राख्न सकेन। कृपया SMS वा फोन गर्नुहोस्।']); return; }
  form.reset(); showOut();
}
function showOut() {
  var status = $('contactStatus'), l = waiting(); if (!status) return; if (!l.length) { if (status.dataset.out) { delete status.dataset.out; status.className = 'note'; status.textContent = tr(['Your message will be sent directly from this form.', 'तपाईंको सन्देश यही फारामबाट सिधै पठाइनेछ।']); } return; }
  status.dataset.out = 1; status.className = 'note done'; status.textContent = tr(['Not sent yet: there is no internet. Your message is kept on this device and goes out by itself the next time you open this site with internet.', 'अझै पठाइएको छैन: इन्टरनेट छैन। सन्देश यही उपकरणमा राखिएको छ र अर्को पटक इन्टरनेटसहित साइट खोल्दा आफैँ जान्छ।']);
  l.forEach(function (m) {
    var box = document.createElement('span'), q = document.createElement('q'), a = document.createElement('a'), b = document.createElement('button'); box.className = 'resend kept';
    q.textContent = m.message.length > 90 ? m.message.slice(0, 90) + '…' : m.message; a.className = 'btn'; a.href = sms(m.message + '\n\n— ' + m.name + ' (' + m.email + ')'); a.textContent = tr(['Send by SMS now', 'अहिले SMS पठाउनुहोस्']);
    b.type = 'button'; b.className = 'btn line'; b.textContent = tr(['Delete', 'मेटाउनुहोस्']); b.addEventListener('click', function () { keepOut(waiting().filter(function (x) { return x.id !== m.id; })); showOut(); }); box.append(q, a, b); status.appendChild(box);
  });
}
async function flush() {
  if (outBusy || !navigator.onLine || !waiting().length) return; outBusy = true;
  var go = async function () {   // one tab at a time, and each message leaves the list as soon as it is sent
    var sent = 0, l = waiting();
    for (var i = 0; i < l.length; i++) { var m = l[i]; if (!waiting().some(function (x) { return x.id === m.id; })) continue; try { await post(new Map(Object.entries(m))); } catch (e) { break; } keepOut(waiting().filter(function (x) { return x.id !== m.id; })); sent++; }
    if (sent && window.siteOffline) siteOffline.tell(tr(['Your saved message has been sent to Bigyan. Thank you!', 'तपाईंको राखिएको सन्देश बिज्ञानलाई पठाइयो। धन्यवाद!']), 10); if (sent) showOut();
  };
  try { await (navigator.locks ? navigator.locks.request('outbox', go) : go()); } catch (e) {} outBusy = false;
}
addEventListener('online', function () { setTimeout(flush, 1500); }); addEventListener('load', function () { setTimeout(flush, 2000); });
document.addEventListener('langchange', showOut);

/* ---------- contact form: sent through web3forms.com (the access key is public by design), with WhatsApp and email buttons if that fails ---------- */
if ($('contactForm')) $('contactForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  var form = this, button = $('contactSubmit'), status = $('contactStatus'), data = new FormData(form), word = button.firstChild, label = word.nodeValue;
  if (data.get('_honey')) return;
  // The form service sometimes never answers, so stop waiting after 12 seconds.
  var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 12000);
  data.delete('_honey');
  if (!navigator.onLine) { clearTimeout(timer); park(data, form); return; }
  button.disabled = true; word.nodeValue = tr(['Sending...', 'पठाउँदै...']);
  status.className = 'note'; status.textContent = tr(['Sending your message...', 'तपाईंको सन्देश पठाउँदै...']);
  try {
    await post(data, stop.signal);
    status.textContent = tr(['Thank you! Your message has been sent successfully.', 'धन्यवाद! तपाईंको सन्देश पठाइयो।']);
    status.className = 'note done'; form.reset();
  } catch (err) {
    console.error('Contact form error:', err);
    status.className = 'note done';
    status.textContent = tr(['The form could not confirm that your message was sent. Your text is still here. Send it another way:', 'तपाईंको सन्देश पुगेको पुष्टि हुन सकेन। तपाईंले लेखेको सन्देश यहीँ छ। अर्को तरिकाबाट पठाउनुहोस्:']);
    var text = data.get('message') + '\n\n— ' + data.get('name') + ' (' + data.get('email') + ')', ways = document.createElement('span');
    ways.className = 'resend';
    [[['Send by WhatsApp', 'व्हाट्सएपबाट पठाउनुहोस्'], 'https://api.whatsapp.com/send?phone=9779765411661&text=' + encodeURIComponent(text)],
     [['Send by SMS', 'SMS बाट पठाउनुहोस्'], sms(text)],
     [['Send by email', 'इमेलबाट पठाउनुहोस्'], 'mailto:bigyanbudha3@gmail.com?subject=' + encodeURIComponent('Portfolio message from ' + data.get('name')) + '&body=' + encodeURIComponent(text)]].forEach(function (w, i) {
      var a = document.createElement('a'); a.className = 'btn'; a.href = w[1]; a.textContent = tr(w[0]);
      if (!i) { a.target = '_blank'; a.rel = 'noopener'; }
      ways.appendChild(a);
    });
    // The request never left the browser, so nothing was sent and it is safe to keep it for later.
    if (err instanceof TypeError) { var later = document.createElement('button'); later.type = 'button'; later.className = 'btn line'; later.textContent = tr(['Keep it and send later', 'राखेर पछि पठाउनुहोस्']); later.addEventListener('click', function () { park(data, form); }); ways.appendChild(later); }
    status.appendChild(ways);
    var why = document.createElement('small'); why.className = 'why';
    why.textContent = tr(['Reason: ', 'कारण: ']) + (err.name === 'AbortError' ? 'no answer after 12 seconds' : err.message);
    status.appendChild(why);
  } finally { clearTimeout(timer); button.disabled = false; word.nodeValue = label; }
});

/* ---------- language: [English text or how it starts, Nepali text] ---------- */
var P = [
["Upper Tawa project", "माथिल्लो तावा आयोजना"],
["Hanumante River research", "हनुमन्ते नदी अनुसन्धान"],
["Home", "गृहपृष्ठ"],
["Calculators", "क्याल्कुलेटर"],
["Search the site", "साइटमा खोज्नुहोस्"],
["Places on a map of Nepal", "नेपालको नक्सामा ठाउँहरू"],
["Where the work took me.", "कामले पुर्‍याएका ठाउँहरू।"],
["My hometown, and the places I have studied, worked and travelled in. Tap a place to see it.", "मेरो गृहजिल्ला, र मैले पढेका, काम गरेका र घुमेका ठाउँहरू। हेर्न कुनै ठाउँ छुनुहोस्।"],
["The map is drawn on this site, so it works without internet. Pins show the district, not the exact spot.", "यो नक्सा यही साइटमा बनाइएको हो, त्यसैले इन्टरनेटबिना चल्छ। चिन्हले जिल्ला देखाउँछ, ठ्याक्कै ठाउँ होइन।"],
["Open in Google Maps", "गुगल म्यापमा खोल्नुहोस्"],
["The Google map needs internet. The map of Nepal on this page works without it.", "गुगल म्यापलाई इन्टरनेट चाहिन्छ। यस पृष्ठको नेपालको नक्सा इन्टरनेटबिना चल्छ।"],
["Run the plant", "विद्युतगृह चलाउनुहोस्"],
["Run the power plant", "विद्युतगृह चलाउनुहोस्"],
["Run the power plant yourself.", "विद्युतगृह आफैँ चलाउनुहोस्।"],
["Move the river from the wettest days to the driest and see what the two turbines do. The flows are from our flow-duration curve for station 602.", "नदीलाई सबैभन्दा भिजेका दिनदेखि सुक्खा दिनसम्म सार्नुहोस् र दुई टर्बाइनले के गर्छन् हेर्नुहोस्। प्रवाह हाम्रो स्टेसन ६०२ को प्रवाह अवधि वक्रबाट लिइएको हो।"],
["How wet is the river?", "नदीमा कति पानी छ?"],
["Wettest", "सबैभन्दा भिजेको"],
["Driest", "सबैभन्दा सुक्खा"],
["Water left in the river", "नदीमा छोडिने पानी"],
["Turbines ready to run", "चल्न तयार टर्बाइन"],
["Both", "दुवै"],
["One (the other is in repair)", "एउटा (अर्को मर्मतमा)"],
["A simple model for learning.", "सिक्नका लागि सरल मोडेल। कुल दक्षता ८६.४३% मा स्थिर राखिएको छ र पाइपको घर्षण प्रवाहको वर्गसँगै घट्छ। आयोजनाको आफ्नै वार्षिक ऊर्जा ३०.७७ GWh हो।"],
["Field kit", "फिल्ड किट"],
["River flow, slope and field notes, with no signal", "नदीको प्रवाह, ढलान र टिपोट, सिग्नल नचाहिने"],
["Three tools for the river bank and the hillside. They run on your phone and need no signal.", "नदी किनार र भिरालोका लागि तीन उपकरण। फोनमै चल्छन् र सिग्नल चाहिँदैन।"],
["Everything you type stays on this device. Nothing is sent anywhere.", "तपाईंले लेखेको सबै यही उपकरणमा रहन्छ। कतै पठाइँदैन।"],
["River flow by float", "तैरने वस्तुबाट नदीको प्रवाह"],
["Slope meter", "ढलान मिटर"],
["Field notebook", "फिल्ड टिपोट"],
["Measure a small river with a tape, a stick and something that floats.", "फित्ता, लट्ठी र तैरने वस्तुले सानो नदी नाप्नुहोस्।"],
["Width of the water", "पानीको चौडाइ"],
["Length the float travels", "तैरने वस्तुले पार गर्ने दूरी"],
["River bed", "नदीको पिँध"],
["Rocky or bouldery (0.8)", "ढुङ्गे (०.८)"],
["Muddy or smooth (0.9)", "हिलो वा चिल्लो (०.९)"],
["Depths across the river, at equal steps", "नदी पार समान दूरीमा गहिराइ"],
["Add a depth", "गहिराइ थप्नुहोस्"],
["Remove one", "एउटा हटाउनुहोस्"],
["Time the float", "तैरने वस्तुको समय"],
["Start", "सुरु"],
["How to measure", "कसरी नाप्ने"],
["How it works", "कसरी काम गर्छ"],
["Choose a straight part of the river", "नदीको सिधा, एकनासको भाग छान्नुहोस् र दुई ठाउँमा चिन्ह लगाउनुहोस्। बीचमा चौडाइ र गहिराइ नाप्नुहोस्। माथिल्लो चिन्हभन्दा अलि माथिबाट सुन्तला वा काठको टुक्रा छोड्नुहोस्। किनारबाट फरक दूरीमा कम्तीमा तीन पटक समय लिनुहोस्, र अड्किएको पटक हटाउनुहोस्।"],
["The surface moves faster than the water below it", "सतहको पानी तलको भन्दा छिटो बग्छ, त्यसैले ढुङ्गे पिँधमा ०.८ र हिलोमा ०.९ ले गुणन गरिन्छ। यी मान अमेरिकी EPA को स्वयंसेवक निर्देशिकाका हुन्। यो विधि मोटामोटी मात्र हो, त्यसैले डिजाइनका लागि करेन्ट मिटर प्रयोग गर्नुहोस्। बाढीमा वा घुँडाभन्दा गहिरो छिटो पानीमा कहिल्यै नपस्नुहोस्।"],
["Lay the phone flat on a straight board on the slope and read the angle.", "ढलानमा सिधा फल्याक राखी त्यसमाथि फोन सुताउनुहोस् र कोण पढ्नुहोस्।"],
["Start the slope meter", "ढलान मिटर सुरु गर्नुहोस्"],
["Hold", "रोकेर राख्नुहोस्"],
["Put in the notebook", "टिपोटमा राख्नुहोस्"],
["No sensor? Type the two distances.", "सेन्सर छैन? दुई दूरी लेख्नुहोस्।"],
["Rise", "उठाइ"],
["Run, measured level", "तेर्सो दूरी"],
["A phone is good to about one degree.", "फोन करिब एक डिग्रीसम्म मात्र ठीक हुन्छ। जाँच्न फल्याक सम्म टेबलमा राख्नुहोस्: शून्य नजिक देखिनुपर्छ। कभर र क्यामेराको उठेको भागले फोन ढल्काउन सक्छ।"],
["Write down what you see, with the time and place.", "देखेको कुरा समय र ठाउँसहित लेख्नुहोस्।"],
["Point or name", "बिन्दु वा नाम"],
["Note", "टिपोट"],
["Save with GPS", "GPS सहित राख्नुहोस्"],
["Save without GPS", "GPS बिना राख्नुहोस्"],
["Save as a CSV file", "CSV फाइलमा राख्नुहोस्"],
["GPS works without internet", "GPS इन्टरनेटबिना पनि चल्छ, तर खुला आकाशमुनि एक वा दुई मिनेट लाग्न सक्छ। CSV फाइल Excel वा GIS मा खुल्छ। ब्राउजरको डाटा मेटाए टिपोट पनि मेटिन्छ, त्यसैले फाइल राख्नुहोस्।"],
["Use these in the calculators.", "यी नतिजा क्याल्कुलेटरमा प्रयोग गर्नुहोस्।"],
["Mark land by GPS in Khaka", "खाकामा GPS ले जग्गा नाप्नुहोस्"],
["Going to a site with no signal? Take the", "सिग्नल नभएको ठाउँ जाँदै हुनुहुन्छ? साथमा लैजानुहोस्:"],
["field kit", "फिल्ड किट"],
["Video", "भिडियो"],
["Watch the 3D video", "थ्रीडी भिडियो हेर्नुहोस्"],
["Project video in 3D", "आयोजनाको थ्रीडी भिडियो"],
["Watch the whole project in 3D.", "पूरै आयोजना थ्रीडीमा हेर्नुहोस्।"],
["A two-minute flight from the catchment down to the powerhouse. A voice explains each part.", "जलाधार क्षेत्रदेखि विद्युतगृहसम्मको दुई मिनेटको उडान। आवाजले हरेक भाग बुझाउँछ।"],
["The video shows the catchment and its streams, the ogee weir and gates, the intake, the settling basin, the headrace pipe, the surge pipe, the penstock, the powerhouse with its two turbines and the tailrace.", "भिडियोमा जलाधार क्षेत्र र यसका खोला, ओजी वियर र गेट, इन्टेक, सेटलिङ बेसिन, हेडरेस पाइप, सर्ज पाइप, पेनस्टक, दुई टर्बाइन भएको विद्युतगृह र टेलरेस देखिन्छन्।"],
["The ground comes from our site survey, with satellite height data around it. The structures follow our AutoCAD layout. The buildings, machines, trees and water are an artist’s view. The voice is computer-made with ElevenLabs. Textures, sky and plants are from Poly Haven (CC0).", "जमिन हाम्रो स्थल सर्वेक्षणबाट र वरपरको भाग उपग्रहको उचाइ तथ्याङ्कबाट बनाइएको हो। संरचनाहरू हाम्रो अटोक्याड लेआउटअनुसार छन्। भवन, मेसिन, रुख र पानी कल्पनाचित्र हुन्। आवाज ElevenLabs बाट कम्प्युटरले बनाएको हो। टेक्स्चर, आकाश र बिरुवाहरू Poly Haven (CC0) बाट लिइएका हुन्।"],
["Nyatapola Temple, Bhaktapur", "न्यातपोल मन्दिर, भक्तपुर"],
["Khwopa Engineering College", "ख्वप इन्जिनियरिङ कलेज"],
["Phewa Lake Kayaking", "फेवातालमा कायाकिङ"],
["Modi Khola Hydroelectric Power Plant Visit", "मोदी खोला जलविद्युत केन्द्र भ्रमण"],
["Snow mountains, Muktinath, Mustang", "हिमाल, मुक्तिनाथ, मुस्ताङ"],
["Muktinath, Mustang", "मुक्तिनाथ, मुस्ताङ"],
["Janaki Mandir", "जानकी मन्दिर"],
["Boat ride, Kulekhani Reservoir", "डुङ्गा यात्रा, कुलेखानी जलाशय"],
["Survey Camp Group", "सर्भे क्याम्प समूह"],
["Irrigation Field Visit, Bagmati Irrigation Project", "सिँचाइ फिल्ड भ्रमण, बागमती सिँचाइ आयोजना"],
["Geology Field Visit, Malekhu", "भूगर्भ फिल्ड भ्रमण, मलेखु"],
["At Shivapuri Nagarjun National Park", "शिवपुरी नागार्जुन राष्ट्रिय निकुञ्जमा"],
["Beyond the drawings.", "नक्साभन्दा बाहिर।"],
["Pause", "रोक्नुहोस्"],
["Play", "चलाउनुहोस्"],
["Project layout", "आयोजनाको लेआउट"],
["Site photos", "स्थलका तस्बिरहरू"],
["26.1 m long", "26.1 m लामो"],
["26.1 m long, 4.5 m high", "26.1 m लामो, 4.5 m अग्लो"],
["8.6 × 4.0 m, water 1.5 m deep", "8.6 × 4.0 m, पानीको गहिराइ 1.5 m"],
["33.1 × 9.82 m, 20.93 m high", "33.1 × 9.82 m, 20.93 m अग्लो"],
["Weir crest level", "वियरको माथिल्लो सतह"],
["Turbine axis level", "टर्बाइनको अक्षको सतह"],
["Net head at design flow", "डिजाइन प्रवाहमा खुद हेड"],
["Energy in a year", "एक वर्षको ऊर्जा"],
["Plant factor", "प्लान्ट फ्याक्टर"],
["159.51 m", "१५९.५१ m"],
["30.77 GWh", "३०.७७ GWh"],
["69.8 %", "६९.८ %"],
["Settling basin", "सेटलिङ बेसिन"],
["38 m long", "38 m लामो"],
["Surge pipe", "सर्ज पाइप"],
["29 m high", "29 m अग्लो"],
["Pipe route and tailrace", "पाइपको मार्ग र टेलरेस"],
["Structures", "संरचनाहरू"],
["River", "नदी"],
["The structures and the pipe route come from our AutoCAD layout, drawn on the surveyed ground. The model is simplified and is not for design use.", "संरचना र पाइपको मार्ग हाम्रो AutoCAD लेआउटबाट लिई नापिएको जमिनमाथि देखाइएको हो। यो सरल बनाइएको मोडेल हो, डिजाइनका लागि होइन।"],
["3D site", "3D स्थल"],
["Flood", "बाढी"],
["Maps", "नक्सा"],
["Photos", "तस्बिर"],
["What we designed.", "हामीले गरेको डिजाइन।"],
["The headworks plan and main dimensions of our final design. River water enters at the right.", "हेडवर्क्सको प्लान र हाम्रो अन्तिम डिजाइनका मुख्य नापहरू। नदीको पानी दायाँबाट आउँछ।"],
["Headworks", "हेडवर्क्स"],
["To the powerhouse", "विद्युतगृहसम्म"],
["Undersluice", "अन्डरस्लुइस"],
["2 openings, 1.5 × 2.7 m", "2 वटा ढोका, 1.5 × 2.7 m"],
["Intake", "इन्टेक"],
["2 openings, 1.5 × 1.5 m", "2 वटा ढोका, 1.5 × 1.5 m"],
["Gravel trap", "ग्राभेल ट्र्याप"],
["Approach culvert", "एप्रोच कल्भर्ट"],
["1.8 × 1.77 m, 14 m long", "1.8 × 1.77 m, 14 m लामो"],
["2 bays, 5.0 m wide and 38 m long", "2 खण्ड, 5.0 m चौडा र 38 m लामो"],
["Headpond", "हेडपोन्ड"],
["Headrace pipe", "हेडरेस पाइप"],
["1.7 m diameter, 2768 m long", "1.7 m व्यास, 2768 m लामो"],
["Stilling basin", "स्टिलिङ बेसिन"],
["USBR Type III, 10.14 m long", "USBR Type III, 10.14 m लामो"],
["2.5 m diameter, 29 m high", "2.5 m व्यास, 29 m अग्लो"],
["1.4 m diameter, 395 m long", "1.4 m व्यास, 395 m लामो"],
["Tailrace canal", "टेलरेस नहर"],
["2.38 × 1.69 m, 70.4 m long", "2.38 × 1.69 m, 70.4 m लामो"],
["Testing the 100-year flood.", "१०० वर्षे बाढीको परीक्षण।"],
["We modelled the river in HEC-RAS at both ends of the scheme. Darker blue means deeper water in the Q100 flood. Orange is our pipe route and tailrace, and black shows our structures.", "आयोजनाका दुवै छेउमा नदीलाई हामीले HEC-RAS मा मोडेल गर्‍यौं। गाढा निलोले Q100 बाढीमा बढी गहिरो पानी देखाउँछ। सुन्तला रङ हाम्रो पाइपको मार्ग र टेलरेस हो, र कालोले हाम्रा संरचना देखाउँछ।"],
["At the intake. The deepest water is 4.6 m.", "इन्टेकमा। सबैभन्दा गहिरो पानी 4.6 m छ।"],
["At the powerhouse. The deepest water is 6.4 m.", "विद्युतगृहमा। सबैभन्दा गहिरो पानी 6.4 m छ।"],
["On site.", "आयोजना स्थलमा।"],
["Photographs from our site visits.", "हाम्रो स्थलगत भ्रमणका तस्बिरहरू।"],
["Previous", "अघिल्लो"],
["Next", "अर्को"],
["Close", "बन्द गर्नुहोस्"],
["The river between boulders and a rock wall", "नदी, ठूला ढुङ्गा र चट्टानको भित्ता"],
["Boulder riverbed with farm terraces beside it", "ढुङ्गे नदीतल र छेउका खेतका गरा"],
["Field vehicles in the riverbed below a suspension bridge", "झोलुङ्गे पुलमुनि नदीतलमा फिल्ड गाडीहरू"],
["A river bend beside a suspension bridge", "झोलुङ्गे पुल नजिकैको नदीको घुम्ती"],
["Rice terraces above the river", "नदीमाथिका धानका गरा"],
["Newly planted rice fields and a house", "भर्खर रोपेको धानखेत र घर"],
["A suspension bridge over a side stream", "खोल्सीमाथिको झोलुङ्गे पुल"],
["Exposed rock along the bank", "किनारमा देखिएको चट्टान"],
["A track down to the riverbed", "नदीतलसम्म झर्ने कच्ची बाटो"],
["Tamur River (684)", "तमोर नदी (684)"],
["Rain and river stations", "वर्षा र नदी मापन स्टेशन"],
["Station map", "स्टेशन नक्सा"],
["Thiessen polygons", "थिसेन पोलिगन"],
["The largest reference catchment, measured at Majhitar.", "सबैभन्दा ठूलो सन्दर्भ जलाधार, माझीटारमा मापन गरिएको।"],
["Rain gauges and river gauging stations around the intake catchment.", "इन्टेक जलाधार वरपरका वर्षा मापन र नदी मापन स्टेशनहरू।"],
["Thiessen polygons share the intake catchment between rain stations, to work out its average rainfall. Station 1404 covers about 40 km² in the north and station 1406 about 52 km² in the south.", "थिसेन पोलिगनले औसत वर्षा निकाल्न इन्टेक जलाधारलाई वर्षा मापन स्टेशनहरूबीच बाँड्छ। स्टेशन 1404 ले उत्तरतिर करिब 40 km² र स्टेशन 1406 ले दक्षिणतिर करिब 52 km² ओगट्छ।"],
["Rainfall", "वर्षा"],
["Our project", "हाम्रो आयोजना"],
["The intake catchment is 91.06 km². At the powerhouse it grows to 105.67 km². Background image: Earthstar Geographics.", "इन्टेक जलाधार 91.06 km² छ। विद्युतगृहमा पुग्दा यो 105.67 km² हुन्छ। पृष्ठभूमि तस्बिर: Earthstar Geographics."],
["Catchment maps", "जलाधार नक्साहरू"],
["Project site in 3D", "3D मा आयोजना स्थल"],
["Catchments we compared.", "हामीले तुलना गरेका जलाधारहरू।"],
["Our maps from ArcGIS Pro. We estimated the flow of the Tawa Khola from nearby rivers that have gauging stations.", "ArcGIS Pro मा बनाएका हाम्रा नक्साहरू। तावा खोलाको प्रवाह हामीले नजिकैका मापन स्टेशन भएका नदीहरूबाट अनुमान गर्‍यौं।"],
["4 reference rivers", "४ सन्दर्भ नदी"],
["Elevations in metres. The maps are drawn in latitude and longitude, so their scale bars are approximate. Select the map to open it full size.", "उचाइ मिटरमा छ। नक्साहरू अक्षांश र देशान्तरमा बनाइएकाले स्केल बार अनुमानित हुन्। ठूलो आकारमा हेर्न नक्सा छान्नुहोस्।"],
["All catchments", "सबै जलाधार"],
["The project and its reference stations. Tamur River (station 684) is the largest, at 4382.98 km².", "आयोजना र यसका सन्दर्भ स्टेशनहरू। तमोर नदी (स्टेशन 684) सबैभन्दा ठूलो छ, 4382.98 km²।"],
["Sabhaya Khola (602)", "सभाया खोला (602)"],
["Station 602 gave the design flow we adopted, 3.72 m³/s.", "हामीले लिएको डिजाइन प्रवाह 3.72 m³/s स्टेशन 602 बाट आएको हो।"],
["Hinwa Khola (602.5)", "हिन्वा खोला (602.5)"],
["A reference catchment next to Sabhaya Khola.", "सभाया खोलासँगै जोडिएको सन्दर्भ जलाधार।"],
["Puwa Khola (730)", "पुवा खोला (730)"],
["A reference catchment in Ilam, close in size to ours.", "इलामको सन्दर्भ जलाधार, आकारमा हाम्रोसँग मिल्दोजुल्दो।"],
["Tawa Khola at the powerhouse", "विद्युतगृहमा तावा खोला"],
["Everything that drains to the powerhouse site, including the 91.06 km² intake catchment.", "विद्युतगृहसम्म बग्ने सबै क्षेत्र, 91.06 km² को इन्टेक जलाधारसहित।"],
["Walk the project site in 3D.", "आयोजना स्थल 3D मा हेर्नुहोस्।"],
["Made from the topographic survey map of our site: 36,854 surveyed points along the Tawa River. Heights are true to scale.", "हाम्रो आयोजना स्थलको टोपोग्राफिक सर्भे नक्साबाट बनाइएको: तावा नदी वरपर ३६,८५४ नापिएका बिन्दुहरू। उचाइ वास्तविक अनुपातमै छ।"],
["Whole site", "पूरै क्षेत्र"],
["Intake end", "इन्टेकतिर"],
["Powerhouse end", "विद्युतगृहतिर"],
["Drag to turn the model.", "घुमाउन तान्नुहोस्।"],
["Walk down the river", "नदीसँगै तल जानुहोस्"],
["River profile", "नदीको प्रोफाइल"],
["Valley cross-section, looking downstream", "उपत्यकाको क्रस-सेक्सन, तलतिर हेर्दा"],
["Go to About", "मेरो बारेमा"],
["Go to Skills", "सीपहरूमा जानुहोस्"],
["Go to Projects", "परियोजनामा जानुहोस्"],
["Go to Education and research", "शिक्षा र अनुसन्धानमा जानुहोस्"],
["Go to Resume", "CV मा जानुहोस्"],
["Go to Contact", "सम्पर्कमा जानुहोस्"],
["Open CV (PDF)", "CV खोल्नुहोस् (PDF)"],
["Email Bigyan", "इमेल पठाउनुहोस्"],
["Open AI assistant", "AI सहायक खोल्नुहोस्"],
["Fourteen tools, from hydropower to land area", "जलविद्युतदेखि जग्गाको क्षेत्रफलसम्म चौध उपकरण"],
["Fourteen quick checks for water, structures", "पानी, संरचना, परिमाण, माटो र जग्गाका चौध छिटो हिसाब। कुनै पनि मान बदल्नुहोस्, नतिजा र चित्र तुरुन्तै बदलिन्छ।"],
["Khaka workbench", "खाका वर्कबेन्च"],
["RCC design, estimates, survey and exam practice", "RCC डिजाइन, लागत अनुमान, सर्वेक्षण र परीक्षा अभ्यास"],
["For RCC design, bar schedules, estimates and survey work, use the", "RCC डिजाइन, छडको सूची, लागत अनुमान र सर्वेक्षणका लागि यो प्रयोग गर्नुहोस्: "],
["Soil and land", "माटो र जग्गा"],
["Brick wall", "इँटाको गारो"],
["Bricks, cement and sand for a wall.", "गारोका लागि इँटा, सिमेन्ट र बालुवा।"],
["Wall length", "गारोको लम्बाइ"],
["Wall height", "गारोको उचाइ"],
["Wall thickness", "गारोको मोटाइ"],
["Half brick (110 mm)", "आधा इँटा (110 mm)"],
["One brick (230 mm)", "एक इँटा (230 mm)"],
["One and a half brick (350 mm)", "डेढ इँटा (350 mm)"],
["Doors and windows", "ढोका र झ्याल"],
["Mortar mix", "मसलाको मिश्रण"],
["Bricks = wall volume", "इँटा = गारोको आयतन ÷ (0.24 × 0.12 × 0.065)"],
["Uses a 230 × 110 × 55 mm brick", "230 × 110 × 55 mm को इँटा र 10 mm मसलाको जोर्नी मानिएको छ। इँटाले नभरेको भाग मसला हो र सुक्खा आयतन त्यसको १.३३ गुणा मानिएको छ। ५० केजीको एक बोरा सिमेन्ट ०.०३४७ m³ मानिएको छ। प्लास्टर समावेश छैन।"],
["Soil bearing capacity", "माटोको भार क्षमता"],
["The load a shallow footing can put", "माटोको बलका आधारमा सतही फुटिङले दिन सक्ने भार।"],
["Footing shape", "फुटिङको आकार"],
["Square", "वर्गाकार"],
["Long strip", "लामो पट्टी"],
["Footing width", "फुटिङको चौडाइ"],
["Footing depth", "फुटिङको गहिराइ"],
["Soil cohesion", "माटोको कोहेजन"],
["Friction angle", "घर्षण कोण"],
["Soil unit weight", "माटोको एकाइ तौल"],
["Safety factor", "सुरक्षा गुणाङ्क"],
["General bearing capacity equation", "Vesic गुणाङ्कसहितको सामान्य भार क्षमता समीकरण, बीचमा ठाडो भार पर्ने समतल फुटिङका लागि। पानीको सतह फुटिङभन्दा धेरै तल मानिएको छ। भासिने जाँच गरिएको छैन, जुन डिजाइनमा प्रायः निर्णायक हुन्छ। माटो परीक्षणका मान प्रयोग गर्नुहोस्।"],
["Earth pressure on a wall", "गारोमा माटोको चाप"],
["The sideways push of soil", "रिटेनिङ वालमा माटोले छेउबाट दिने चाप।"],
["Surcharge on top", "माथिको थप भार"],
["Rankine active pressure for dry soil", "कोहेजन नभएको सुक्खा माटो, ठाडो चिल्लो गारो र पछाडि समतल जमिनका लागि Rankine सक्रिय चाप। पानीको चाप र भूकम्पको भार समावेश छैनन्, र दुवै ठूलो हुन सक्छन्। गारोपछाडि पानी निकासको व्यवस्था गर्नुहोस्।"],
["Land area in Nepali units", "नेपाली एकाइमा जग्गाको क्षेत्रफल"],
["Change between ropani, aana", "रोपनी, आना, बिघा, कट्ठा, वर्ग मिटर र अन्य एकाइ बदल्नुहोस्।"],
["Area", "क्षेत्रफल"],
["Unit", "एकाइ"],
["Ropani", "रोपनी"],
["Aana", "आना"],
["Bigha", "बिघा"],
["Kattha", "कट्ठा"],
["Dhur", "धुर"],
["Square metre", "वर्ग मिटर"],
["Square foot", "वर्ग फिट"],
["Hectare", "हेक्टर"],
["Acre", "एकर"],
["1 ropani = 16 aana = 5476 ft²", "१ रोपनी = १६ आना = ५४७६ ft²"],
["1 bigha = 20 kattha = 72900 ft²", "१ बिघा = २० कट्ठा = ७२९०० ft²"],
["One aana is 4 paisa", "एक आना ४ पैसा र एक पैसा ४ दाम हुन्छ। एक कट्ठा २० धुर हुन्छ। पहाडमा रोपनी र तराईमा बिघा चल्छ। कानुनी कामका लागि जग्गाधनी प्रमाणपुर्जामा लेखिएको क्षेत्रफल प्रयोग गर्नुहोस्।"],
["Try the weir calculator", "वियर क्याल्कुलेटर चलाउनुहोस्"],
["Try the hydropower calculator", "जलविद्युत क्याल्कुलेटर चलाउनुहोस्"],
["Try the earthwork calculator", "माटो काम क्याल्कुलेटर चलाउनुहोस्"],
["Water and hydropower", "पानी र जलविद्युत"],
["Structures and quantities", "संरचना र परिमाण"],
["Penstock and net head", "पेनस्टक र खुद हेड"],
["Take the friction and bend losses away", "कुल हेडबाट घर्षण र मोडका क्षति घटाएर खुद हेड निकाल्नुहोस्।"],
["Pipe diameter", "पाइपको व्यास"],
["Pipe length", "पाइपको लम्बाइ"],
["Pipe material", "पाइपको सामग्री"],
["New welded steel (0.045 mm)", "नयाँ वेल्डेड स्टिल (0.045 mm)"],
["Older steel (0.3 mm)", "पुरानो स्टिल (0.3 mm)"],
["Concrete (0.6 mm)", "कंक्रिट (0.6 mm)"],
["Sum of minor loss factors K", "साना क्षति गुणाङ्क K को जोड"],
["Use in Hydropower", "जलविद्युतमा प्रयोग गर्नुहोस्"],
["Friction factor f comes from", "घर्षण गुणाङ्क f करिब २० °C को पानीमा Swamee-Jain समीकरणबाट आउँछ। मोड, भल्भ र प्रवेशका क्षति K × V² ÷ 2g ले थपिन्छ। नहर, सुरुङ वा फोरबेका क्षति समावेश छैनन्।"],
["Peak runoff", "अधिकतम बहाव"],
["Peak flow from a small catchment", "सानो जलाधारको अधिकतम प्रवाह, र पानी आइपुग्न लाग्ने समय।"],
["Catchment area", "जलाधार क्षेत्रफल"],
["Runoff coefficient", "बहाव गुणाङ्क"],
["Rainfall intensity", "वर्षाको तीव्रता"],
["Longest stream length", "सबैभन्दा लामो खोलाको लम्बाइ"],
["Drop along the stream", "खोलाको उचाइ फरक"],
["This is the rational method", "यो साना जलाधारका लागि र्‍यासनल विधि हो। सङ्केन्द्रण समय Kirpich समीकरणबाट मिनेटमा आउँछ। त्यति नै समय पर्ने वर्षाको तीव्रता प्रयोग गर्नुहोस्।"],
["Open channel", "खुला नहर"],
["Flow in a trapezoidal, rectangular", "समलम्ब, आयताकार वा त्रिभुजाकार नहरको प्रवाह, वा चाहिने गहिराइ।"],
["Water depth", "पानीको गहिराइ"],
["Bottom width", "तल्लो चौडाइ"],
["Side slope, horizontal to 1 vertical", "किनारको भिरालो (१ ठाडोमा तेर्सो)"],
["Bed slope, 1 in", "तलको भिरालो, १ :"],
["Channel surface", "नहरको सतह"],
["Smooth concrete (0.013)", "चिल्लो कंक्रिट (0.013)"],
["Rough concrete (0.017)", "खस्रो कंक्रिट (0.017)"],
["Clean earth (0.025)", "सफा माटो (0.025)"],
["Stone masonry or gravel (0.030)", "ढुङ्गाको गारो वा ग्राभेल (0.030)"],
["Natural stream (0.040)", "प्राकृतिक खोला (0.040)"],
["Manning equation for steady", "स्थिर र एकनास प्रवाहका लागि Manning समीकरण। आयताकार नहरका लागि किनारको भिरालो ० र त्रिभुजाकारका लागि तल्लो चौडाइ ० राख्नुहोस्। डिजाइनमा फ्रीबोर्ड थप्नुहोस्।"],
["Simply supported beam", "सिम्प्ली सपोर्टेड बिम"],
["Largest moment, shear and deflection", "आयताकार बिमको अधिकतम मोमेन्ट, सियर र झुकाइ।"],
["Span", "स्प्यान"],
["Uniform load", "समान भार"],
["Point load at midspan", "बीचको बिन्दु भार"],
["Elastic modulus", "इलास्टिक मोडुलस"],
["Beam width", "बिमको चौडाइ"],
["Beam depth", "बिमको गहिराइ"],
["Deflection = 5wL⁴ ÷ 384EI", "झुकाइ = 5wL⁴ ÷ 384EI + PL³ ÷ 48EI, चिरा नपरेको पूरा सेक्सन मानेर। दीर्घकालीन क्रिप, चिरा र लोड फ्याक्टर समावेश छैनन्। M25 कंक्रिटका लागि सामान्य अल्पकालीन मान 25000 MPa हो।"],
["Concrete materials", "कंक्रिट सामग्री"],
["Cement, sand, aggregate and water", "स्ल्याब, फुटिङ वा बिमका लागि सिमेन्ट, बालुवा, गिटी र पानी।"],
["Length", "लम्बाइ"],
["Width", "चौडाइ"],
["Thickness", "मोटाइ"],
["Concrete mix", "कंक्रिट मिश्रण"],
["Wastage", "खेर जाने अंश"],
["Water-cement ratio", "पानी-सिमेन्ट अनुपात"],
["Dry volume = wet volume × 1.54", "सुक्खा आयतन = भिजेको आयतन × 1.54"],
["The dry volume is shared", "सुक्खा आयतन मिश्रण अनुपातमा बाँडिन्छ। ५० केजीको एक बोरा सिमेन्ट ०.०३४७ m³ मानिएको छ। नोमिनल मिश्रण साना कामका लागि हो; महत्त्वपूर्ण संरचनामा डिजाइन मिश्रण प्रयोग गर्नुहोस्।"],
["Steel bar weight", "डण्डीको तौल"],
["Weight and cost of reinforcement bars.", "डण्डीको तौल र लागत।"],
["Bar diameter", "डण्डीको व्यास"],
["Number of bars", "डण्डी सङ्ख्या"],
["Length of each bar", "प्रत्येक डण्डीको लम्बाइ"],
["Rate (optional)", "दर (ऐच्छिक)"],
["Weight per metre = d² ÷ 162", "प्रति मिटर तौल = d² ÷ 162"],
["d is the bar diameter in mm", "d डण्डीको व्यास mm मा हो र नतिजा kg/m मा आउँछ। ल्याप, हुक र खेर जाने भाग आफैँले लम्बाइमा थप्नुहोस्।"],
["Canal and trench earthwork", "नहर र ट्रेन्चको माटो काम"],
["Digging volume for a canal or trench", "नहर वा ट्रेन्च खन्ने आयतन र माटो लैजान चाहिने ट्रकका खेप।"],
["Depth", "गहिराइ"],
["Bulking of loose soil", "खुकुलो माटो फुल्ने अंश"],
["Truck size", "ट्रकको क्षमता"],
["The section is taken as the same", "पूरा लम्बाइमा सेक्सन उस्तै मानिएको छ। असमान जमिनमा लम्बाइ टुक्रा गरेर हिसाब जोड्नुहोस्। बल्किङ भनेको खनेपछि माटो कति फुल्छ भन्ने हो।"],
["Tools", "उपकरण"],
["Final year project", "अन्तिम वर्षको परियोजना"],
["Upper Tawa Khola hydropower study", "माथिल्लो तावा खोला जलविद्युत अध्ययन"],
["Engineering calculators", "इन्जिनियरिङ क्याल्कुलेटर"],
["Research", "अनुसन्धान"],
["CV", "बायोडाटा (CV)"],
["Read it here or download the PDF", "यहीँ हेर्नुहोस् वा PDF डाउनलोड गर्नुहोस्"],
["A run-of-river hydropower study in Taplejung", "ताप्लेजुङमा रन-अफ-रिभर जलविद्युत अध्ययन। म पाँच जनाको टोलीको नेतृत्व गर्छु।"],
["See the full project", "पूरा परियोजना हेर्नुहोस्"],
["Project figures", "परियोजनाका मुख्य तथ्याङ्क"],
["3.72 m³/s", "३.७२ m³/s"],
["Design flow, 40% exceedance", "डिजाइन प्रवाह, ४०% अधिकता"],
["Gross head is the weir crest level minus", "कुल हेड भनेको वियरको माथिल्लो सतहबाट टर्बाइनको अक्षको सतह घटाउँदा आउने मान हो। जलमार्गका क्षति घटाएपछि बाँकी रहने हेड खुद हेड हो।"],
["How we studied it", "हामीले कसरी अध्ययन गऱ्यौँ"],
["Catchment", "जलाधार"],
["Delineated from a DEM in ArcGIS Pro", "ArcGIS Pro मा DEM बाट सीमाङ्कन"],
["We measured basin length", "हामीले बेसिनको लम्बाइ, नदीको लम्बाइ, ड्रेनेज घनत्व र सङ्केन्द्रण समय निकाल्यौँ।"],
["Flow-duration curves from 4 reference stations", "४ सन्दर्भ स्टेसनबाट प्रवाह अवधि वक्र"],
["Stations 602, 602.5, 684 and 730.", "स्टेसन 602, 602.5, 684 र 730। PCAR र CAR विधि तुलना गरी ३.७२ m³/s लियौँ।"],
["Hydraulics", "हाइड्रोलिक्स"],
["Modelled in HEC-RAS", "HEC-RAS मा मोडलिङ"],
["We ran the 100-year flood at the intake", "हामीले इन्टेक र विद्युतगृहमा १०० वर्षे बाढीको मोडेल चलायौँ।"],
["Layout", "लेआउट"],
["Drawn in AutoCAD", "AutoCAD मा तयार"],
["A layout of the 5.03 MW scheme.", "५.०३ MW योजनाको लेआउट।"],
["A generic run-of-river layout labelled with figures from our study", "हाम्रो अध्ययनका तथ्याङ्क राखिएको सामान्य रन-अफ-रिभर लेआउट। सांकेतिक चित्र, नापअनुसार होइन।"],
["Try the numbers yourself.", "आफैँ हिसाब गरी हेर्नुहोस्।"],
["Open the calculators", "क्याल्कुलेटर खोल्नुहोस्"],
["Ask about this project", "यस परियोजनाबारे सोध्नुहोस्"],
["How much power a flow and head can give", "प्रवाह र हेडबाट कति बिजुली निस्कन्छ र वर्षमा कति ऊर्जा बन्छ।"],
["Find", "के निकाल्ने"],
["Power", "विद्युत क्षमता"],
["Flow", "प्रवाह"],
["Net head", "खुद हेड"],
["Head", "हेड"],
["Target power", "लक्षित क्षमता"],
["Overall efficiency", "समग्र दक्षता"],
["Plant factor", "प्लान्ट फ्याक्टर"],
["Tariff (optional)", "बिजुलीको दर (ऐच्छिक)"],
["Copy result", "नतिजा कपी गर्नुहोस्"],
["Reset", "सुरुको मान"],
["Formula and notes", "सूत्र र टिप्पणी"],
["P is power in kW, Q is flow", "P क्षमता (kW), Q प्रवाह (m³/s), H खुद हेड (m) र η टर्बाइन, जेनेरेटर र ट्रान्सफर्मरको संयुक्त दक्षता हो। वार्षिक ऊर्जा = P × ८७६० घण्टा × प्लान्ट फ्याक्टर।"],
["Catchment-area ratio", "जलाधार क्षेत्रफल अनुपात"],
["Estimate flow at a site with no gauge", "नजिकको मापन गरिएको नदीबाट मापन नभएको स्थानको प्रवाह अनुमान गर्नुहोस्।"],
["Flow at the gauged station", "मापन स्टेसनको प्रवाह"],
["Catchment of the gauged station", "मापन स्टेसनको जलाधार"],
["Catchment of your site", "तपाईंको स्थानको जलाधार"],
["Exponent n", "घाताङ्क n"],
["Works best when the two catchments", "दुवै जलाधार नजिक भएमा र वर्षा, उचाइ र भू-आवरण मिल्दोजुल्दो भएमा राम्रो काम गर्छ। सामान्यतया क्षेत्रफल अनुपात ०.५ देखि १.५ भित्र राखिन्छ।"],
["Ogee weir", "ओजी वियर"],
["Flow over an ogee crest, or the head it needs", "ओजी वियरमाथिको प्रवाह वा चाहिने हेड, पियर र अबटमेन्टअनुसार मिलाइएको प्रभावकारी लम्बाइसहित।"],
["Design flow", "डिजाइन प्रवाह"],
["Clear crest length", "क्रेस्टको खुद लम्बाइ"],
["Head over the crest", "क्रेस्टमाथिको हेड"],
["Discharge coefficient", "डिस्चार्ज गुणाङ्क"],
["Number of piers", "पियर सङ्ख्या"],
["Pier shape", "पियरको आकार"],
["Square, rounded corners (0.02)", "चारपाटे, गोलो कुना (0.02)"],
["Round nose (0.01)", "गोलो नोज (0.01)"],
["Pointed nose (0)", "चुच्चो नोज (0)"],
["Abutment shape", "अबटमेन्टको आकार"],
["Square (0.20)", "चारपाटे (0.20)"],
["Rounded (0.10)", "गोलाकार (0.10)"],
["Streamlined (0)", "धारारेखित (0)"],
["H is the total head over the crest", "H प्रवाहको वेगसहितको क्रेस्टमाथिको कुल हेड हो। L पियरको चौडाइ बाहेकको खुद लम्बाइ हो। C मेट्रिक एकाइमा छ: ठाडो अगाडिको भाग भएको अग्लो ओजी वियरमा डिजाइन हेडमा करिब २.२ हुन्छ, होचो वियर वा कम हेडमा घट्छ। हेड निकाल्दा प्रभावकारी लम्बाइको हिसाब नमिलेसम्म दोहोऱ्याइन्छ। क्रेस्टको आकार H लाई डिजाइन हेड मानेर निकालिएको WES वक्र हो, x र y मिटरमा।"],
["For study and early checks only", "अध्ययन र प्रारम्भिक जाँचका लागि मात्र। अन्तिम डिजाइन पूर्ण गणना र सम्बन्धित मापदण्डबाट पुष्टि गर्नुहोस्।"],
["Education, research and field work.", "शिक्षा, अनुसन्धान र फिल्ड अनुभव।"],
["Education", "शिक्षा"],
["Khwopa Engineering College, Purbanchal University", "ख्वप इन्जिनियरिङ कलेज, पूर्वाञ्चल विश्वविद्यालय, भक्तपुर। मे २०२७ मा स्नातक सम्पन्न हुने अपेक्षा।"],
["B.E. Civil Engineering", "सिभिल इन्जिनियरिङमा स्नातक (B.E.)"],
["+2 Science, Computer Science", "+२ विज्ञान, कम्प्युटर विज्ञान"],
["Khwopa Secondary School", "ख्वप माध्यमिक विद्यालय"],
["Training and activities", "तालिम र गतिविधि"],
["Survey camp", "सर्वेक्षण शिविर"],
["13-day academic survey camp.", "१३ दिने शैक्षिक सर्वेक्षण शिविर।"],
["AutoCAD professional training", "AutoCAD व्यावसायिक तालिम"],
["30 hours, Khwopa Engineering College.", "३० घण्टा, ख्वप इन्जिनियरिङ कलेज।"],
["Winner, Khwopa Quiz Contest", "विजेता, ख्वप क्विज प्रतियोगिता"],
["Civil Engineering Department, Khwopa", "सिभिल इन्जिनियरिङ विभाग, ख्वप इन्जिनियरिङ कलेज।"],
["Volunteer, Aarohan 2.0", "स्वयंसेवक, आरोहण २.०"],
["Supported event management", "दुई दिने राष्ट्रिय प्रदर्शनीको व्यवस्थापनमा सहयोग।"],
["2022 – 2027", "२०२२ – २०२७"],
["2020 – 2022", "२०२० – २०२२"],
["Mar 2025", "मार्च २०२५"],
["Sep – Oct 2024", "सेप्टेम्बर – अक्टोबर २०२४"],
["Sep 2023", "सेप्टेम्बर २०२३"],
["Jul 2026", "जुलाई २०२६"],
["Research · Ongoing", "अनुसन्धान · जारी"],
["Hanumante River water quality", "हनुमन्ते नदीको पानीको गुणस्तर"],
["Study of the physicochemical", "भक्तपुरको प्रदूषित हनुमन्ते नदीको भौतिक-रासायनिक मापदण्डको सुक्खा र वर्षा याममा गरिने अध्ययन। म ४ सदस्यीय अनुसन्धान टोलीमा छु।"],
["What we test", "हामी के जाँच्छौं"],
["Temperature", "तापक्रम"],
["Nitrate", "नाइट्रेट"],
["Phosphate", "फस्फेट"],
["What it leads to", "यसबाट के आउँछ"],
["GIS maps of the critical pollutants", "मुख्य प्रदूषकका GIS नक्सा, जसले ठाउँ र मौसमअनुसार प्रदूषण कसरी फैलिन्छ भन्ने देखाउँछन्।"],
["Languages", "भाषा"],
["Nepali (native), English", "नेपाली (मातृभाषा), अङ्ग्रेजी (व्यावसायिक), हिन्दी (बोलचाल)"],
["Team leader, group of 5.", "५ सदस्यीय टोलीको नेतृत्व।"],
["I coordinate milestones and documentation", "जलविज्ञान, हाइड्रोलिक्स र लेआउट डिजाइनका काम र अभिलेखको समन्वय गर्छु।"],
["Civil 3D (learning)", "Civil 3D (सिक्दै)"],
["From Data to Design","तथ्याङ्कदेखि डिजाइनसम्म, डिजाइनदेखि वास्तविक कार्यान्वयनसम्म।"],
["Open to internships · 2027","इन्टर्नसिपका लागि खुला · २०२७"],
["Civil engineering student · Nepal · Expected","सिभिल इन्जिनियरिङ विद्यार्थी · नेपाल · स्नातक सम्पन्न हुने अपेक्षा मे २०२७"],
["I'm Bigyan Budha, a civil engineering student","म बिज्ञान बुढा, जलविज्ञान, जलविद्युत, हेडवर्क्स डिजाइन, GIS र परिमाण अनुमानमा केन्द्रित सिभिल इन्जिनियरिङ विद्यार्थी हुँ। म फिल्ड डेटा र इन्जिनियरिङ गणनालाई स्पष्ट, व्यावहारिक र जाँच गर्न मिल्ने नतिजामा बदल्छु।"],
["View CV","CV हेर्नुहोस्"],
["Download CV","CV डाउनलोड गर्नुहोस्"],
["Open CV","CV खोल्नुहोस्"],
["View LinkedIn","लिङ्क्डइन हेर्नुहोस्"],
["Scheme","आयोजना खाका"],
["Resume","बायोडाटा"],
["Catchment terrain from my DEM","मेरो DEM बाट बनाइएको जलाधारको भू-आकृति, उचाइ बढाएर देखाइएको। खोलाहरू तपाईंकै ब्राउजरमा उच्च ठाउँबाट तलतिर पछ्याइएका हुन्। घुमाउन तान्नुहोस्, भारी वर्षाका लागि ट्याप गर्नुहोस्।"],
["Stop rain","वर्षा रोक्नुहोस्"],["Start rain","वर्षा सुरु गर्नुहोस्"],
["Menu","मेनु"],
["Ask me","सोध्नुहोस्"],
["Skip to content","मुख्य सामग्रीमा जानुहोस्"],
["Upper Tawa intake catchment","माथिल्लो तावा इन्टेक जलाधार"],
["Intake catchment","इन्टेक जलाधार"],
["The powerhouse has two turbines. Each one is a vertical 2-jet Pelton of 2.52 MW.","विद्युतगृहमा दुई टर्बाइन छन्। हरेक टर्बाइन २.५२ MW को ठाडो २-जेट पेल्टन हो।"],
["Run-of-River","रन-अफ-रिभर"],
["Hydropower project type","जलविद्युत आयोजनाको प्रकार"],
["GIS & watershed analysis","GIS र जलाधार विश्लेषण"],
["Engineering data workflows","इन्जिनियरिङ डेटा प्रक्रिया"],
["A civil engineering student building practical","जलस्रोत, पूर्वाधार, GIS र इन्जिनियरिङ गणनामा व्यावहारिक अनुभव बनाउँदै गरेको सिभिल इन्जिनियरिङ विद्यार्थी।"],
["Engineering","इन्जिनियरिङ"],
["Estimation & Quantity","अनुमान र परिमाण"],
["GIS, CAD & Computation","GIS, CAD र गणना"],
["Hydropower feasibility","जलविद्युत सम्भाव्यता"],
["Watershed analysis","जलाधार विश्लेषण"],
["Headworks design","हेडवर्क्स डिजाइन"],
["Rate analysis","दर विश्लेषण"],
["Earthwork quantities","माटोको कामको परिमाण"],
["Surveying software","सर्वेक्षण सफ्टवेयर"],
["Final Year Project · Pre-Feasibility","अन्तिम वर्षको परियोजना · पूर्व-सम्भाव्यता अध्ययन"],
["A run-of-river hydropower pre-feasibility","नेपालको ताप्लेजुङमा रन-अफ-रिभर जलविद्युतको पूर्व-सम्भाव्यता अध्ययन। GIS र जलवैज्ञानिक विश्लेषण सम्पन्न भइसकेको छ, प्राविधिक र आर्थिक मूल्याङ्कन जारी छ।"],
["Work completed","सम्पन्न काम"],
["Technical focus","प्राविधिक केन्द्र"],
["Catchment delineation and GIS mapping","जलाधार सीमाङ्कन र GIS नक्साङ्कन"],
["DEM-based morphometric analysis","DEM मा आधारित आकारमितीय विश्लेषण"],
["Rainfall and hydrological data processing","वर्षा र जलवैज्ञानिक डेटा प्रशोधन"],
["Flow-duration analysis","प्रवाह अवधि विश्लेषण"],
["Hydropower alternatives","जलविद्युतका विकल्पहरू"],
["Headworks and hydraulic considerations","हेडवर्क्स र हाइड्रोलिक पक्ष"],
["Energy generation assessment","ऊर्जा उत्पादन मूल्याङ्कन"],
["Construction and economic analysis","निर्माण र आर्थिक विश्लेषण"],
["Iterative effective-length","प्रभावकारी लम्बाइको पुनरावृत्ति गणना, Excel मा आधारित डिजाइन प्रक्रियाका रूपमा।"],
["Daily discharge and rainfall","दैनिक प्रवाह र वर्षा अभिलेखलाई VBA स्वचालनसहित सूत्रमा आधारित सारांशमा रूपान्तरण।"],
["Formula-driven revenue analysis","शुष्क मौसमको ऊर्जा अनुपालन जाँचसहितको सूत्रमा आधारित आम्दानी विश्लेषण।"],
["BOQ, rate analysis & earthwork","BOQ, दर विश्लेषण र माटोको काम"],
["Quantity take-offs, building","परिमाण गणना, भवन अनुमान, नहर र सडकको माटोको काम।"],
["Collect","सङ्कलन"],
["Process","प्रशोधन"],
["Develop","विकास"],
["Communicate","सञ्चार"],
["Hydrology, rainfall, DEM, survey","जलविज्ञान, वर्षा, DEM, सर्वेक्षण र परियोजनाको डेटा।"],
["GIS, Excel and engineering calculations","GIS, Excel र इन्जिनियरिङ गणनाले कच्चा डेटालाई प्रयोगयोग्य प्रमाण बनाउँछ।"],
["Translate analysis into","विश्लेषणलाई हाइड्रोलिक, परिमाण र सम्भाव्यता नतिजामा बदल्ने।"],
["Document assumptions, results","काम जाँच्न मिल्ने गरी मान्यता, नतिजा र प्रतिवेदन अभिलेख गर्ने।"],
["Growing toward professional practice.","व्यावसायिक अभ्यासतर्फ बढ्दै।"],
["Building deeper capability","जलविद्युत योजना, हाइड्रोलिक विश्लेषण, GIS प्रक्रिया र इन्जिनियरिङ स्वचालनमा क्षमता बढाउँदै।"],
["Measure → Analyze → Design","नाप → विश्लेषण → डिजाइन → जाँच → सञ्चार"],
["Hydropower planning and headworks design","जलविद्युत योजना र हेडवर्क्स डिजाइन"],
["Advanced watershed and rainfall","उन्नत जलाधार र वर्षा विश्लेषण"],
["HEC-RAS and hydraulic modelling","HEC-RAS र हाइड्रोलिक मोडलिङ"],
["Excel and VBA engineering automation","Excel र VBA इन्जिनियरिङ स्वचालन"],
["Civil engineering internships","सिभिल इन्जिनियरिङ इन्टर्नसिप"],
["Hydropower and hydrology projects","जलविद्युत र जलविज्ञान परियोजना"],
["GIS and engineering data work","GIS र इन्जिनियरिङ डेटाको काम"],
["Drafting, estimation and technical","ड्राफ्टिङ, अनुमान र प्राविधिक सहकार्य"],
["How water becomes power.","पानी कसरी बिजुली बन्छ।"],
["A generic run-of-river layout","मेरो माथिल्लो तावा खोला पूर्व-सम्भाव्यता अध्ययनका अङ्क राखिएको सामान्य रन-अफ-रिभर खाका। रेखाचित्र मात्र, नापअनुसार होइन।"],
["Intake / headworks","इन्टेक / हेडवर्क्स"],
["91.06 km² catchment","९१.०६ km² जलाधार"],
["Waterway","जलमार्ग"],
["Design Q = 3.72 m³/s","डिजाइन Q = ३.७२ m³/s"],
["Penstock","पेनस्टक"],
["Powerhouse","विद्युतगृह"],
["5.03 MW calculated","५.०३ MW गणना गरिएको"],
["Capacity calculated in our study","हाम्रो अध्ययनले गणना गरेको क्षमता"],
["Gross head","कुल हेड"],
["169 m","१६९ m"],
["91.06 km²","९१.०६ km²"],["1307.59 m","१३०७.५९ m"],["1138.59 m","११३८.५९ m"],["5.03 MW","५.०३ MW"],
["Flow-duration curve (PCAR method)","प्रवाह अवधि वक्र (PCAR विधि)"],
["Adopted flow follows station","लिइएको प्रवाह स्टेसन 602 (सभाया खोला) अनुसार हो। डेटा मेरो माथिल्लो तावा खोला पूर्व-सम्भाव्यता विश्लेषणबाट; ०% अधिकता चित्रमा राखिएको छैन।"],
["Touch or move over the curve to read values.","मान हेर्न वक्रमा छुनुहोस् वा माउस सार्नुहोस्।"],["Copy link","लिङ्क कपी गर्नुहोस्"],["Print","प्रिन्ट गर्नुहोस्"],
["Show the numbers","अङ्कहरू हेर्नुहोस्"],
["My CV.","मेरो CV।"],
["Preview my current Civil","मेरो हालको सिभिल इन्जिनियरिङ इन्टर्नसिप CV हेर्नुहोस्, वा PDF डाउनलोड गर्नुहोस्।"],
["Phones cannot show a PDF","फोनमा वेब पृष्ठभित्र PDF देखाउन मिल्दैन, त्यसैले आफ्नो PDF एपमा हेर्न CV खोल्नुहोस् थिच्नुहोस्।"],
["Your message will be sent directly","तपाईंको सन्देश यही फारमबाट सिधै पठाइनेछ।"],
["Bhaktapur, Nepal","भक्तपुर, नेपाल"],
["Quick commands","छिटो आदेश"],
["About","परिचय"],["Projects","परियोजनाहरू"],["Contact","सम्पर्क"],["Development","विकास"],["Currently developing","हाल विकास गर्दै"],["Open to","अवसरका लागि खुला"],["Engineering focus","इन्जिनियरिङ केन्द्रित"],["View my work","मेरा काम हेर्नुहोस्"],["Technical, practical, and detail-focused.","प्राविधिक, व्यावहारिक र विवरणमा केन्द्रित।"],
["Civil engineering student · Nepal","सिभिल इन्जिनियरिङ विद्यार्थी · नेपाल"],
["I'm Bigyan Budha. I work on hydrology","म बिज्ञान हुँ। म जलविज्ञान, जलविद्युत तथा हेडवर्क्स डिजाईन, परिमाण अनुमान र GIS मा काम गर्छु।"],
["See my work","मेरा काम हेर्नुहोस्"],["Get in touch","सम्पर्क गर्नुहोस्"],
["Hydropower","जलविद्युत"],["Final Year Project","अन्तिम वर्षको परियोजना"],["Formula-driven deliverables","सूत्रमा आधारित वितरणहरू"],
["Curious, careful, and hands-on.","जिज्ञासु, सतर्क र व्यावहारिक।"],
["A civil engineering student who enjoys","पानी र पूर्वाधार परियोजनाका प्राविधिक पक्षमा रमाउने सिभिल इन्जिनियरिङ विद्यार्थी।"],
["I'm studying civil engineering","म नेपालमा सिभिल इन्जिनियरिङ पढ्दै छु, र जलस्रोततर्फ मेरो विशेष झुकाव छ: जलाधार विश्लेषण, प्रवाह अवधि अध्ययन, डाइभर्सन वियर डिजाईन र जलविद्युत सम्भाव्यता।"],
["Alongside design work","डिजाइनसँगै, काम छिटो र कम त्रुटिपूर्ण बनाउने उपकरण पनि बनाउँछु: सूत्रसहितका Excel वर्कबुक, र डेटा सफा गर्न तथा विश्लेषण गर्न VBA म्याक्रो।"],
["I'm open to internships","इन्टर्नसिप, सहकार्य तथा ड्राफ्टिङ, अनुमान वा डेटा प्रशोधनको फ्रिल्यान्स कार्यको लागि खुला छु।"],
["Water & hydrology","जल तथा जलविज्ञान"],["Estimation","अनुमान"],["Software","सफ्टवेयर"],
["Watershed parameters","जलाधार मापदण्ड"],["Flow duration curves","प्रवाह अवधि वक्र"],["Rainfall analysis","वर्षा विश्लेषण"],["Diversion weir design","डाइभर्सन वियर डिजाईन"],
["Selected work","छानिएका कामहरू"],["Coursework, final year project","कक्षा कार्य, अन्तिम वर्षको परियोजना र व्यक्तिगत निर्माणहरू।"],
["Upper Tawa Khola Hydropower Project","माथिल्लो तावा खोला जलविद्युत आयोजना"],
["Hydrological study for the","आयोजनाको जलाधारको जलवैज्ञानिक अध्ययन: DEM र शेपफाइलबाट आकारमितीय गुणहरू (उचाइ, बेसिन र नदी लम्बाइ, ड्रेनेज घनत्व, Kirpich सूत्रबाट समयसम्बन्ध), साथ वर्षा-प्रवाह अनुमान र प्रवाह अवधि विश्लेषण।"],
["Hydrology","जलविज्ञान"],["Flow duration","प्रवाह अवधि"],
["Hydraulic design","हाइड्रोलिक डिजाइन"],["Ogee diversion weir","ओजी डाइभर्सन वियर"],
["Weir design with iterative","प्रभावकारी लम्बाइको पुनरावृत्ति गणनासहितको वियर डिजाइन, Excel फाइलमा बनाइएको र मानक जलविद्युत डिजाइन ग्रन्थमा आधारित।"],
["Data processing","डेटा प्रशोधन"],["Hydrological records to workbooks","जलवैज्ञानिक अभिलेखबाट वर्कबुक"],
["Turned decades of daily","दशकौंका दैनिक प्रवाह र वर्षा अभिलेखलाई लाइभ Min/Mean/Max सूत्र, हराएका डेटा ह्यान्डलिङ, र VBA म्याक्रोद्वारा मासिक सारांशमा रूपान्तरण गरियो।"],
["Energy economics","ऊर्जा अर्थशास्त्र"],["Run-of-river revenue model","रन-अफ-रिभर आम्दानी मोडल"],
["A formula-driven revenue table","NEA को महसुल संरचना प्रयोग गरी रन-अफ-रिभर आयोजनाको सूत्रमा आधारित तालिका, साथै शुष्क मौसमको ऊर्जा अनुपालन जाँच।"],
["BOQ & rate analysis","BOQ र दर विश्लेषण"],
["Quantity take-offs and rate","भवन आयोजनाहरूका परिमाण गणना र दर विश्लेषण: इँटाको काम र सेप्टिक ट्याङ्क (सेन्टरलाइन विधि) देखि G+3 भवनको RCC, फार्मवर्क, प्लास्टर, काठको काम र फिनिश सम्म।"],
["Quantity calculation","परिमाण गणना"],["Earthwork for channels & roads","नहर तथा सडकको माटोको काम"],
["Formula-driven earthwork","सिँचाइ नहर र सडक अलाइनमेन्टका लागि सूत्रमा आधारित माटोको काम परिमाण कार्यपुस्तिका।"],
["Safety engineering","सुरक्षा इन्जिनियरिङ"],["Case studies & presentations","केस स्टडी र प्रस्तुतिहरू"],
["Presentations on Nepal road","नेपालको सडक दुर्घटना विश्लेषण र भवन भत्किएको केस स्टडीमा टाइमलाइन, फेलियर मेकेनिज्म र नियन्त्रणको श्रेणीबद्धता समेटिएको।"],
["Let's talk.","कुराकानी गरौं।"],["Message me about an internship","इन्टर्नसिप, परियोजना वा प्रश्नबारे मलाई सन्देश पठाउनुहोस्।"],
["Email","इमेल"],["Call","फोन"],["Your name","तपाईंको नाम"],["Your email","तपाईंको इमेल"],["Message","सन्देश"],["Send message","सन्देश पठाउनुहोस्"],["This opens your email app","यसले तपाईंको इमेल एपमा सन्देश तयार अवस्थामा खोल्छ।"],
["Hi!! 👋","नमस्ते!! 👋"],["Skills","सीपहरू"],["LinkedIn","लिङ्क्डइन"],["GitHub","गिटहब"],["My skills and tools","मेरा सीप र उपकरणहरू"],["Location","स्थान"],["Nepal","नेपाल"],["Message me on WhatsApp","व्हाट्सएपमा सन्देश पठाउनुहोस्"],["Catchment & rainfall analysis","जलाधार र वर्षा विश्लेषण"],["Nepal estimation standards","नेपालको अनुमान मापदण्ड"],
/* hanumante.html */
["We follow one polluted river through Bhaktapur, from its source to Jadibuti, and test the water at nine points.","हामी भक्तपुर भएर बग्ने एउटा प्रदूषित नदीलाई मुहानदेखि जडीबुटीसम्म पछ्याउँछौं र नौ ठाउँमा पानी जाँच्छौं।"],
["Research team member, group of 4.","अनुसन्धान टोली सदस्य, ४ जनाको समूह।"],
["Khwopa Engineering College, Department of Civil Engineering.","ख्वप इन्जिनियरिङ कलेज, सिभिल इन्जिनियरिङ विभाग।"],
["Water sampling","पानीको नमुना संकलन"],
["Field meters","फिल्ड मिटर"],
["Laboratory tests","प्रयोगशाला परीक्षण"],
["Method","विधि"],
["Nine points along the river.","नदीका नौ ठाउँ।"],
["We start at Muhan Pokhari,","हामी मुहान नजिकको मुहान पोखरीबाट सुरु गरेर जडीबुटीसम्म जान्छौं।"],
["The map is a sketch, not to scale.","नक्सा रेखाचित्र मात्र हो, नापअनुसार छैन। नतिजाहरू शोधपत्र प्रकाशित भएपछि राखिनेछन्।"],
["Sampling points","नमुना लिने ठाउँ"],
["How we study it","हामीले कसरी अध्ययन गर्छौं"],
["Sample","नमुना"],
["Field","नदीमा"],
["Laboratory","प्रयोगशाला"],
["Map","नक्सा"],
["Nine points, three rounds","नौ ठाउँ, तीन चरण"],
["We sampled after, before and during the monsoon.","हामीले मनसुनपछि, मनसुनअघि र मनसुनमा नमुना लियौं। अब मनसुनपछिको अर्को चरण हुनेछ।"],
["Readings at the river","नदीमै मापन"],
["We use meters for temperature, pH, EC and TDS.","तापक्रम, pH, EC र TDS मिटरले नाप्छौं।"],
["Tests on the samples","नमुनाको परीक्षण"],
["We test TSS, nitrate, phosphate, COD and BOD,","ग्राभिमेट्रिक, स्पेक्ट्रोफोटोमेट्रिक र टाइट्रेसन विधिबाट TSS, नाइट्रेट, फस्फेट, COD र BOD जाँच्छौं।"],
["Pollution by place and season","ठाउँ र मौसमअनुसार प्रदूषण"],
["We are preparing GIS maps of the main pollutants.","हामी मुख्य प्रदूषकका GIS नक्सा तयार गर्दैछौं।"],
["At the river and in the laboratory.","नदीमा र प्रयोगशालामा।"],
["Photographs from our sampling and tests.","नमुना संकलन र परीक्षणका तस्बिरहरू।"],
["Testing the water at Jitpur (S2)","जितपुर (S2) मा पानी जाँच्दै"],
["Taking a reading with a meter, beside waste","किनारको फोहोर छेउमा मिटरले नाप्दै"],
["The Hanumante Khola sign beside the river","नदी छेउको हनुमन्ते खोलाको बोर्ड"],
["Our team taking a reading and writing it down","नाप लिँदै र टिप्दै हाम्रो टोली"],
["Our team on the river bank","नदी किनारमा हाम्रो टोली"],
["Colour standards, with the Jitpur","रङका मानक घोल, दायाँतिर जितपुर र ब्रह्मायणीका नमुना"],
["Filtering the water samples","पानीका नमुना छान्दै"],
["Bottles for the BOD test,","BOD परीक्षणका बोतल, तीन ठाउँ, दिन ० र दिन ५"],
["Samples beside the spectrophotometer","स्पेक्ट्रोफोटोमिटर छेउका नमुना"],
["Burettes and condensers in the laboratory","प्रयोगशालाका ब्युरेट र कन्डेन्सर"],
["Want to know more?","थप जान्न चाहनुहुन्छ?"],
["Ask about this research","यस अनुसन्धानबारे सोध्नुहोस्"],
["See the hydropower project","जलविद्युत आयोजना हेर्नुहोस्"],
["See the research","अनुसन्धान हेर्नुहोस्"],
["Muhan Pokhari","मुहान पोखरी"],
["Jitpur","जितपुर"],
["Bramhayani","ब्रह्मायणी"],
["Lyosinkhel","ल्योसिंखेल"],
["Nikosera","निकोसेरा"],
["Radhe Radhe","राधे राधे"],
["Sundarbasti","सुन्दरबस्ती"],
["Lokhanthali","लोकन्थली"],
["Jadibuti","जडीबुटी"],
["Civil Engineering Student · Nepal","सिभिल इन्जिनियरिङ विद्यार्थी · नेपाल"],
/* second round: lab, words, sheet, slide show, job match, contact card, water check */
["Learning lab", "सिकाइ प्रयोगशाला"],
["Three experiments about rain, earthquakes and weirs. Change a number and watch what happens.", "वर्षा, भूकम्प र वियरका तीन प्रयोग। सङ्ख्या बदल्नुहोस् र के हुन्छ हेर्नुहोस्।"],
["Storm and river", "वर्षा र नदी"],
["Share of the year", "वर्षको भाग"],
["Building in an earthquake", "भूकम्पमा भवन"],
["Weir shape for CAD", "CAD का लागि वियरको आकार"],
["From a storm to a flood", "वर्षादेखि बाढीसम्म"],
["Rain falls on a catchment. See how high the river rises, and when.", "जलाधारमा पानी पर्छ। नदी कति बढ्छ र कहिले बढ्छ हेर्नुहोस्।"],
["Rain", "वर्षा"],
["The rain lasts", "वर्षा हुने समय"],
["Time of concentration", "कन्सन्ट्रेसन समय"],
["Ground cover", "जमिनको प्रकार"],
["Forest (curve number 60)", "वन (कर्भ नम्बर ६०)"],
["Farmland (curve number 75)", "खेतबारी (कर्भ नम्बर ७५)"],
["Bare steep ground (curve number 86)", "नाङ्गो भिरालो जमिन (कर्भ नम्बर ८६)"],
["Town with roofs and roads (curve number 94)", "छाना र सडक भएको सहर (कर्भ नम्बर ९४)"],
["Keep this curve to compare", "तुलना गर्न यो रेखा राख्नुहोस्"],
["The curve number method takes away the rain that the ground holds. The rest becomes a flood by the SCS triangular unit hydrograph.", "कर्भ नम्बर विधिले जमिनले सोस्ने वर्षा घटाउँछ। बाँकी वर्षा SCS त्रिकोणीय युनिट हाइड्रोग्राफबाट बाढी बन्छ।"],
["Time of concentration is how long water takes from the farthest point of the catchment to the river gauge. The curve numbers here are typical values. This is an example catchment, not our project, and the rain is taken as steady.", "कन्सन्ट्रेसन समय भनेको जलाधारको सबैभन्दा टाढाको बिन्दुबाट नदी मापन स्थानसम्म पानी आइपुग्ने समय हो। यहाँका कर्भ नम्बर सामान्य मान हुन्। यो उदाहरणको जलाधार हो, हाम्रो आयोजना होइन, र वर्षा एकनास मानिएको छ।"],
["A building in an earthquake", "भूकम्पमा एउटा भवन"],
["Every building has its own beat. When the ground shakes at the same beat, the building moves much more.", "हरेक भवनको आफ्नै ताल हुन्छ। जमिन त्यही तालमा हल्लियो भने भवन धेरै बढी हल्लिन्छ।"],
["Number of storeys", "तलाको सङ्ख्या"],
["One push of the ground takes", "जमिनको एक धक्काको समय"],
["Height of one storey", "एक तलाको उचाइ"],
["Soil", "माटो"],
["A: stiff or hard", "A: कडा"],
["B: medium", "B: मध्यम"],
["C: soft", "C: नरम"],
["D: very soft, as in the Kathmandu Valley", "D: धेरै नरम, जस्तै काठमाडौँ उपत्यका"],
["The period of a concrete frame building comes from the Nepal code NBC 105:2020, and the code adds 25% to it. H is the height in metres.", "कंक्रिट फ्रेम भवनको आवर्तकाल नेपाल संहिता NBC 105:2020 बाट लिइएको छ, र संहिताले त्यसमा २५% थप्छ। H मिटरमा उचाइ हो।"],
["The movement is the steady shaking of a single mass with 5% damping, drawn much larger than real. A real earthquake mixes many beats and is short, so a real building moves less than this at resonance. Do not use it for design.", "चाल ५% ड्याम्पिङ भएको एउटै पिण्डको निरन्तर कम्पन हो, र वास्तविकभन्दा धेरै ठूलो बनाएर देखाइएको छ। वास्तविक भूकम्पमा धेरै ताल मिसिएका हुन्छन् र छोटो हुन्छ, त्यसैले रेजोनेन्समा वास्तविक भवन योभन्दा कम हल्लिन्छ। डिजाइनमा प्रयोग नगर्नुहोस्।"],
["Draw an ogee weir for CAD", "CAD का लागि ओजी वियर कोर्नुहोस्"],
["Give the height and the design head. Get the true curve, and a file for AutoCAD.", "उचाइ र डिजाइन हेड दिनुहोस्। वास्तविक वक्र र CAD मा खोल्न मिल्ने फाइल पाउनुहोस्।"],
["Height of the weir", "वियरको उचाइ"],
["Design head over the crest", "क्रेस्टमाथिको डिजाइन हेड"],
["Downstream face, run for 1 m of fall", "तल्लो सतह, १ m झर्दा तेर्सो"],
["Save the DXF file", "DXF फाइल सुरक्षित गर्नुहोस्"],
["Save the points (CSV)", "बिन्दुहरू सुरक्षित गर्नुहोस् (CSV)"],
["The curve is the WES shape for an upright upstream face. It follows the underside of the falling water. The crest is the point 0, 0, and the units are metres.", "यो वक्र ठाडो माथिल्लो सतहका लागि WES आकार हो। यो झर्ने पानीको तल्लो सतहसँगै जान्छ। क्रेस्ट ०, ० बिन्दु हो र एकाइ मिटर हो।"],
["The first height is the one from our Upper Tawa weir. The head and the slope are examples. The shape has no toe curve, floor or stability check.", "सुरुको उचाइ हाम्रो माथिल्लो तावा वियरको हो। हेड र ढलान उदाहरण हुन्। यसमा टो वक्र, भुइँ वा स्थिरता जाँच छैन।"],
["Look up a word", "शब्द खोज्नुहोस्"],
["Water and rivers", "पानी र नदी"],
["Structures and soil", "संरचना र माटो"],
["Survey, maps and cost", "सर्भे, नक्सा र लागत"],
["Engineering words", "इन्जिनियरिङ शब्द"],
["Simple meanings in English and Nepali, for students, site workers and families.", "विद्यार्थी, साइटका कामदार र परिवारका लागि अङ्ग्रेजी र नेपालीमा सरल अर्थ।"],
["Test yourself", "आफैँलाई जाँच्नुहोस्"],
["Find a word", "शब्द खोज्नुहोस्"],
["See these words at work.", "यी शब्द काममा हेर्नुहोस्।"],
["Open the learning lab", "सिकाइ प्रयोगशाला खोल्नुहोस्"],
["Vertical 2-jet Pelton turbines", "ठाडा २-जेट पेल्टन टर्बाइन"],
["One-page project sheet", "एकपाने आयोजना विवरण"],
["Print it, or choose Save as PDF in the print window. It fits one A4 page.", "छाप्नुहोस्, वा प्रिन्ट विन्डोमा Save as PDF छान्नुहोस्। यो एउटा A4 पानामा अट्छ।"],
["Print or save as PDF", "छाप्नुहोस् वा PDF बनाउनुहोस्"],
["Open the slide show", "स्लाइड शो खोल्नुहोस्"],
["Run-of-river hydropower in Taplejung, Nepal. Final year pre-feasibility study, Khwopa Engineering College.", "ताप्लेजुङ, नेपालको नदी प्रवाही जलविद्युत। अन्तिम वर्षको पूर्व-सम्भाव्यता अध्ययन, ख्वप इन्जिनियरिङ कलेज।"],
["Main structures", "मुख्य संरचना"],
["My part", "मेरो भूमिका"],
["Catchment from a DEM in ArcGIS Pro", "ArcGIS Pro मा DEM बाट जलाधार"],
["Design flow from four gauging stations, by the PCAR and CAR methods", "चार मापन केन्द्रबाट PCAR र CAR विधिले डिजाइन प्रवाह"],
["100-year flood at both ends of the scheme in HEC-RAS", "HEC-RAS मा आयोजनाका दुवै छेउमा १०० वर्षे बाढी"],
["Layout drawn in AutoCAD", "AutoCAD मा कोरिएको लेआउट"],
["Civil engineering student, graduating May 2027", "सिभिल इन्जिनियरिङ विद्यार्थी, सन् २०२७ मे मा स्नातक"],
["A run-of-river study in Taplejung, Nepal", "ताप्लेजुङ, नेपालको नदी प्रवाही अध्ययन"],
["Bigyan Budha, team leader, and a group of five. Khwopa Engineering College.", "बिज्ञान बुढा, टोली नेता, र पाँच जनाको समूह। ख्वप इन्जिनियरिङ कलेज।"],
["The idea", "विचार"],
["Take water from the Tawa Khola at a weir.", "तावा खोलाबाट वियरमा पानी लिने।"],
["Carry it 2768 m along the valley in a pipe.", "पाइपबाट उपत्यकाको छेउ हुँदै २७६८ m लैजाने।"],
["Drop it 169 m to two Pelton turbines.", "१६९ m तल दुई पेल्टन टर्बाइनमा झार्ने।"],
["Give the water back to the river.", "पानी नदीमै फर्काउने।"],
["The catchment", "जलाधार"],
["At the powerhouse", "विद्युतगृहमा"],
["How much water is there?", "पानी कति छ?"],
["The Tawa Khola has no gauge at our site. We estimated its flow from four rivers that have stations.", "हाम्रो स्थानमा तावा खोलाको मापन केन्द्र छैन। केन्द्र भएका चार नदीबाट प्रवाह अनुमान गऱ्यौँ।"],
["The design flow is there for about 146 days a year.", "डिजाइन प्रवाह वर्षमा करिब १४६ दिन पाइन्छ।"],
["At the river", "नदीमा"],
["Down to the powerhouse", "विद्युतगृहसम्म"],
["Is it safe in a flood?", "बाढीमा सुरक्षित छ?"],
["We ran the 100-year flood in HEC-RAS. Darker blue is deeper water.", "हामीले HEC-RAS मा १०० वर्षे बाढी चलायौँ। गाढा नीलो भनेको गहिरो पानी हो।"],
["What the plant gives", "विद्युतगृहले के दिन्छ"],
["What I did", "मैले के गरेँ"],
["Led the team and kept the milestones.", "टोलीको नेतृत्व गरेँ र समयतालिका मिलाएँ।"],
["Kept the documents together across hydrology, hydraulics and layout.", "जलविज्ञान, हाइड्रोलिक्स र लेआउटका कागजात मिलाएर राखेँ।"],
["What comes next", "अब के हुन्छ"],
["The technical and economic assessment is still going on.", "प्राविधिक र आर्थिक मूल्याङ्कन अझै चलिरहेको छ।"],
["Thank you. Any questions?", "धन्यवाद। केही प्रश्न छ?"],
["Project slide show", "आयोजनाको स्लाइड शो"],
["Ten slides for an interview or a class. Use the arrow keys, or swipe on a phone.", "अन्तर्वार्ता वा कक्षाका लागि दस स्लाइड। एरो की थिच्नुहोस्, वा फोनमा औँलाले सार्नुहोस्।"],
["Need it on paper?", "कागजमा चाहियो?"],
["Open the one-page sheet", "एकपाने विवरण खोल्नुहोस्"],
["A storm, an earthquake and a weir to play with", "वर्षा, भूकम्प र वियरका प्रयोग"],
["Simple meanings in English and Nepali", "अङ्ग्रेजी र नेपालीमा सरल अर्थ"],
["Ten slides, and a one-page sheet to print", "दस स्लाइड, र छाप्न मिल्ने एकपाने विवरण"],
["Does he fit your job?", "तपाईंको जागिरमा मिल्छ?"],
["Paste a vacancy. See which needs have proof on this site, and which do not.", "जागिरको सूचना टाँस्नुहोस्। कुन आवश्यकताको प्रमाण यस साइटमा छ र कुनको छैन हेर्नुहोस्।"],
["Text of the vacancy", "जागिरको विवरण"],
["Check the fit", "जाँच्नुहोस्"],
["Try an example", "उदाहरण हेर्नुहोस्"],
["The text stays on your device. The check looks for common civil engineering words, so please read the CV too.", "यो विवरण तपाईंकै उपकरणमा रहन्छ। यसले सिभिल इन्जिनियरिङका सामान्य शब्द मात्र खोज्छ, त्यसैले CV पनि पढ्नुहोस्।"],
["Keep my contact", "मेरो सम्पर्क राख्नुहोस्"],
["Point a phone camera at the code, or save the card on this device.", "फोनको क्यामेराले कोड हेर्नुहोस्, वा यही उपकरणमा कार्ड सुरक्षित गर्नुहोस्।"],
["Save the contact card", "सम्पर्क कार्ड सुरक्षित गर्नुहोस्"],
["Slide show", "स्लाइड शो"],
["Print one page", "एक पाना छाप्नुहोस्"],
["Check your water", "आफ्नो पानी जाँच्नुहोस्"],
["Check your own water.", "आफ्नै पानी जाँच्नुहोस्।"],
["Type the readings from your test report. Leave the others empty.", "परीक्षण प्रतिवेदनका मापन लेख्नुहोस्। अरू खाली छोड्नुहोस्।"],
["Turbidity", "धमिलोपन"],
["Iron", "फलाम"],
["Chloride", "क्लोराइड"],
["Hardness", "कडापन"],
["Arsenic", "आर्सेनिक"],
["in 100 mL", "१०० mL मा"],
["E. coli", "ई. कोलाई"],
["Empty all boxes", "सबै कोठा खाली गर्नुहोस्"],
["The limits are for drinking water in Nepal (National Drinking Water Quality Standards, 2079). The first numbers are examples, not results from our research. Ask a laboratory or health office before you decide that water is safe.", "यी सीमा नेपालको पिउने पानीका लागि हुन् (राष्ट्रिय खानेपानी गुणस्तर मापदण्ड, २०७९)। सुरुका सङ्ख्या उदाहरण हुन्, हाम्रो अनुसन्धानका नतिजा होइनन्। पानी सुरक्षित छ भन्ने निर्णय गर्नुअघि प्रयोगशाला वा स्वास्थ्य कार्यालयलाई सोध्नुहोस्।"],
/* third round: work desk, more lab, homes */
["Size of the sand", "बालुवाको आकार"],
["Bays in use", "प्रयोगमा रहेका खण्ड"],
["One, the other is being cleaned", "एउटा, अर्को सफा हुँदै"],
["The basin has the plan size of our design: two bays, each 5 m wide and 38 m long. The sinking speed is from the Ferguson and Church equation, in water at 10 °C.", "बेसिनको नाप हाम्रो डिजाइनको हो: दुई खण्ड, हरेक ५ m चौडा र ३८ m लामो। डुब्ने गति १० °C पानीमा फर्गुसन र चर्च समीकरणबाट हो।"],
["This is a quick check by the Vetter formula. It leaves out the inlet shape and the flushing. The picture is not to scale.", "यो भेटर सूत्रबाट गरिएको छिटो जाँच हो। यसमा इनलेटको आकार र फ्लसिङ गनिएको छैन। चित्र नापअनुसार छैन।"],
["Catch the sand", "बालुवा समात्नुहोस्"],
["Sand wears out a turbine. Send grains through our settling basin and see which ones sink in time.", "बालुवाले टर्बाइन खियाउँछ। हाम्रो सेटलिङ बेसिनबाट कण पठाउनुहोस् र कुन समयमै डुब्छ हेर्नुहोस्।"],
["Shut the valve", "भल्भ बन्द गर्नुहोस्"],
["The valve shuts in", "भल्भ बन्द हुने समय"],
["Flow before it shuts", "बन्द हुनुअघिको प्रवाह"],
["Speed of the wave", "तरङ्गको वेग"],
["1000 m/s, a usual value for steel pipe", "1000 m/s, स्टिल पाइपका लागि सामान्य मान"],
["1200 m/s, thick pipe", "1200 m/s, बाक्लो पाइप"],
["400 m/s, plastic pipe", "400 m/s, प्लास्टिक पाइप"],
["The pipe is our penstock: 395 m long and 1.4 m in diameter, under 169 m of gross head. The surge pipe stops the wave at the top. L is the length and a is the speed of the wave.", "पाइप हाम्रो पेनस्टक हो: ३९५ m लामो, १.४ m व्यास, १६९ m कुल हेडमा। माथि सर्ज पाइपले तरङ्ग रोक्छ। L लम्बाइ र a तरङ्गको वेग हो।"],
["Friction is left out, so the wave does not die away here as it does in a real pipe. A real Pelton turbine turns the jets away first and shuts its nozzles slowly. This is not the design check of the project.", "घर्षण गनिएको छैन, त्यसैले यहाँ तरङ्ग वास्तविक पाइपमा जस्तो हराउँदैन। वास्तविक पेल्टन टर्बाइनले पहिले जेट मोड्छ र नोजल बिस्तारै बन्द गर्छ। यो आयोजनाको डिजाइन जाँच होइन।"],
["Shut the valve too fast", "भल्भ धेरै छिटो बन्द गर्नुहोस्"],
["Moving water is heavy. Stop it suddenly and a pressure wave runs up the penstock.", "बगिरहेको पानी गह्रौँ हुन्छ। अचानक रोक्दा पेनस्टकमा चापको तरङ्ग दौडिन्छ।"],
["Water in the soil", "माटोमा पानी"],
["Slope angle", "पाखोको कोण"],
["Depth of the soil", "माटोको गहिराइ"],
["Cohesion", "कोहेजन"],
["Trees with roots (adds 5 kPa here)", "जरा भएका रूख (यहाँ ५ kPa थप्छ)"],
["The soil is a layer of even depth on rock, and the slope is long. Above 1 the soil stands, and below 1 it slides. m is the share of the soil depth that is full of water.", "माटो चट्टानमाथि एकनास गहिराइको तह हो र पाखो लामो छ। १ भन्दा माथि माटो अड्छ, १ भन्दा तल चिप्लन्छ। m माटोको गहिराइको पानीले भरिएको भाग हो।"],
["The soil weighs 19 kN/m³. The 5 kPa for roots is an example, because real roots differ a lot. Never judge a real hillside from this page.", "माटोको तौल १९ kN/m³ हो। जराको ५ kPa उदाहरण हो, किनकि वास्तविक जरा धेरै फरक हुन्छन्। वास्तविक पाखोको निर्णय यो पृष्ठबाट कहिल्यै नगर्नुहोस्।"],
["A hillside in the rain", "वर्षामा पहाडको पाखो"],
["Rain fills the soil with water until the hill cannot hold. Find the point where it slides.", "वर्षाले माटो पानीले भर्छ र पहाडले थेग्न सक्दैन। कहिले चिप्लन्छ पत्ता लगाउनुहोस्।"],
["Pull (tension)", "तान (टेन्सन)"],
["Push (compression)", "थिचाइ (कम्प्रेसन)"],
["No force", "बल छैन"],
["Place of the load", "भारको स्थान"],
["Shape of the truss", "ट्रसको आकार"],
["Height of the truss", "ट्रसको उचाइ"],
["Moving load", "चल्ने भार"],
["Weight of the bridge", "पुलको तौल"],
["Each joint is solved for balance, left to right and up to down. The bars are pinned at the joints, one end of the bridge can roll, and all loads sit on the lower joints.", "हरेक जोर्नीमा तेर्सो र ठाडो सन्तुलन निकालिन्छ। बारहरू जोर्नीमा पिन गरिएका छन्, पुलको एक छेउ गुड्न सक्छ, र सबै भार तलका जोर्नीमा हुन्छ।"],
["One truss carries the whole load here. The bar sizes, buckling and joints are not checked.", "यहाँ एउटै ट्रसले पूरै भार बोक्छ। बारको आकार, बकलिङ र जोर्नी जाँचिएको छैन।"],
["Load a truss bridge", "ट्रस पुलमा भार राख्नुहोस्"],
["Move the load along the bridge. Thick bars work hardest.", "पुलमा भार सार्नुहोस्। बाक्ला बारले सबैभन्दा बढी काम गर्छन्।"],
["Seven experiments about water, hills, bridges and earthquakes. Change a number and watch what happens.", "पानी, पहाड, पुल र भूकम्पका सात प्रयोग। सङ्ख्या बदल्नुहोस् र के हुन्छ हेर्नुहोस्।"],
["Sand in the basin", "बेसिनमा बालुवा"],
["Water hammer", "वाटर ह्यामर"],
["Hillside in the rain", "वर्षामा पाखो"],
["Truss bridge", "ट्रस पुल"],
["Show another stream", "अर्को खोला देखाउनुहोस्"],
["The map is the same height model as on the home page, as a grid of 381 by 195 cells. Pits are filled first. Then each cell sends its water to the steepest of its eight neighbours (the D8 method), and the program collects every cell above your point. The dark line is the longest path of the water.", "यो नक्सा गृहपृष्ठको उचाइ मोडेल नै हो, ३८१ × १९५ कोठाको ग्रिड। पहिले खाल्डा भरिन्छन्। त्यसपछि हरेक कोठाले आठ छिमेकीमध्ये सबैभन्दा भिरालोतिर पानी पठाउँछ (D8 विधि), र प्रोग्रामले तपाईंको बिन्दुभन्दा माथिका सबै कोठा जम्मा गर्छ। गाढा रेखा पानीको सबैभन्दा लामो बाटो हो।"],
["Sizes are shares of this map, not km². The catchment areas of the project were measured in ArcGIS Pro.", "यहाँको नाप यो नक्साको भाग हो, km² होइन। आयोजनाका जलाधार क्षेत्रफल ArcGIS Pro मा नापिएका हुन्।"],
["Draw a catchment", "जलाधार कोर्नुहोस्"],
["Tap a stream on the height map. The land that drains to that point turns orange.", "उचाइ नक्सामा खोलामा थिच्नुहोस्। त्यो बिन्दुमा बग्ने जमिन सुन्तला रङको हुन्छ।"],
["Exceedance", "अधिकता"],
["Flow values, one line for each day", "प्रवाह मान, हरेक दिनको एक लाइन"],
["Open a CSV file", "CSV फाइल खोल्नुहोस्"],
["Use the example", "उदाहरण प्रयोग गर्नुहोस्"],
["The last number on each line is read as the flow, so a date can stand before it. The values are put in order from high to low, and each one gets an exceedance.", "हरेक लाइनको अन्तिम सङ्ख्या प्रवाह मानिन्छ, त्यसैले अगाडि मिति हुन सक्छ। मान ठूलोदेखि सानो क्रममा राखिन्छ, र हरेकले अधिकता पाउँछ।"],
["The first values are made up. They are not measurements from any river. Your file stays on this device.", "सुरुका मान बनाइएका हुन्। ती कुनै नदीको मापन होइनन्। तपाईंको फाइल यही उपकरणमा रहन्छ।"],
["Save the curve (CSV)", "वक्र सुरक्षित गर्नुहोस् (CSV)"],
["Your flow data to a curve", "तपाईंको प्रवाह डेटाबाट वक्र"],
["Paste daily flows or open a CSV file. Get the flow-duration curve and the flow at any exceedance.", "दैनिक प्रवाह टाँस्नुहोस् वा CSV फाइल खोल्नुहोस्। प्रवाह अवधि वक्र र जुनसुकै अधिकताको प्रवाह पाउनुहोस्।"],
["People now", "अहिलेको जनसङ्ख्या"],
["people", "जना"],
["Growth in a year", "वार्षिक वृद्धि"],
["Plan for", "योजना अवधि"],
["years", "वर्ष"],
["Water for each person", "प्रतिव्यक्ति पानी"],
["L/day", "L/दिन"],
["School students", "विद्यालयका विद्यार्थी"],
["Flow of the spring", "मुहानको प्रवाह"],
["The people grow by the same share each year. A student uses 10 litres a day. Most water is used from 5 to 12 in the morning: 25% from 5 to 7, 35% from 7 to 12, 20% from 12 to 17 and 20% from 17 to 19.", "जनसङ्ख्या हरेक वर्ष उही दरले बढ्छ। एक विद्यार्थीले दिनमा १० लिटर प्रयोग गर्छ। धेरै पानी बिहान ५ देखि १२ बजेसम्म खपत हुन्छ: ५ देखि ७ मा २५%, ७ देखि १२ मा ३५%, १२ देखि १७ मा २०% र १७ देखि १९ मा २०%।"],
["The 45 litres, the 10 litres and the hours are example values for public taps. Use the values that your water office asks for, and measure the spring in the driest month. Leaks and animals are not counted.", "४५ लिटर, १० लिटर र समय सार्वजनिक धाराका लागि उदाहरण मान हुन्। आफ्नो खानेपानी कार्यालयले भनेको मान प्रयोग गर्नुहोस्, र मुहान सबैभन्दा सुक्खा महिनामा नाप्नुहोस्। चुहावट र पशु गनिएको छैन।"],
["Water for a village", "गाउँका लागि पानी"],
["Will the spring be enough in twenty years, and how big must the tank be?", "बीस वर्षपछि मुहान पुग्छ? ट्याङ्की कति ठूलो चाहिन्छ?"],
["Time", "समय"],
["Day of the year", "वर्षको दिन"],
["Place", "ठाउँ"],
["Bhaktapur", "भक्तपुर"],
["Simikot, Humla", "सिमिकोट, हुम्ला"],
["Taplejung", "ताप्लेजुङ"],
["Pokhara", "पोखरा"],
["Nepalgunj", "नेपालगन्ज"],
["Height of the building", "भवनको उचाइ"],
["The position of the sun comes from the NOAA equations, in Nepal time. In the picture the house is seen from above, and the sun is nearer to the middle when it is higher. The shadow in the picture is cut short when it is very long.", "घामको स्थान NOAA समीकरणबाट, नेपाली समयमा निकालिएको हो। चित्रमा घर माथिबाट देखिन्छ, र घाम जति माथि छ उति बीचमा हुन्छ। धेरै लामो छायाँ चित्रमा छोटो पारिएको छ।"],
["Sun and shade", "घाम र छायाँ"],
["See where the shadow of a house or wall falls, on any day and hour.", "घर वा पर्खालको छायाँ जुनसुकै दिन र समयमा कहाँ पर्छ हेर्नुहोस्।"],
["English date", "अङ्ग्रेजी मिति"],
["Nepali date", "नेपाली मिति"],
["Year", "वर्ष"],
["Month", "महिना"],
["Day", "गते"],
["Work days needed", "चाहिने काम गर्ने दिन"],
["days", "दिन"],
["Festival days off", "चाडपर्व बिदा"],
["No work on Saturday", "शनिबार काम नहुने"],
["No work on Sunday", "आइतबार काम नहुने"],
["The Nepali months have 29 to 32 days and follow no simple rule, so the page keeps a table for the years 2000 to 2090. Two open calendar programs give the same table. The official calendar can still change a future year, so check important dates.", "नेपाली महिना २९ देखि ३२ दिनका हुन्छन् र सजिलो नियम छैन, त्यसैले यो पृष्ठमा २००० देखि २०९० सम्मको तालिका छ। दुई खुला क्यालेन्डर प्रोग्रामको तालिका उस्तै छ। आधिकारिक क्यालेन्डरले आउने वर्ष बदल्न सक्छ, त्यसैले महत्त्वपूर्ण मिति जाँच्नुहोस्।"],
["The first day counts as a work day. Festival days are added to the work days, so count only those that fall on a work day.", "पहिलो दिन काम गर्ने दिन गनिन्छ। चाडपर्वका दिन काम गर्ने दिनमा थपिन्छन्, त्यसैले काम गर्ने दिनमा पर्ने बिदा मात्र गन्नुहोस्।"],
["Nepali dates and work days", "नेपाली मिति र काम गर्ने दिन"],
["Change a date between Nepali and English, and find the day a job will end.", "मिति नेपाली र अङ्ग्रेजीमा बदल्नुहोस्, र काम सकिने दिन पत्ता लगाउनुहोस्।"],
["Work desk", "कार्य डेस्क"],
["Five tools for planning: catchments, river flow, village water, sunlight and dates.", "योजनाका लागि पाँच उपकरण: जलाधार, नदीको प्रवाह, गाउँको पानी, घाम र मिति।"],
["Flow data", "प्रवाह डेटा"],
["Nepali dates", "नेपाली मिति"],
["How many homes is that?", "त्यो कति घर हो?"],
["The study gives 30.77 GWh in a year. Here is what it means at home.", "अध्ययनले वर्षमा ३०.७७ GWh दिन्छ। घरमा यसको अर्थ यस्तो हुन्छ।"],
["One home uses in a month", "एउटा घरले महिनामा खपत गर्ने"],
["Something to switch on", "चलाउने सामान"],
["100 kWh is an example. Look at your own bill, where 1 unit is 1 kWh. Losses in the power lines are not counted, and in the dry months the plant makes less.", "१०० kWh उदाहरण हो। आफ्नो बिल हेर्नुहोस्, १ युनिट भनेको १ kWh हो। प्रसारण लाइनको क्षति गनिएको छैन, र सुक्खा महिनामा विद्युतगृहले कम उत्पादन गर्छ।"],
["Homes", "घर"],
["Catchments, flow data, village water, sun and Nepali dates", "जलाधार, प्रवाह डेटा, गाउँको पानी, घाम र नेपाली मिति"],
["Seven experiments, from floods to bridges", "बाढीदेखि पुलसम्मका सात प्रयोग"]
];
// An exact match wins, then the longest entry (18+ characters) the text starts with.
function ne(text) {
  var t = text.trim().replace(/\s+/g, ' '), best = null;
  for (var i = 0; i < P.length; i++) {
    var p = P[i][0];
    if (p === t) return P[i][1];
    if (p.length >= 18 && t.indexOf(p) === 0 && (!best || p.length > best[0].length)) best = P[i];
  }
  return best && best[1];
}
var nodes = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
while ((n = w.nextNode())) {
  if (n.parentNode.nodeName === 'SCRIPT' || n.parentNode.closest('#langBtn,#chat,#pal,[data-both]') || !n.nodeValue.trim()) continue;
  var v = ne(n.nodeValue);
  if (v) nodes.push([n, n.nodeValue, v]);
}
var enTitle = document.title, langBtn = $('langBtn'), lang = 'en';
function tr(p) { return p[lang === 'ne' ? 1 : 0]; }
function apply(l) {
  lang = l; var np = l === 'ne';
  nodes.forEach(function (x) { x[0].nodeValue = np ? x[2] : x[1]; });
  document.documentElement.lang = l;
  document.title = np ? document.documentElement.dataset.neTitle || 'Bigyan Budha | सिभिल इन्जिनियरिङ विद्यार्थी' : enTitle;
  langBtn.textContent = np ? 'English' : 'नेपाली';
  langBtn.lang = np ? 'en' : 'ne';
  try { localStorage.setItem('lang', l); } catch (e) {}
  chatLang(); chart();
  document.dispatchEvent(new Event('langchange'));
}
langBtn.addEventListener('click', function () { apply(lang === 'ne' ? 'en' : 'ne'); });

/* ---------- flow-duration chart (PCAR method): exceedance % -> discharge m3/s ---------- */
var EX=[5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100];
var SER = [
  { id: '602', n: '602 Sabhaya Khola (adopted)', ne: '602 सभाया खोला (लिइएको)', c: '#1fb5a6', w: 3.5, v: [14.86,11.60,9.88,8.34,7.08,5.82,4.73,3.72,2.96,2.50,2.12,1.81,1.61,1.43,1.32,1.19,1.09,0.99,0.88,0.46] },
  { id: '602.5', n: '602.5 Hinwa Khola', ne: '602.5 हिन्वा खोला', c: '#f2703a', w: 2, v: [24.91,19.02,16.08,13.93,12.23,10.64,8.98,7.36,5.84,4.63,3.76,3.17,2.74,2.29,2.09,1.88,1.66,1.42,1.10,0.48] },
  { id: '684', n: '684 Tamur River', ne: '684 तमोर नदी', c: '#8d8ff0', w: 2, v: [23.40,18.68,15.04,12.50,9.78,7.83,6.07,4.45,3.58,2.95,2.50,2.20,1.98,1.75,1.56,1.44,1.32,1.21,1.08,0.73] }
];
var NS = 'http://www.w3.org/2000/svg', fdc = $('fdc'), tip = $('fdcTip'), hover = null, geo;
function el(tag, at, text) { var e = document.createElementNS(NS, tag); for (var a in at) e.setAttribute(a, at[a]); if (text != null) e.textContent = text; fdc.appendChild(e); return e; }
function chart() {
  if (!fdc) return;
  var W = fdc.clientWidth, H = fdc.clientHeight; if (!W) return;
  var L = 46, R = W - 10, T = 14, B = H - 52, X = function (e) { return L + e / 100 * (R - L); }, Y = function (q) { return B - q / 26 * (B - T); };
  geo = { L: L, R: R, T: T, B: B, X: X, Y: Y };
  fdc.setAttribute('viewBox', '0 0 ' + W + ' ' + H); fdc.textContent = ''; hover = null;
  for (var q = 0; q <= 25; q += 5) { el('line', { x1: L, x2: R, y1: Y(q), y2: Y(q), 'class': q ? 'gl' : 'gl base' }); el('text', { x: L - 10, y: Y(q) + 5, 'text-anchor': 'end' }, q); }
  for (var e = 0; e <= 100; e += 20) el('text', { x: X(e), y: B + 20, 'text-anchor': e === 100 ? 'end' : 'middle' }, e + '%');
  el('text', { x: (L + R) / 2, y: B + 44, 'text-anchor': 'middle' }, tr(['Probability of exceedance', 'अधिकताको सम्भाव्यता']));
  el('text', { x: L + 6, y: T + 1 }, tr(['Discharge, m³/s', 'प्रवाह, m³/s']));
  el('path', { d: 'M' + X(40) + ' ' + Y(12.4) + 'V' + B + 'M' + L + ' ' + Y(3.72) + 'H' + X(40), 'class': 'adopt' });
  SER.slice().reverse().forEach(function (s) { el('path', { d: s.v.map(function (v, i) { return (i ? 'L' : 'M') + X(EX[i]).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(''), 'class': 'sr', stroke: s.c, 'stroke-width': s.w }); });
  el('circle', { cx: X(40), cy: Y(3.72), r: 6, fill: SER[0].c, 'class': 'ring' });
  el('text', { x: X(40) + 8, y: Y(12.4) + 5, 'class': 'strong' }, '40% → 3.72 m³/s');
  el('text', { x: X(40) + 8, y: Y(12.4) + 25 }, tr(['adopted design flow', 'लिइएको डिजाइन प्रवाह']));
}
function read(i) {
  if (!geo) return;
  fdc.querySelectorAll('.hv').forEach(function (e) { e.remove(); });
  hover = i;
  if (i === null) { tip.textContent = tr(['Touch or move over the curve to read values.', 'मान हेर्न वक्रमा छुनुहोस् वा माउस सार्नुहोस्।']); return; }
  el('line', { x1: geo.X(EX[i]), x2: geo.X(EX[i]), y1: geo.T, y2: geo.B, 'class': 'hv cross' });
  SER.forEach(function (s) { el('circle', { cx: geo.X(EX[i]), cy: geo.Y(s.v[i]), r: 5, fill: s.c, 'class': 'hv ring' }); });
  tip.textContent = EX[i] + '% → ' + SER.map(function (s) { return s.id + ': ' + s.v[i].toFixed(2); }).join(', ') + ' m³/s';
}
if (fdc) {
fdc.addEventListener('pointermove', function (e) { var r = fdc.getBoundingClientRect(); read(Math.max(0, Math.min(EX.length - 1, Math.round((e.clientX - r.left - geo.L) / (geo.R - geo.L) * 20) - 1))); });
fdc.addEventListener('pointerleave', function () { read(null); });
fdc.addEventListener('blur', function () { read(null); });
fdc.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); read(hover === null ? 7 : Math.max(0, Math.min(EX.length - 1, hover + d))); } });
SER.forEach(function (s) { var li = document.createElement('li'), i = document.createElement('i'); i.style.background = s.c; var w = document.createElement('span'); w.dataset.s = s.id; li.append(i, w); $('fdcKey').appendChild(li); });
(function () {
  var t = $('fdcTable'), row = function (cells, tag) { var tr = t.insertRow(); cells.forEach(function (c) { var x = document.createElement(tag); x.textContent = c; tr.appendChild(x); }); };
  row(['', '', '', ''], 'th'); [].forEach.call(t.rows[0].cells, function (c, i) { c.dataset.s = i ? SER[i - 1].id : 'x'; });
  EX.forEach(function (e, i) { row([e].concat(SER.map(function (s) { return s.v[i].toFixed(2); })), 'td'); });
})();
function names() { document.querySelectorAll('#fdcKey [data-s],#fdcTable [data-s]').forEach(function (e) { var s = SER.filter(function (x) { return x.id === e.dataset.s; })[0]; e.textContent = s ? tr([s.n, s.ne]) : tr(['Exceedance %', 'अधिकता %']); }); }
names(); document.addEventListener('langchange', names);
new ResizeObserver(chart).observe(fdc);
}

/* ---------- AI chat ---------- */
var WORKER_URL = 'https://portfolio-chat.bigyanbudha3.workers.dev';
var ASK = [[['Projects', 'परियोजनाहरू'], ['What projects has Bigyan worked on?', 'Bigyan ले कुन कुन परियोजनामा काम गरेका छन्?']], [['Skills', 'सीपहरू'], ['What skills does Bigyan have?', 'Bigyan का सीपहरू के के हुन्?']], [['Internship', 'इन्टर्नसिप'], ['Is Bigyan open to internships?', 'Bigyan इन्टर्नसिपका लागि खुला छन्?']]];
var box = $('chat'), log = $('chatLog'), form = $('chatForm'), input = $('chatInput'), fab = $('chatFab'), asks = $('asks'), hist = [], busy = false;
/* the 3D robot (js/robot.js) acts along with the chat; it may be missing, then nothing happens */
function bot(what, x) { if (window.robot) window.robot[what](x); }
var MOVES = { dance: 'dance', 'नाच': 'dance', jump: 'jump', wave: 'wave', walk: 'walk', spin: 'spin', exercise: 'exercise', work: 'build', hi: 'wave', hello: 'wave', 'नमस्ते': 'wave' }, still = $('botStill');
function stillText() { still.textContent = robot.resting() ? tr(['Move robot', 'रोबोट चलाउनुहोस्']) : tr(['Stop robot', 'रोबोट रोक्नुहोस्']); }
function chatLang() {
  if (!still.hidden) stillText();
  $('chatTitle').textContent = tr(["Ask Bigyan's AI", 'Bigyan को AI लाई सोध्नुहोस्']);
  input.placeholder = tr(['Ask about my projects or skills', 'परियोजना वा सीपबारे सोध्नुहोस्']);
  form.querySelector('button').textContent = tr(['Send', 'पठाउनुहोस्']);
  [].forEach.call(asks.children, function (b, i) { b.textContent = tr(ASK[i] ? ASK[i][0] : ['Dance', 'नाच्नुहोस्']); });
}
function add(t, c) { var d = document.createElement('p'); d.className = c; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
function toggle(open) {
  box.hidden = !open; fab.setAttribute('aria-expanded', open); if (open) bot('play', 'wave');
  if (open) { if (!log.children.length) add(tr(["Hi! I'm Bigyan's AI assistant. Ask me about his projects, skills or how to contact him.", 'नमस्ते! म Bigyan को AI सहायक हुँ। परियोजना, सीप वा सम्पर्कबारे सोध्नुहोस्।']), 'bot'); input.focus(); } else fab.focus();
}
ASK.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', function () { ask(tr(x[1])); }); asks.appendChild(b); });
addEventListener('load', function () {
  if (!window.robot || calm.matches) return;
  still.hidden = false; stillText(); still.addEventListener('click', function () { robot.calm(!robot.resting()); stillText(); });
  var d = document.createElement('button'); d.type = 'button'; d.textContent = tr(['Dance', 'नाच्नुहोस्']); d.addEventListener('click', function () { if (robot.resting()) { robot.calm(false); stillText(); } robot.play('dance'); }); asks.appendChild(d);
});
fab.addEventListener('click', function () { toggle(box.hidden); });
$('chatClose').addEventListener('click', function () { toggle(false); });
form.addEventListener('submit', function (e) { e.preventDefault(); var t = input.value.trim(); if (!t || busy) return; input.value = ''; ask(t); });
// No internet, or the assistant did not answer: reply from what is saved on this site.
async function local(t, out) {
  var a = window.brain && brain(t), link = a && a.link, small = document.createElement('small'), text;
  if (a) text = tr([a.en, a.ne]);
  else {
    var hit = []; try { var all = await words(), ws = window.brainWords ? brainWords(t) : [t]; hit = find(all, ws.join(' '), 1); ws.sort(function (a, b) { return b.length - a.length; }); for (var i = 0; i < ws.length && !hit[0]; i++) if (ws[i].length > 3) hit = find(all, ws[i], 1); } catch (e) {}
    if (hit[0]) { text = tr(['I am offline, but this part of the site may answer it: ', 'म अफलाइन छु, तर साइटको यो भागमा जवाफ हुन सक्छ: ']) + hit[0].title.replace(/[.।?]$/, '') + '. ' + hit[0].bit; link = hit[0].url; }
    else text = tr(['I cannot answer that without internet. Try asking about the hydropower project, skills, tools, education or contact.', 'यो प्रश्नको जवाफ इन्टरनेटबिना दिन सक्दिनँ। जलविद्युत आयोजना, सीप, उपकरण, शिक्षा वा सम्पर्कबारे सोध्नुहोस्।']);
  }
  out.textContent = text;
  if (link) { var go = document.createElement('a'); go.href = link; go.textContent = tr(['Open this part', 'यो भाग खोल्नुहोस्']); go.className = 'golink'; go.addEventListener('click', function () { if (innerWidth <= 820) toggle(false); }); out.append(go); }
  small.textContent = tr(['Answered on your device, without the AI service.', 'AI सेवाबिना तपाईंकै उपकरणमा दिइएको जवाफ।']); out.append(small);
}
async function ask(t) {
  if (busy) return;
  var word = t.toLowerCase().replace(/[^\p{L}\p{M} ]/gu, '').trim(), mv = MOVES.hasOwnProperty(word) ? MOVES[word] : '';
  if (mv && mv !== 'wave' && window.robot && !calm.matches && !robot.resting()) { add(t, 'me'); add(tr(['Watch me!', 'मलाई हेर्नुहोस्!']), 'bot'); bot('play', mv); return; }
  bot('think'); add(t, 'me'); hist.push({ role: 'user', content: t }); busy = true; var out = add('…', 'bot');
  var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 25000);
  try {
    if (!navigator.onLine) throw new Error('offline');
    var r = await fetch(WORKER_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: hist.slice(-10) }), signal: stop.signal });
    var d = await r.json(); out.textContent = d.reply || 'Sorry, something went wrong. Please try again.';
    if (d.reply) hist.push({ role: 'assistant', content: d.reply }); else hist.pop();
  } catch (x) { hist.pop(); await local(t, out); }
  clearTimeout(timer);
  busy = false; bot(mv ? 'play' : 'talk', mv); log.scrollTop = log.scrollHeight;
}

/* ---------- catchment maps: the links work without this, opening the picture itself ---------- */
var pic = $('mapPic');
function mapAlt() { if (pic) pic.alt = tr(['Catchment map: ', 'जलाधार नक्सा: ']) + document.querySelector('[data-map][aria-current] b').textContent; }
[].forEach.call(document.querySelectorAll('[data-map]'), function (a) {
  a.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault();
    var k = a.dataset.map, f = 'images/maps/' + k;
    document.querySelector('[data-map][aria-current]').removeAttribute('aria-current'); a.setAttribute('aria-current', 'true');
    pic.srcset = f + '-s.webp 1100w, ' + f + '.webp 2000w'; pic.src = f + '-s.webp'; $('mapFull').href = f + '.webp'; mapAlt();
    [].forEach.call(document.querySelectorAll('[data-cap]'), function (p) { p.hidden = p.dataset.cap !== k; });
    if ($('mapFull').getBoundingClientRect().top < 64) $('mapFull').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });   // phones: the list is under the map
  });
});
document.addEventListener('langchange', mapAlt); if (lang === 'ne') mapAlt();

/* ---------- pictures open larger; without this the links open the file itself ---------- */
var shot = $('shot'), shots = [].slice.call(document.querySelectorAll('[data-pic]')), nth = 0;
function flip(i) { nth = (i + shots.length) % shots.length; var a = shots[nth], t = a.parentNode.querySelector('figcaption').textContent; $('shotPic').src = a.href; $('shotPic').alt = t; $('shotText').textContent = t; }
shots.forEach(function (a, i) { a.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); flip(i); shot.showModal(); }); });
if (shot) {
  $('shotPrev').addEventListener('click', function () { flip(nth - 1); }); $('shotNext').addEventListener('click', function () { flip(nth + 1); }); $('shotClose').addEventListener('click', function () { shot.close(); });
  shot.addEventListener('click', function (e) { if (e.target === shot) shot.close(); });
  shot.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') flip(nth + 1); if (e.key === 'ArrowLeft') flip(nth - 1); });
}

/* ---------- moving photos: a plain swipeable strip that also moves by itself ---------- */
var strip = $('strip');
if (strip) {
  var figs = strip.children, play = $('momPlay'), going = !calm.matches, held = false, seen = false, rest = 0;
  var move = function (d) {
    var at = 0, best = 1e9, end = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
    for (var i = 0; i < figs.length; i++) { var gap = Math.abs(figs[i].offsetLeft - figs[0].offsetLeft - strip.scrollLeft); if (gap < best) { best = gap; at = i; } }
    var to = d > 0 ? (end ? 0 : at + 1) : (at ? at - 1 : figs.length - 1);
    strip.scrollTo({ left: figs[to].offsetLeft - figs[0].offsetLeft, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  var label = function () { var ne = document.documentElement.lang === 'ne'; play.textContent = going ? (ne ? 'रोक्नुहोस्' : 'Pause') : (ne ? 'चलाउनुहोस्' : 'Play'); };
  var wait = function () { rest = Date.now() + 8000; };
  $('momPrev').addEventListener('click', function () { wait(); move(-1); });
  $('momNext').addEventListener('click', function () { wait(); move(1); });
  play.addEventListener('click', function () { going = !going; rest = 0; label(); });
  strip.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') held = true; });
  strip.addEventListener('pointerleave', function () { held = false; });
  ['pointerdown', 'touchmove', 'wheel', 'keydown'].forEach(function (n) { strip.addEventListener(n, wait, { passive: true }); });
  document.addEventListener('langchange', label);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; }, { threshold: .4 }).observe(strip);
  setInterval(function () { if (going && seen && !held && !document.hidden && Date.now() > rest && document.activeElement !== strip) move(1); }, 4000);
  label();
}

/* ---------- search the whole site. The word list is made by build-offline.js and saved for offline use ---------- */
var INDEX = null;
function words() {
  return INDEX = INDEX || new Promise(function (ok, no) { var e = document.createElement('script'); e.src = 'js/search-index.js?v=33acf637'; e.onload = function () { ok(prep(window.SITE_INDEX)); }; e.onerror = function () { INDEX = null; no(new Error('no index')); }; document.head.appendChild(e); });
}
function prep(x) {   // one entry for each part of a page, in both languages
  var all = []; x.forEach(function (p) { p[2].forEach(function (s) { var tn = ne(s[1]) || '', body = s[2].map(function (b) { return [b, ne(b) || '']; }); all.push({ url: p[0] + s[0], page: p[1], t: s[1], tn: tn, body: body, tl: (s[1] + ' ' + tn).toLowerCase(), bl: body.map(function (b) { return (b[0] + ' ' + b[1]).toLowerCase(); }), pl: p[1].toLowerCase() }); }); });
  return all;
}
function find(all, q, max) {
  var ws = q.toLowerCase().split(/[\s,?.!]+/).filter(function (w) { return w.length > 1; }), out = []; if (!ws.length) return out;
  all.forEach(function (e) {
    var score = 0, line = -1, ok = ws.every(function (w) { var n = 0; if (e.tl.indexOf(w) > -1) n += 6; if (e.pl.indexOf(w) > -1) n += 1; e.bl.forEach(function (b, i) { if (b.indexOf(w) > -1) { n += i > 30 ? .2 : 1; if (line < 0) line = i; } }); score += Math.min(n, 9); return n; });
    if (!ok) return; var b = line < 0 ? e.body[0] : e.body[line], text = b ? lang === 'ne' && b[1] || b[0] : '', at = Math.max(0, text.toLowerCase().indexOf(ws[0]) - 30);
    out.push({ url: e.url, page: e.page, title: lang === 'ne' && e.tn || e.t, bit: (at ? '…' : '') + text.slice(at, at + 110) + (text.length > at + 110 ? '…' : ''), score: score });
  });
  return out.sort(function (a, b) { return b.score - a.score; }).slice(0, max);
}

/* ---------- quick commands: Ctrl+K ---------- */
var CMD = [['Go to About', '#about'], ['Go to Projects', '#projects'], ['Go to Skills', '#skills'], ['Go to Education and research', '#background'], ['Final year project', 'upper-tawa.html'], ['Project video in 3D', 'upper-tawa.html#film'], ['Project site in 3D', 'upper-tawa.html#site'], ['Catchment maps', 'upper-tawa.html#maps'], ['Project layout', 'upper-tawa.html#layout'], ['Site photos', 'upper-tawa.html#photos'], ['Hanumante River research', 'hanumante.html'], ['Engineering calculators', 'tools.html'], ['Khaka workbench', 'khaka/'], ['Field kit', 'field.html'], ['River flow by float', 'field.html#float'], ['Slope meter', 'field.html#slope'], ['Field notebook', 'field.html#notes'], ['Run the power plant', 'upper-tawa.html#plant'], ['Places on a map of Nepal', '#places'], ['Learning lab', 'lab.html'], ['Work desk', 'desk.html'], ['Draw a catchment', 'desk.html#catch'], ['Water for a village', 'desk.html#village'], ['Sun and shade', 'desk.html#sun'], ['Nepali dates and work days', 'desk.html#dates'], ['Load a truss bridge', 'lab.html#truss'], ['Engineering words', 'words.html'], ['Project slide show', 'show.html'], ['One-page project sheet', 'sheet.html'], ['Does he fit your job?', '#match'], ['Check your water', 'hanumante.html#check'], ['Go to Resume', '#resume'], ['Go to Contact', '#contact'], ['Open CV (PDF)', 'CV%20-%20Bigyan%20Budha.pdf'], ['Email Bigyan', 'https://mail.google.com/mail/?view=cm&fs=1&to=bigyanbudha3%40gmail.com'], ['WhatsApp', 'https://api.whatsapp.com/send?phone=9779765411661'], ['LinkedIn', 'https://www.linkedin.com/in/bigyan-budha-b07753379/'], ['GitHub', 'https://github.com/bigyan215'], ['Open AI assistant', 'chat'],
  ['Hydropower', 'tools.html#hydro'], ['Penstock and net head', 'tools.html#penstock'], ['Catchment-area ratio', 'tools.html#car'], ['Peak runoff', 'tools.html#runoff'], ['Open channel', 'tools.html#channel'], ['Ogee weir', 'tools.html#weir'], ['Simply supported beam', 'tools.html#beam'], ['Concrete materials', 'tools.html#concrete'], ['Steel bar weight', 'tools.html#steel'], ['Canal and trench earthwork', 'tools.html#earth'], ['Brick wall', 'tools.html#brick'], ['Soil bearing capacity', 'tools.html#bearing'], ['Earth pressure on a wall', 'tools.html#wall'], ['Land area in Nepali units', 'tools.html#land']];
var NAME = {}; P.forEach(function (p) { NAME[p[0]] = p[1]; });
function label(x) { return lang === 'ne' && NAME[x[0]] || x[0]; }
var pal = $('pal'), palIn = $('palInput'), palList = $('palList'), cur = CMD, sel = 0;
function show() {
  palList.textContent = '';
  cur.forEach(function (x, i) { var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = x.hit ? x.hit.title : label(x); if (x.hit) { var sm = document.createElement('small'); sm.textContent = (NAME[x.hit.page] && lang === 'ne' ? NAME[x.hit.page] : x.hit.page) + (x.hit.bit ? ': ' + x.hit.bit : ''); b.append(sm); } if (i === sel) b.className = 'on'; b.addEventListener('click', function () { run(x); }); li.appendChild(b); palList.appendChild(li); });
  if (!cur.length) { var none = document.createElement('li'); none.className = 'none'; none.textContent = tr(['Nothing found. Try one short word.', 'केही भेटिएन। एउटा छोटो शब्द प्रयास गर्नुहोस्।']); palList.appendChild(none); }
  if (palList.children[sel]) palList.children[sel].scrollIntoView({ block: 'nearest' });
}
function run(x) {
  pal.close(); var u = x[1];
  if (u === 'chat') toggle(true); else if (u[0] === '#') { var to = document.querySelector(u); if (to) to.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); else location.href = './' + u; }
  else if (!/^https?:|\.pdf$/.test(u)) { var same = new URL(u, location.href); if (same.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '') && same.hash && !/tools\.html$/.test(same.pathname)) { var spot = document.querySelector(same.hash); if (spot) spot.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } else location.href = u; } else window.open(u, '_blank', 'noopener');
}
function openPal() { if (pal.open) { pal.close(); return; } palIn.value = ''; palIn.placeholder = tr(['Search the whole site', 'पूरै साइटमा खोज्नुहोस्']); cur = CMD; sel = 0; show(); pal.showModal(); palIn.focus(); words().catch(function () {}); }
document.querySelectorAll('[data-search]').forEach(function (b) { b.addEventListener('click', openPal); });
$('palBtn').addEventListener('click', openPal);
palIn.addEventListener('input', async function () {
  var raw = palIn.value.trim(), q = raw.toLowerCase(); cur = CMD.filter(function (x) { return (x[0] + ' ' + (NAME[x[0]] || '')).toLowerCase().indexOf(q) > -1; }); sel = 0; show(); if (q.length < 2) return;
  try { var hits = find(await words(), raw, 12); if (palIn.value.trim() !== raw) return; cur = cur.slice(0, 5).concat(hits.map(function (h) { var x = [h.title, h.url]; x.hit = h; return x; })); show(); } catch (e) {}
});
palIn.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, cur.length - 1); show(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); show(); e.preventDefault(); }
  else if (e.key === 'Enter' && cur[sel]) { e.preventDefault(); run(cur[sel]); }
});
pal.addEventListener('click', function (e) { if (e.target === pal) pal.close(); });
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); }
  else if (e.key === 'Escape') { if (!box.hidden && !pal.open) toggle(false); menu(false); }
});

var saved = 'en'; try { saved = localStorage.getItem('lang') || 'en'; } catch (e) {}
apply(saved === 'ne' ? 'ne' : 'en');
})();
