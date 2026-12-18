import pandas as pd, json, re, datetime as dt
from roster import norm
EXTRA={}  # pessoas fora do organograma: pipeline/incluir.json (não versionado)
try: EXTRA.update({k:tuple(v) for k,v in json.load(open('incluir.json')).items()})
except FileNotFoundError: pass
CATS=["Atas/Audiências","Conclusão","Despachos","Decisões","Sentenças","Certidões","Retificação","Pagamentos/Alvarás","Sobrestamento","Perícias","Pesquisas patrimoniais","Cálculos","Comunicações","Mudança de fase/classe","Arquivamentos","Outras atividades"]
MAP={'02':0,'43':0,'44':1,'01':2,'04':3,'03':3,'05':4,'06':4,'07':4,'08':4,'09':4,'10':4,'33':5,'23':5,'48':6,'39':7,'15':7,'21':7,'20':7,'40':8,'22':9,
 '24':10,'28':10,'26':10,'27':10,'30':11,'29':11,'31':11,'14':12,'18':12,'13':12,'17':12,'19':12,'37':13,'42':13,'38':14,'45':14}
ESC=16
r=pd.read_json('roster_match.json'); r=r[r.serv.notna()]
SETOR=dict(zip(r.serv,r.setor)); TIPO=dict(zip(r.serv,r.tipo))
ATE={}
for k,(st,tp,*r) in EXTRA.items():
    SETOR[k]=st; TIPO[k]=tp
    if r: ATE[k]=r[0]  # conta só até esta data (inclusive)
df=pd.read_parquet('raw.parquet',columns=['proc','oj','dt','ativ','serv'])
n0=len(df); IGN=sorted(set(df.serv)-set(SETOR)); df=df[df.serv.isin(SETOR)].copy()
for k,a in ATE.items(): df=df[~((df.serv==k)&(df.dt.dt.strftime('%Y-%m-%d')>a))]
def ojs(o):
    m=re.match(r'(CON\d|LIQ\d|EXE\d|DAM|DIVEX) - ',o)
    if m: return m.group(1)
    o=o.replace('Vara do Trabalho de ','VT ').replace('São José do Rio Preto','S.J. Rio Preto')
    return o
df['o']=df.oj.map(ojs)
code=df.ativ.str[:2]
df['c']=code.map(MAP).fillna(15).astype(int); df.loc[code=='49','c']=ESC
df['d']=df.dt.dt.strftime('%Y-%m-%d')
GR={'CON':['CON1','CON2'],'LIQ':['LIQ1','LIQ2'],'EXE':['EXE1','EXE2','EXE3','EXE4'],'DAM/DIVEX':['DAM','DIVEX']}
varas=sorted([o for o in df.o.unique() if not any(o in v for v in GR.values())],key=lambda x:(not x.endswith('Rio Preto'),x))
GR['Varas (audiências)']=varas
OJL=[o for g in GR.values() for o in g]
days=sorted(df.d.unique()); DI={d:i for i,d in enumerate(days)}; OI={o:i for i,o in enumerate(OJL)}
# public
a=df.groupby(['d','o','c']).size().reset_index(name='n')
pub_cells=[[DI[x.d],OI[x.o],int(x.c),int(x.n)] for x in a.itertuples()]
# ativos por mês por OJ (contagem de pessoas, sem nomes)
df['m']=df.d.str[:7]; ne=df[df.c!=ESC]
at=ne.groupby(['m','o']).serv.nunique().reset_index()
meses=sorted(df.m.unique())
ativos={o:[0]*len(meses) for o in OJL}
for x in at.itertuples(): ativos[x.o][meses.index(x.m)]=int(x.serv)
atsc=[int(ne[ne.m==m].serv.nunique()) for m in meses]
cons=dt.date.today().strftime('%d/%m/%Y')
meta=dict(inicio=days[0],fim=days[-1],consulta=cons,cats=CATS+['Escaninho'],grupos=GR,ojs=OJL,dias=days,meses=meses)
pub=dict(meta,cel=pub_cells,ativos=ativos,ativos_sc=atsc,pessoas=int(ne.serv.nunique()),
  total_relatorio=n0)
json.dump(pub,open('publico.json','w'),ensure_ascii=False,separators=(',',':'))
# pessoas
P=sorted(df.serv.unique()); PI={p:i for i,p in enumerate(P)}
b=df.groupby(['d','serv','o','c']).size().reset_index(name='n')
pcel=[[DI[x.d],PI[x.serv],OI[x.o],int(x.c),int(x.n)] for x in b.itertuples()]
pp=ne.groupby(['d','serv']).proc.nunique().reset_index(name='n')
pproc=[[DI[x.d],PI[x.serv],int(x.n)] for x in pp.itertuples()]
def tit(s): return ' '.join(w.capitalize() if w.lower() not in ('de','da','do','dos','das','e') else w.lower() for w in s.split())
CURTO={'DIREÇÃO':'Direção','ASSESSORIA/DIVISÃO DE ATENDIMENTO e ADMINISTRAÇÃO':'Atendimento e Administração','ASSESSORIA DE CONHECIMENTO I (TRIAGEM ATÉ 1ª AUD)':'Conhecimento I – Triagem e audiências','ASSESSORIA DE CONHECIMENTO I (PAUTA/CONTROLE DE PERICIAS)':'Conhecimento I – Pauta e perícias','ASSESSORIA DE CONHECIMENTO II (PÓS INSTRUÇÃO ATÉ TRANSITO)':'Conhecimento II – Pós-instrução','ASSESSORIA DE LIQUIDAÇÃO I':'Liquidação I','ASSESSORIA DE LIQUIDAÇÃO II e DIV. LIQUIDAÇÃO':'Liquidação II e Div. de Liquidação','ASSESSORIA DE EXECUÇÃO I':'Execução I','ASSESSORIA DE EXECUÇÃO II':'Execução II','ASSESSORIA DE EXECUÇÃO III - HASTA':'Execução III – Hasta','ASSESSORIA DE EXECUÇÃO III - GRANDES DEVEDORES':'Execução III – Grandes devedores','ASSESSORIA DE EXECUÇÃO IV':'Execução IV','DIVISÃO DE APOIO AOS MAGISTRADOS':'DAM','DIVISÃO DE EXECUÇÃO - DIVEX':'DIVEX','CEJUSC':'CEJUSC','ESTAGIÁRIOS':'Estagiários','Não consta do organograma':'Não consta do organograma'}
pes=[dict(nome=tit(p),setor=CURTO.get(SETOR[p].strip(),SETOR[p]),tipo=TIPO[p]) for p in P]
priv=dict(meta,pessoas=pes,sao=list(P),ignorar=IGN,ate=ATE,cel=pcel,proc=pproc)
json.dump(priv,open('pessoas.json','w'),ensure_ascii=False,separators=(',',':'))
print('linhas SC',len(df),'de',n0,'| sem esc',len(ne),'| pessoas',len(P),'| cells',len(pub_cells),len(pcel),len(pproc))
print(df.groupby('o').size().reindex(OJL).to_string())
