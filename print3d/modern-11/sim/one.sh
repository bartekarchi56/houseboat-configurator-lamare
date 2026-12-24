f=$1; n=$(basename "$f" .3mf); b=2.5; [[ $n == *duza* ]] && b=5
prusa-slicer --load base.ini --brim-width $b --dont-arrange --center 500,500 --export-gcode -o "$n.gcode" "$f" > "$n.log" 2>&1 || echo FAIL $n
[[ $n == 00* ]] || timeout 300 ../bvenv/bin/python air2.py $n.gcode > $n.a2 2>&1
