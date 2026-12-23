"""OpenGOP acoustic scoring for one read-aloud sentence or free speech."""
from pathlib import Path
import re
import numpy as np
from opengop import PronunciationAssessor
from opengop.audio import load_audio_16k, extract_frame_prosody
from opengop.scorer import (extract_active_chunk_stats, pool_chunk_sufficient_stats,
                             predict_tier1_numpy_head)
from opengop.phonemes import ID_TO_PHONE, ARPABET_39, arpa_to_ipa

MODELS = Path(__file__).resolve().parents[1]/'.ai'/'models'/'english'
SR = 16000
# Articulation cues, keyed by the model's 39 stress-free ARPAbet classes.
CUES = {
    'AA':'下巴放低，舌头稍靠后，嘴唇放松。先读 hot，再读目标词。',
    'AE':'嘴角稍向两侧打开，下巴放低，舌位靠前。交替读 bad 和 bed。',
    'AH':'重读时舌头放在口腔中间，轻松张口，试读 cup。弱读时放松成短促的 /ə/，像 about 开头。',
    'AO':'双唇略圆，舌头靠后。试读 law，留意元音保持平稳。',
    'AW':'先张口，再把双唇收圆，一口气滑过去。放慢读 now，再恢复原速。',
    'AY':'张口起音，舌位向前上方滑动。把 my 的元音拉慢听一遍，再连读。',
    'B':'双唇先闭住再放开，带出声带振动。读 buy，注意送气比 pie 轻。',
    'CH':'舌尖在上齿龈后方短暂闭住，再放出摩擦音。对比 cheap 和 sheep。',
    'D':'舌尖短暂抵住上齿龈。对比 day 和 they，词尾收住后别再跟一个元音。',
    'DH':'舌尖轻触上门牙边缘，气流从缝隙通过，同时让声带振动。用 this 起练。',
    'EH':'舌位靠前，嘴自然张开。先读 bed，再读 bad，感受前者开口更小。',
    'ER':'舌身稍往后收，舌尖悬空，发元音的同时带出卷舌色彩。试读 bird 和 teacher。',
    'EY':'从中等开口向更小的开口平滑移动，舌位上升。把 day 放慢读一遍。',
    'F':'上齿轻触下唇，留缝送气，声带放松。试读 fine，再对比 vine。',
    'G':'舌后部轻抵软腭再放开。读 go，感受比 coat 开头更弱的送气。',
    'HH':'口型先摆成后面元音的样子，轻轻呼气接上元音。试读 hi，喉咙保持放松。',
    'IH':'舌头靠前但放松，元音短一些。交替读 ship 和 sheep，先练 ship。',
    'IY':'舌面前部抬高，嘴角略向两侧。先读 sheep，再对比 ship 的短元音。',
    'JH':'舌尖在上齿龈后方短暂闭住再放开，发出带振动的摩擦音。对比 job 和 chop。',
    'K':'舌后部短暂抵住软腭。慢读 back，留意词尾收住的位置，避免在后面加元音。',
    'L':'舌尖靠近上齿龈，气流沿舌头两侧通过。慢读 light 和 feel，留意词尾舌后部稍抬起。',
    'M':'双唇轻闭，声音从鼻腔出来。先哼 /m/，再接 me，读完 team 时保持闭唇。',
    'N':'舌尖贴在上齿龈，让声音从鼻腔出来。慢读 thin，再对比 thing。',
    'NG':'把舌后部抬到软腭，舌尖放松，让声音从鼻腔出来。读 sing，对比 sin。',
    'OW':'元音起音后把嘴唇逐渐收圆。先慢读 go，再连回整句。',
    'OY':'从圆唇起音，嘴角渐渐展开并抬高舌位。先慢读 boy。',
    'P':'双唇闭住再打开，重读音节开头有一小股气。试读 pie，再轻读 stop 的收尾。',
    'R':'舌尖稍向后收并悬空，嘴唇微圆。对比 right 和 light，留意舌尖是否触碰上齿龈。',
    'S':'舌尖靠近上齿龈，留细缝持续送气。读 see，词尾可用 ice 练习，收尾别加元音。',
    'SH':'双唇略向前圆起，舌面靠近上齿龈后方。交替读 she 和 see。',
    'T':'舌尖轻抵上齿龈，再放开。试读 tea 和 eat。词尾可以轻收，别额外加元音。',
    'TH':'舌尖轻触上门牙边缘，留细缝吹气，喉咙放松。交替读 thin 和 sin。',
    'UH':'双唇略圆，舌后部抬起但放松。交替读 full 和 fool，先读较短的 full。',
    'UW':'双唇收圆，舌位较高，保持声音流畅。先读 food，再对比 foot。',
    'V':'上齿轻触下唇，气流擦过时声带振动。交替读 vine 和 fine。',
    'W':'先把双唇收圆，再滑向下一个元音。交替读 west 和 vest，读 west 时上齿离开下唇。',
    'Y':'舌面前部接近硬腭，再向后面的元音滑动。试读 yes 和 you。',
    'Z':'舌尖靠近上齿龈，气流从窄缝通过并带振动。对比 eyes 和 ice。',
    'ZH':'嘴唇微圆，舌面抬起，让气流带着振动通过。试读 vision 中间的音。'
}

