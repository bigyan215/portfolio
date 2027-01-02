/* Paste a vacancy and see which of its needs this site can show proof for. Nothing leaves the device. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, form = $('matchForm'); if (!form) return;
function t(p) { return p[document.documentElement.lang === 'ne' ? 1 : 0]; }
// [words in a vacancy, skill, proof, link]. Every proof is something already on this site.
var YES = [
  [/hydro-?power|hydro-?electric|\bRoR\b|run[- ]of[- ](the[- ])?river|penstock|turbine|जलविद्युत/i, ['Hydropower', 'जलविद्युत'], ['Leads a team of five on the 5.03 MW Upper Tawa Khola pre-feasibility study.', '५.०३ मेगावाटको माथिल्लो तावा खोला पूर्व-सम्भाव्यता अध्ययनमा पाँच जनाको टोलीको नेतृत्व।'], 'upper-tawa.html'],
  [/hydrolog|flow[- ]duration|catchment|watershed|rainfall|जलविज्ञान|जलाधार/i, ['Hydrology', 'जलविज्ञान'], ['Flow-duration curves from four gauging stations, by the PCAR and CAR methods.', 'चार मापन केन्द्रबाट PCAR र CAR विधिले बनाएका प्रवाह अवधि वक्र।'], 'upper-tawa.html#scheme'],
  [/headworks?|\bweirs?\b|\bintake|settling basin|desander|spillway|hydraulic (design|structure)|हेडवर्क्स/i, ['Headworks design', 'हेडवर्क्स डिजाइन'], ['Main dimensions of the weir, undersluice, intake, gravel trap and settling basin.', 'वियर, अन्डरस्लुइस, इन्टेक, ग्राभेल ट्र्याप र सेटलिङ बेसिनका मुख्य नाप।'], 'upper-tawa.html#layout'],
  [/hec-?\s?ras|flood (model|map|stud|anal)|hydraulic model|बाढी/i, ['HEC-RAS flood modelling', 'HEC-RAS बाढी मोडेलिङ'], ['The 100-year flood at the intake and the powerhouse.', 'इन्टेक र विद्युतगृहमा १०० वर्षे बाढी।'], 'upper-tawa.html#flood'],
  [/\bgis\b|arc\s?gis|q-?gis|remote sensing|spatial|\bDEM\b/i, ['GIS', 'GIS'], ['Nine catchment and station maps made in ArcGIS Pro.', 'ArcGIS Pro मा बनाएका नौ जलाधार र स्टेसन नक्सा।'], 'upper-tawa.html#maps'],
  [/auto-?\s?cad|drafting|drawings?|नक्साङ्कन|ड्राफ्टिङ/i, ['AutoCAD and drafting', 'AutoCAD र ड्राफ्टिङ'], ['30 hours of professional training, and the project layout drawn in AutoCAD.', '३० घण्टाको तालिम, र AutoCAD मा कोरिएको आयोजनाको लेआउट।'], './#background'],
  [/civil\s?3d/i, ['Civil 3D', 'Civil 3D'], ['Still learning it.', 'अहिले सिक्दै।'], './#skills', 1],
  [/\bexcel\b|spread\s?sheets?|\bvba\b|macros?|ms[- ]?office|microsoft office/i, ['Excel and VBA', 'Excel र VBA'], ['Workbooks with live formulas and macros for cleaning data.', 'प्रत्यक्ष सूत्र भएका वर्कबुक र डेटा सफा गर्ने म्याक्रो।'], './#about'],
  [/\bboq\b|bill of quantit|quantity (survey|take|estim)|estimat|rate analysis|cost(ing)?\b|लागत|इस्टिमेट/i, ['BOQ and estimation', 'BOQ र लागत अनुमान'], ['Quantity take-offs, rate analysis and earthwork. The Khaka workbench makes a BOQ.', 'परिमाण निकाल्ने काम, दर विश्लेषण र माटो काम। खाका वर्कबेन्चले BOQ बनाउँछ।'], 'khaka/'],
  [/\bsurvey(ing|or)?\b|total station|level(l)?ing|topograph|सर्भे/i, ['Surveying', 'सर्भे'], ['A 13-day survey camp, and a 3D model made from the site survey of 36,854 points.', '१३ दिनको सर्भे क्याम्प, र ३६,८५४ बिन्दुको साइट सर्भेबाट बनाइएको थ्रीडी मोडेल।'], 'upper-tawa.html#site'],
  [/reinforced|\brcc?\b|concrete|structural design|कंक्रिट/i, ['RCC design', 'RCC डिजाइन'], ['Design tools for slabs, beams, columns and footings in the Khaka workbench. This is study work, not site work.', 'खाका वर्कबेन्चमा स्ल्याब, बीम, कोलम र फुटिङका डिजाइन उपकरण। यो अध्ययनको काम हो, साइटको होइन।'], 'khaka/', 1],
  [/water (quality|sampl|test)|laborator|environmental|\bBOD\b|\bCOD\b|पानीको गुणस्तर/i, ['Water quality testing', 'पानीको गुणस्तर परीक्षण'], ['Sampling at nine points of the Hanumante River, with field meters and laboratory tests.', 'हनुमन्ते नदीका नौ ठाउँमा नमुना सङ्कलन, फिल्ड मिटर र प्रयोगशाला परीक्षण।'], 'hanumante.html'],
  [/research|data analysis|analytical|अनुसन्धान/i, ['Research and data analysis', 'अनुसन्धान र डेटा विश्लेषण'], ['Member of a four-person research team. The paper is not published yet.', 'चार जनाको अनुसन्धान टोलीको सदस्य। लेख अझै प्रकाशित भएको छैन।'], 'hanumante.html'],
  [/team ?work|team player|work in a team|lead(er|ing|ership)|coordinat|टोली|नेतृत्व/i, ['Teamwork and leadership', 'टोली कार्य र नेतृत्व'], ['Team leader of the final year project, group of five.', 'अन्तिम वर्षको परियोजनामा पाँच जनाको टोलीका नेता।'], 'upper-tawa.html'],
  [/field ?work|site visit|site inspection|remote (area|site|location)|field (visit|survey)|फिल्ड/i, ['Field work', 'फिल्ड काम'], ['Visits to the project site in Taplejung, Malekhu, Modi Khola and the Bagmati irrigation project.', 'ताप्लेजुङको आयोजना स्थल, मलेखु, मोदी खोला र बागमती सिँचाइ आयोजनाको भ्रमण।'], './#moments'],
  [/report|documentation|technical writing|presentation|communicat|प्रतिवेदन/i, ['Reports and presentation', 'प्रतिवेदन र प्रस्तुति'], ['A slide show and a one-page sheet of the project are on this site.', 'आयोजनाको स्लाइड शो र एकपाने विवरण यस साइटमा छन्।'], 'show.html'],
  [/program(ming)?|automat|python|javascript|software develop/i, ['Programming and automation', 'प्रोग्रामिङ र अटोमेसन'], ['Excel VBA macros. No Python work is shown on this site.', 'Excel VBA म्याक्रो। यस साइटमा Python को काम देखाइएको छैन।'], './#about', 1],
  [/bachelor|\bB\.?\s?E\.?\b(?= |\.|,)|B\.?\s?Tech|civil engineering (degree|student|graduate)|degree in civil|स्नातक/i, ['Civil engineering degree', 'सिभिल इन्जिनियरिङ डिग्री'], ['B.E. Civil Engineering, expected graduation May 2027.', 'बी.ई. सिभिल इन्जिनियरिङ, सन् २०२७ मे मा स्नातक हुने अपेक्षा।'], './#background', 1],
  [/intern(ship)?|trainee|entry[- ]level|fresh(er| graduate)|इन्टर्न/i, ['Internship', 'इन्टर्नसिप'], ['Open to civil engineering internships.', 'सिभिल इन्जिनियरिङ इन्टर्नसिपका लागि खुला।'], './#development'],
  [/english|nepali|hindi|language|भाषा/i, ['Languages', 'भाषा'], ['Nepali (native), English (professional), Hindi (conversational).', 'नेपाली (मातृभाषा), अङ्ग्रेजी (व्यावसायिक), हिन्दी (बोलचाल)।'], './#background']
];
// Common needs this site says nothing about. They are listed, not hidden.
var NO = [[/\bETABS\b/i, 'ETABS'], [/SAP\s?-?2000/i, 'SAP2000'], [/STAAD/i, 'STAAD.Pro'], [/\bSAFE\b/, 'SAFE'], [/\bRevit\b|\bBIM\b/i, 'Revit / BIM'], [/sketch\s?up/i, 'SketchUp'], [/primavera|\bP6\b/i, 'Primavera P6'], [/ms project|microsoft project/i, 'MS Project'], [/hec-?\s?hms/i, 'HEC-HMS'], [/\bSWAT\b/, 'SWAT'], [/water\s?(cad|gems)|epanet/i, 'WaterCAD / EPANET'], [/plaxis|geo\s?studio/i, 'PLAXIS / GeoStudio'], [/matlab/i, 'MATLAB'],
  [/driving licen|\blicen[cs]e to drive|two[- ]wheeler/i, ['Driving licence', 'सवारी चालक अनुमतिपत्र']], [/\bNEC\b|engineering council|registered engineer/i, ['Nepal Engineering Council registration', 'नेपाल इन्जिनियरिङ परिषद् दर्ता']], [/master'?s|M\.?Sc|post-?graduate/i, ["Master's degree", 'स्नातकोत्तर']], [/\b\d+\s*\+?\s*(-\s*\d+\s*)?years?\b[^.\n]{0,40}experience|experience[^.\n]{0,30}\b\d+\s*\+?\s*years?/i, ['Years of work experience', 'वर्षको कार्य अनुभव']], [/tunnel/i, ['Tunnel work', 'सुरुङको काम']], [/highway|road design|pavement/i, ['Road and pavement design', 'सडक डिजाइन']], [/bridge design/i, ['Bridge design', 'पुल डिजाइन']]];
var TRY = ['Civil engineering intern wanted for a hydropower company.\nMust know AutoCAD, GIS and MS Excel. HEC-RAS is a plus.\nWill help with hydrology, quantity estimation and site visits, and write reports.\nKnowledge of Revit and a driving licence are preferred.', 'जलविद्युत कम्पनीलाई सिभिल इन्टर्न चाहियो।\nAutoCAD, GIS र Excel जान्नुपर्ने।\nजलविज्ञान, लागत अनुमान र फिल्ड काममा सहयोग गर्नुपर्ने।\nRevit जाने राम्रो।'];
var last = null;
function check(text) { return { yes: YES.filter(function (y) { return y[0].test(text); }), no: NO.filter(function (n) { return n[0].test(text); }) }; }
window.matchJob = check;
function item(list, head, body, href, part) {
  var li = document.createElement('li'), h = document.createElement('h4'), p = document.createElement('p'); if (part) li.className = 'part';
  if (href) { var a = document.createElement('a'); a.href = href; a.textContent = head; h.append(a); } else h.textContent = head;
  p.textContent = body; li.append(h, p); list.append(li);
}
function paint() {
  var out = $('matchOut'); out.textContent = ''; if (!last) return;
  var r = last, head = document.createElement('p'), all = r.yes.length + r.no.length; head.className = 'ans'; out.append(head);
  if (!all) { head.className = 'warn'; head.textContent = t(['No civil engineering words were found. Paste the part that lists the work and the skills.', 'सिभिल इन्जिनियरिङका शब्द भेटिएनन्। काम र सीप लेखिएको भाग टाँस्नुहोस्।']); return; }
  var full = r.yes.filter(function (y) { return !y[4]; }).length, part = r.yes.length - full;
  head.textContent = t([full + ' of ' + all, all + ' मध्ये ' + full]);
  var sub = document.createElement('p'); sub.textContent = t(['needs found in this vacancy have proof on this site.' + (part ? ' ' + part + (part > 1 ? ' more are' : ' more is') + ' partly covered.' : ''), 'आवश्यकताको प्रमाण यस साइटमा छ।' + (part ? ' थप ' + part + ' आंशिक रूपमा पूरा हुन्छ।' : '')]); out.append(sub);
  var ul = document.createElement('ul'); ul.className = 'proofs'; r.yes.slice().sort(function (a, b) { return (a[4] || 0) - (b[4] || 0); }).forEach(function (y) { item(ul, t(y[1]) + (y[4] ? t([' (partly)', ' (आंशिक)']) : ''), t(y[2]), y[3], y[4]); }); out.append(ul);
  if (r.no.length) { var h = document.createElement('h3'), q = document.createElement('p'); h.textContent = t(['Not shown on this site', 'यस साइटमा नदेखाइएको']); q.textContent = r.no.map(function (n) { return typeof n[1] === 'string' ? n[1] : t(n[1]); }).join(', ') + t(['. Please ask Bigyan about these.', '। यसबारे बिज्ञानलाई सोध्नुहोस्।']); out.append(h, q); }
  var b = document.createElement('button'), act = document.createElement('p'); act.className = 'btns'; b.type = 'button'; b.className = 'btn line'; b.textContent = t(['Write to Bigyan about this job', 'यो जागिरबारे बिज्ञानलाई लेख्नुहोस्']); act.append(b); out.append(act);
  b.addEventListener('click', function () { var m = $('cMsg'); if (!m.value.trim()) m.value = t(['Hello Bigyan, we have a vacancy that may suit you. It asks for: ', 'नमस्ते बिज्ञान, तपाईंलाई मिल्ने एउटा जागिर छ। यसमा चाहिने: ']) + r.yes.map(function (y) { return t(y[1]); }).concat(r.no.map(function (n) { return typeof n[1] === 'string' ? n[1] : t(n[1]); })).join(', ') + '.'; $('contact').scrollIntoView(); m.focus({ preventScroll: true }); });
}
form.addEventListener('submit', function (e) { e.preventDefault(); last = check($('matchText').value); paint(); if (innerWidth < 821) $('matchOut').scrollIntoView({ block: 'nearest' }); });
$('matchTry').addEventListener('click', function () { $('matchText').value = t(TRY); last = check(t(TRY)); paint(); });
document.addEventListener('langchange', paint);
})();
