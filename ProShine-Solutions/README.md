# ProShine Solutions website

Static website for ProShine Solutions: on-site solar, sofa, car, garden and general cleaning from Attock to Islamabad and Rawalpindi.

## Structure

```
index.html              page content, menu, inquiry form
assets/style.css        design and layout
assets/boot.js          turns motion off early for visitors who ask for less of it
assets/site.js          header, menu, inquiry form, pause button
assets/reviews.js       real customer reviews shown on the page (empty until you add some)
404.html                page shown for a wrong web address
assets/motion.js        live water, steam, spray and shine drawn over the photos
assets/stage.js         scroll journey: hero scenes, photos turning in from depth, progress rail, Start again
images/                 photos used on the site (Pexels License: factory-solar.jpg is photo 29923357, garden-cleaning.jpg is photo 36499028)
.nojekyll               tells GitHub Pages to serve files as they are
```

No build step and no secrets are needed.

## Moving photos

- Each `<figure class="pop" data-scene="...">` in `index.html` shows one photo from `images/`. The photo files are never changed.
- `assets/motion.js` lets the worker or car stand out above the frame, tilts the photo with the mouse, and draws the water, steam and spray.
- If you replace a photo, its outline and effect positions in `SCENES` and `EFFECTS` (top of `motion.js`) must be updated too.
- Visitors can press "Pause motion". Devices that ask for reduced motion start paused.
- `assets/stage.js` keeps the hero on screen while scrolling moves the photo through three scenes (`PATH` and `WIN` at its top), and turns each service photo in from depth as its panel slides up. It only changes transform and opacity, and switches itself off when motion is paused or the hero does not fit the screen.
- The header shows the main services. A lime marker follows the section on screen, and pointing at a service drops down its photo card, filled from that service's panel. The menu copies its list of other services from the All Services section, so change services only there.
- No libraries are used.

## Customer reviews

Customers fill in the review form and send it to you on WhatsApp. To show a review, add one line to `assets/reviews.js`. The average rating and count update by themselves. Only add real reviews whose sender agreed to have them shown.

## Standards

- New service sections reuse the shared panel: `.panel > .inner > .copy + figure.pop`, with a `.ticks` list and one white button. Do not give one section its own layout.
- Scripts live in `assets/`. The Content Security Policy in `index.html` blocks inline scripts and inline styles, and any outside host except Google Fonts.
- When a file in `assets/` changes, raise the `?v=` number in `index.html` and `404.html`, so visitors do not get an old copy.
- The deploy workflow pins each GitHub Action to an exact commit.

## Live site and automatic deployment

The site is hosted on GitHub Pages from the `ProShine-Solutions` folder on the `main` branch (see `.github/workflows/deploy.yml`).
Work on another branch is not published. Every push to `main` is deployed automatically within 1–2 minutes.

## Updating the site

1. Edit `index.html` or replace a photo in `images/` (keep the same file name, or update the name in `index.html`).
2. Commit and push to `main`:

   ```
   git add .
   git commit -m "Describe your change"
   git push
   ```

   Or on github.com: open the file, click the pencil icon, edit, then **Commit changes**.
3. Wait 1–2 minutes and refresh the live site. Progress is shown under the repository's **Actions** tab.

## Contact details used on the site

- Email: shahzaibahmed2384@gmail.com
- Phone / WhatsApp: +92 318 8336530
