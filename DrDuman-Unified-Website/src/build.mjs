// Run: node src/build.mjs   -> writes static pages into /site (ar, en, tr)
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { areas } from './treatments.mjs';
import { site, copy, stories, papers } from './copy.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'site');
const langs = ['ar', 'en', 'tr'];
const year = new Date(site.updated).getFullYear();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const wa = msg => `https://wa.me/${site.wa}?text=${encodeURIComponent(msg)}`;
const waIcon = '<svg class="wa" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.5a9.4 9.4 0 0 0-8.1 14.2L2.6 21.4l4.8-1.3A9.4 9.4 0 1 0 12 2.5Zm0 1.8a7.6 7.6 0 1 1-3.9 14.1l-.4-.2-2.6.7.7-2.5-.3-.4A7.6 7.6 0 0 1 12 4.3Z"/><path d="M8.6 7.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.3s1 2.700 1.100 2.900c.1.200 2 3.100 4.900 4.200 2.400 1 2.900.8 3.400.7.500 0 1.700-.7 1.900-1.300.2-.7.2-1.200.2-1.300l-.6-.4-1.700-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.100-.4-2-1.200-.8-.7-1.300-1.500-1.400-1.800-.2-.2 0-.4.1-.5l.4-.4.2-.4v-.5l-.8-1.800c-.2-.5-.4-.5-.6-.5Z"/></svg>';
const waBtn = (c, msg, label, cls = '') => `<a class="btn ${cls}" href="${wa(msg)}" target="_blank" rel="noopener">${waIcon}<span>${label}</span></a>`;
const date = l => new Intl.DateTimeFormat(l === 'ar' ? 'ar-EG-u-nu-latn' : l === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(site.updated));

const fonts = l => l === 'ar'
  ? 'family=Alexandria:wght@300;400;500;600&family=Almarai:wght@400;700'
  : 'family=Jost:wght@300;400;500;600&family=Figtree:wght@400;500;600';

function page(l, path, { title, desc, body, schema, cls = '', three = false }) {
  const c = copy[l];
  const home = 'index.html';
  const url = x => `${site.domain}/${x}/${path === home ? '' : path}`;
  const cur = k => path === k ? ' aria-current="page"' : '';
  const langSwitch = langs.map(x => `<a href="../${x}/${path}" lang="${x}" hreflang="${x}"${x === l ? ' aria-current="true"' : ''}>${copy[x].name}</a>`).join('');
  const nav = `<a href="conditions.html"${cur('conditions.html')}>${c.nav.areas}</a><a href="limb-lengthening.html"${cur('limb-lengthening.html')}>${c.nav.limb}</a><a href="doctor.html"${cur('doctor.html')}>${c.nav.doctor}</a><a href="contact.html"${cur('contact.html')}>${c.nav.contact}</a>`;
  const html = `<!DOCTYPE html>
<html lang="${l}" dir="${c.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${site.demo ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${url(l)}">
${langs.map(x => `<link rel="alternate" hreflang="${x}" href="${url(x)}">`).join('\n')}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${site.domain}/assets/doctor-desk.jpg">
<meta name="theme-color" content="#151F38">
<link rel="icon" href="../assets/mark.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts(l)}${three ? '&family=Mrs+Saint+Delafield' : ''}&display=swap">
<link rel="stylesheet" href="../assets/site.css">
<script>document.documentElement.classList.add("js")</script>
${schema ? `<script type="application/ld+json">${JSON.stringify(schema)}</script>` : ''}
</head>
<body class="${cls}">
<a class="skip" href="#main">${c.skip}</a>
<header class="top">
<a class="logo" href="index.html"><img src="../assets/logo.png" width="1201" height="238" alt="${esc(c.doctor)}"></a>
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-open="${c.menu}" data-close="${c.close}">${c.menu}</button>
<div class="menu" id="menu"><nav aria-label="${c.menu}">${nav}</nav><div class="langs" role="group" aria-label="${c.langLabel}">${langSwitch}</div></div>
${waBtn(c, c.waMsg, c.wa, 'small head-wa')}
</header>
<main id="main">
${body}
</main>
<footer class="foot">
<div class="foot-grid">
<div><img src="../assets/logo.png" width="1201" height="238" alt="${esc(c.doctor)}" loading="lazy"><p>${c.title}</p>${c.intl ? '<img class="ht" src="../assets/healthturkiye.png" width="267" height="150" alt="HealthTürkiye" loading="lazy">' : ''}</div>
<div><h2>${c.clinic}</h2><p dir="ltr" class="addr">${site.facility}<br>${site.address}</p><p>${c.hours}</p></div>
<div><h2>${c.nav.contact}</h2><p><a href="tel:+${site.wa}" dir="ltr">${site.tel}</a><br><a href="mailto:${site.email}">${site.email}</a><br><a href="${site.instagram}" rel="noopener" target="_blank">Instagram</a></p></div>
<div><h2>${c.certH}</h2><p>${c.licenceNo} <bdi>${site.licence}</bdi><br><a href="doctor.html#certificate">${c.certOpen}</a></p></div>
</div>
<div class="legal"><p>${c.warn}</p><p>${c.info}</p><p>${c.updated}: <time datetime="${site.updated}">${date(l)}</time>. ${c.editor}: <a href="mailto:${site.email}">${site.email}</a>. © ${year} <bdi>${site.facility}</bdi></p><p>${c.credit} <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener"><bdi>BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP</bdi></a></p></div>
</footer>
<div class="dock">${waBtn(c, c.waMsg, c.wa)}</div>
<script src="../assets/site.js" defer></script>${three ? '\n<script src="../assets/skeleton-data.js" defer></script>\n<script src="../assets/tour.js" defer></script>' : ''}
</body></html>`;
  mkdirSync(join(out, l), { recursive: true });
  writeFileSync(join(out, l, path), html);
}

