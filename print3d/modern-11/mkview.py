import re
s=open('../print3d/view/index.html').read()
def R(a,b,n=1):
    global s; assert a in s,a; s=s.replace(a,b)
R('lang="en"','lang="pl"'); R('Modern 15 print kit','Modern 11, zestaw do druku 3D')
s=re.sub(r'content="3D viewer[^"]*"','content="Podgląd 3D zestawu do druku: model domu na wodzie La Mare Modern 11 ProLine w skali 1:16. Można obrócić łódź, zdjąć dach, rozsunąć części i obejrzeć każdą płytę druku. 3D print kit viewer, exploded view, build plates."',s)
R('Modern 15, scale 1:16','Modern 11, skala 1:16'); R('Loading the model','Wczytuję model'); R('aria-label="Close"','aria-label="Zamknij"'); R('aria-label="View"','aria-label="Widok"')
R('>Assembled<','>Złożony<'); R('>Roof off<','>Bez dachu<'); R('>Exploded<','>Rozsunięty<'); R('>Print plates<','>Płyty druku<')
R("navy: '27344a'","navy: '30373f'"); R("gold: 'c9a15a'","gold: 'c9a15a', beige: 'b7aea2'")
a=s.index("function off("); b=s.index("function lay()")
s=s[:a]+"""const OFF = { Platforma: [0, 0, 0], Plywak: [0, 0, -60], Dom: [0, 0, 70], Dach: [0, 0, 440], Pokrycie_dachu: [0, 0, 515], Panele_sloneczne: [0, 0, 570], Front_z_drzwiami: [0, 0, 240], Drzwi_rufowe: [-60, 0, 70], Schody_dol: [-120, 0, 70], Reling_schodow: [-170, 0, 70], Reling_podestu: [-170, 0, 70], Schody_gora: [-20, 0, 170], Klimatyzator: [-90, 0, 0], Konsola: [60, 0, 60], Konsola_kolo_steru: [30, 0, 60], Blat_kuchenny: [0, 0, 220], Szafki_wiszace: [0, 0, 220], Podstawka: [0, 0, -120], Tabliczka: [0, 0, -120] };
function off(p, d, b) { const n = p.n, V = (x, y, z) => new THREE.Vector3(x, y, z), c = b.getCenter(V(0, 0, 0)).add(V(...d)), sx = Math.sign(c.x), sy = Math.sign(c.y); if (n.startsWith('Kolek')) return null; if (OFF[n]) return V(...OFF[n]); if (n.startsWith('Belka')) return V(0, sy * 70, 25); if (n.startsWith('Reling_taras')) return V(0, 0, 570); if (n.startsWith('Reling')) return V(sx * 90, sy * 30, n.includes('rufa') ? 300 : 60); if (n.startsWith('Silnik')) return V(-110, n.includes('lewa') ? 12 : -12, -30); if (n.startsWith('Sruba')) return V(-150, 0, -30); return V(0, 0, 230); }
const ROOF = /^(Dach|Pokrycie|Panele|Reling_(taras|dziob|rufa))/;
"""+s[b:]
R("-23 - 150 * amt : -17.2","-23 - 120 * amt : -16.2")
R("B(-640, -260, -170, 640, 260, 700)","B(-480, -200, -140, 480, 200, 760)"); R("B(-490, -180, -14, 490, 180, mode === 'open' ? 215 : 286)","B(-362, -160, -16, 425, 160, mode === 'open' ? 215 : 285)")
R("Tap a part to see its file. 980 mm long, engines included","Kliknij część, żeby zobaczyć jej plik. Długość 724 mm z silnikami"); R("The roof lifts off to show the rooms","Dach zdejmuje się razem ze słupami i widać wnętrze"); R("How the parts go together","Tak składa się model")
R("'How far apart'","'Jak bardzo rozsunąć'"); R("'Print plate'","'Płyta druku'"); R("'Previous plate'","'Poprzednia płyta'"); R("'Next plate'","'Następna płyta'")
R("`Plate ${p.n}: ${D.fil[p.c][0].toLowerCase()}, ${p.i.length} ${p.i.length > 1 ? 'pieces' : 'piece'}`","`Płyta ${p.n}: ${D.fil[p.c][2]}, ${p.i.length} szt.`")
i=s.index("`Plate ${p.n} of"); j=s.index("; } else $('sub')"); s=s[:i]+"`Płyta ${p.n} z ${D.plates.length}, dysza ${p.z.replace('.', ',')}, około ${p.g} g${p.x ? `, pierwsze ${p.x[0].toFixed(1).replace('.', ',')} mm: ${{ wood: 'jasne drewno', floor: 'jasne drewno', black: 'czarny' }[p.x[1]]}` : ''}`"+s[j:]
R("$('in').textContent = p.n.replace(/_/g, ' ')","$('in').textContent = p.l"); R("['Size', p.s.join(' × ') + ' mm'], ['Colour', D.fil[p.f][0]], ['Print', q + (q > 1 ? ' pieces' : ' piece')], ['File',","['Wymiary', p.s.join(' × ').replace(/\\./g, ',') + ' mm'], ['Kolor', D.fil[p.f][2]], ['Drukuj', q + ' szt.'], ['Plik',")
R("startsWith('Pin_')","startsWith('Kolek')"); R("The model did not load. Reload the page to try again.","Model się nie wczytał. Odśwież stronę, żeby spróbować ponownie.")
R('cam.aspect < 1 ? .86 : .76','cam.aspect < 1 ? .9 : .95')
R("m.add(u); return m; }","m.add(u); if (p.x[5]) m.add(make1(k, 'x5', p.x[5], p.x[4])); return m; }")
R("'Kliknij część, żeby","'Elewacja pokazana po pomalowaniu. Kliknij część, żeby") if "'Kliknij część, żeby" in s else None
open('view/index.html','w').write(s)
