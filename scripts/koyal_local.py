"""Offline evaluation of Adalat AI Koyal Telugu 120M, CC BY 4.0. No model code loaded."""
import numpy as np
import onnxruntime as ort
from pathlib import Path

root=Path('.phase81-tools/koyal')
opts=ort.SessionOptions()
opts.intra_op_num_threads=2
opts.log_severity_level=3
def session(name):
    return ort.InferenceSession(str(root/(name+'-model.int8.onnx')),opts,providers=['CPUExecutionProvider'])
encoder=session('encoder')
decoder=session('decoder_joint')
tokens=[line.rsplit(' ',1)[0] for line in (root/'vocab.txt').read_text(encoding='utf8').splitlines()]
assert tokens[512]=='<blk>'
# Slaney area-normalized triangular filters, 16 kHz mono, NeMo-style pre-emphasis.
mel=np.linspace(0,15+27*np.log(8)/np.log(6.4),82)
hz=np.where(mel<15,mel*1000/15,1000*np.exp((mel-15)*np.log(6.4)/27))
ramp=hz[:,None]-np.linspace(0,8000,257)
width=np.diff(hz)[:,None]
bank=(np.maximum(0,np.minimum(-ramp[:-2]/width[:-1],ramp[2:]/width[1:]))*2/(hz[2:]-hz[:-2])[:,None]).astype('float32')
window=np.pad(np.hanning(400),(56,56)).astype('float32')
def features(x):
    signal=x.copy()
    signal[1:]-=.97*x[:-1]
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(signal,256),512)[::160]
    power=(abs(np.fft.rfft(frames*window))**2).astype('float32')
    f=np.log(bank@power.T+2**-24)
    length=len(x)//160
    ref=f[:,:length]
    f=(f-ref.mean(1,keepdims=True))/(ref.std(1,ddof=1,keepdims=True)+1e-5)
    f[:,length:]=0
    return f[None].astype('float32'),np.array([length],np.int64)

def recognize(x):
    f,n=features(x)
    encoded,length=encoder.run(None,dict(audio_signal=f,length=n))
    h=c=np.zeros((1,1,640),np.float32)
    t=steps=0
    last=512
    pieces=[]
    while t<int(length[0]):
        logits,_,next_h,next_c=decoder.run(None,dict(encoder_outputs=encoded[:,:,t:t+1],
            targets=np.array([[last]],np.int32),target_length=np.ones(1,np.int32),
            input_states_1=h,input_states_2=c))
        scores=logits.reshape(-1)
        token=int(scores[:513].argmax())
        advance=int(scores[513:].argmax())
        if token!=512:
            last=token
            pieces.append(tokens[token])
            h,c=next_h,next_c
        steps+=1
        if advance or token==512 or steps>=10:
            t+=max(1,advance)
            steps=0
    return ''.join(pieces).replace('▁',' ').strip()
