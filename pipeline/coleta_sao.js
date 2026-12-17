// Rodar no console/javascript_tool da página https://pje.trt15.jus.br/sao/execucao/SAO15-RPT2 (logado).
// Defina window.__DE='AAAA-MM-DD' e window.__ATE='AAAA-MM-DD' antes. Agrega no navegador
// (sem números de processo) e deixa o resultado comprimido em window.__OUT (base64 de gzip do JSON),
// com o status em window.__ST. Leia em pedaços: window.__OUT.slice(i, i+40000).
(async()=>{
 const SC="56,74,98,99,103,120,136,164,165,166,167,182,190,328,347,351,355,359,383,386,397,413,414";
 const iso=d=>d.toISOString().slice(0,10), add=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d)};
 const q=async(a,b,pag)=>{const r=await fetch('/pje-sao-api/api/consultas/SAO15-RPT2/execucoes',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','Accept':'application/json, text/plain, */*'},
   body:JSON.stringify({parametros:[{name:':SAO15-DATA_INICIAL',value:a+'T03:00:00.000Z'},{name:':SAO15-DATA_FINAL',value:b+'T03:00:00.000Z'},{name:':SAO15-ORGAO_JULGADOR_TODOS'},{name:':SAO15-SEC_CONJUNTA',value:SC},{name:':SAO15-SERVIDOR'}],pagina:pag,tamanhoPagina:100000,ascendente:true,campoOrdenacaoData:false})});
   if(r.status!==200)throw new Error('status '+r.status);return r.json()};
 window.__ST={log:[],done:false,err:null};const cel=new Map(),pr=new Map();
 try{ for(let a=window.__DE;a<=window.__ATE;a=add(a,7)){ let b=add(a,6); if(b>window.__ATE)b=window.__ATE;
   let pag=1,more=true; while(more){ const j=await q(a,b,pag);
     for(const t of j.tuplas){const v=t.colunas.map(c=>c.valor??''); // Processo, OJ, Data, Mov, Desc, Id, CodMov, Atividade, Servidor
       const dia=v[2].slice(6,10)+'-'+v[2].slice(3,5)+'-'+v[2].slice(0,2), k=dia+'\t'+v[8]+'\t'+v[1]+'\t'+v[7];
       cel.set(k,(cel.get(k)||0)+1);
       if(!v[7].startsWith('49')){const kp=dia+'\t'+v[8];if(!pr.has(kp))pr.set(kp,new Set());pr.get(kp).add(v[0])}}
     window.__ST.log.push(`${a}..${b} p${pag}: ${j.tuplas.length}`); more=j.possuiMaisPagina; pag++; } }
   const out={de:window.__DE,ate:window.__ATE,cel:[...cel].map(([k,n])=>[...k.split('\t'),n]),proc:[...pr].map(([k,s])=>[...k.split('\t'),s.size])};
   const gz=await new Response(new Blob([JSON.stringify(out)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
   let s='';const u=new Uint8Array(gz);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));
   window.__OUT=btoa(s); window.__ST.done=true; window.__ST.tam=window.__OUT.length;
 }catch(e){window.__ST.err=String(e)}
})();
