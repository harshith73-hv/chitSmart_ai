import sys,json
sys.path[:0]=['.','scripts']
from pilot import folder,index,edits,Path
from lab_audio import decode_audio
import numpy as np
out=Path('results/noise.json')
if not out.exists():
 from koyal_local import recognize
 from unicodedata import category
 clean=json.loads((folder/'koyal-v1.json').read_text())
 rows=json.loads(index.read_text())[:8]
 def tokens(s): return ''.join(c for c in s.lower() if c.isalnum() or category(c).startswith('M') or c.isspace()).split()
 scores=[]
 for i,r in enumerate(rows):
    x=decode_audio(r['file'],16000)
    noise=np.random.default_rng(i).standard_normal(len(x))
    y=np.clip(x+noise*np.sqrt(np.mean(x*x)/10),-1,1).astype('float32')
    a=tokens(r['ref'])
    scores.append(dict(words=len(a),clean=edits(a,tokens(clean[r['sha']]['hyp'])),noisy=edits(a,tokens(recognize(y)))))
 out.write_text(json.dumps(scores,indent=2))
print([sum(r[k] for r in json.loads(out.read_text())) for k in ['words','clean','noisy']])
