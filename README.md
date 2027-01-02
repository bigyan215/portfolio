# Bigyan Budha: civil engineering portfolio

Live site: **[bigyanbudha.com.np](https://bigyanbudha.com.np)**

The portfolio of a civil engineering student in Nepal, focused on hydropower, hydrology and GIS. It is in English and Nepali.

![Catchment terrain drawn from a DEM](images/og.jpg)

## What is inside

| Page | What it shows |
|---|---|
| [Home](https://bigyanbudha.com.np) | Skills, selected work, education, research, CV and contact. The opening scene is real catchment terrain from a DEM, with streams traced downhill in the browser and live rain. |
| [Upper Tawa Khola](https://bigyanbudha.com.np/upper-tawa.html) | Final year pre-feasibility study of a run-of-river hydropower project, with figures, method, a 3D model of the surveyed site, layout and flow-duration curves. |
| [Calculators](https://bigyanbudha.com.np/tools.html) | Fourteen civil engineering calculators with live drawings, formulas, shareable links and a print sheet. |
| [Khaka](https://bigyanbudha.com.np/khaka/) | Twelve linked design, quantity, survey and site tools to IS codes, with a handbook, exam practice and a printable report. Its files are in `khaka/`. |

### Calculators

- **Water:** hydropower, penstock and net head, catchment-area ratio, peak runoff, open channel, ogee weir
- **Structures and quantities:** simply supported beam, concrete, steel bars, earthwork, brick wall
- **Soil and land:** bearing capacity, earth pressure, Nepali land units

They are for study and early checks, not for final design.

## How it is built

Plain HTML, CSS and JavaScript, with no framework and no build step. The terrain uses WebGL2. GitHub Pages serves the `main` branch.

| File | Purpose |
|---|---|
| `js/terrain.js` | Terrain, streams and rain |
| `js/tools.js` | Calculators |
| `js/site.js` | Nepali text, menu, chart, form, chat and quick commands |
| `server.js` | Optional local server. The live site does not use it. |

To run it on your computer with Node 20 or newer, use these commands, then open http://localhost:3000:

```bash
npm install
```

```bash
npm start
```

## Works without internet

`sw.js` saves the site on the visitor's device, and `js/offline.js` shows what is saved. Edit `sw.src.js`, not `sw.js`.
After changing any page, script, style or picture, run `node build-offline.js`. It updates the `?v=` numbers, the site search and the list of saved files.
Small edits made directly on GitHub still reach visitors without it.
