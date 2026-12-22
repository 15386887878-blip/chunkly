"""Compress local SAPI output. Run from the project root, with lameenc installed."""
from pathlib import Path
import array, base64, sys, json, wave
sys.path.insert(0,'.work/tools')
import lameenc
plan=json.loads(Path('.work/script.json').read_text('utf-8'))
def wav(i):
    with wave.open('.work/voices/%d.wav'%i) as f:
        assert (f.getnchannels(),f.getsampwidth(),f.getframerate())==(1,2,22050)
        pcm=f.readframes(f.getnframes())
        return pcm
def encode(pcm):
    enc=lameenc.Encoder()
    enc.set_bit_rate(40)
    enc.set_in_sample_rate(22050)
    enc.set_channels(1)
    enc.set_quality(3)
    return base64.b64encode(enc.encode(pcm)+enc.flush()).decode('ascii')
def waveform(pcm):
    samples=array.array('h',pcm)
    stride=len(samples)//52
    peaks=[max(map(abs,samples[i*stride:(i+1)*stride])) for i in range(52)]
    return [round((v/max(peaks))**.5*100) for v in peaks]
sounds=[wav(i) for i in range(len(plan['lines']))]
data={s:encode(sounds[i]) for i,s in enumerate(plan['lines'])}
units={}
for c,indices in plan['units'].items():
    pcm=b''
    labels=[]
    while len(pcm)<441000:
        idx=indices[len(labels)%len(indices)]
        if len(pcm)+len(sounds[idx])>44100*14.9:
            pcm+=b'\0\0'*(220500-len(pcm)//2)
            break
        labels.append(plan['lines'][idx])
        pcm+=sounds[idx]+b'\0\0'*5500
    units[c]={'src':encode(pcm),'seconds':round(len(pcm)/44100,2),'peaks':waveform(pcm),'lines':labels}
out=Path('assets/voices.json')
out.write_text(json.dumps({'clips':units,'words':data},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(data),len(units),out.stat().st_size, min(d['seconds'] for d in units.values()),max(d['seconds'] for d in units.values()))
