import json
from sajupy import calculate_saju
H={'甲':'갑','乙':'을','丙':'병','丁':'정','戊':'무','己':'기','庚':'경','辛':'신','壬':'임','癸':'계',
'子':'자','丑':'축','寅':'인','卯':'묘','辰':'진','巳':'사','午':'오','未':'미','申':'신','酉':'유','戌':'술','亥':'해'}
k=lambda s:''.join(H[c] for c in s)
cs=json.load(open('cases.json')); ms=json.load(open('mans.json'))
diff=[]; names=['년','월','일','시']
for c,m in zip(cs,ms):
    r=calculate_saju(*c)
    s=[k(r['year_pillar']),k(r['month_pillar']),k(r['day_pillar']),k(r['hour_pillar'])]
    d=[names[i] for i in range(4) if s[i]!=m[i]]
    if d: diff.append((c,m,s,d))
print('총',len(cs),'건, 다른 건수',len(diff))
from collections import Counter
print(Counter(x for *_,d in diff for x in d))
for c,m,s,d in diff[:12]: print(c,'mans',m,'saju',s,d)
