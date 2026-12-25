import os,sys,json,time
os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1')
from pathlib import Path
import numpy as np, psutil
sys.path.insert(0,str(Path('scripts').resolve()))
start=time.monotonic()
model,lang,threads=sys.argv[1:]
x=np.frombuffer(sys.stdin.buffer.read(),dtype='<f4').copy()
assert 1600<=len(x)<=480000 and np.isfinite(x).all()
root=Path('.phase81-tools').resolve()
if model=='vosk':
    # Call bundled Vosk directly. Its subtitle wrapper requires optional srt.
    import ctypes as c
    folder=root/'py312'/'vosk'
    with os.add_dll_directory(str(folder)):
        v=c.CDLL(str(folder/'libvosk.dll'))
    ptr=c.c_void_p
    def bind(name,result,*args):
        fn=getattr(v,'vosk_'+name)
        fn.restype,fn.argtypes=result,args
        return fn
    m=bind('model_new',ptr,c.c_char_p)(b'.phase81-tools/vosk-model-small-te-0.42')
    assert m
    rec=bind('recognizer_new',ptr,ptr,c.c_float)(m,16000)
    assert rec
    raw=(np.clip(x,-1,1)*32767).astype('<i2').tobytes()
    assert bind('recognizer_accept_waveform',c.c_int,ptr,c.c_char_p,c.c_int)(rec,raw,len(raw))>=0
    text=json.loads(bind('recognizer_final_result',c.c_char_p,ptr)(rec))['text']
    bind('recognizer_free',None,ptr)(rec)
    bind('model_free',None,ptr)(m)
elif model=='koyal':
    from koyal_local import recognize
    text=recognize(x)
elif model in ('ct2-tiny','ct2-domain'):
    from faster_whisper import WhisperModel
    m=WhisperModel(str(root/'ct2-tiny'),device='cpu',compute_type='int8',cpu_threads=int(threads),local_files_only=True)
    domain=model=='ct2-domain'
    vocab='Chit groups, installment, payments, cash, UPI, bank transfer, Ravi, Anitha, Ramesh, Gita, Suresh, Lakshmi, receipts, collections, payout, report.'
    parts,_=m.transcribe(x,language=None if lang=='auto' else lang,beam_size=3 if domain else 1,initial_prompt=vocab if domain else None,condition_on_previous_text=False)
    text=''.join(p.text for p in parts)
else:
    from pywhispercpp.model import Model
    file=root/('ggml-'+model+'.bin')
    assert file.is_file()
    m=Model(str(file),n_threads=int(threads),print_progress=False,print_realtime=False,print_timestamps=False)
    text=''.join(p.text for p in m.transcribe(x,language='en' if model=='base.en' else lang,translate=False,no_context=True))
print(json.dumps(dict(text=text.strip(),ms=round((time.monotonic()-start)*1000),peakMB=round(psutil.Process().memory_info().peak_wset/1e6))))
