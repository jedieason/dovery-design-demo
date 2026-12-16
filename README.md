# Dovery Design

![Dovery Design — Design for a lighter world](assets/social.jpg)

The company site introduces Dovery Design’s work in low-power displays, colour imaging and industrial design. Inkoo Life appears as a single application, with a link to the collection.

## Preview

Open [index.html](index.html) or [zh/index.html](zh/index.html) in a browser. The checked-in site works directly from disk. It uses local assets and has no production dependencies.

For a local server, run `npm run dev` with Node.js 20+ and Python 3 installed. Open [the preview](http://127.0.0.1:4187/).

## Editing

- [src/content.mjs](src/content.mjs) contains English, Traditional Chinese, French and Spanish copy.
- [src/build.mjs](src/build.mjs) renders all four pages and assembles the interaction script.
- [site.css](site.css) controls layout, typography, navigation and motion.
- The opening features the original [DOVERY wordmark](assets/dovery.svg). CSS draws its six paths in sequence. The captions type and erase automatically. Select the caption to pause or resume both the text and the landscape. Reduced motion keeps the full wordmark and first caption visible.
- [src/prints.js](src/prints.js) plots a forest, sunlit water and mountains on a halftone grid. A 4 × 4 [Bayer matrix](https://www.cs.princeton.edu/courses/archive/spr05/cos426/lectures/02-sample.pdf) distributes the dots.
- [src/pigments.js](src/pigments.js) assigns each grain a position in all three prints. Changing the caption moves those grains from one illustration to the next. The dots use the site’s blue throughout. Opacity and size vary in flight, then drawing stops until the next caption. Reduced motion shows the first illustration.
- [src/interactions.js](src/interactions.js) handles navigation, animation timing, image inspection, the energy comparison and gallery.
- After editing source files, run `npm run build` and commit the updated HTML and `site.js` along with the source.

## Testing

```sh
npm ci
npm run build
npm test
npm run test:browser
```

The browser checks use a temporary loopback server, Playwright Core, axe-core and a local Chrome installation. Set `CHROME_PATH` to select a different Chromium executable. They cover all four languages, layout widths from 320 to 1920 pixels, keyboard controls, the estimator, zoom, gallery switching, wordmark playback, counter timing, reduced motion and local file preview. Automated accessibility checks cover a subset of WCAG criteria.

## Publishing

The static files are `index.html`, `zh/index.html`, `fr/index.html`, `es/index.html`, `assets/`, `site.css`, and `site.js`. They work under a subdirectory. When a production address is available, set `SITE_ORIGIN` to the full base URL including any subdirectory before building for an absolute social preview URL. No hosting account or mail service is required by the build. Contact uses an email link to `info@dovery.com`.

## Reference notes

The forest and water scenes are generated editorial illustrations. They do not document specific locations or environmental projects. The weekly poster example follows the Inkoo Environmental Design presentation, slide 11. It compares 100 shops × 4 posters × 52 weeks with 400 reusable displays. It illustrates a printing schedule, not measured waste or a lifecycle assessment.

The [electricity estimate](src/energy.mjs) follows the Dovery × Inkoo Life expo comparison of two roughly 32-inch displays. An LCD draws 41 W for 12 hours per day. The ePaper display draws 8.3 W for one minute per change. Both draw 0.5 W on standby. The page exposes the assumptions alongside the result. The estimate covers electricity in use only.

The technology section distinguishes the four-ink system from the six base colours of the featured panel. See [E Ink’s explanation of the ink system](https://www.eink.com/tech/detail/How_it_works) and [Spectra 6 specifications](https://shopkits.eink.com/en/product/detail/7.3%27%27Spectra6ePaperDisplay).

Dovery supplied the wordmark, panel imagery and Inkoo Life showroom visualisations. The fonts are self-hosted under their respective SIL Open Font Licenses for [DM Sans](assets/fonts/dm-sans-OFL.txt) and [Instrument Serif](assets/fonts/instrument-serif-OFL.txt).