// Regions on the figure: every area of the body, plus limb lengthening.
const mapRegions = l => {
  const c = copy[l];
  const r = areas.map(a => ({ id: a.id, name: a[l][0], hint: a[l][1], href: `conditions.html#${a.id}`, items: a.items.map(i => ({ id: i.id, name: i[l][0], text: i[l][1], href: `conditions.html#${i.id}` })) }));
  r.splice(5, 0, { id: 'limb', name: c.limbName, hint: c.limbHint, href: 'limb-lengthening.html', items: c.methods.map(m => ({ name: m[0], href: 'limb-lengthening.html#methods' })) });
  return r;
};

// Scroll tour: each chapter is a camera stop in src/tour/tour.js.
const order = ['spine', 'shoulder', 'hip', 'limb', 'knee', 'foot', 'fractures'];
const still = (id, alt = '') => `<img class="still-img" src="../assets/stills/${id}.webp" width="1000" height="1100" alt="${esc(alt)}" loading="lazy">`;
const tour = l => {
  const c = copy[l], rs = mapRegions(l), by = id => rs.find(r => r.id === id);
  const chapter = id => {
    const r = by(id), limb = id === 'limb';
    return `<section class="ch" id="ch-${id}" data-stop="${id}"${limb ? '' : ` style="--n:${r.items.length}"`} aria-labelledby="h-${id}"><div class="ch-in">${still(id)}<div class="ch-text"><h2 id="h-${id}">${limb ? c.limbH : r.name}</h2>${limb ? `<p>${c.limbLead}</p>` : ''}
${limb ? `<div class="meter" aria-hidden="true"><p><strong data-mm>0</strong> ${c.mm}</p><p>${c.day} <span data-day>7</span></p></div><ol class="phases" data-phases><li class="on">${c.phase0}</li><li>${c.phase1}</li><li>${c.phase2}</li></ol><p class="fine">${c.limbNote}</p>` : `<ul class="conds">${r.items.map(x => `<li data-item="${x.id}"><a href="${x.href}">${x.name}</a></li>`).join('')}</ul><div class="notes"><p class="on" data-note>${r.hint}</p>${r.items.map(x => `<p data-note>${x.text} <a href="${x.href}">${c.more}</a></p>`).join('')}</div><p class="fine illus">${c.illus}</p>`}
<div class="ch-cta"><a class="btn brass" href="${wa(c.waAbout + r.name)}" target="_blank" rel="noopener">${waIcon}<span>${limb ? c.wa : c.mapAsk}</span></a>${limb ? `<a class="link" href="${r.href}">${c.limbMore}</a>` : ''}</div></div></div></section>`;
  };
  return `<div class="cover"><div class="cover-photo"><img src="../assets/doctor-portrait.jpg" width="1100" height="1332" alt="${esc(c.portraitAlt)}"></div>
<div class="cover-sign"><p class="sig" dir="ltr" lang="tr" aria-hidden="true"><span>Muhammed Duman</span><svg viewBox="0 0 600 60" preserveAspectRatio="none"><path d="M4 30C120 8 330 4 596 20C430 24 250 34 120 52" pathLength="1"/></svg></p>
<div class="cover-id"><p class="cover-name">${c.doctor}</p><p class="cover-title">${c.title}</p><p class="cover-lic">${c.licence}<br>${c.licenceNo} <bdi>${site.licence}</bdi></p></div><p class="scroll">${c.enter}</p></div></div>
<div class="tour"><div class="stage" data-stage="tour"></div><div class="cover-space" data-stop="cover"></div>
<nav class="rail" aria-label="${c.tour}"><div>${order.map(id => `<a href="#ch-${id}" data-rail="${id}" aria-label="${esc(by(id).name)}"><span>${by(id).name}</span></a>`).join('')}</div></nav>
<section class="hero" data-stop="hero"><div class="hero-text"><h1>${c.heroH}</h1><p class="lead">${c.heroP}</p>
<div class="acts">${waBtn(c, c.waMsg, c.wa, 'brass')}<a class="link" href="#doctor">${c.heroMap}</a></div></div>
<div class="hero-foot"><p>${c.licence}. <a href="doctor.html#certificate">${c.licenceNo} <bdi>${site.licence}</bdi></a></p><div class="start"><p class="scroll">${c.scroll}</p><button type="button" data-motion data-on="${c.motionOn}" data-off="${c.motionOff}" hidden></button></div></div></section>
${order.map(chapter).join('\n')}
<section class="ch whole" data-stop="whole" aria-labelledby="h-whole"><div class="ch-in"><div class="ch-text"><h2 id="h-whole">${c.wholeH}</h2><p>${c.wholeP}</p><ul class="index">${rs.map(r => `<li><a href="${r.href}"><strong>${r.name}</strong><span>${r.hint}</span></a></li>`).join('')}</ul></div></div></section></div>`;
};

