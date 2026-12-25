import csv, hashlib, json, shutil, sys, urllib.request as http, xml.etree.ElementTree as ET
from pathlib import Path
root=Path('private/language')
root.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,'private/external/lib')
url='https://kaikki.org/dictionary/Telugu/kaikki.org-dictionary-Telugu.jsonl'
def records(p):
    if p.suffix=='.parquet':
        import duckdb
        q=duckdb.read_parquet(str(p))
        yield from (dict(zip(q.columns,r)) for r in q.fetchall())
    elif p.suffix=='.xml':
        for _,node in ET.iterparse(p):
            if node.tag.split('}')[-1]=='page':
                yield {n.tag.split('}')[-1]:n.text for n in node.iter() if n.text}
                node.clear()
    else:
        with p.open(encoding='utf-8-sig') as f:
            if p.suffix=='.csv': yield from csv.DictReader(f)
            elif p.suffix=='.jsonl': yield from map(json.loads,f)
            elif p.suffix=='.json': yield from json.load(f)
            else: yield from (s.strip() for s in f)
def acquire():
    dest=root/'te.jsonl'
    manifest=root/'origin.json'
    if manifest.exists():
        assert hashlib.sha256(dest.read_bytes()).hexdigest()==json.loads(manifest.read_text())['sha256']
        return
    if shutil.disk_usage(root).free<1500000000: raise OSError('Storage reserve')
    tmp=root/'te.part'
    tag=root/'validator.txt'
    offset=tmp.stat().st_size if tmp.exists() and tag.exists() else 0
    hdr={'Range':f'bytes={offset}-','If-Range':tag.read_text()} if offset else {}
    with http.urlopen(http.Request(url,headers=hdr),timeout=90) as r:
        resume=r.status==206
        if resume: assert r.headers['Content-Range'].startswith(f'bytes {offset}-')
        stamp=r.headers.get('Last-Modified') or r.headers.get('ETag')
        if stamp: tag.write_text(stamp)
        with tmp.open('ab' if resume else 'wb') as f:
            start=f.tell()
            while chunk:=r.read(262144):
                f.write(chunk)
                if f.tell()>60000000: raise ValueError('size cap')
            if r.headers.get('Content-Length'): assert f.tell()-start==int(r.headers['Content-Length'])
    n=sum(1 for line in tmp.open(encoding='utf8') if json.loads(line).get('lang_code')=='te')
    assert n>1000
    tmp.replace(dest)
    meta=dict(source=url,modified=stamp,bytes=dest.stat().st_size,sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),records=n,license='CC BY-SA 4.0',credit='English Wiktionary contributors via Kaikki / Wiktextract',use='isolated local lookup only')
    manifest.write_text(json.dumps(meta,indent=2))
    print(meta)
if __name__=='__main__' and '--discover' not in sys.argv: acquire()
def discover():
    # Public metadata only. Never request or accept access to protected files.
    report={}
    for name in ['IndicCMix','BPCC','Samanantar','Aksharantar','IndicQA']:
        base='https://huggingface.co/api/datasets/ai4bharat/'+name
        try:
            with http.urlopen(base,timeout=20) as r: data=json.load(r)
            entry=dict(sha=data['sha'],gated=data.get('gated'),cardLicense=data.get('cardData',{}).get('license'))
            report[name]=entry
            if name=='IndicCMix':
                with http.urlopen(base+'/tree/main',timeout=20) as r:
                    entry['teluguBytes']=next(f['size'] for f in json.load(r) if f['path']=='te.parquet')
        except Exception as e: report[name]={'error':str(e)}
    (root/'discovery.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__' and '--discover' in sys.argv: discover()
