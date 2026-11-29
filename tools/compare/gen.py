import random, json
random.seed(7)
cases=[]
for _ in range(300):
    y=random.randint(1950,2030); m=random.randint(1,12); d=random.randint(1,28)
    cases.append([y,m,d,random.randint(0,23),random.choice([0,10,30,50])])
json.dump(cases, open('cases.json','w'))
