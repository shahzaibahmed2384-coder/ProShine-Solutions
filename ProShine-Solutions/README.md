# ProShine Solutions website

Static website for ProShine Solutions: doorstep solar panel, sofa and car cleaning in Wah Cantt, Taxila, Islamabad and Rawalpindi.

## Structure

```
index.html              page content, menu, inquiry form
assets/style.css        design and layout
assets/motion.js        live water, steam, spray and shine drawn over the photos
images/                 photos used on the site (factory-solar.jpg: Pexels photo 29923357, Pexels License)
.nojekyll               tells GitHub Pages to serve files as they are
```

No build step and no secrets are needed.

## Moving photos

- Each `<figure class="pop" data-scene="...">` in `index.html` shows one photo from `images/`. The photo files are never changed.
- `assets/motion.js` lets the worker or car stand out above the frame, tilts the photo with the mouse, and draws the water, steam and spray.
- If you replace a photo, its outline and effect positions in `SCENES` and `EFFECTS` (top of `motion.js`) must be updated too.
- Visitors can press "Pause motion". Devices that ask for reduced motion start paused.
- No libraries are used.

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
