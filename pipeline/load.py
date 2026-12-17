import pandas as pd, glob
fs=sorted(glob.glob('/mnt/user-data/uploads/*Produtividade*.csv'))
dfs=[]
for f in fs:
    d=pd.read_csv(f,sep=';',dtype=str,encoding='utf-8-sig',keep_default_na=False)
    d['arq']=f[-11:-4]; dfs.append(d); print(f[-11:-4],len(d))
df=pd.concat(dfs,ignore_index=True)
df.columns=['proc','oj','dt','mov','desc','ident','codmov','ativ','serv','arq']
df['dt']=pd.to_datetime(df['dt'],format='%d/%m/%Y %H:%M:%S')
df.to_parquet('raw.parquet')
print(len(df), df.dt.min(), df.dt.max())
print('dup ident', df.duplicated(['ident','ativ','serv','dt','proc']).sum())
print(df.ativ.value_counts().to_string())
print(df.oj.value_counts().to_string())
print('servidores distintos', df.serv.nunique())
