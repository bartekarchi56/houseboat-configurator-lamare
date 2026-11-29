/* =========================================================================
   Catalogue → configurator options.
   The La Mare website catalogue (config/catalog-lamare.js, generated from the site's
   data/lamare-catalog.json by scripts/catalog/sync_catalog.py) is the source of the
   interior choices, so a 3D choice carries exactly the catalogue name the website,
   the inquiry e-mail and the dealer order Excel use.

   catalogGroup(cat, 'fronts', { id, type, target, camera, siteModel, items: { <key>: {…} } })
     • options = the catalogue items, in catalogue order (id = item key)
     • name = English catalogue name; namePl / catalog keep the original for the order
     • photo = catalogue photo as the swatch
     • price = the order-form price for this model when the item is linked to an order
       option (item.prices[siteModel]), otherwise 0; upgrades without a price show
       "Price on request"
     • material groups get the 3D finish from the catalogue (texture or average colour);
       `items[key]` adds or overrides anything per item (show, materials, colour, …)
   ========================================================================= */
export function catalogGroup(cat, gid, opts = {}) {
  const src = cat.groups[gid];
  if (!src) throw new Error(`Catalogue group ${gid} not found (catalogue ${cat.version})`);
  const { items = {}, siteModel, rotation = 0, roughness = 0.6, metalness = 0, skip = [], ...group } = opts;
  const type = group.type ?? 'material';
  const options = src.items.filter((it) => !skip.includes(it.key)).map((it) => {
    const price = (siteModel && it.prices?.[siteModel]) ?? 0;
    const o = {
      id: it.key, name: it.name, namePl: it.namePl, catalog: `${gid}:${it.namePl}`, photo: it.photo, price,
      ...(it.upgrade && !price ? { priceLabel: 'Price on request' } : {}),
    };
    if (type === 'material') {
      Object.assign(o, it.texture
        ? { color: '#ffffff', roughness, metalness, textures: { color: it.texture, size: it.textureSize, rotation } }
        : { color: it.color, roughness, metalness, map: 'none' });
    }
    if (type === 'variant') o.icon = it.photo;
    return { ...o, ...(items[it.key] ?? {}) };
  });
  return { id: opts.id ?? gid, title: src.title, type, ...(type === 'variant' ? { display: 'swatches' } : {}), ...group, options };
}
