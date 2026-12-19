import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {estimate} from './energy.mjs';
import {en, zh, fr, es} from './content.mjs';
import {perceptone} from './colour-copy.mjs';

const print = JSON.parse(readFileSync('src/colour-maps.json','utf8'));
const defaults = estimate(12);
const wordmark = readFileSync('assets/dovery.svg','utf8')
  .replace('<svg ', '<svg aria-hidden="true" ')
  .replace(/<path id="[A-Z]"/g, '<path pathLength="1"');
const ids = ['about', 'sustainability', 'technology', 'work'];
const techImages = ['pigments', 'iris'];
const projects = ['fragrance', 'fashion', 'gallery'];
const line = '<path d="M3 12h18m-8-8 8 8-8 8"/>';
const symbols = {
  up: line, diagonal: line,
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
  magnify: '<circle cx="10.4" cy="10.4" r="7.3"/><path d="M16 16l5.6 5.6M7.4 10.4h6"/><path class="vertical" d="M10.4 7.4v6"/>',
  plus: '<path d="M3 12h18M12 3v18"/>'
};
const icon = key => `<svg class="ic ${key}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[key]}</svg>`;
const label = text => `<p class="label">${text}</p>`;
const url = 'https://jedieason.github.io/inkoo-life-demo/';
const locales = [
  [en,'','EN','English','Select language'],
  [zh,'zh/','繁中','繁體中文','選擇語言'],
  [fr,'fr/','FR','Français','Choisir la langue'],
  [es,'es/','ES','Español','Elegir idioma']
];
function render([t,dir,code,name,language]) {
  const tone = perceptone[t.lang];
  const chinese = t === zh;
  const captions = t.hero.map(([first,last,body])=>[[first,last].join(chinese?'':' '),body]);
  const format = n => n.toLocaleString(t.lang,{minimumFractionDigits:1,maximumFractionDigits:1});
  const root = dir ? '../' : './';
  const page = path => root + path + 'index.html';
  const links = ids.map((id, i) => `<a href="#${id}">${t.navigationLinks[i]}</a>`).join('\n      ');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t.title}</title>
  <meta name="description" content="${t.description}">
  <meta name="theme-color" content="#ffffff">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${t.title}">
  <meta property="og:description" content="${t.description}">
  <meta property="og:image" content="${process.env.SITE_ORIGIN ? process.env.SITE_ORIGIN.replace(/\/$/,'')+'/' : root}assets/social.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="${root}assets/icon.svg">
  ${locales.map(([locale,path])=>`<link rel="alternate" hreflang="${locale.lang}" href="${page(path)}">`).join('\n  ')}
  <link rel="preload" href="${root}assets/fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}site.css">
  <noscript><style>.menu-toggle{display:none}.mobile-contact{display:none}.contact-link{display:inline-flex}@media(max-width:960px){.contact-link{display:none}.mobile-contact{display:flex}.header{position:static}.masthead{height:auto;padding-block:12px;flex-wrap:wrap}.masthead nav{display:flex;position:static;order:3;gap:12px;flex-wrap:wrap;padding:0;background:none;box-shadow:none}.masthead nav a{font-size:14px;border:0}.opening{padding-top:40px}}</style></noscript>
  <script src="${root}site.js" defer></script>
