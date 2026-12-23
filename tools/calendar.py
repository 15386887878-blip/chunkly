"""Generate the desktop calendar using lunar_python 1.4.8. Optional HKO overrides."""
from pathlib import Path
import sys,json
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.work/season'))
from lunar_python import Solar,Lunar
observed=root/'.work/terms.json'
official=json.loads(observed.read_text()) if observed.exists() else {}
table={}
for year in range(2020,2101):
    terms=[v.getDay() for v in Solar.fromYmd(year,6,1).getLunar().getJieQiTable().values() if v.getYear()==year]
    assert len(terms)==24
    if str(year) in official and terms!=official[str(year)]:
        print('Using HKO calendar for',year)
        terms=official[str(year)]
    festivals=[Lunar.fromYmd(year,m,d).getSolar().toYmd()[5:] for m,d in [(1,1),(1,15),(5,5),(7,7),(8,15),(9,9)]]
    table[year]=[official.get(str(year),terms),festivals]
print('Seasons',len(table),'HKO comparisons',len(official))
(root/'assets/calendar.json').write_text(json.dumps(table,separators=(',',':')),encoding='utf8')
