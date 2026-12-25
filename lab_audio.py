from pathlib import Path
import numpy as np, av
def decode_audio(path,sampling_rate):
    raw=Path(path).read_bytes()
    if raw[:4]==b'RIFF' and raw[20:28]==bytes.fromhex('03000100803e0000') and raw[46:50]==b'data':
        return np.frombuffer(raw[54:],dtype='<f4')
    with av.open(path) as f:
        rs=av.AudioResampler(format='flt',layout='mono',rate=sampling_rate)
        return np.concatenate([a.to_ndarray().flatten() for frame in [*f.decode(audio=0),None] for a in rs.resample(frame)])