class Scorer(PronunciationAssessor):
    """Also retain greedy phone evidence for rejecting silence or unrelated prompts."""
    def _run_encoder(self, audio):
        logits, features = super()._run_encoder(audio)
        best = np.argmax(logits,axis=1)
        self.detected.extend(ID_TO_PHONE[int(x)] for i,x in enumerate(best)
                             if x>=3 and (i==0 or x!=best[i-1]))
        return logits, features

_engine = None

def _agreement(observed,expected):
    # Phone-sequence agreement is only a quality gate, never the displayed score.
    row = list(range(len(expected)+1))
    for i,phone in enumerate(observed):
        prev,row = row,[i+1]
        for j,goal in enumerate(expected):
            row.append(min(row[-1]+1,prev[j+1]+1,prev[j]+(goal!=phone)))
    return 1-row[-1]/max(len(expected),len(observed),1)

def _quality(signal,scripted):
    if len(signal)<int(SR*(.42 if scripted else 3)):
        raise ValueError('录音太短。'+('请把整句话读完。' if scripted else '自由表达请至少连续说 3 秒。'))
    if len(signal)>SR*(25 if scripted else 606):
        raise ValueError('请选一段 25 秒内的单句录音。' if scripted else '请选择 10 分钟以内的录音。')
    frames = signal[:len(signal)//320*320].reshape(-1,320)
    rms = np.sqrt(np.mean(frames**2,axis=1))
    peak = float(np.percentile(rms,97))
    active = np.flatnonzero(rms>max(0.002,peak*.09))
    if peak<.003 or len(active)<(9 if scripted else 68):
        raise ValueError('声音太轻，没听清有效人声。靠近麦克风，确认输入设备后再录一次。')
    if np.mean(np.abs(signal)>.99)>.055:
        raise ValueError('声音失真较多。把麦克风移远一点或调低输入音量，再录一次。')
    if np.std(rms)<.035*peak:
        raise ValueError('声音几乎没有变化，暂时无法可靠评分。关掉背景声音后再试。')
    # Only gaps between sounding frames count. Exclude leading and trailing quiet.
    gaps = sorted(((int(a+1),int(b)) for a,b in zip(active,active[1:]) if b-a>=41),
                  key=lambda r:r[0]-r[1])
    return [[a*20,b*20] for a,b in gaps[:3]]

def _points(x):
    return max(0,min(100,round(float(x))))

def _free_scores(ai,samples):
    # Use OpenGOP's active-frame pooling across the whole recording. The upstream
    # default stops after 16 windows. Equal lengths also avoid a tiny final window.
    wav=load_audio_16k((samples,SR),max_sec=606)
    windows=(len(wav)+30*SR-1)//(30*SR)
    stats=[]
    for block in np.array_split(wav,windows):
        _,features=ai._run_encoder(block)
        prosody=extract_frame_prosody(block,n_frames=len(features))
        stats.append(extract_active_chunk_stats(features,prosody))
    pooled,_,_=pool_chunk_sufficient_stats(stats,min_active_frames=250)
    prediction=predict_tier1_numpy_head(ai.tier1_head,pooled)
    return {k:_points(value*10) for k,value in
            zip(('accuracy','fluency','prosody','total'),prediction)}

def _phone(p):
    missed=bool(p.is_deleted)
    close=p.competing_phone
    neighbor = arpa_to_ipa(close) if not missed and close in ARPABET_39 and close!=p.base_phone and p.score_100<65 else ''
    cue=CUES.get(p.base_phone,'先慢读这个词，再放回句子里跟读。')
    if p.phone=='AH0':cue='这里是弱读的 /ə/。放松下巴和舌头，轻短带过，试读 about 的第一个音。'
    return {'ipa':p.ipa,'score':_points(p.score_100),'missed':missed,'near':neighbor,'cue':cue,
            'start':max(0,round(p.start_ms)),'end':max(0,round(p.end_ms)),
            'pos':{'initial':'词首','medial':'词中','final':'词尾','single':'单音'}.get(p.position,'这个音')}

def score(pcm, text=''):
    global _engine
    text=text.strip().replace('’',"'").replace('‘',"'")
    if text and (len(text)>200 or len(text.split())>25 or not re.search('[A-Za-z]',text)
                 or re.search(r'[\d\u4e00-\u9fff]',text)):
        raise ValueError('请选择 25 词以内的英文短句，把数字拼成英文。')
    if len(pcm)%2:raise ValueError('音频数据不完整，请重新录制。')
    samples = np.frombuffer(pcm,dtype='<i2').astype('float32')/32768
    pauses = _quality(samples,bool(text))
    if _engine is None:
        _engine=Scorer.from_local(MODELS,num_threads=5)
    ai=_engine
    ai.detected=[]
    if text:
        ref=ai.g2p.phonemize(text)
        if not ref.words or len(ref.words)>25:raise ValueError('请选一条简短的英文句子。')
        if sum(len(w.phones) for w in ref.words) >= len(samples)//320-2:
            raise ValueError('录音与目标句长度相差太大，确认录完整句后再试。')
        result=ai.assess((samples,SR),text)
        if result.mode!='scripted_full' or not result.words:
            raise ValueError('没能把录音和句子对齐。请在安静的地方重读一句。')
    else:
        scores=_free_scores(ai,samples)
    if len(ai.detected)<(2 if text else max(6,min(100,len(samples)//SR))):
        raise ValueError('没有识别到足够清晰的英语语音。请关掉示范音，单独录下自己的声音。')
    remarks=[]
    words=[]
    if text:
        scores={name:_points(getattr(result.utterance,name)*10)
                for name in ('total','accuracy','fluency','prosody')}
        expected=[p.base_phone for w in result.words for p in w.phonemes]
        match=_agreement(ai.detected,expected)
        if match<.33 or len(ai.detected)>max(len(expected)*1.85,len(expected)+6):
            raise ValueError('录音和目标句差异较大，这次先不打分。核对上方英文，只读这句一次，别把示范音录进去。')
        if match<.63:
            remarks.append('录音和原句只有部分匹配。先核对漏读或多读的词，再看单个音的建议。')
        if any(w.source=='lts' for w in ref.words):
            remarks.append('个别词用了拼写推测读音。人名、地名请再用词典确认。')
        for w in result.words:
            phones=[_phone(p) for p in w.phonemes]
            stress=not w.stress_ok and 'ˈ' in w.ipa
            words.append({'word':w.text,'ipa':w.ipa,'score':_points(w.score_100),
                          'start':int(w.start_ms),'end':int(w.end_ms),'phones':phones,
                          'stress':stress,'unclear':bool(phones and all(x['missed'] for x in phones))})
    else:
        remarks.append('自由表达只评整体声音。下方停顿供回听，正常的句间停顿也会被标记。想定位到单词，请用「发音评分」读一句给定的英文。')
    return {'engine':'OpenGOP · HuBERT','scores':scores,'notes':remarks,'words':words,
            'pauses':pauses,'length':round(len(samples)*1000/SR),'target':text}