const limbLab = l => {
  const c = copy[l];
  return `<section class="lab" data-p0="${esc(c.phase0)}" data-p1="${esc(c.phase1)}" data-p2="${esc(c.phase2)}"><div class="lab-fig" data-stage="limb">${still('limb')}</div>
<div class="lab-text"><h2>${c.limbH}</h2><p>${c.limbP}</p>
<div class="dial"><p class="reading"><strong id="mm-out">13</strong> ${c.mm}</p><label for="day">${c.day} <output id="day-out" for="day">20</output></label><input id="day" type="range" min="0" max="45" value="20"><p class="phase" id="phase" aria-live="polite">${c.phase1}</p></div>
<p class="fine">${c.limbNote}</p></div></section>`;
};

const contactForm = l => {
  const c = copy[l], f = c.form;
  return `<form class="ask" data-wa="${site.wa}" data-hello="${esc(c.waMsg)}" novalidate>
<div class="field"><label for="f-name">${f.name}</label><input id="f-name" name="name" autocomplete="name" required aria-describedby="f-err"><p class="err" id="f-err" hidden>${f.err}</p></div>
<div class="field"><label for="f-country">${f.country} <span>(${f.optional})</span></label><input id="f-country" name="country" autocomplete="${c.intl ? 'country-name' : 'address-level1'}"></div>
<div class="field"><label for="f-area">${f.area} <span>(${f.optional})</span></label><select id="f-area" name="area"><option value="">${f.choose}</option>${mapRegions(l).map(r => `<option>${r.name}</option>`).join('')}<option>${f.other}</option></select></div>
<div class="field wide"><label for="f-msg">${f.msg} <span>(${f.optional})</span></label><textarea id="f-msg" name="msg" rows="4"></textarea></div>
<div class="wide"><button class="btn" type="submit">${waIcon}<span>${f.submit}</span></button><p class="note">${f.privacy}</p></div></form>`;
};

