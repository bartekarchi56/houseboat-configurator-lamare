# La Mare catalogue → configurator

The interior choices of the 3D configurator come from the catalogue on the La Mare website
(repository `bartekarchi56/Lamare`: `data/lamare-catalog.json` + `assets/katalog/`, Catalog
2026.1.1), so a choice made in 3D carries the exact catalogue name the website, the inquiry
e-mail and the dealer order Excel use.

```bash
python3 scripts/catalog/sync_catalog.py /path/to/Lamare
```

writes

- `config/catalog-lamare.js`: groups and items (catalogue name in Polish and English from the
  site dictionary, photo, average colour, upgrade flag, linked order option and its price per
  model from the site's `data/lamare-prices.json`)
- `assets/catalog/*.webp`: the catalogue photos, used as option swatches
- `assets/catalog/tex/*.jpg`: tileable textures made from the decor photos: floors (1.2 m
  planks sampled from the Kronostep scans), bathroom wall decors, worktops, wooden fronts

- `config/prices-lamare.js`: the website's price list (base price and every order option by
  its order-form code) for the configurator's models

Run it again whenever the catalogue or the price list changes on the website.

Prices: every order option in a model config carries its order-form `code` (e.g. `code: '14'`
for "Większe WC - ścienne"), and `applySitePrices()` sets the base price and those option
prices from the website's price list when the page loads. Modern 10 is linked (107 options);
Modern 11 and 15 still use the prices written in their configs.

In a model config, `catalogGroup(CAT, '<group>', { target | show … })` (config/catalog-helpers.js)
turns a catalogue group into options and links each item to the 3D model: a material
(`target: 'MAT_…'`) or objects to show (`items: { '<key>': { show: ['CFG_…'] } }`).
Items linked to an order option get that option's price for the model (`siteModel`);
upgrades without a price show "Price on request".
