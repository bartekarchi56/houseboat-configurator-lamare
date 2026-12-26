f=$1; n=$(basename "$f" .3mf); x=; [[ $n == 01* ]] && x="--fill-pattern lightning --fill-density 12%"
prusa-slicer --load base.ini --brim-width 5 --dont-arrange --center 500,500 $x --export-gcode -o "$n.gcode" "$f" > "$n.log" 2>&1 || echo FAIL $n
echo "$n $(grep -hE 'printing time \(normal mode|total filament used \[g' $n.gcode | sed 's/.*= //' | tr '\n' ' ')"; grep -i -A3 "warn\|consider\|loose\|floating" "$n.log" | head -8
