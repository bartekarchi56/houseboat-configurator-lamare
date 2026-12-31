/* Views of the order-form plans on Modern 15 and 16 (scripts/interior/build_layouts.py, plan_b).
   Both boats have the same plan "Master bedroom and twin room"; only the cross walls stand elsewhere.
   cad(position, target) is the model's own CAD to viewer conversion. */
export const planB = (cad, { kx, tx, bx, sx, wy, table, bow = 148.45 }) => ({
  living:   cad([kx - 0.25, 15.61, 1.6], [bow + 0.85, 17.35, 0.95]),
  kitchen:  cad([kx - 1.35, 17.16, 1.62], [kx - 0.2, 18.94, 0.95]),
  bathroom: cad([bx - 0.56, 16.18, 1.65], [bx - 0.76, 18.54, 0.65]),     // clear of the towel heater beside the door
  bedroom:  cad([bx + 0.3, 15.44, 1.65], [bx + 2.0, 17.2, 0.7]),
  bedroom2: cad([tx - 0.8, 16.2, 1.65], [tx - 0.99, 18.45, 0.6]),
  wardrobe: cad([sx + 1.9, wy + 0.3, 1.65], [sx + 0.4, 18.69, 0.95]),
  sink:     cad([kx - 1.15, 18.15, 1.5], [kx - 1.02, 18.94, 0.9]),
  lamp:     cad([table + 0.7, 17.08, 1.5], [table, 18.2, 1.7]),
  bath:     cad([bx - 0.25, 17.23, 1.6], [tx + 0.15, 17.12, 0.95]),
  wc:       cad([tx + 0.7, 17.58, 1.55], [tx + 0.41, 18.94, 0.45]),
  tv:       cad([kx - 2.5, 16.54, 1.5], [kx, 16.8, 1.3]),
  ac:       cad([kx - 2.3, 16.47, 1.4], [kx, 16.8, 1.95]),
  oil:      cad([kx - 0.9, 15.52, 1.3], [kx + 0.3, 16.03, 0.4]),
  sockets:  cad([kx - 1.2, 17.35, 1.4], [kx, 17.69, 1.1]),
  door:     cad([tx - 0.85, 15.44, 1.5], [tx - 0.5, 16.03, 1.3]),
  ceiling:  cad([kx - 1.6, 16.8, 1.45], [149.5, 17.12, 2.2]),
  skirt:    cad([kx - 1.3, 15.61, 0.95], [kx + 0.15, 16.03, 0.05]),
  night:    cad([bx + 1.0, 15.69, 1.55], [bx + 2.0, 17.73, 1.1]),
  helm:     cad([bow + 1.6, 17.4, 1.6], [bow + 0.4, 18.59, 0.9]),
});

/* The one-bedroom version of that plan: no twin room, the living room reaches the bathroom (kx = tx). */
export const planOne = (cad, p) => {
  const { bedroom2, ...views } = planB(cad, { ...p, tx: p.kx });
  return { ...views,
    living: cad([p.kx - 0.3, 15.52, 1.6], [p.sofa + 0.6, 17.27, 0.95]),
    oil:    cad([p.kx - 2.5, 16.63, 1.3], [p.kx - 1.85, 15.27, 0.4]),
    door:   cad([p.kx + 0.2, 15.35, 1.5], [(p.kx + p.bx) / 2, 16.03, 1.3]),
    lamp:   cad([p.table + 1.0, 16.97, 1.5], [p.table, 18.2, 1.7]),
  };
};
