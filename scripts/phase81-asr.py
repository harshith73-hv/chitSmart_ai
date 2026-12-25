"""Offline only. Run from repository root using .phase81-tools/py312/python.exe."""
import ctypes as c, json, os, sys, time, zipfile, unicodedata, re
from pathlib import Path
import av, numpy as np, psutil
home=Path('.phase81-tools').resolve()
matched600=sys.argv[1:]==['ct2','--matched600']
routing=sys.argv[1:]==['ct2','--route600']
extended=routing or matched600 or sys.argv[1:]==['koyal','--extended']
data=home/('koyal600' if extended else 'matched')
samples=json.loads((data/'samples.json').read_text(encoding='utf8'))
engine=sys.argv[1]
domain=sys.argv[2:]==['--domain']
if domain: assert engine=='ct2'
assert engine in ('vosk','ct2','cpp','koyal')
def distance(a,b):
    r=list(range(len(b)+1))
    for x in a:
        t=[r[0]+1]
        for j,y in enumerate(b): t.append(min(t[-1]+1,r[j+1]+1,r[j]+(x!=y)))
        r=t
    return r[-1]
def clean(text):
    return ' '.join(''.join(x for x in unicodedata.normalize('NFC',text.lower()) if x.isspace() or unicodedata.category(x)[0] in 'LMN').split())
