import sys; sys.path.insert(0,'.')
from external import root, sources, fetch, http, tarfile, Path, shutil, json
import csv, subprocess
from lab_audio import decode_audio
base='https://huggingface.co/datasets/'+sources['voice']
tsv=fetch('test.tsv',base+'test.tsv',3000000)
refs={r[1]:r[3] for r in csv.reader(tsv.open(encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE)}
out=root/'speech.json'
if not out.exists():
    if shutil.disk_usage(root).free<2**30+24000000: raise OSError('storage reserve')
    rows=[]
    with http.urlopen(base+'audio/test.tar.gz',timeout=90) as stream,tarfile.open(fileobj=stream,mode='r|gz') as tar:
        for m in tar:
            if tar.offset>24000000: raise ValueError('sample cap')
            name=Path(m.name).name
            if m.isfile() and name in refs and m.size<2000000 and refs[name] not in [x['ref'] for x in rows]:
                data=tar.extractfile(m).read()
                (root/name).write_bytes(data)
                rows.append(dict(name=name,ref=refs[name]))
                if len(rows)==8: break
    assert len(rows)==8
    out.write_text(json.dumps(rows))
rows=json.loads(out.read_text())
assert len(rows)==8 and len({r['ref'] for r in rows})==8
assert all(refs[r['name']]==r['ref'] for r in rows)
for model in ['vosk','ct2-tiny']:
    for row in rows:
        if model in row: continue
        audio=decode_audio(str(root/row['name']),sampling_rate=16000)
        row[model]=json.loads(subprocess.check_output([sys.executable,'speech.py',model,'te','2'],input=audio.tobytes(),timeout=120))['text']
        out.write_text(json.dumps(rows))
