/* Painel dos gestores — decifra os dados no navegador (PBKDF2-SHA256 + AES-GCM) */
(()=>{
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function abrir(senha){
  const E=await (await fetch('dados.enc.json',{cache:'no-store'})).json();
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(senha),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(E.salt),iterations:E.iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
  const gz=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(E.iv)},key,b64(E.ct));
  const txt=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(txt);
}
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}},del:k=>{try{sessionStorage.removeItem(k)}catch(e){}}};
const f=document.getElementById('f'),err=document.getElementById('err'),btn=document.getElementById('btn');
async function tentar(senha,lembrar){
  btn.disabled=true;btn.textContent='Abrindo…';err.textContent='';
  try{const D=await abrir(senha);if(lembrar)ss.set('pg',senha);document.getElementById('gate').classList.add('hidden');document.getElementById('app').classList.remove('hidden');document.getElementById('nav').classList.remove('hidden');document.getElementById('sair').classList.remove('hidden');Painel(D)}
  catch(e){err.textContent=e&&e.name==='OperationError'?'Senha incorreta.':'Não foi possível abrir os dados ('+(e&&e.message||e)+').';ss.del('pg')}
  btn.disabled=false;btn.textContent='Abrir painel';
}
f.onsubmit=e=>{e.preventDefault();tentar(document.getElementById('pw').value,document.getElementById('lembrar').checked)};
document.getElementById('sair').onclick=e=>{e.preventDefault();ss.del('pg');location.hash='';location.reload()};
const lem=ss.get('pg');if(lem)tentar(lem,true);

