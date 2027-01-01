# Houseboat Configurator

3D configurator for LAMARE houseboats (Modern 9, 10, 11, 12, 14, 15 and 16 ProLine, and Apart L), built on the abit. configurator engine. Static site: three.js from a CDN, no build step.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/. It has to be served over HTTP (opening `index.html` as a file will not load the modules).

## Structure

- `index.html`: page shell
- `src/engine/`: 3D stage, materials, configurator rules and pricing, photo mode (path tracer)
- `src/ui/`: panel, spec sheet, 360° panoramas
- `src/engine/lake.js`: the live lake (default scene; the button in the top bar changes to the studio, kept per browser).
  Water look: `absorb` (darker, clearer), `scatter` (cloudier, lighter), `glow` (light in the water), `bed` (depth). Height of the
  water on the boat: `waterline` in the model config (0.4 m). It moves while someone uses the page and then comes to rest.
  Its images in `assets/lake/` come from `scripts/lake/` (`render_shore.py` in Blender, then `make_assets.py`)
- `src/engine/look.js`: the rich look (on for models with `look: true`; `?look=plain` turns it off to compare). Sunlight and room
  light come from `assets/look/<model>.light.bin.gz`, one file per boat, made by `scripts/look/bake.js` and `pack.py`: make it again
  after moving walls, windows or furniture. The standard floor plan is used for the light. Cloth, leather, oak and plaster get their
  surface from small textures by material name (`DETAIL`). Sofas and beds come from `scripts/look/soften.py`
- `src/drive/`: the test drive, on all boats, loaded when it starts: `drive.js` (views, controls, course), `boat.js` (handling), `helm.js` (wheel, throttle handle and engines that move), `world.js` (jetty, mooring lines, islands, buoys, wash), `fish.js` and `catch.js` (fishing from the terrace), `sound.js` (what one hears: engine, water, birds, night, horn, steps, doors, fishing), `walk.js` (leaving the wheel: walks through the boat on a map drawn from the visible model, inner doors swing or slide). Everything that differs between boats is in the model's `drive`, explained in `config/models/modern-proline-10.js`: hull size, rows of floats, engine pin, `top` speed and `pull` (weight and length do the rest: a longer boat answers more slowly), and `walk` (floor height, door leaves and hinges per layout). One steers from the console the customer chose, on the terrace or inside, and stands where the walking map is clear behind the wheel. The boat stays at the origin, the lake moves (`pose` in `src/engine/lake.js`). It opens from the "Test drive" button or by a click on the steering wheel. Trees: `scripts/drive/`.
- `assets/drive/sounds/`: the sounds of the test drive, generated with ElevenLabs sound effects and cut to size, 1.6 MB, loaded after the drive
  has started. One MP3 per loop, with 0.25 s of its own end in front and of its beginning behind, so that it runs without a gap; the exact
  length is in `LOOPS` in `sound.js`. `shots.mp3` holds all single sounds one behind the other, start and length in `SHOTS`. A new or
  longer file needs its numbers there. The engine hangs at the stern and gets quieter with distance, birds sing louder near the shore, the
  closed cabin dulls everything outdoors; the evening theme has crickets and an owl. A petrol engine stops when one leaves the wheel
- `src/engine/closeups.js`, `src/ui/closeups.js`: the "Close-ups" button: detail after detail with a caption of the chosen options.
  Inside, the camera place is worked out in the browser, so it also works in new floor plans
- `config/lamare.js`: brand settings (currency, quote e-mail or endpoint, HDRI)
- `config/models/*.js`: one file per model: groups, options, prices (EUR net), cameras
  (the outside views under the buttons, `cameras` without `inside`, only give the direction: `src/engine/frame.js` moves the camera
  until the whole boat fills the free part of the screen; the PDF uses them as written)
  Modern 12 and 14 share `modern-proline-long.js`: the Modern 11 made 1.20 m and 2.40 m longer. The hull, roof and floats come from
  `scripts/models/lengthen_m11.py`, the rooms with their outer walls and windows from `scripts/interior/build_layouts.py` (one file per plan)
  Apart L (`apart-l.js`) is drawn from the order form plan in a refreshed look: soft terrace corners, a flat roof whose front follows them,
  round windows, no posts. `sh scripts/interior/make_apart_l.sh <pieces.json> <folder with the Modern 11 sources>` builds hull and rooms
  (`scripts/models/build_apart_l.py`, `scripts/interior/build_apart_l_interior.py`); floats and engines come from Modern 10, 11 and 12 with
  `scripts/models/take_part.py`. It has one floor plan and no layout group. Its roof carries its light strip on a curve: `leds.path`.