const contactBlock = (l, h) => {
  const c = copy[l];
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Mall of Istanbul The Office, Başakşehir, İstanbul')}`;
  return `<div class="contact-band"><section class="contact wrap" id="contact"><div class="contact-a"><${h}>${c.contactH}</${h}><p>${c.contactP}</p>${contactForm(l)}</div>
<address class="contact-b"><h3>${c.clinic}</h3><p dir="ltr" class="addr">${site.address}</p><p>${c.hours}</p><p><a class="link" href="${maps}" target="_blank" rel="noopener">${c.map}</a></p>
<h3>${c.phone}</h3><p><a class="big" href="tel:+${site.wa}" dir="ltr">${site.tel}</a></p><h3>${c.mail}</h3><p><a href="mailto:${site.email}">${site.email}</a></p></address></section></div>`;
};

const career = c => `<ol class="career">${c.career.map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join('')}</ol>`;

for (const l of langs) rmSync(join(out, l), { recursive: true, force: true });

for (const l of langs) {
  const c = copy[l];
  const schema = { '@context': 'https://schema.org', '@type': 'Physician', name: c.doctor, medicalSpecialty: 'Orthopedic', telephone: '+' + site.wa, email: site.email, url: `${site.domain}/${l}/`, image: `${site.domain}/assets/doctor-portrait.jpg`, address: { '@type': 'PostalAddress', streetAddress: 'Ziya Gökalp, Süleyman Demirel Blv., Mall of İstanbul, The Office No:7, Kat 5 No:35', addressLocality: 'Başakşehir', addressRegion: 'İstanbul', postalCode: '34490', addressCountry: 'TR' }, openingHours: 'Mo-Sa 09:00-18:00', sameAs: [site.instagram] };

  page(l, 'index.html', {
    title: `${c.doctor} | ${c.title}`, desc: c.desc, schema, cls: 'home',
    three: true, body: `${tour(l)}
<section class="doc" id="doctor"><figure><img src="../assets/doctor-portrait.jpg" width="1100" height="1331" alt="${esc(c.portraitAlt)}" loading="lazy">${c.intl ? '' : `<figcaption>${c.warn}</figcaption>`}</figure><div class="doc-text"><h2>${c.docH}</h2><p class="lead">${c.docP}</p><a class="link" href="doctor.html">${c.docMore}</a></div>${career(c)}</section>
<section class="wrap journey"><div class="journey-head"><h2>${c.stepsH}</h2><p>${c.stepsP}</p></div><ol class="steps">${c.steps.map(([a, b]) => `<li><h3>${a}</h3><p>${b}</p></li>`).join('')}</ol></section>
${c.intl && stories[l].length ? `<section class="wrap stories"><h2>${c.storiesH}</h2>${stories[l].map(s => `<blockquote><p>${esc(s.text)}</p><footer>${esc(s.name)}, ${esc(s.country)}. ${esc(s.area)}</footer></blockquote>`).join('')}</section>` : ''}
<section class="wrap faq"><h2>${c.faqH}</h2><div>${c.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
${contactBlock(l, 'h2')}`,
  });

  page(l, 'conditions.html', {
    title: `${c.areasH} | ${c.doctor}`, desc: `${c.areasP} ${areas.map(a => a[l][0]).join(l === 'ar' ? '، ' : ', ')}`,
    body: `<section class="wrap page-head"><h1>${c.areasH}</h1><p class="lead">${c.areasP}</p></section>
<nav class="cond-nav wrap" aria-label="${c.areasH}">${areas.map(a => `<a href="#${a.id}">${a[l][0]}</a>`).join('')}<a href="limb-lengthening.html">${c.limbName}</a></nav>
<div class="cond wrap">${areas.map(a => `<section class="area" id="${a.id}"><figure>${still(a.id)}</figure><div><h2>${a[l][0]}</h2><p class="hint">${a[l][1]}</p><dl>${a.items.map(i => `<div id="${i.id}"><dt>${i[l][0]}</dt><dd><p>${i[l][1]}</p><a class="link" href="${wa(c.waAbout + i[l][0])}" target="_blank" rel="noopener">${c.ask}<span class="vh">: ${i[l][0]}</span></a></dd></div>`).join('')}</dl></div></section>`).join('')}
<p class="note">${c.warn}</p></div>`,
  });

  page(l, 'limb-lengthening.html', {
    title: `${c.limbTitle} | ${c.doctor}`, desc: c.limbLead, three: true,
    body: `<section class="wrap page-head"><h1>${c.limbTitle}</h1><p class="lead">${c.limbLead}</p></section>
${limbLab(l)}
<section class="wrap methods" id="methods"><h2>${c.methodsH}</h2><div class="pair">${c.methods.map(([a, b, p]) => `<article><h3>${a}</h3><p>${b}</p><ul>${p.map(x => `<li>${x}</li>`).join('')}</ul></article>`).join('')}</div></section>
<section class="risks"><div class="wrap"><h2>${c.risksH}</h2><ul>${c.risks.map(x => `<li>${x}</li>`).join('')}</ul><p class="note">${c.warn}</p>${waBtn(c, c.waAbout + c.limbName, c.wa, 'brass')}</div></section>`,
  });

  page(l, 'doctor.html', {
    title: `${c.doctor} | ${c.nav.doctor}`, desc: c.docP, schema,
    body: `<section class="bio wrap"><figure><img src="../assets/doctor-portrait.jpg" width="1100" height="1331" alt="${esc(c.portraitAlt)}">${c.intl ? '' : `<figcaption>${c.warn}</figcaption>`}</figure><div><h1>${c.doctor}</h1><p class="lead">${c.title}</p><p>${c.docP}</p>${career(c)}<h2>${c.langH}</h2><p>${c.langP}</p><h2>${c.thesis}</h2><p>${c.thesisP}</p></div></section>
<section class="wrap pubs"><h2>${c.pubsH}</h2><div><p>${c.pubsP}</p><ul dir="ltr">${papers.map(p => `<li>${p}</li>`).join('')}</ul></div></section>
<section class="wrap cert" id="certificate"><div><h2>${c.certH}</h2><p>${c.certP}</p><p>${c.licenceNo} <bdi>${site.licence}</bdi></p></div><a href="../assets/authorization-certificate.jpg" target="_blank"><img src="../assets/authorization-certificate.jpg" width="1155" height="755" alt="${esc(c.certAlt)}" loading="lazy"></a></section>`,
  });

  page(l, 'contact.html', { title: `${c.nav.contact} | ${c.doctor}`, desc: c.contactP, schema, body: contactBlock(l, 'h1') });
}

copyFileSync(join(here, 'site.css'), join(out, 'assets', 'site.css'));
copyFileSync(join(here, 'site.js'), join(out, 'assets', 'site.js'));
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Dr. Muhammed Duman</title><script>var n=(navigator.language||'').slice(0,2);location.replace((n==='tr'?'tr':n==='en'?'en':'ar')+'/index.html')</script></head><body><p><a href="ar/index.html">العربية</a> <a href="en/index.html">English</a> <a href="tr/index.html">Türkçe</a></p></body></html>`);
console.log('built', langs.length * 5 + 1, 'pages');
