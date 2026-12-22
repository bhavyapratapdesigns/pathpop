# pathpop.

**Live site:** https://bhavyapratapdesigns.github.io/pathpop/

A free SVG toolkit for designers, made of plain HTML, CSS and JavaScript with no build step.

- **Icon library:** about 490 UI icons and brand logos, including Indian apps. Search, filter, recolour and copy as SVG, React or CSS, or download as SVG or PNG.
- **Icon studio:** styles (outline, filled, duotone), rounded or sharp corners, one-click palettes, gradients, shadows and background shapes.
- **Bulk editing:** select many icons, customise them together, and export a ZIP (SVG and PNG) or a sprite.
- **Text to SVG:** turns text into vector outlines with five fonts or your own font file.
- **Image to SVG:** traces flat logos into SVG, with a before and after slider and recolouring.

## Run it locally

It needs a web server, because it loads `icons.json` and the fonts with `fetch`:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Hosting

Any static host works. On GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.

## Rebuilding the icon list

`build/build-icons.mjs` builds `icons.json` from the `lucide-static` and `simple-icons` npm packages:

```bash
node build/build-icons.mjs <path to lucide-static> <path to simple-icons> icons.json
```

## Credits and licences

- UI icons: [Lucide](https://lucide.dev), ISC licence.
- Brand logos: [Simple Icons](https://simpleicons.org), CC0. The brands are trademarks of their owners, so follow each brand's guidelines.
- Tracing: [ImageTracer](https://github.com/jankovicsandras/imagetracerjs), public domain.
- Text outlines: [opentype.js](https://opentype.js.org), MIT.
- Fonts: Inter, Space Grotesk, Bebas Neue, Playfair Display and Pacifico via [Fontsource](https://fontsource.org), SIL Open Font License.
