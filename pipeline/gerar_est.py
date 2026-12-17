"""Gera estatisticas/dados.json (últimos 12 meses, Varas da SC São José do Rio Preto)
a partir de pipeline/base/serie.json. Uso: python3 pipeline/gerar_est.py"""
import json, os, sys, datetime
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from scmap import c2sc
s = json.load(open(os.path.join(AQUI, 'base', 'serie.json')))
MS = sorted(s)[-12:]
city = lambda v: v.rsplit(' - ', 1)[0]
def nome(v):
    c, n = v.rsplit(' - ', 1)
    return (f"{int(n[:2])}ª VT " if sum(1 for x in s[MS[-1]] if city(x) == c) > 1 else "VT ") + c
V = sorted([v for v in s[MS[-1]] if c2sc.get(city(v)) == 'São José do Rio Preto'], key=lambda v: (city(v) != 'São José do Rio Preto', v))
K = ['rec', 'sol', 'pend', 'liq', 'exf']
out = {'meses': MS, 'varas': [nome(v) for v in V], 'ind': K,
       'dados': {nome(v): {k: [s[m].get(v, {}).get(k, 0) for m in MS] for k in K} for v in V},
       'trt': {k: [sum(r[k] for r in s[m].values()) for m in MS] for k in K},
       'nvaras_trt': len(s[MS[-1]]),
       'fonte': 'e-Gestão — e-mail "Estatística do 1º Grau" (Coordenadoria de Estatística e Pesquisa)',
       'gerado': datetime.date.today().strftime('%d/%m/%Y')}
json.dump(out, open(os.path.join(AQUI, '..', 'estatisticas', 'dados.json'), 'w'), ensure_ascii=False)
print('ok', MS[0], '->', MS[-1], len(V), 'varas')
