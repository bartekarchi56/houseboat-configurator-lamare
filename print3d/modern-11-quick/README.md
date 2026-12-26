# Modern 11 ProLine, 1:16, quick version

`La-Mare-Modern-11-szybka-1-16.zip` is the finished kit in Polish: 8 different parts, 10 pieces, 3 plates and a small fit test, about 126 hours and 3.9 kg (PrusaSlicer simulation, same speeds as the detailed kit, which needs 39 parts, 49 pieces, 13 plates, 256 hours and 5.7 kg). Nothing has been printed yet.

One print, `Lodz`, holds the deck, the house with its furniture, the posts, the deck railings, the stairs and the console. The other parts are the roof, the terrace railing (one ring), the front frame, two floats, two engines and two stands. Closed stairs, air conditioner as a relief, solar panels as grooves, no name plate.

To rebuild: put these files next to `lib.py`, `src.py`, `comps.py`, `check.py`, `inter.py`, `wt.py`, `tight.py`, `render.js` from the parent folder and `kit11.py` and its data (see `../modern-11/README.md`); in `kit11.py` set `CV=.01` (no separate roof sheet). Then `dumpk.py`, `export.py`, `mkview.py`, pictures with `render.js`, `guide.py`, `pdf.js`. Checks: `check.py`, `inter.py`, `asm.py`, `ui.js`.

`sim/`: slicer settings (0.6 mm nozzle, 0.3 mm layers, gyroid 7%, lightning 12% on plate 1), `one.sh` per plate, `koszt.py` hours per kind of extrusion, `okno.py` the layers over the kitchen window. `air.py`, `air2.py`, `wyspy.py` come from `../modern-11/sim` with the path changed to `../p11f`. Paths point to `/home/user/tools`.
