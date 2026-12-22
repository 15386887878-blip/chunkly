"""Generate the small offline word guide from the locally installed CMU lexicon."""
from pathlib import Path
import json, sys
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'.ai/lib'), str(root/'ai')]
from opengop.g2p import EnglishG2P
from opengop.phonemes import arpa_to_ipa, strip_stress
from pronunciation import CUES
g2p=EnglishG2P()
sentences=json.loads((root/'assets/voices.json').read_text('utf8'))['words']
words={}
for phrase in sentences:
    for w in g2p.phonemize(phrase).words:
        if w.source=='lts':continue
        words[w.text.lower()]=[w.ipa,[arpa_to_ipa(p) for p in w.phones]]
tips={arpa_to_ipa(k):v for k,v in CUES.items()}
tips['ə']='放松下巴和舌头，轻短带过，试读 about 的第一个音。'
tips['ɚ']=CUES['ER']
out=root/'web'
(out/'words.json').write_text(json.dumps(dict(words=words,tips=tips),ensure_ascii=False,separators=(',',':'),sort_keys=True),encoding='utf8')
notice=(root/'.ai/lib/opengop/data/CMUDICT_LICENSE.txt').read_text(encoding='utf8')
(root/'docs/CMUDICT_LICENSE.txt').write_text(notice,encoding='utf8')
print(len(words),'word guides')