</head>
<body id="top">
  <a class="skip" href="#main">${t.skip}</a>
  <header class="header">
    <div class="wrap masthead">
      <a class="brand" href="#top" aria-label="${t.home}"><img id="logo" alt="Dovery" src="${root}assets/dovery.svg" width="670" height="128"></a>
      <nav id="menu" aria-label="${t.navigation}">
        ${links}
        <a class="mobile-contact" href="#contact">${t.contact}</a>
      </nav>
      <div class="tools">
        <details class="lang">
          <summary aria-label="${language} — ${name}">${code}<svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m1 1 4 4 4-4"/></svg></summary>
          <div class="lang-options">
            ${locales.map(([locale,path,short,label])=>`<a href="${page(path)}" lang="${locale.lang}" hreflang="${locale.lang}"${locale===t?' aria-current="page"':''}>${label}<span>${short}</span></a>`).join('\n            ')}
          </div>
        </details>
        <a class="contact-link" href="#contact">${t.contact}</a>
        <button class="menu-toggle" aria-label="${t.menu}" aria-controls="menu" aria-expanded="false"><span></span><span></span></button>
      </div>
    </div>
  </header>
  <main id="main">
    <section class="hero" aria-label="${t.carousel}">
      <canvas class="pigments" aria-hidden="true"></canvas>
      <div class="wrap opening">
        <h1 class="hero-mark wordmark entered" aria-label="Dovery Design">${wordmark}</h1>
        <div class="statements">
          <div id="caption" aria-hidden="true">${captions[0][0]}</div>
          <div class="descriptions">
            ${captions.map(([headline,body],i)=>`<p data-title="${headline}"${i?' aria-hidden="true"':''}><span class="sr-only">${headline} </span>${body}</p>`).join('\n            ')}
          </div>
          <a class="text-link primary" href="#about">${t.discover}</a>
        </div>
      </div>
    </section>
    <section class="wrap spaced about" id="about">
      <h2>${t.intro}</h2>
      <div class="about-copy">${t.aboutCopy.map(line=>`<p>${line}</p>`).join('')}</div>
    </section>
    <section id="sustainability" class="impact">
      <div class="canopy landscape">
        <img src="${root}assets/images/canopy.webp" alt="" loading="lazy">
        <div class="wrap">
          <div class="goal">
            ${label(t.sustainability)}
            <h2>${t.paperHeading}</h2>
            <p>${t.paperCopy}</p>
            <details>
              <summary>${t.example} ${icon('plus')}</summary>
              <p>${t.exampleCopy}</p>
            </details>
          </div>
        </div>
      </div>
      <div class="landscape tide">
        <img src="${root}assets/images/tide.webp" alt="" loading="lazy">
        <div class="wrap spaced pair">
          <div class="impact-intro">
            <h2>${t.energyHeading}</h2>
            <p>${t.energyCopy}</p>
          </div>
          <div class="model">
            <h3>${t.comparison}</h3>
            <div class="result"><strong id="saving">${Math.round(defaults.saving)}%</strong><span>${t.reduction}</span></div>
            <div class="metric"><span>LCD</span><span><span id="lcd-kwh">${format(defaults.lcd)}</span> ${t.annual}</span></div>
            <div class="bar"><span id="lcd-bar"></span></div>
            <div class="metric"><span>ePaper</span><span><span id="paper-kwh">${format(defaults.paper)}</span> ${t.annual}</span></div>
            <div class="bar"><span id="paper-bar"></span></div>
            <div class="range" hidden>
              <label for="changes">${t.refreshes}<output for="changes">12</output></label>
              <input type="range" min="1" max="240" value="12" id="changes">
            </div>
            <details>
              <summary>${t.calculation} ${icon('plus')}</summary>
              <p>${t.assumptions}</p>
            </details>
          </div>
        </div>
      </div>
    </section>
    <section id="technology" class="wrap spaced pair tech">
      <div class="tech-info">
        <h2>${t.techTitle}</h2>
        <div class="chapters">
          ${t.chapters.map(([title,body],i)=>`<details name="technology"${i?'':' open'}>
            <summary>${title}${icon('plus')}</summary>
            <p>${body}</p>
          </details>`).join('\n          ')}
        </div>
      </div>
      <div class="tech-media">
        <div class="tech-photo stack">
          ${techImages.map((name,i)=>`<img ${i?'aria-hidden="true" ':''}src="${root}assets/images/${name}.webp" ${i?'loading="lazy"':'fetchpriority="low"'} alt="${t.chapters[i][2]}">`).join('\n          ')}
          <button id="inspect" type="button" aria-label="${t.zoom}" aria-pressed="false" hidden>${icon('magnify')}</button>
        </div>
      </div>
    </section>
    <section class="tone" id="perceptone" aria-labelledby="tone-title">
      <div class="tone-view wrap">
        <div class="tone-stage">
          <h2 id="tone-title"><img src="${root}assets/images/perceptone.png" alt="PercepTone®" width="1722" height="360" loading="lazy"></h2>
          <canvas width="720" height="720" aria-hidden="true"></canvas>
          <img class="tone-photo" src="${root}assets/images/perfume.webp" width="998" height="998" alt="${tone.alt}" loading="lazy">
        </div>
        <p>${tone.text}</p>
      </div>
    </section>
    <section id="work" class="work spaced">
      <div class="wrap">
        <div class="project-heading">
          <div>
            ${label(t.work)}
            <h2>${t.projectName}</h2>
          </div>
          <p>${t.projectCopy}</p>
          <a class="text-link" href="${url}${dir}">${t.projectLink} ${icon('diagonal')}</a>
        </div>
        <div class="gallery stack">
          ${projects.map((name,i)=>`<img ${i?'aria-hidden="true" ':''}src="${root}assets/images/${name}.webp" ${i?'loading="lazy"':'fetchpriority="low"'} alt="${t.scenes[i][1]}">`).join('\n          ')}
          <div class="choices" role="group" aria-label="${t.spaces}" hidden>
            ${t.scenes.map(([name],i)=>`<button aria-pressed="${!i}">${name}</button>`).join('\n            ')}
          </div>
        </div>
      </div>
    </section>
  </main>
  <footer id="contact" class="wrap">
    <div class="footer-main">
      <div>
        <h2>${t.contact}</h2>
        <div class="mail"><a href="mailto:info@dovery.com" class="text-link">info@dovery.com${icon('diagonal')}</a>
          <button id="copy" hidden class="circle" aria-label="${t.copy}" data-success="${t.copied}" data-error="${t.copyError}">${icon('copy')}</button>
          <span class="copy-message" role="status"></span>
        </div>
      </div>
      <address><strong>Dovery Design Limited</strong><br>${t.address}</address>
    </div>
    <div class="end"><span>© ${new Date().getUTCFullYear()} Dovery Design Limited</span><a href="#top">${t.back} ${icon('up')}</a></div>
  </footer>
</body>
</html>
`;
}

for (const locale of locales) {
  const dir = locale[1];
  if (dir) mkdirSync(dir,{recursive:true});
  writeFileSync(dir+'index.html',render(locale));
}
const model = readFileSync('src/energy.mjs','utf8').replace('export function','function');
const scripts = ['src/prints.js','src/pigments.js','src/colour-demo.js','src/interactions.js'].map(file => readFileSync(file,'utf8'));
writeFileSync('site.js',[model,...scripts,
  `perceptonePrint(${JSON.stringify(print)});`].join('\n'));