- `config/extras-lamare.js`: the paid extras of the price list for Modern 9, 11, 12, 14, 15, 16 and Apart L, in one table with their codes
- `src/i18n.js`, `src/ui/lang.js`, `config/lang-lamare.js`: Polish, English and German. English is the key (`t('English {0}', …)`), the
  dictionaries hold `[Polish, German]`; interface texts are in `src/ui/lang.js`, option texts in `config/lang-lamare.js`. A new text needs an entry
  or it stays English. Order: `?lang=`, the last choice, the browser. The office gets the quote mail in Polish with the customer's language.
- `src/engine/prices.js`: price changes of the La Mare panel (Cennik: base prices, option prices, hidden and renamed options), read on every start
- `src/ui/chooser.js`: the first screen, all boats from the side to the same scale. It opens when the address names no boat (`#m=…` goes
  straight to that boat); the brand button in the top bar brings it back. Pictures: `assets/models/`, made by `scripts/side-views.js` and
  `side_views.py` (again after a change to the outside of a boat), sizes in `sideViews` in `config/lamare.js`
- `src/ui/viewbar.js`: the camera views as small icons in the lower right corner of the picture, on phones just above the sheet. Icons by the id of the
  view in `viewIcons` (`src/ui/icons.js`); a view without an icon shows its name
- `src/ui/access.js`: prices show after the short contact form (`brand.leadGate`), the same one as lamare.pl/konfigurator and shared with it
  (`localStorage['lamare.lead']`). On any other address (preview) all prices are open; `?form=1` shows the form there and sends nothing.
- `models/`: glTF models and their textures
- `assets/`: textures, Draco decoder, HDR environment, icons
- `panoramas/`: interior 360° renders per ceiling finish

## Interior (Modern 10)

The Modern 10 interior is live 3D: the Archicad shell plus furniture and details modelled
in Blender (`models/modern-proline-10-interior.gltf.json`, built by
`scripts/interior/build_m10_interior.py`). Kitchen fronts, handles, worktop, floor, sofa,
chairs, bunk beds, tiles, bathroom set, door handles and the visible options (curtains,
plissés, TV, microwave, night lights, design walls, oil heaters, portholes) all change in 3D.
See `scripts/interior/README.md`.

The interior choices come from the La Mare website catalogue (floors, skirting, kitchen fronts,
handles, worktops, kitchen wall, hobs, ovens, sinks, fridges, bar lamps, bathroom walls,
bathroom set, toilets, doors, sockets, radiators, curtains, blinds), with the same names and
the website's prices. See `scripts/catalog/README.md`.

## Day, sunset, evening
The button with the sun: day, sunset, evening or studio (`stage.setTime`, `TIME` in `src/engine/stage.js`; sky and water in `TIMES` in `src/engine/lake.js`; lamps in the cabin and the light that falls onto the terraces: `lookGlow` in `src/engine/look.js`). Nothing chosen: a dark page shows the evening. The PDF is always by day.

## Compare two boats
On the first screen (`src/ui/compare.js`). Sizes come from `tagline`, plans and prices from the groups `layout`, `package` and `floats`. "Configure" opens the boat with the floor plan picked there.

## See it at your place
The last icon of the view bar (`src/ar`). `model.js` makes a light copy of the boat as chosen (metres, cut at the water line, one mesh per surface). iPhone and iPad: `usdz.js` writes the file for Quick Look. Android: WebXR in Chrome. Computers show a QR code (`?ar=1` opens the card on the phone). Checked with the USD validator and an emulated WebXR session, not yet on a real phone. On lamare.pl: `Permissions-Policy` must not block `xr-spatial-tracking`.

## Before going live

- Quote requests go to the La Mare panel (Supabase `inquiries`) and by e-mail (`brand.inquiry`, `src/ui/inquiry.js`). The site's CSP must allow the Supabase project and `formsubmit.co` in `connect-src`.
- Model preparation scripts (`scripts/prepare_model.py`, `scripts/pack-web.mjs`) and texture credits (`assets/CREDITS.md`) are on the original computer and not in this repo yet.

## Putting it on lamare.pl (not live yet: only when the owner says so)

