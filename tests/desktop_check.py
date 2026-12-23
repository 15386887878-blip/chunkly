"""No real learning history, profile, network or model is required."""
from pathlib import Path
import sys
import tempfile
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'ai'))
import history
from writing import feedback

def check_history():
    with tempfile.TemporaryDirectory() as temp:
        history.FOLDER=Path(temp)
        data=dict(version=1,days={},entries={},talk={},learn={},favorites=[],own=[])
        for i in range(11):
            data['learn']['draft']=str(i)
            saved=history.handle('save',dict(progress=data))
        assert history.handle('save',dict(progress=data)) == saved
        for i in range(8):
            history.handle('save',dict(progress=data,manual=True))
        items=history.handle('list',{})['items']
        assert len(items)==8 and sum(row['manual'] for row in items)==5
        restored=history.handle('load',{'id':saved['id']})['progress']
        assert restored==data
        for action,body in [('save',{'progress':{}}),('load',{'id':'../session.js'}),('load',{'id':'no-such-file'})]:
            try:history.handle(action,body)
            except ValueError:pass
            else:raise AssertionError(action)
        assert not list(history.FOLDER.glob('*.tmp'))

def check_writing():
    def edits(text,items=None):
        out=feedback({'issues':items or [],'task':'t','practice':'p'},text)
        for x in reversed(out['issues']):
            assert text[x['start']:x['stop']]==x['before']
            text=text[:x['start']]+x['after']+text[x['stop']:]
        return text
    assert edits("Drinks is on me. I didn't went home. I am agree with you.")=="Drinks are on me. I didn't go home. I agree with you."
    source='We need discuss it. I look forward to meet you.'
    item={'before':'We need discuss it.', 'after':'We need to discuss it.', 'kind':'语法', 'why':'to'}
    assert edits(source,[item])=='We need to discuss it. I look forward to meeting you.'
    for sample in ["The cost of drinks is on me.", "The price of Drinks is on me.", "It's on me.", "Drinks are on me.", "Dinner's on the company.", "I went home.",'I want to meet her.']:
        assert edits(sample)==sample

if __name__=='__main__':
    check_history()
    check_writing()
    print('Snapshot rotation, duplicate suppression, restoration, invalid data, edit overlap and idiom checks passed.')
