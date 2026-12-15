# Dovery Design

![Dovery Design — Design for a lighter world](assets/social.jpg)

The company site introduces Dovery Design’s work in low-power displays, colour imaging and industrial design. Inkoo Life appears as a single application, with a link to the collection.

## Preview

Open [index.html](index.html) or [zh/index.html](zh/index.html) in a browser. The checked-in site works directly from disk. It uses local assets and has no production dependencies.

For a local server, run `npm run dev` with Node.js 20+ and Python 3 installed. Open [the preview](http://127.0.0.1:4187/).

## Editing

- [src/content.mjs](src/content.mjs) contains English and Traditional Chinese copy.
- [src/build.mjs](src/build.mjs) renders both pages and assembles the interaction script.
- [site.css](site.css) controls layout, typography, navigation and motion.
- [ink.js](ink.js) animates the pigment ribbon, colour sheet and DOVERY lettering using WebGL 2. The letter positions come from the original SVG. Local WebP stills cover unavailable graphics contexts. Visitors can pause motion, and the site respects the system’s reduced-motion setting.
- [src/interactions.js](src/interactions.js) handles navigation, animation timing, image inspection, the energy comparison and gallery.
- After editing source files, run `npm run build` and commit the updated HTML and `site.js` along with the source.

## Testing

```sh
npm ci
npm run build
npm test
npm run test:browser
```

The browser checks use a temporary loopback server, Playwright Core, axe-core and a local Chrome installation. Set `CHROME_PATH` to select a different Chromium executable. They cover both languages, layout widths from 320 to 1920 pixels, keyboard controls, the estimator, zoom, gallery switching, reduced motion, graphics fallback and local file preview. Automated accessibility checks cover a subset of WCAG criteria.

## Publishing

The static files are `index.html`, `zh/index.html`, `assets/`, `site.css`, `site.js` and `ink.js`. They work under a subdirectory. When a production address is available, set `SITE_ORIGIN` to the full base URL including any subdirectory before building for an absolute social preview URL. No hosting account or mail service is required by the build. Contact uses an email link to `info@dovery.com`.

## Reference notes

The [electricity estimate](src/energy.mjs) follows the Dovery × Inkoo Life expo comparison of two roughly 32-inch displays. An LCD draws 41 W for 12 hours per day. The ePaper display draws 8.3 W for one minute per change. Both draw 0.5 W on standby. The page exposes the assumptions alongside the result. The estimate covers electricity in use only.

The technology section distinguishes the four-ink system from the six base colours of the featured panel. See [E Ink’s explanation of the ink system](https://www.eink.com/tech/detail/How_it_works) and [Spectra 6 specifications](https://shopkits.eink.com/en/product/detail/7.3%27%27Spectra6ePaperDisplay).

Dovery supplied the wordmark, panel imagery and Inkoo Life showroom visualisations. The fonts are self-hosted under their respective SIL Open Font Licenses for [DM Sans](assets/fonts/dm-sans-OFL.txt) and [Instrument Serif](assets/fonts/instrument-serif-OFL.txt).
