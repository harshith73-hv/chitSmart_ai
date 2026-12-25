"""Single local Ollama process, isolated from the user's installed models."""
import os,sys,json,shutil,time,subprocess as sp,hashlib,urllib.request as http,socket
from pathlib import Path
import psutil
root=Path('private/qwen3').resolve()
source=root/'Qwen3-0.6B-Q8_0.gguf'
sha='9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
with source.open('rb') as f:
    if hashlib.file_digest(f,'sha256').hexdigest()!=sha: raise ValueError('Unverified model')
rows=json.loads((root/'inputs.json').read_text(encoding='utf8'))
cache=root/'outputs.json'
outputs=json.loads(cache.read_text(encoding='utf8')) if cache.exists() else {}
exe=shutil.which('ollama')
with socket.socket() as sock:
    sock.bind(('127.0.0.1',0))
    url='http://127.0.0.1:'+str(sock.getsockname()[1])
env=dict(os.environ,USERPROFILE=str(root),HOME=str(root),OLLAMA_MODELS=str(root/'models'),OLLAMA_HOST=url,OLLAMA_NO_CLOUD='1',OLLAMA_NUM_PARALLEL='1',OLLAMA_MAX_LOADED_MODELS='1',OLLAMA_KEEP_ALIVE='60s',OLLAMA_CONTEXT_LENGTH='1024',TEMP=str(root),TMP=str(root))
name='lab-qwen3-06b'
def api(endpoint,body=None):
    req=http.Request(url+'/api/'+endpoint,data=json.dumps(body).encode() if body else None,headers={'Content-Type':'application/json'})
    with http.build_opener(http.ProxyHandler({})).open(req,timeout=90) as r:return json.load(r)
def save(p,x):
    tmp=p.with_suffix('.tmp')
    tmp.write_text(json.dumps(x,indent=2))
    tmp.replace(p)
def measure():
    total=0
    for p in [proc]+proc.children(recursive=True):
        try:total+=p.memory_info().peak_wset
        except psutil.NoSuchProcess:pass
    return int(total/1e6)
def infer(row):
    key=row['id']
    if key in outputs and outputs[key]['prompt']==row['prompt']:return
    prompt='<|im_start|>user\n'+row['prompt']+'<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'
    fmt={'type':'object','properties':{'intent':{'type':'string','enum':row['choices']}},'required':['intent'],'additionalProperties':False}
    t=time.perf_counter()
    response=api('generate',dict(model=name,prompt=prompt,stream=False,raw=True,format=fmt,
          options=dict(num_thread=2,num_gpu=0,num_ctx=1024,num_predict=28,temperature=0,seed=23,stop=['<|im_end|>'])))
    outputs[key]=dict(prompt=row['prompt'],raw=response['response'],ms=round(1000*(time.perf_counter()-t)),peakMB=measure(),tokens=response.get('eval_count'),loadMs=round(response.get('load_duration',0)/1e6))
    save(cache,outputs)
def batch(group):
    for row in group:
        if time.monotonic()-start>300:return False
        infer(row)
    return True
def scores(group):
    b=c=0
    for r in group:
        b+=r['b']['intent']==r['gold']
        try:c+=json.loads(outputs[r['id']]['raw'])['intent']==r['gold']
        except (ValueError,KeyError,TypeError):pass
    return b,c
if any(p.name().lower()=='ollama.exe' and 'runner' in p.cmdline() for p in psutil.process_iter() if p.pid!=os.getpid()):
    raise RuntimeError('Another runner active')
log=(root/'runtime.log').open('ab')
server=sp.Popen([exe,'serve'],env=env,cwd=root,stdout=log,stderr=log,creationflags=sp.CREATE_NO_WINDOW)
proc=psutil.Process(server.pid)
try:
    for i in range(100):
        if server.poll() is not None: raise RuntimeError('See runtime.log')
        try:
            api('version')
            break
        except OSError:time.sleep(.2)
    if not any(m['name']==name+':latest' for m in api('tags')['models']):
        # Preseed the model store with the verified local bytes, no registry pull.
        blobs=root/'models/blobs'
        blobs.mkdir(parents=True,exist_ok=True)
        target=blobs/('sha256-'+sha)
        if not target.exists(): os.link(source,target)
        body={'model':name,'files':{source.name:'sha256:'+sha},'stream':False}
        print(api('create',body),flush=True)
    start=time.monotonic()
    diag=[x for x in rows if x['panel']=='diag']
    subset=[x for x in rows if x['panel']=='exposed16']
    if not batch(diag+subset):raise TimeoutError('Diagnostic exceeded five minutes')
    b,c=scores(subset)
    print('Exposed raw intent',b,c,'of 16',flush=True)
    if c>=b-1:
        pilot=[x for x in rows if x['panel']=='synthetic40']
        if batch(pilot):
            b,c=scores(pilot)
            print('Synthetic raw intent',b,c,'of 40',flush=True)
            if c>=b:batch([x for x in rows if x['panel']=='regression160'])
    print('Cached',len(outputs),'peak MB',max(x['peakMB'] for x in outputs.values()))
finally:
    children=proc.children(recursive=True) if server.poll() is None else []
    server.terminate()
    server.wait(timeout=10)
    for child in children:
        try:child.terminate()
        except psutil.NoSuchProcess:pass
    log.close()
