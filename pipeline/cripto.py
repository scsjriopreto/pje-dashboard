"""Uso: python3 cripto.py pessoas.json saida.json  (senha lida de SENHA_PAINEL ou do arquivo .senha)"""
import os,sys,json,gzip,base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
ITER=600000
senha=os.environ.get('SENHA_PAINEL') or open('.senha').read().strip()
raw=gzip.compress(open(sys.argv[1],'rb').read(),9)
salt=os.urandom(16); iv=os.urandom(12)
key=PBKDF2HMAC(algorithm=hashes.SHA256(),length=32,salt=salt,iterations=ITER).derive(senha.encode())
ct=AESGCM(key).encrypt(iv,raw,None)
b=lambda x: base64.b64encode(x).decode()
json.dump({'v':1,'kdf':'PBKDF2-SHA256','iter':ITER,'salt':b(salt),'iv':b(iv),'ct':b(ct)},open(sys.argv[2],'w'))
print('ok',len(raw),'bytes gz ->',os.path.getsize(sys.argv[2]))
