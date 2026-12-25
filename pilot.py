import sys,os
os.environ['OPENBLAS_NUM_THREADS']='1'
sys.path[:0]=['.','scripts']
from external import root,sources,shutil,json,http,tarfile,Path
import csv,time,hashlib,re,psutil
folder=root/'pilot'
folder.mkdir(exist_ok=True)
index=folder/'clips.json'
def acquire():
    if index.exists(): return
    if shutil.disk_usage(root).free<2**30+160000000: raise OSError('storage reserve')
    refs={r[1]:r for r in csv.reader((root/'test.tsv').open(encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE)}
    rows=[]
    with http.urlopen('https://huggingface.co/datasets/'+sources['voice']+'audio/test.tar.gz',timeout=100) as stream,tarfile.open(fileobj=stream,mode='r|gz') as tar:
        for m in tar:
            if tar.offset>145000000: raise ValueError('sample cap')
            name=Path(m.name).name
            if not m.isfile() or name not in refs or m.size>2000000: continue
            r=refs[name]
            if any(x['ref']==r[3] for x in rows): continue
            data=tar.extractfile(m).read()
            p=root/name if (root/name).exists() else folder/name
            if not p.exists(): p.write_bytes(data)
            assert p.read_bytes()==data
            rows.append(dict(file=str(p),sha=hashlib.sha256(data).hexdigest(),ref=r[3],sentence=r[0],gender=r[6]))
            if len(rows)==100: break
    assert len(rows)==100
    index.write_text(json.dumps(rows))
if __name__=='__main__': acquire()
def edits(a,b):
    prev=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        cur=[i]
        for j,y in enumerate(b,1):
            cur.append(min(prev[j]+1,cur[-1]+1,prev[j-1]+(x!=y)))
        prev=cur
    return prev[-1]
def measure():
    from lab_audio import decode_audio
    assets=[a for a in json.loads(Path('model-compatibility.json').read_text())['inventory'] if '/koyal/' in a['path']]
    assert len(assets)==4
    for asset in assets:
        with open(asset['path'],'rb') as fp:
            assert hashlib.file_digest(fp,'sha256').hexdigest()==asset['sha']
    fingerprint=hashlib.sha256(Path('scripts/koyal_local.py').read_bytes()+Path('lab_audio.py').read_bytes()+json.dumps(assets).encode()).hexdigest()
    stamp=folder/'fingerprint.txt'
    if stamp.exists() and stamp.read_text()!=fingerprint:
        raise ValueError('Decoder changed. Version the speech cache before new inference.')
    stamp.write_text(fingerprint)

    import unicodedata
    rows=json.loads(index.read_text())
    cache=folder/'koyal-v1.json'
    results=json.loads(cache.read_text()) if cache.exists() else {}
    proc=psutil.Process()
    for r in rows:
        key=r['sha']

        assert hashlib.sha256(Path(r['file']).read_bytes()).hexdigest()==key
        if key in results: continue
        from koyal_local import recognize
        audio=decode_audio(r['file'],16000)
        t=time.perf_counter()
        cpu=time.process_time()
        hyp=recognize(audio)
        results[key]=dict(hyp=hyp,ms=round(1000*(time.perf_counter()-t)),cpuMs=round(1000*(time.process_time()-cpu)),peakMB=proc.memory_info().peak_wset//1000000,seconds=len(audio)/16000)
        tmp=cache.with_suffix('.tmp')
        tmp.write_text(json.dumps(results))
        tmp.replace(cache)
    def score(group):
        w=c=n=m=exact=0
        def normalize(s):return ''.join(x for x in unicodedata.normalize('NFC',s.lower()) if x.isalnum() or unicodedata.category(x).startswith('M') or x.isspace()).split()
        for row in group:
            a,b=map(normalize,[row['ref'],results[row['sha']]['hyp']])
            w+=edits(a,b);n+=len(a);exact+=a==b
            a,b=''.join(a),''.join(b)
            c+=edits(a,b);m+=len(a)
        return dict(samples=len(group),words=n,wordErrors=w,wer=round(w*100/n,2),cer=round(c*100/m,2),exact=exact)
    assert len(rows)==len(results)==100
    assert [Path(r['file']).name for r in rows[:8]]==[x['name'] for x in json.loads((root/'speech.json').read_text())]
    vals=list(results.values())
    report=dict(fingerprint=fingerprint,addedBytes=sum(p.stat().st_size for p in folder.iterdir() if p.is_file()),all=score(rows),original=score(rows[:8]),additional=score(rows[8:]),peakMB=max(v['peakMB'] for v in vals),meanMs=sum(v['ms'] for v in vals)/100,cpuSeconds=sum(v['cpuMs'] for v in vals)/1000,audioSeconds=sum(v['seconds'] for v in vals),gender={g:sum(r['gender']==g for r in rows) for g in set(r['gender'] for r in rows)},hashes=[r['sha'] for r in rows])
    print(report['all'])
    Path('results/pilot.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__': measure()
