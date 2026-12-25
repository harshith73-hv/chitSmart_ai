import urllib.request as http, json, hashlib, shutil, zipfile, tarfile, sys
from pathlib import Path
root=Path('private/external')
root.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(root/'lib'))
sources={
 'ak': 'ai4bharat/Aksharantar/resolve/e418c1fc928d9f5393af33268472cf20c1891be8/tel.zip',
 'voice':'google/fleurs/resolve/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/te_in/',
 'chat':'lokeshe09/bharat-voice-conversations/resolve/2b939c583500e03d1ef5d2ab55cce9bef65038d7/'}
def fetch(name,url,limit,digest=None):
    p=root/name
    if p.exists():
        if digest and hashlib.sha256(p.read_bytes()).hexdigest()!=digest: raise ValueError(name)
    else:
        if shutil.disk_usage(root).free<2**30+limit: raise OSError('storage reserve')
        tmp=p.with_suffix('.part')
        with http.urlopen(url,timeout=60) as r,tmp.open('wb') as f:
            while chunk:=r.read(262144):
                f.write(chunk)
                if f.tell()>limit: raise ValueError('download cap')
        if digest and hashlib.sha256(tmp.read_bytes()).hexdigest()!=digest: raise ValueError(name)
        tmp.replace(p)
    return p
def acquire():
    base='https://huggingface.co/datasets/'
    fetch('tel.zip',base+sources['ak'],73000000,'08f1c2841f4d02fcc2a56362f7760ec16fc52d8a199029c68d44024ab0d22c1a')
    for lang in ('telugu',):
        for split in ('train','test'):
            fetch(lang+'-'+split+'.parquet',base+sources['chat']+lang+'/'+split+'.parquet',5000000)
    fetch('english.tsv',base+sources['voice'].replace('te_in/','en_us/')+'test.tsv',3000000)
    if not (root/'lib/duckdb').exists():
        files=json.load(http.urlopen('https://pypi.org/pypi/duckdb/1.3.2/json'))['urls']
        w=next(x for x in files if x['filename'].endswith('cp312-cp312-win_amd64.whl'))
        with zipfile.ZipFile(fetch('duck.whl',w['url'],25000000,w['digests']['sha256'])) as z:
            z.extractall(root/'lib')



import re, unicodedata, csv
def records(path):
    if path.suffix=='.parquet':
        import duckdb
        yield from duckdb.read_parquet(str(path)).project('id,script,messages').fetchall()
    else:
        with path.open(encoding='utf-8-sig') as f:
            if path.suffix=='.csv': yield from csv.DictReader(f)
            elif path.suffix=='.jsonl': yield from map(json.loads,f)
            else: yield from json.load(f)

def prepare():
    seen=set()
    with zipfile.ZipFile(root/'tel.zip') as z:
        for split,limit in [('test',3500),('valid',1500),('train',40000)]:
            n=0
            with (root/(split+'.jsonl')).open('w') as out:
                for line in z.open('tel_'+split+'.json'):
                    r=json.loads(line)
                    if r['source'] not in (['AK-Freq','AK-NEI','AK-NEF'] if split=='test' else ['IndicCorp','Samanantar']): continue
                    x=r['english word'].strip().lower()
                    y=unicodedata.normalize('NFC',r['native word'].strip())
                    if x in seen or y in seen or not re.fullmatch('[a-z]{2,32}',x) or not re.fullmatch('[\u0c00-\u0c7f]{2,40}',y): continue
                    seen.update((x,y))
                    print(json.dumps([x,y,r['source'],r['unique_identifier']]),file=out)
                    n+=1
                    if n==limit: break
            assert n==limit
    seen=set()
    for split in ['test','train']:
        with (root/('chat-'+split+'.jsonl')).open('w') as out:
            for key,script,messages in records(root/('telugu-'+split+'.parquet')):
                turns=[]
                for m in messages:
                    if m['role']!='user': continue
                    t=' '.join(unicodedata.normalize('NFC',m['content']).split())
                    if t and t.casefold() not in seen:
                        seen.add(t.casefold())
                        turns.append(t)
                if turns: print(json.dumps([key,script,turns]),file=out)
if __name__=='__main__':
    if shutil.disk_usage(root).free < 2**30+300000000: raise OSError('storage reserve')
    sources['english']=sources['voice'].replace('te_in/','en_us/')+'test.tsv'
    acquire()
    prepare()
    seen=set()
    with (root/'english.jsonl').open('w') as out:
        for row in csv.reader((root/'english.tsv').open(encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE):
            text=' '.join(row[3].casefold().split())
            if text and text not in seen and re.search(r'\b(money|payment|bank|million|thousand|hundred|funds|financial|cash|credit|debt|price|cost)\b',text):
                seen.add(text)
                print(json.dumps([row[1],text]),file=out)
    (root/'sources.json').write_text(json.dumps(sources))
