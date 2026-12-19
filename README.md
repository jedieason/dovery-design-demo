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
- The opening features the original [DOVERY wordmark](assets/dovery.svg). CSS draws its six paths in sequence. The captions type and erase automatically. The text and blue pigments advance together automatically. Reduced motion keeps the full wordmark and first caption visible.
- [src/prints.js](src/prints.js) plots a forest, sunlit water and mountains on a halftone grid. A 4 × 4 [Bayer matrix](https://www.cs.princeton.edu/courses/archive/spr05/cos426/lectures/02-sample.pdf) distributes the dots.
- [src/pigments.js](src/pigments.js) assigns each grain a position in all three prints. Changing the caption moves those grains from one illustration to the next. The dots use the site’s blue throughout. Opacity and size vary in flight, then drawing stops until the next caption. Reduced motion shows the first illustration.
- [src/interactions.js](src/interactions.js) handles navigation, animation timing, image inspection, the energy comparison and gallery.
- After editing source files, run `npm run build` and commit the updated HTML and `site.js` along with the source.

## PercepTone® scroll sequence

Scroll below the two technology studies. The original PercepTone® wordmark breaks into 32,400 dots that form a six-colour version of the Iris Clair photograph, then resolve into the source photograph. Scrolling back reverses the same motion. With reduced motion enabled or JavaScript disabled, the wordmark and photograph appear together in the normal reading order.

- [src/colour-demo.js](src/colour-demo.js) maps scroll position to dot positions. The compiled [logo mask and colour data](src/colour-maps.json) allow local file previews without cross-origin canvas reads.
- [src/colour-copy.mjs](src/colour-copy.mjs) holds the four translations.
- The palette represents the [six display colours](https://shopkits.eink.com/en/product/detail/7.3%27%27Spectra6ePaperDisplay) produced by [four physical inks](https://www.eink.com/tech/detail/How_it_works). The visualisation uses illustrative colours, serpentine error diffusion and a conceptual rearrangement of dots. It does not reproduce a panel waveform, measured colour values or Dovery’s proprietary PercepTone® algorithm.
- To rebuild the illustration, run `node src/make-colours.mjs` with Chrome, Playwright Core and cwebp available. This optional step reads the original film wordmark styles from `01_E_Ink_PercepTone_Text_Animation` and the perfume artwork from `相框展示圖片` in the parent workspace. The standard `npm run build` command needs only files in this repository.

## Testing

```sh
npm ci
npm run build
npm test
npm run test:browser
```

The browser checks use a temporary loopback server, Playwright Core, axe-core and a local Chrome installation. Set `CHROME_PATH` to select a different Chromium executable. They cover all four languages, layout widths from 320 to 2560 pixels, keyboard controls, the estimator, zoom, gallery switching, wordmark playback, counter timing, reduced motion and local file preview. Automated accessibility checks cover a subset of WCAG criteria.

## Publishing

The static files are `index.html`, `zh/index.html`, `fr/index.html`, `es/index.html`, `assets/`, `site.css`, and `site.js`. They work under a subdirectory. When a production address is available, set `SITE_ORIGIN` to the full base URL including any subdirectory before building for an absolute social preview URL. No hosting account or mail service is required by the build. Contact uses an email link to `info@dovery.com`.

## Reference notes

The forest and water scenes are generated editorial illustrations. They do not document specific locations or environmental projects. The weekly poster example follows the Inkoo Environmental Design presentation, slide 11. It compares 100 shops × 4 posters × 52 weeks with 400 reusable displays. It illustrates a printing schedule, not measured waste or a lifecycle assessment.

The [electricity estimate](src/energy.mjs) follows the Dovery × Inkoo Life expo comparison of two roughly 32-inch displays. An LCD draws 41 W for 12 hours per day. The ePaper display draws 8.3 W for one minute per change. Both draw 0.5 W on standby. The page exposes the assumptions alongside the result. The estimate covers electricity in use only.

The technology section distinguishes the four-ink system from the six base colours of the featured panel. See [E Ink’s explanation of the ink system](https://www.eink.com/tech/detail/How_it_works) and [Spectra 6 specifications](https://shopkits.eink.com/en/product/detail/7.3%27%27Spectra6ePaperDisplay).

Dovery supplied the wordmark, panel imagery and Inkoo Life showroom visualisations. The site self-hosts [DM Sans](assets/fonts/dm-sans-OFL.txt) under the SIL Open Font License and uses system fonts for Traditional Chinese.
