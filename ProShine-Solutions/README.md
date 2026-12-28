# ProShine Solutions website

Static website for ProShine Solutions: doorstep solar panel, sofa and car cleaning in Wah Cantt, Taxila, Islamabad and Rawalpindi.

## Structure

```
index.html              page content, menu, inquiry form
assets/style.css        design and layout
assets/scene.js         the 3D scene (house, solar panels, sofa, car, city map)
assets/three.min.js     Three.js r159, the only library (MIT, see three.LICENSE.txt)
images/                 photos used on the site
.nojekyll               tells GitHub Pages to serve files as they are
```

No build step and no secrets are needed.

## 3D experience

- Scrolling moves one camera through one house: roof (solar), living room (sofa), driveway (car), then a city map.
- Visitors get the photo version instead when 3D is not available, when their device asks for reduced motion or data saving, or when they press "Turn off 3D effects" in the footer.
- For testing, add `?no3d` to the address for the photo version, or `?force3d` to skip those checks.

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