function Painel(D){
  const {fmt,fmt1,pct,tip,upd,GRID,INK,MAIN,GCOL}=Core;
  const C=Core.cal(D),NP=D.pessoas.length;
  const S=D.pessoas.map(()=>Core.series(C.nd,C.nm));
  for(const [d,p,o,c,n] of D.cel)Core.push(S[p],C,d,c,n);
  const PR=D.pessoas.map(()=>new Float64Array(C.nd));
  for(const [d,p,n] of D.proc)PR[p][d]=n;
  document.getElementById('pill-periodo').textContent='Dados de '+D.inicio.split('-').reverse().join('/')+' a '+D.fim.split('-').reverse().join('/');
  document.getElementById('pill-fonte').textContent='PJe/SAO · consulta em '+D.consulta;
  const grpOf=o=>Object.keys(D.grupos).find(g=>D.grupos[g].includes(o));
  const ss2=document.getElementById('sel-setor'),sp=document.getElementById('sel-pes'),sper=document.getElementById('sel-per');
  const setores=[...new Set(D.pessoas.map(p=>p.setor))].sort((a,b)=>a.localeCompare(b,'pt'));
  ss2.innerHTML='<option value="*">Todos os setores</option>'+setores.map(s=>`<option>${s}</option>`).join('');
  Core.fillPeriods(sper,D,C);
  const ordemNome=[...Array(NP).keys()].sort((a,b)=>D.pessoas[a].nome.localeCompare(D.pessoas[b].nome,'pt'));
  function fillPes(){const st=ss2.value,cur=sp.value;
    sp.innerHTML='<option value="*">Todas as pessoas do setor</option>'+ordemNome.filter(i=>st==='*'||D.pessoas[i].setor===st).map(i=>`<option value="${i}">${D.pessoas[i].nome}${D.pessoas[i].tipo==='estagiário'?' (estag.)':''}</option>`).join('');
    if([...sp.options].some(o=>o.value===cur))sp.value=cur;}
  fillPes();
  const h=decodeURIComponent(location.hash.slice(1)).split('|');
  if(h[0]&&[...ss2.options].some(x=>x.value===h[0])){ss2.value=h[0];fillPes()}
  if(h[1]&&[...sp.options].some(x=>x.value===h[1]))sp.value=h[1];
  if(h[2]&&[...sper.options].some(x=>x.value===h[2]))sper.value=h[2];
  ss2.onchange=()=>{fillPes();sp.value='*';render()};sp.onchange=sper.onchange=render;
  const SCALL=[...Array(NP).keys()].reduce((a,i)=>Core.add(a,S[i]),Core.series(C.nd,C.nm));
  let sortK='nome',sortAsc=true;

  function linhas(idxs,p){
    const ms=new Set(Core.perMonths(C,p));
    return idxs.map(i=>{const u=Core.summarize(S[i],C,p);let dias=0,proc=0;
      u.days.forEach(d=>{if(S[i].dia[d]>0){dias++;proc+=PR[i][d]}});
      const ci=u.cat.reduce((a,v,j)=>v>u.cat[a]?j:a,0);
      return {i,nome:D.pessoas[i].nome,setor:D.pessoas[i].setor,tipo:D.pessoas[i].tipo,tot:u.tot,dias,media:dias?u.tot/dias:0,proc:dias?proc/dias:0,esc:u.esc,ativ:u.tot?D.cats[ci]:'—'}});
  }
  function render(){
    const st=ss2.value,pv=sp.value,p=sper.value,per=Core.perLabel(D,C,p);
    const idxs=pv!=='*'?[+pv]:ordemNome.filter(i=>st==='*'||D.pessoas[i].setor===st);
    const s=idxs.reduce((a,i)=>Core.add(a,S[i]),Core.series(C.nd,C.nm));
    const u=Core.summarize(s,C,p),ut=Core.uteis(C,SCALL,u.days);
    const L=linhas(idxs,p),com=L.filter(x=>x.tot>0);
    const quem=pv!=='*'?D.pessoas[+pv].nome:(st==='*'?'toda a Secretaria Conjunta':st);
    const ci=u.cat.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);
    const diasP=com.reduce((a,x)=>a+x.dias,0),procP=com.reduce((a,x)=>a+x.proc*x.dias,0);
    document.getElementById('kpis').innerHTML=`
      <div class="kpi"><div class="lbl">Total de atos</div><div class="val">${fmt(u.tot)}</div><div class="sub">${per}</div></div>
      ${pv==='*'?`<div class="kpi"><div class="lbl">Pessoas com atos</div><div class="val">${com.length}</div><div class="sub">de ${idxs.length} no ${st==='*'?'quadro':'setor'}</div></div>`:`<div class="kpi"><div class="lbl">Dias com atos</div><div class="val">${com[0]?com[0].dias:0}</div><div class="sub">de ${ut.length} dias úteis no período</div></div>`}
      <div class="kpi"><div class="lbl">Atos por dia com atos</div><div class="val">${diasP?fmt1(u.tot/diasP):'—'}</div><div class="sub">${pv==='*'?'média por pessoa':'média nos dias com atos'}</div></div>
      <div class="kpi"><div class="lbl">Processos por dia</div><div class="val">${diasP?fmt1(procP/diasP):'—'}</div><div class="sub">processos distintos, média${pv==='*'?' por pessoa':''}</div></div>
      <div class="kpi"><div class="lbl">Atividade principal</div><div class="val" style="font-size:1.2rem">${u.tot?D.cats[ci[0][1]]:'—'}</div><div class="sub">${u.tot?pct(ci[0][0]/u.tot)+' dos atos':''}</div></div>
      <div class="kpi muted"><div class="lbl">Escaninho (fora do total)</div><div class="val">${fmt(u.esc)}</div><div class="sub">só informativo</div></div>`;
    const sem=L.filter(x=>x.tot===0).length;
    document.getElementById('destaque').innerHTML=`<strong>${quem[0].toUpperCase()+quem.slice(1)}</strong> — ${per}: ${fmt(u.tot)} atos${pv==='*'?` de ${com.length} pessoas`:''}.${pv==='*'&&sem?` ${sem} ${sem>1?'pessoas não têm':'pessoa não tem'} atos registrados no período (férias, afastamento, outra atribuição ou entrada/saída do quadro).`:''}`;
    // tabela
    document.getElementById('pes-lead').textContent=`Uma linha por pessoa — ${per}. Clique no cabeçalho para ordenar e numa linha para ver os gráficos daquela pessoa.`;
    const cols=[['nome','Nome','l'],['setor','Setor','l'],['tot','Atos'],['dias','Dias com atos'],['media','Atos/dia'],['proc','Processos/dia'],['ativ','Atividade principal','l'],['esc','Escaninho*']];
    L.sort((a,b)=>{const x=a[sortK],y=b[sortK];const r=typeof x==='string'?x.localeCompare(y,'pt'):x-y;return sortAsc?r:-r});
    let t='<tr>'+cols.map(c=>`<th class="sort ${c[2]||''}" data-k="${c[0]}">${c[1]}${sortK===c[0]?(sortAsc?' ▲':' ▼'):''}</th>`).join('')+'</tr>';
    L.forEach(x=>t+=`<tr class="click ${pv===String(x.i)?'sel':''}" data-i="${x.i}"><td class="l">${x.nome}${x.tipo==='estagiário'?' <span style="color:var(--muted)">(estag.)</span>':''}</td><td class="l">${x.setor}</td><td><strong>${fmt(x.tot)}</strong></td><td>${x.dias}</td><td>${x.dias?fmt1(x.media):'—'}</td><td>${x.dias?fmt1(x.proc):'—'}</td><td class="l">${x.ativ}</td><td class="esc">${fmt(x.esc)}</td></tr>`);
    if(L.length>1)t+=`<tr class="tot"><td class="l">Total</td><td></td><td>${fmt(u.tot)}</td><td>${diasP}</td><td>${diasP?fmt1(u.tot/diasP):'—'}</td><td>${diasP?fmt1(procP/diasP):'—'}</td><td></td><td class="esc">${fmt(u.esc)}</td></tr>`;
    const tb=document.getElementById('tbl');tb.innerHTML=t;
    tb.querySelectorAll('th.sort').forEach(th=>th.onclick=()=>{const k=th.dataset.k;if(sortK===k)sortAsc=!sortAsc;else{sortK=k;sortAsc=!['tot','dias','media','proc','esc'].includes(k)}render()});
    tb.querySelectorAll('tr[data-i]').forEach(tr=>tr.onclick=()=>{sp.value=tr.dataset.i;if(sp.value!==tr.dataset.i){ss2.value='*';fillPes();sp.value=tr.dataset.i}render();document.getElementById('diario').scrollIntoView({behavior:'smooth'})});
    // gráficos
    const media=ut.length?ut.reduce((a,d)=>a+s.dia[d],0)/ut.length:0;
    document.getElementById('diario-lead').textContent=`Atos por dia — ${quem}, ${per}. Barras cinza são fins de semana; a linha tracejada é a média por dia útil (${fmt(media)}).`;
    document.getElementById('mensal-lead').textContent=`Atos por mês — ${quem}, últimos 12 meses.${C.parcial?' * Mês corrente parcial.':''}`;
    document.getElementById('ativ-lead').textContent=`Distribuição entre os 16 tipos de atividade — ${per}.`;
    Core.chartDia('c-dia',C,s,u,u.days,media);
    Core.chartMes('c-mes',C,u,u.ms);
    Core.chartAtiv('c-ativ',D,u.cat,u.tot||1);
    const set=new Set(idxs),ms=new Set(u.ms),oj=new Float64Array(D.ojs.length);
    for(const [d,pp,o,c,n] of D.cel)if(c!==Core.ESC&&set.has(pp)&&ms.has(C.dm[d]))oj[o]+=n;
    const ord=[...oj].map((v,i)=>[v,i]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
    upd('c-oj',{type:'bar',data:{labels:ord.map(x=>D.ojs[x[1]]),datasets:[{data:ord.map(x=>x[0]),backgroundColor:ord.map(x=>GCOL[grpOf(D.ojs[x[1]])]),borderRadius:{topRight:4,bottomRight:4},borderSkipped:'left',maxBarThickness:22}]},
      options:{indexAxis:'y',maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:tip({label:c=>fmt(c.parsed.x)+' atos ('+pct(c.parsed.x/(u.tot||1))+')'})},
        scales:{x:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}},y:{grid:{display:false},ticks:{color:INK}}}}});
    history.replaceState(null,'','#'+encodeURIComponent(st+'|'+pv+'|'+p));
  }
  render();
}
})();
