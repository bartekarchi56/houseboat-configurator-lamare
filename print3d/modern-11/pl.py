import json,sys
D=json.load(open('view/kit.json'))['plates']; k=int(sys.argv[1])
for i,p in enumerate(D):
    if i%3==k: z=2050 if p['k']=='large' and max(p['s'])>380 else 820; print(f"pl{p['n']}|plates|0,-1,{z},0,0,0,30|{i}")
