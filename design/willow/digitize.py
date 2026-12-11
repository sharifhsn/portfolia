"""Digitize the four maturity columns of the original capstone plate (1280×782).
Run from the repository root. Dark point centres set prices; line samples
determine which pairs of prices are visibly connected. No probabilities inferred.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
im=np.asarray(Image.open('static/img/resume/iwt-tree.webp').convert('RGB'), dtype=float)
columns=[120,455,790,1125]
nodes=[]
for x in columns:
    profile=im[:,x-2:x+2].mean(axis=(1,2))
    peaks=[y for y in range(85,680) if profile[y]<85 and profile[y]==min(profile[y-3:y+4])]
    nodes.append([sum(peaks)/len(peaks)] if x == columns[0] else peaks)
assert [len(col) for col in nodes]==[1,10,10,10], nodes
edges=[]
for i in range(3):
    group=[]
    for j,y in enumerate(nodes[i]):
        for k,z in enumerate(nodes[i+1]):
            t=np.linspace(.09,.91,151)
            u=np.rint(columns[i]+(columns[i+1]-columns[i])*t).astype(int)
            v=np.rint(y+(z-y)*t).astype(int)
            ink=im[v[:,None]+np.arange(-1,2),u[:,None]].min(axis=(1,2))
            if (ink<238).mean()>.85: group.append([j,k])
    edges.append(group)
prices=[[round(120-(y-20)*14/715,2) for y in col] for col in nodes]
Path('static/js/willow-data.js').write_text('// Digitized from iwt-tree.webp by design/willow/digitize.py.\nexport const prices = '+json.dumps(prices)+';\nexport const edges = '+json.dumps(edges,separators=(',',':'))+';\n')
print([len(v) for v in edges],prices)
