f=$(ls z/plyty-3mf/$1*.3mf); n=$(basename $f .3mf); c=520,325; i=duza-drukarka-dysza-0.8; [[ $1 > 02 ]] && c=150,150 && i=mala-drukarka-dysza-0.5
timeout 590 prusa-slicer --load z/ustawienia-$i.ini --dont-arrange --center $c --export-gcode -o $n.gcode $f > $n.log 2>&1 || tail -3 $n.log
echo "$n $(grep -hE 'printing time \(normal|total filament used \[g' $n.gcode | sed 's/.*= //' | tr '\n' ' ')"
