import re
s=open('../print3d/view/index.html').read()
def R(a,b,n=1):
    global s; assert a in s,a; s=s.replace(a,b)
R('lang="en"','lang="pl"'); R('Modern 15 print kit','Modern 11, szybki zestaw do druku 3D')
s=re.sub(r'content="3D viewer[^"]*"','content="Podgląd 3D zestawu do druku: model domu na wodzie La Mare Modern 11 ProLine w skali 1:16. Można obrócić łódź, zdjąć dach, rozsunąć części i obejrzeć każdą płytę druku. 3D print kit viewer, exploded view, build plates."',s)
R('Modern 15, scale 1:16','Modern 11, skala 1:16, wersja szybka'); R('Loading the model','Wczytuję model'); R('aria-label="Close"','aria-label="Zamknij"'); R('aria-label="View"','aria-label="Widok"')
R('>Assembled<','>Złożony<'); R('>Roof off<','>Bez dachu<'); R('>Exploded<','>Rozsunięty<'); R('>Print plates<','>Płyty druku<')
R("navy: '27344a'","navy: '24272b'"); R("gold: 'c9a15a'","gold: 'c9a15a', beige: 'b7aea2'")
a=s.index("function off("); b=s.index("function lay()")
s=s[:a]+"""const OFF = { Lodz: [0, 0, 0], Plywak: [0, 0, -80], Dach: [0, 0, 260], Reling_schodow: [-120, 0, 60], Reling_podestu: [-120, 0, 90], Front_z_drzwiami: [0, 0, 175], Silnik_prawy: [-130, 0, -10], Silnik_lewy: [-130, 0, -10], Podstawka: [0, 0, -150], Tabliczka: [60, 0, 0], Nozka_tabliczki: [25, 0, 0] };
function off(p, d, b) { const n = p.n, V = (x, y, z) => new THREE.Vector3(x, y, z), c = b.getCenter(V(0, 0, 0)).add(V(...d)), sx = Math.sign(c.x), sy = Math.sign(c.y); if (n.startsWith('Kolek')) return null; if (n.startsWith('Reling_tarasu')) return V(sx * 0, 0, 360); if (/^Reling_(dziob|rufa)/.test(n)) return V(n.includes('dziob') ? 90 : -40, sy * 60, 40); if (OFF[n]) return V(...OFF[n]); if (n.startsWith('Belka')) return V(0, sy * 70, 25); if (n.startsWith('Reling_taras')) return V(0, 0, 570); if (n.startsWith('Reling')) return V(sx * 90, sy * 30, n.includes('rufa') ? 300 : 60); if (n.startsWith('Silnik')) return V(-110, n.includes('lewa') ? 12 : -12, -30); if (n.startsWith('Sruba')) return V(-150, 0, -30); return V(0, 0, 230); }
const ROOF = /^(Dach|Reling_tarasu)/;
"""+s[b:]
R("-23 - 150 * amt : -17.2","-23 - 120 * amt : -16.2")
R("B(-640, -260, -170, 640, 260, 700)","B(-480, -200, -140, 480, 200, 760)"); R("B(-490, -180, -14, 490, 180, mode === 'open' ? 215 : 286)","B(-362, -160, -16, 425, 160, mode === 'open' ? 215 : 285)")
R("Tap a part to see its file. 980 mm long, engines included","Kliknij część, żeby zobaczyć jej plik. Długość 724 mm z silnikami"); R("The roof lifts off to show the rooms","Dach zdejmuje się razem ze słupami i widać wnętrze"); R("How the parts go together","Tak składa się model")
R("'How far apart'","'Jak bardzo rozsunąć'"); R("'Print plate'","'Płyta druku'"); R("'Previous plate'","'Poprzednia płyta'"); R("'Next plate'","'Następna płyta'")
R("`Plate ${p.n}: ${D.fil[p.c][0].toLowerCase()}, ${p.i.length} ${p.i.length > 1 ? 'pieces' : 'piece'}`","`Płyta ${p.n}: ${D.fil[p.c][2]}, ${p.i.length} szt.`")
i=s.index("`Plate ${p.n} of"); j=s.index("; } else $('sub')"); s=s[:i]+"`Płyta ${p.n} z ${D.plates.length}, dysza ${p.z.replace('.', ',')}, około ${p.g} g${p.x ? `, do ${p.x[0].toFixed(1).replace('.', ',')} mm: ${{ wood: 'jasne drewno', floor: 'jasne drewno', deck: 'jasnoszary', darkgrey: 'czarny' }[p.x[1]]}` : ''}`"+s[j:]
R("$('in').textContent = p.n.replace(/_/g, ' ')","$('in').textContent = p.l"); R("['Size', p.s.join(' × ') + ' mm'], ['Colour', D.fil[p.f][0]], ['Print', q + (q > 1 ? ' pieces' : ' piece')], ['File',","['Wymiary', p.s.join(' × ').replace(/\\./g, ',') + ' mm'], ['Kolor', D.fil[p.f][2]], ['Drukuj', q + ' szt.'], ['Plik',")
R("startsWith('Pin_')","startsWith('Kolek')"); R("The model did not load. Reload the page to try again.","Model się nie wczytał. Odśwież stronę, żeby spróbować ponownie.")
R('cam.aspect < 1 ? .86 : .76','cam.aspect < 1 ? .9 : .95')
R("m.add(u); return m; }","m.add(u); if (p.x[5]) m.add(make1(k, 'x5', p.x[5], p.x[4])); return m; }")
R("'Kliknij część, żeby","'Biały dom można pomalować. Kliknij część, żeby") if "'Kliknij część, żeby" in s else None
R("b = big && Math.max(...s.s) > 380 ? 1000 : 400","b = s.k === 'mala' ? 300 : 1040, b2 = s.k === 'mala' ? 300 : 650"); R('m2 = (b - s.s[1]) / 2','m2 = (b2 - s.s[1]) / 2'); R('BoxGeometry(b, b, 4)','BoxGeometry(b, b2, 4)'); R("b = s.k === 'large' && Math.max(...s.s) > 380 ? 500 : 200","b = s.k === 'mala' ? 150 : 520, c = s.k === 'mala' ? 150 : 325"); R('B(-b, -b, -4, b, b, 20)','B(-b, -c, -4, b, c, 20)')
R("`Płyta ${p.n} z ${D.plates.length}, dysza","`Płyta ${p.n} z ${D.plates.length}, ${p.k === 'mala' ? 'mała drukarka 30 × 30 cm' : 'duża drukarka'}, dysza"); R("`Płyta ${p.n}: ${D.fil[p.c][2]}, ${p.i.length} szt.`","`Płyta ${p.n}, ${p.k === 'mala' ? 'mała' : 'duża'} drukarka, ${p.i.length} szt.`")
R("y + m2 - b / 2","y + m2 - b2 / 2")
R("const gr = new THREE.GridHelper(b, b / 50, 0xb9c6cb, 0x84939a); gr.rotation.x = Math.PI / 2; gr.position.z = .02; plate.add(gr);","const gp = []; for (let q = 0; q <= b; q += 50) gp.push(q - b / 2, -b2 / 2, .02, q - b / 2, b2 / 2, .02); for (let q = 0; q <= b2; q += 50) gp.push(-b / 2, q - b2 / 2, .02, b / 2, q - b2 / 2, .02); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); plate.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x84939a })));")
R("darkgrey: '3d444a'","darkgrey: '2a2d31'"); R("deck: 'a5a493'","deck: 'c5c7c4'")
open('view/index.html','w').write(s)
