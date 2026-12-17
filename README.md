# Painéis da Secretaria Conjunta de São José do Rio Preto (TRT15)

Desenvolvido pela Secretaria Conjunta de São José do Rio Preto.

| Página | Conteúdo | Acesso |
|---|---|---|
| `produtividade/` | Atos por unidade (CON, LIQ, EXE, DAM/DIVEX, Varas), por dia, mês e últimos 12 meses — sem pessoas nem processos | aberto |
| `estatisticas/` | e-Gestão das 13 Varas: recebidos, solucionados, pendentes, extinções | aberto |
| `gestores/` | Produtividade por pessoa (sem processos) | dados criptografados (AES-GCM, chave derivada da senha por PBKDF2-SHA256, 600 mil iterações); só os gestores têm a senha |

## Atualização

Fonte da produtividade: PJe/SAO, relatório SAO15-RPT2 (filtro SC São José do Rio Preto), exportado por mês.
Os CSVs brutos e a senha **nunca** são versionados (ver `.gitignore`).

```bash
cd pipeline
python3 load.py        # lê os CSVs do SAO e gera raw.parquet
python3 roster.py      # lê o quadro de servidores/estagiários
python3 agg.py         # gera publico.json e pessoas.json
cp publico.json ../produtividade/dados.json
SENHA_PAINEL='...' python3 cripto.py pessoas.json ../gestores/dados.enc.json
# estatísticas: python3 extrair_mes.py AAAA-MM <pdf VT_Conhecimento> <pdf VT_Execucao>
```
