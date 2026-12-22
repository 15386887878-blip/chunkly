"""Pack the thirty narrative tracks with segment boundaries for dictation."""
from pathlib import Path
import array,base64,json,sys,wave
sys.path.insert(0,'.work/tools')
import lameenc
plan=json.loads(Path('.work/script.json').read_text('utf-8'))
def read_audio(i):
    with wave.open(f'.work/voices/{i}.wav') as f:
        assert(f.getnchannels(),f.getsampwidth(),f.getframerate())==(1,2,22050)
        raw=f.readframes(f.getnframes())
    samples=array.array('h',raw)
    end=len(samples)-1
    while end>0 and abs(samples[end])<180:end-=1
    return raw[:(end+6200)*2]+b'\0\0'*2000

def peaks_for(pcm, bins):
    samples=array.array('h',pcm)
    stride=len(samples)//bins
    peaks=[max(map(abs,samples[i*stride:(i+1)*stride])) for i in range(bins)]
    return [round((v/max(peaks))**.6*100) for v in peaks]
def track(rows):
    pcm=bytearray()
    cuts=[]
    parts=[]
    for i in rows:
        cuts.append(round(len(pcm)/44100,3))
        part=read_audio(i)
        parts.append(peaks_for(part,72))
        pcm.extend(part)
    enc=lameenc.Encoder()
    enc.set_bit_rate(48)
    enc.set_in_sample_rate(22050)
    enc.set_channels(1)
    enc.set_quality(3)
    src=base64.b64encode(enc.encode(bytes(pcm))+enc.flush()).decode('ascii')
    return dict(src=src,cuts=cuts,seconds=round(len(pcm)/44100,2),peaks=peaks_for(pcm,96),parts=parts)
tracks=[track(rows) for rows in plan['units']]
Path('assets/tracks.json').write_text(json.dumps(tracks,separators=(',',':')),encoding='utf8')
print(len(tracks),sum(t['seconds'] for t in tracks))