1. In this repo: `node scripts/deploy/to-site.mjs ../lamare/konfigurator-3d-test <node_modules> --noindex`. It makes one self-contained folder with the libraries in `vendor/` (the site's CSP allows no CDN). Checked locally under the site's CSP with the five boats there were then (without Modern 12 and 14).
2. In the `lamare` repo, `_headers`: a rule `/konfigurator-3d-test*` with `X-Robots-Tag: noindex, nofollow`. No links, sitemap or robots.txt entry.
3. Pushing the `lamare` default branch deploys the site. Then send one real quote request and check the panel (Zapytania), the e-mail and the order Excel.

The prices are hidden on the page until the contact form is filled in, but they are also in the public files `config/*.js`.

## Model files
`models/*.gltf.json` are stored compressed (EXT_meshopt_compression, about 40% of the plain size) by
`scripts/meshopt.mjs`. Run it with `pack` on every new or rebuilt model file, and with `unpack` before a
script that edits the geometry (`scripts/fixes`, `pack_gltf.py` output is plain). Downloads that break off are
tried again up to three times; if a file still fails, the page says so and offers "Load again".

Every boat loads in two steps. `x.gltf.json` holds what the standard boat shows, `x-later.gltf.json` the rest (other curtains, taps,
lamps, handles, floor plans in the same file): it is downloaded as soon as the boat is on screen. After building or editing a model
file: `meshopt.mjs pack`, then `node scripts/split.mjs` (it splits by `scripts/later.json`), then `node scripts/preload.mjs`. When the
standard choices of a boat change, renew the list first with `node scripts/later.js <port>` on whole files. A link with choices of its own
loads both halves at once.

## Shared fittings
Toilets, towel radiators, wall radiators, the porthole, the sliding door, the tall fridge and the microwave are modelled once in
`models/fittings.gltf.json` (`scripts/interior/build_fittings.py`, then `pack_gltf.py`). `config/fittings.js` lists where they stand
in every boat and floor plan, which CAD pieces they replace, and the camera for each; `src/engine/fittings.js` places them on load.
Boilers are built in code (`src/engine/boiler.js`: 50 l standard, 80 l, WiFi) and hang on the wall where the drawing has the tank;
Modern 9, Modern 10 plan two and the open plans of Modern 15 and 16 have none in the drawings.
`src/engine/seams.js` closes the hairline gaps between the CAD triangles of the ceilings.
Priced choices with nothing to see get the line "Extra option, not shown in 3D" and do not move the camera.
An option with `schematic: true` (the roof terraces: one drawing for every size and stairs) gets the line "Schematic in 3D: size and stairs may differ".

## La Mare Club interior (Modern 16)
`config/club.js` adds the choice "Interior style" (La Mare Club, first and preset, or Bright) and "Bar counter". Its parts (wall panels,
mirrors, light line, track, wooden bar) are in `models/modern-proline-16-club.gltf.json`, built for all three floor plans by
`scripts/interior/build_club.py`; the textures come from `scripts/look/make_club_textures.py`. Used by it, and usable elsewhere:
- option `sets: { group: option }`: also sets other choices. Leaving the style puts back only what is still as the style set it.
- group `keep` / `older`: the choice is always written in short links; links without it (made before) open with the option in `older`.
- group `hold`: keeps the choice while the group is not available (the bar exists only in the open plan).
- floor option `laid: { by, textures }`: other textures while an extra is chosen (herringbone; set for all boats by `herringbone()` in `extras-lamare.js`).
- `model.mirrorRoom(cfg)`: size of the living room, so a glossy ceiling (`mirror`, `shine`) reflects it in the right place (`src/engine/mirror.js`).
- Glossy ceilings are true mirrors near the boat: `mirror.js` draws the room again from the mirrored eye before every frame that moves (`stage.beforeDraw`), `look.js` puts it on the ceiling; satin finishes blur it. Further than 6 m away the snapshot of the room does.
- Test drive, fishing: outside, away from the wheel and with the boat still, the button "Go fishing" (or F) takes out the rod (`src/drive/fish.js`: rod, line, float, rings, drops, the game; `src/drive/catch.js`: the kinds of fish with their sizes, how often they bite and how they look). Hold and let go to cast, strike when the float goes under, hold to reel in and let go when the ring turns red. One round button or the space bar does it all. The best catch stays in the browser (`drive.fish`).
- Test drive: the picture is never drawn at a lower resolution. A slow device gets a coarser lake reflection only; an extra edge pass (FXAA) smooths what moves.

## Borrowed furniture
`models/modern-proline-16-furniture.gltf.json` (sofa, coffee table and dining set in the open plan) and `models/modern-proline-10-wardrobe.gltf.json`
are copies of furniture from other floor plans, made without Blender by `scripts/interior/borrow_furniture.py`.

## Speed

- **Loading**: `index.html` lists all code files (`<!-- preload -->`), written by `node scripts/preload.mjs`.
- **Versions**: the same script gives every code, style, model and light file a version from its content (`?v=…`, in `index.html` and
  `src/versions.js`). **Run it before every push**: without it a phone can mix files kept from an earlier visit with new ones.
  `node scripts/preload.mjs --check` tells whether it was forgotten.
  The boat's files start downloading as soon as the config is read (`prefetch` in `src/engine/stage.js`), and the first frame waits until
  the shaders are built side by side (`warm`). Light volumes are gzipped, normal maps are lossless WebP.
- **Drawing**: while only the water moves, the ambient occlusion of the last frame is kept.
- **Quality**: the picture is always drawn in full; nothing is made softer or simpler for slow devices (only the waves stop on a very
  slow one). When the camera stands still, `refine` in `src/engine/stage.js` averages frames that are a fraction of a pixel apart, so
  edges become as smooth as in a rendering. Water is marked with alpha 0 (`lake.js`) and stays sharp while it moves. Desktop only.
- **Low windows** (laptops, up to 860 px high): a slim panel head and foot, in `styles/app.css`.
