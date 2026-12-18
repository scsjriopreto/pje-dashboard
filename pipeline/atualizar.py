"""Atualização incremental da produtividade.
Uso: SENHA_PAINEL='...' python3 pipeline/atualizar.py novo.json
  novo.json = saída de pipeline/coleta_sao.js: {"de":"AAAA-MM-DD","ate":"AAAA-MM-DD",
     "cel":[[dia,servidor,orgao,atividade,n],...], "proc":[[dia,servidor,n],...]}
  (servidor = nome como no SAO; orgao = texto do SAO; atividade = código "NN-...").
Decifra gestores/dados.enc.json, troca os dias de [de,ate], mantém só os últimos 12 meses,
regrava gestores/dados.enc.json e produtividade/dados.json. Nomes que não estão no quadro
são ignorados e listados (com nº de atos) para revisão."""
import json, os, sys, re, gzip, base64, datetime, collections
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ENC = os.path.join(R, 'gestores', 'dados.enc.json'); PUB = os.path.join(R, 'produtividade', 'dados.json')
senha = os.environ['SENHA_PAINEL'].encode()
MAP = {'02':0,'43':0,'44':1,'01':2,'04':3,'03':3,'05':4,'06':4,'07':4,'08':4,'09':4,'10':4,'33':5,'23':5,'48':6,'39':7,'15':7,'21':7,'20':7,'40':8,'22':9,
       '24':10,'28':10,'26':10,'27':10,'30':11,'29':11,'31':11,'14':12,'18':12,'13':12,'17':12,'19':12,'37':13,'42':13,'38':14,'45':14}
ESC = 16
def cat(a):
    c = a[:2]; return ESC if c == '49' else MAP.get(c, 15)
def ojs(o):
    m = re.match(r'(CON\d|LIQ\d|EXE\d|DAM|DIVEX) - ', o)
    if m: return m.group(1)
    return o.replace('Vara do Trabalho de ', 'VT ').replace('São José do Rio Preto', 'S.J. Rio Preto')
def key(salt): return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=600000).derive(senha)
E = json.load(open(ENC))
D = json.loads(gzip.decompress(AESGCM(key(base64.b64decode(E['salt']))).decrypt(base64.b64decode(E['iv']), base64.b64decode(E['ct']), None)))
N = json.load(open(sys.argv[1]))
de, ate = N['de'], N['ate']
PI = {n: i for i, n in enumerate(D['sao'])}
# células antigas por (dia, pessoa, oj, cat), fora do intervalo novo
cel = collections.Counter(); proc = {}
for d, p, o, c, n in D['cel']:
    dia = D['dias'][d]
    if not (de <= dia <= ate): cel[(dia, p, D['ojs'][o], c)] += n
for d, p, n in D['proc']:
    dia = D['dias'][d]
    if not (de <= dia <= ate): proc[(dia, p)] = n
fora = collections.Counter(); ojnovos = set(); IGN = set(D.get('ignorar', [])); ATE = D.get('ate', {})
for dia, s, o, a, n in N['cel']:
    if s not in PI:
        if s not in IGN: fora[s] += n
        continue
    if s in ATE and dia > ATE[s]: continue
    oo = ojs(o)
    if oo not in D['ojs']: ojnovos.add(oo)
    cel[(dia, PI[s], oo, cat(a))] += n
for dia, s, n in N['proc']:
    if s in PI and not (s in ATE and dia > ATE[s]): proc[(dia, PI[s])] = n
# janela de 12 meses
ult = max(k[0] for k in cel)
y, m = int(ult[:4]), int(ult[5:7]); m -= 11
while m <= 0: m += 12; y -= 1
ini = f'{y:04d}-{m:02d}-01'
cel = {k: v for k, v in cel.items() if k[0] >= ini}; proc = {k: v for k, v in proc.items() if k[0] >= ini}
OJL = D['ojs'] + sorted(ojnovos)
if ojnovos: D['grupos'].setdefault('Varas (audiências)', []).extend(sorted(ojnovos))
dias = sorted({k[0] for k in cel}); DI = {d: i for i, d in enumerate(dias)}; OI = {o: i for i, o in enumerate(OJL)}
meses = sorted({d[:7] for d in dias})
D.update(dias=dias, meses=meses, inicio=dias[0], fim=dias[-1], ojs=OJL, consulta=datetime.date.today().strftime('%d/%m/%Y'),
         cel=[[DI[d], p, OI[o], c, n] for (d, p, o, c), n in sorted(cel.items())],
         proc=[[DI[d], p, n] for (d, p), n in sorted(proc.items())])
# painel aberto (sem pessoas)
pc = collections.Counter(); at = collections.defaultdict(set); atsc = collections.defaultdict(set)
for (d, p, o, c), n in cel.items():
    pc[(DI[d], OI[o], c)] += n
    if c != ESC: at[(d[:7], o)].add(p); atsc[d[:7]].add(p)
pub = {k: D[k] for k in ('inicio', 'fim', 'consulta', 'cats', 'grupos', 'ojs', 'dias', 'meses')}
pub['cel'] = [[d, o, c, n] for (d, o, c), n in sorted(pc.items())]
pub['ativos'] = {o: [len(at[(m, o)]) for m in meses] for o in OJL}
pub['ativos_sc'] = [len(atsc[m]) for m in meses]
pub['pessoas'] = len({p for (d, p, o, c), n in cel.items() if c != ESC})
json.dump(pub, open(PUB, 'w'), ensure_ascii=False, separators=(',', ':'))
raw = gzip.compress(json.dumps(D, ensure_ascii=False, separators=(',', ':')).encode(), 9)
salt, iv = os.urandom(16), os.urandom(12)
b = lambda x: base64.b64encode(x).decode()
json.dump({'v': 1, 'kdf': 'PBKDF2-SHA256', 'iter': 600000, 'salt': b(salt), 'iv': b(iv), 'ct': b(AESGCM(key(salt)).encrypt(iv, raw, None))}, open(ENC, 'w'))
tot = sum(n for (d, p, o, c), n in cel.items() if c != ESC and de <= d <= ate)
print(f'OK: {de} a {ate}: {tot} atos (sem escaninho) | painel de {dias[0]} a {dias[-1]}')
grandes = [(s, n) for s, n in fora.most_common() if n >= 300]
if grandes: print('Fora do quadro (>=300 atos, revisar):', '; '.join(f'{s} ({n})' for s, n in grandes))
if ojnovos: print('Órgãos julgadores novos:', ', '.join(sorted(ojnovos)))
