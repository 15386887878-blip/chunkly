"""Run with python -I -X utf8 tests/ai_check.py after starting the local companion."""
import base64, io, json, sys, time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, ProxyHandler, Request

ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'ai'),str(ROOT/'.ai/lib')]
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from writing import feedback

client=build_opener(ProxyHandler({}))
URL='http://127.0.0.1:48681'
token=(ROOT/'.ai/session.js').read_text('ascii').split('"')[1]

def call(path,data=b'',ref='',status=200,origin='null',key=token):
    hdr={'Origin':origin,'Content-Type':'application/octet-stream','X-Chunkly-Key':key,'X-Reference':quote(ref)}
    if isinstance(data,dict):
        data=json.dumps(data).encode()
        hdr['Content-Type']='application/json'
    req=Request(URL+'/api/'+path,headers=hdr,data=data)
    try:
        with client.open(req,timeout=325) as response:
            assert response.headers.get('Access-Control-Allow-Origin')==origin
            code,result=response.status,json.load(response)
    except HTTPError as err:
        code,result=err.code,json.load(err)
    assert code==status,(path,code,result.get('error'))
    return result

def check_access():
    assert all(call('status').values())
    call('status',key='invalid',status=403)
    call('status',origin='https://example.com',status=403)
    call('writing',{'draft':'1234.'},status=422)
    call('speech',b'\x00'*32000,"It's on me.",status=422)
    call('speech',b'\x00'*32000,'1',status=422)
    req=Request(URL+'/api/speech',method='OPTIONS',headers={'Origin':'null','Access-Control-Request-Headers':'x-chunkly-key,x-reference'})
    with client.open(req) as response:
        assert response.status==204 and response.headers['Access-Control-Allow-Origin']=='null'
    print('Local-file preflight, origin/session checks, empty draft, silence and reference guard passed.',flush=True)

def check_speech():
    samples=json.loads((ROOT/'assets/voices.json').read_text(encoding='utf8'))['words']
    def sound(text):
        v,sr=sf.read(io.BytesIO(base64.b64decode(samples[text])))
        return (resample_poly(v,16000,sr)*32000).clip(-32768,32767).astype('<i2').tobytes()
    a,b,c="It's on me.",'Drinks are on me.',"Dinner's on the company."
    recording=sound(a)
    ok=call('speech',recording,a,origin=URL)
    wrong=call('speech',recording,b)
    assert ok['scores']['total']>wrong['scores']['total']
    assert len(wrong['words'])==4 and wrong['words'][0]['score']<wrong['words'][-1]['score']
    for w in ok['words']+wrong['words']:
        assert 0<=w['start']<=w['end']<=ok['length']+20
        assert w['ipa'] and w['phones'] and all(p['cue'] and p['ipa'] and 0<=p['score']<=100 for p in w['phones'])
        assert all(0<=p['start']<=p['end']<=ok['length']+20 for p in w['phones'])
    print('Same clip, matched and mismatched prompts:',ok['scores']['total'],wrong['scores']['total'],
          [(w['word'],w['score']) for w in wrong['words']],flush=True)
    call('speech',sound('I take the bus to work.'),b,status=422)
    free=call('speech',(sound(c)+bytes(32000))*3)
    assert free['pauses'] and not free['words'] and len(free['scores'])==4
    print('Unrelated speech, unscripted clip and pause markers passed.',flush=True)
    if '--long' in sys.argv:
        seed=sound(c)
        pcm=(seed*(600*32000//len(seed)+1))[:600*32000]
        start=time.monotonic()
        long=call('speech',pcm)
        assert long['length']==600000 and 0<long['scores']['total']<=100
        print('Ten-minute clip passed in',round(time.monotonic()-start,1),'seconds.',flush=True)

def check_writing():
    item={'before':'go','after':'goes','why':'第三人称单数','kind':'语法'}
    raw={'issues':[item,item,dict(item,before='omitted')],'practice':'ok','task':'ok'}
    spans=feedback(raw,'😄 She go. She go.')
    assert [i['start'] for i in spans['issues']]==[7,15] and spans['skipped']==1
    assert not feedback(dict(raw,issues=[item]),'I go. She go.')['issues']
    samples=['I look forward to meet you. We need discuss the project tomorrow. Drinks is on me.',
             "Thanks for your help today. Lunch is on me. Dinner's on the company."]
    for n,draft in enumerate(samples):
        t=time.monotonic()
        result=call('writing',{'draft':draft,'task':'给朋友写一条讨论项目和请客的消息。'})
        assert result['task'] and result['practice']
        changed=draft
        for i in reversed(result['issues']):
            a,b=i['start'],i['stop']
            assert draft[a:b]==i['before'] and i['why'] and i['before']!=i['after']
            changed=changed[:a]+i['after']+changed[b:]
        print('Qwen',round(time.monotonic()-t,1),'s:',changed,[i['why'] for i in result['issues']],flush=True)
        if n==0:
            assert 'meeting' in changed and 'need to discuss' in changed and 'Drinks are on me' in changed
        else:
            assert changed==draft
    print('Anchored edits, UTF-16 offsets, invalid spans, unchanged idioms and grammar passed.',flush=True)

if __name__=='__main__':
    check_access()
    if '--writing' not in sys.argv:check_speech()
    if '--speech' not in sys.argv:check_writing()