def audio(i,s,mode):
    if s['cohort']=='human': return np.fromfile(data/f'{i}.f32','<f4')
    chunks=[]
    for k in range(s['parts']):
        x=np.fromfile(data/f'{i}-{k}.pcm','<i2').astype('float32')/32768
        if mode=='nearest':
            idx=np.arange(int(np.ceil(len(x)*16000/22050)))
            y=x[(idx*22050//16000)]
        else:
            frame=av.AudioFrame.from_ndarray(x[None,:],format='flt',layout='mono')
            frame.sample_rate=22050
            res=av.AudioResampler(format='flt',layout='mono',rate=16000)
            y=np.concatenate([a.to_ndarray()[0] for a in res.resample(frame)+res.resample(None)])
        chunks.extend([y,np.zeros(1600,dtype='float32')])
    y=np.concatenate(chunks)
    if mode=='trim':
        active=np.flatnonzero(abs(y)>.012)
        if len(active): y=y[max(0,active[0]-1600):active[-1]+2400]
        y=y*min(3,.9/max(.001,float(np.max(abs(y)))))
    return y
verify=sys.argv[3:]==['--verify']
if engine=='cpp' and (len(sys.argv)==3 or verify) and sys.argv[2].startswith('--review-'):
    # Controlled pilot. No network model names, no stored human transcripts.
    import hashlib
    from pywhispercpp.model import Model
    label=sys.argv[2][len('--review-'):]
    cascade=label=='routed-en'
    if cascade:
        label='base.en'
        detected={r['i'] for r in json.loads(Path('test-results/phase81/ct2.json').read_text(encoding='utf8'))['rows']
                  if r['mode']=='auto' and r['language']=='en' and r['cohort']!='en'}
    size,sha={
        'tiny':(77691713,'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21'),
        'base.en':(147964211,'a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002'),
        'small':(487601967,'1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b')
    }[label]
    weights=home/('ggml-'+label+'.bin')
    with weights.open('rb') as f:
        if weights.stat().st_size!=size or hashlib.file_digest(f,'sha256').hexdigest()!=sha:
            raise ValueError('Model integrity check failed')
    start=time.perf_counter()
    model=Model(str(weights),n_threads=3,print_progress=False,print_realtime=False,print_timestamps=False)
    load_ms=round((time.perf_counter()-start)*1000,2)
    out=home/('pilot-'+('routed-en' if cascade else label)+'.json')
    rows=[]
    for i,s in enumerate(samples):
        if cascade:
            if i not in detected or s['cohort']=='human':continue
        elif label=='base.en' and s['cohort']!='en':continue
        x=audio(i,s,'swr')
        lang='en' if label=='base.en' or s['cohort']=='en' else 'te'
        start=time.perf_counter()
        parts=model.transcribe(x,language=lang,translate=False,no_context=True,temperature=0.0,
                               temperature_inc=0.0,max_tokens=64,single_segment=True)
        text=' '.join(p.text for p in parts)
        ms=round((time.perf_counter()-start)*1000,2)
        a,b=clean(s['ref']),clean(text)
        rows.append(dict(i=i,cohort=s['cohort'],language=lang,ms=ms,we=distance(a.split(),b.split()),
                         words=len(a.split()),ce=distance(a,b),chars=len(a),exact=a==b,
                         **({} if s['cohort']=='human' else {'heard':text})))
        if verify:continue
        out.write_text(json.dumps(dict(model=label,bytes=size,sha256=sha,loadMs=load_ms,
                       peakBytes=psutil.Process().memory_info().peak_wset,rows=rows)),encoding='utf8')
        print(label,i,ms,flush=True)
    if verify:
        recorded=json.loads(out.read_text(encoding='utf8'))
        def observations(items):
            return [{k:v for k,v in row.items() if k!='ms'} for row in items]
        if recorded['sha256']!=sha or observations(rows)!=observations(recorded['rows']):
            raise ValueError('Recognition replay differs from cached observations')
        print(label,'matched',len(rows),flush=True)
    sys.exit()
if engine=='koyal':
    import importlib.util
    spec=importlib.util.spec_from_file_location('koyal_local',Path(__file__).with_name('koyal_local.py'))
    koyal=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(koyal)
    def run(x,lang,mode):return koyal.recognize(x),'te'
elif engine=='vosk':
    path=home/'vosk-model-small-te-0.42'
    if not path.exists():
        with zipfile.ZipFile(home/'vosk-te.zip') as z:z.extractall(home)
    lib=home/'py312/vosk'
    handle=os.add_dll_directory(str(lib))
    dll=c.CDLL(str(lib/'libvosk.dll'))
    ptr=c.c_void_p
    def api(name,ret,*args):
        fn=getattr(dll,'vosk_'+name);fn.restype=ret;fn.argtypes=args;return fn
    api('set_log_level',None,c.c_int)(-1)
    model=api('model_new',ptr,c.c_char_p)(os.fsencode(path))
    if not model:raise ValueError('Model failed')
    def run(x,lang,mode):
        rec=api('recognizer_new',ptr,ptr,c.c_float)(model,16000)
        if not rec:raise ValueError('Recognizer failed')
        try:
            b=(x.clip(-1,1)*32767).astype('<i2').tobytes()
            if api('recognizer_accept_waveform',c.c_int,ptr,c.c_char_p,c.c_int)(rec,b,len(b))<0:raise ValueError('Decode failed')
            return json.loads(api('recognizer_final_result',c.c_char_p,ptr)(rec))['text'],'te'
        finally:api('recognizer_free',None,ptr)(rec)
elif engine=='cpp':
    from pywhispercpp.model import Model
    weights=home/'ggml-tiny.bin'
    assert weights.is_file()
    model=Model(str(weights),n_threads=3,print_progress=False,print_realtime=False,print_timestamps=False)
    def run(x,lang,mode):
        segments=model.transcribe(x,language=lang,translate=False,no_context=True)
        return ' '.join(s.text for s in segments),lang
else:
    from faster_whisper import WhisperModel
    model=WhisperModel(str(home/'ct2-tiny'),device='cpu',compute_type='int8',cpu_threads=3,local_files_only=True)
    def run(x,lang,mode):
        segments,meta=model.transcribe(x,language=None if mode=='auto' else lang,beam_size=5 if domain else 1,temperature=0,
            hotwords='చిట్టీ వసూలు బకాయి సభ్యులు installment receipt payment cash UPI payout' if domain else None,
            condition_on_previous_text=False,vad_filter=mode=='vad',vad_parameters=dict(min_silence_duration_ms=900,speech_pad_ms=300))
        return ' '.join(s.text for s in segments),meta.language
rows=[]
if routing:
    assert len(samples)==600
    for i,s in enumerate(samples):
        x=audio(i,s,'swr')
        start=time.perf_counter()
        lang,confidence,distribution=model.detect_language(audio=x)
        probabilities=dict(distribution)
        assert 'en' in probabilities and 'te' in probabilities
        rows.append(dict(i=i,language=lang,confidence=round(confidence,6),
                         en=round(probabilities['en'],6),te=round(probabilities['te'],6),
                         ms=round((time.perf_counter()-start)*1000,2)))
        if i%100==99:print(i+1,flush=True)
    (home/'route600.json').write_text(json.dumps(dict(rows=rows,peakBytes=psutil.Process().memory_info().peak_wset)))
    sys.exit()
if engine=='ct2' and '--pauses' in sys.argv:
    # Same source clips and timing across paired noise / VAD comparisons.
    ids=list(range(0,30,3))
    ref=clean(' '.join(samples[i]['ref'] for i in ids))
    signal=np.concatenate([np.concatenate([audio(i,samples[i],'swr'),np.zeros(16000*(1+j%3),'float32')]) for j,i in enumerate(ids)])
    assert len(signal)>30*16000
    noise=np.random.default_rng(81).normal(0,.008,len(signal)).astype('float32')
    for noisy in (False,True):
        for vad in (False,True):
            start=time.perf_counter()
            segments,info=model.transcribe(signal+noise if noisy else signal,language='en',beam_size=1,temperature=0,
                condition_on_previous_text=False,vad_filter=vad,vad_parameters=dict(min_silence_duration_ms=900,speech_pad_ms=300))
            parts=list(segments)
            transcript=clean(' '.join(s.text for s in parts))
            rows.append(dict(noisy=noisy,vad=vad,segments=len(parts),seconds=len(signal)/16000,
                retained=info.duration_after_vad,ms=(time.perf_counter()-start)*1000,
                wer=distance(ref.split(),transcript.split())/len(ref.split()),cer=distance(ref,transcript)/len(ref)))
    Path('test-results/phase81/pauses.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    sys.exit()
for mode in ['swr'] if matched600 else ['domain'] if domain else {'vosk':['nearest','swr','trim'],'ct2':['nearest','swr','vad','auto'],'cpp':['swr'],'koyal':['swr']}[engine]:
    for i,s in enumerate(samples):
        group=s['cohort']
        if engine=='vosk' and group=='en':continue
        if group=='human' and mode!='nearest' and engine not in ('cpp','koyal') and not domain:continue
        x=audio(i,s,mode)
        start=time.perf_counter()
        text,language=run(x,'en' if group=='en' else 'te',mode)
        elapsed=round((time.perf_counter()-start)*1000,2)
        a,b=clean(s['ref']),clean(text)
        rows.append(dict(i=i,cohort=group,mode=mode,language=language,ms=elapsed,we=distance(a.split(),b.split()),
            words=len(a.split()),ce=distance(a,b),chars=len(a),exact=a==b,**({} if group=='human' else {'heard':text})))
    print(mode,len(rows),flush=True)
    out=dict(engine=engine,peakBytes=psutil.Process().memory_info().peak_wset,rows=rows)
    dest=home/'ct2-matched600.json' if matched600 else Path('test-results/phase81/'+engine+('-domain' if domain else '600' if extended else '')+'.json')
    dest.write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
