import re, unicodedata, csv, io, json, pandas as pd
txt=open('/mnt/user-data/uploads/ebca1cba-QUADRO_DE_SERVIDORES',encoding='utf-8').read()
secs=re.split(r'^## Sheet name: (.*)$',txt,flags=re.M)
sheets={secs[i]:secs[i+1] for i in range(1,len(secs),2)}
def norm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().upper()
    s=re.sub(r"[’'`]",' ',s); s=re.sub(r'[^A-Z ]',' ',s); return re.sub(r'\s+',' ',s).strip()
people=[]; setor=None; dirpeople=[]
for row in csv.reader(io.StringIO(sheets['Servidores'])):
    if not row: continue
    if row[0] and len(row)>1 and row[1] and not row[0].startswith('QUADRO') and ('ASSESSORIA' in row[1] or 'DIVIS' in row[1] or 'CEJUSC' in row[1]):
        setor=row[1].strip(); continue
    if row[0].startswith('DIREÇÃO'): setor='DIREÇÃO'; continue
    if setor=='DIREÇÃO' and row[0] and '(' in row[0]:
        people.append(dict(nome=row[0].split('(')[0].strip(),setor='DIREÇÃO',tipo='servidor')); continue
    if row[0]=='' and len(row)>1 and row[1] and not row[1].startswith('TELETRABALHO') and row[1]!='' and setor and setor!='DIREÇÃO':
        nm=row[1]
        if ' e ' in nm and ',' in nm:  # assessores compartilhados
            nm=nm.split('(')[0]
            for p in re.split(r',| e ',nm):
                if p.strip(): people.append(dict(nome=p.strip(),setor=setor,tipo='servidor'))
            continue
        nm=re.split(r'\(| - OFJ| - licença',nm)[0].strip()
        people.append(dict(nome=nm,setor=setor,tipo='OFJ' if 'OFJ' in row[1] else 'servidor'))
for row in list(csv.reader(io.StringIO(sheets['Estagiários'])))[2:]:
    if row and row[0]: people.append(dict(nome=row[0],setor='ESTAGIÁRIOS',tipo='estagiário',atuacao=row[5] if len(row)>5 else ''))
r=pd.DataFrame(people); r['n']=r.nome.map(norm); r=r.drop_duplicates('n')
print(len(r)); print(r.groupby(['setor','tipo']).size().to_string())
r.to_json('roster.json',orient='records',force_ascii=False)
