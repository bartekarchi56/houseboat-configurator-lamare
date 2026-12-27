import json
D=json.load(open('view/kit.json'))['plates']
print('\n'.join(f"fpl{p['n']}|plates|0,-1,{720 if p['k']=='mala' else 2050},0,0,0,30|{i}" for i,p in enumerate(D)))
