# Houseboat Configurator

3D configurator for LAMARE houseboats (Modern 10, 11 and 15 ProLine), built on the abit. configurator engine. Static site: three.js from a CDN, no build step.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/. It has to be served over HTTP (opening `index.html` as a file will not load the modules).

## Structure

- `index.html`: page shell
- `src/engine/`: 3D stage, materials, configurator rules and pricing, photo mode (path tracer)
- `src/ui/`: panel, spec sheet, 360° panoramas
- `config/lamare.js`: brand settings (currency, quote e-mail or endpoint, HDRI)
- `config/models/*.js`: one file per model: groups, options, prices (EUR net), cameras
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

## Before going live

- Quote requests go to the La Mare panel (Supabase `inquiries`) and by e-mail (`brand.inquiry`, `src/ui/inquiry.js`). The site's CSP must allow the Supabase project and `formsubmit.co` in `connect-src`.
- Model preparation scripts (`scripts/prepare_model.py`, `scripts/pack-web.mjs`) and texture credits (`assets/CREDITS.md`) are on the original computer and not in this repo yet.
