/* Views of the order-form plans on Modern 15 and 16 (scripts/interior/build_layouts.py, plan_b).
   Both boats have the same plan "Master bedroom and twin room"; only the cross walls stand elsewhere.
   cad(position, target) is the model's own CAD to viewer conversion. */
export const planB = (cad, { kx, tx, bx, sx, wy, table }) => ({
  living:   cad([kx - 0.25, 15.3, 1.6], [149.3, 17.5, 0.95]),
  kitchen:  cad([kx - 1.35, 17.25, 1.62], [kx - 0.2, 19.3, 0.95]),
  bathroom: cad([bx - 0.56, 15.98, 1.65], [bx - 0.76, 18.9, 0.65]),     // clear of the towel heater beside the door
  bedroom:  cad([bx + 0.3, 15.1, 1.65], [bx + 2.0, 17.3, 0.7]),
  bedroom2: cad([tx - 0.8, 16.0, 1.65], [tx - 0.99, 18.8, 0.6]),
  wardrobe: cad([sx + 1.9, wy + 0.3, 1.65], [sx + 0.4, 19.05, 0.95]),
  sink:     cad([kx - 1.15, 18.5, 1.5], [kx - 1.02, 19.3, 0.9]),
  lamp:     cad([table + 0.7, 17.15, 1.5], [table, 18.55, 1.7]),
  bath:     cad([bx - 0.25, 17.35, 1.6], [tx + 0.15, 17.2, 0.95]),
  wc:       cad([tx + 0.7, 17.8, 1.55], [tx + 0.41, 19.3, 0.45]),
  tv:       cad([kx - 2.5, 16.5, 1.5], [kx, 16.8, 1.3]),
  ac:       cad([kx - 2.3, 16.4, 1.4], [kx, 16.8, 1.95]),
  oil:      cad([kx - 0.9, 15.2, 1.3], [kx + 0.3, 15.8, 0.4]),
  sockets:  cad([kx - 1.2, 17.5, 1.4], [kx, 17.95, 1.1]),
  door:     cad([tx - 0.85, 15.1, 1.5], [tx - 0.5, 15.8, 1.3]),
  ceiling:  cad([kx - 1.6, 16.8, 1.45], [149.5, 17.2, 2.2]),
  skirt:    cad([kx - 1.3, 15.3, 0.95], [kx + 0.15, 15.8, 0.05]),
  night:    cad([bx + 1.0, 15.4, 1.55], [bx + 2.0, 18.0, 1.1]),
  helm:     cad([150.3, 17.7, 1.6], [148.85, 18.95, 0.9]),
});

/* The one-bedroom version of that plan: no twin room, the living room reaches the bathroom (kx = tx). */
export const planOne = (cad, p) => {
  const { bedroom2, ...views } = planB(cad, { ...p, tx: p.kx });
  return { ...views,
    living: cad([p.kx - 0.3, 15.2, 1.6], [p.sofa + 0.6, 17.4, 0.95]),
    oil:    cad([p.kx - 2.5, 16.6, 1.3], [p.kx - 1.85, 14.9, 0.4]),
    door:   cad([p.kx + 0.2, 15.0, 1.5], [(p.kx + p.bx) / 2, 15.8, 1.3]),
    lamp:   cad([p.table + 1.0, 17.0, 1.5], [p.table, 18.55, 1.7]),
  };
};
