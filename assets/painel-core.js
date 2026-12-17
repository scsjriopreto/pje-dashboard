/* Núcleo comum dos painéis de produtividade — SC São José do Rio Preto */
const Core=(()=>{
  const MESN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const fmt=n=>Math.round(n).toLocaleString('pt-BR');
  const fmt1=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1});
  const pct=x=>(x*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const GCOL={"CON":"#257de0","LIQ":"#f47230","EXE":"#00b894","DAM/DIVEX":"#f2a600","Varas (audiências)":"#8e6bd1"};
  const MAIN="#257de0",INK="#2d4470",MUTED="#5e7099",GRID="rgba(10,22,40,.08)",GOLD="#c9a84c";
  const ESC=15,NC=15;
  if(window.Chart){Chart.defaults.font.family="'DM Sans',system-ui,sans-serif";Chart.defaults.color=MUTED;}
  const tip=extra=>({backgroundColor:'#0a1628',titleColor:'#fff',bodyColor:'#e8ecf4',padding:10,cornerRadius:6,displayColors:false,callbacks:extra||{}});
  const charts={};
  function upd(id,cfg){
    if(charts[id]){const c=charts[id];if(cfg.type&&c.config.type!==cfg.type){c.destroy();delete charts[id];}else{c.data=cfg.data;c.options=cfg.options;c.update();return c}}
    return charts[id]=new Chart(document.getElementById(id),Object.assign({type:'bar'},cfg));
  }
  // Metadados de calendário
  function cal(D){
    const nd=D.dias.length,nm=D.meses.length;
    const dm=new Int16Array(nd),wd=new Int8Array(nd);
    D.dias.forEach((s,i)=>{dm[i]=D.meses.indexOf(s.slice(0,7));wd[i]=new Date(s+'T12:00:00').getDay();});
    const mlab=D.meses.map(m=>MESN[+m.slice(5)-1]+'/'+m.slice(2,4));
    const last=D.fim, lastM=D.meses[nm-1];
    const fimMes=new Date(+lastM.slice(0,4),+lastM.slice(5),0).getDate();
    const parcial=+last.slice(8)<fimMes;
    if(parcial) mlab[nm-1]+='*';
    const dlab=D.dias.map(s=>s.slice(8)+'/'+s.slice(5,7));
    return {nd,nm,dm,wd,mlab,dlab,parcial};
  }
  // Acumula células em séries por chave
  function series(nd,nm){return {dia:new Float64Array(nd),esc:new Float64Array(nd),cm:new Float64Array(nm*NC),escm:new Float64Array(nm)}}
  function add(s,t){for(const k in s){const a=s[k],b=t[k];for(let i=0;i<a.length;i++)a[i]+=b[i]}return s}
  function push(s,C,d,c,n){if(c===ESC){s.esc[d]+=n;s.escm[C.dm[d]]+=n}else{s.dia[d]+=n;s.cm[C.dm[d]*NC+c]+=n}}
  // Período: 'U12' = últimos 12 meses; senão índice do mês
  function perMonths(C,p){if(p==='U12'){const a=[];for(let m=Math.max(0,C.nm-12);m<C.nm;m++)a.push(m);return a}return [+p]}
  function summarize(s,C,p){
    const ms=perMonths(C,p),set=new Set(ms);
    let tot=0,esc=0;const cat=Array(NC).fill(0),mon=Array(C.nm).fill(0),days=[];
    for(let m=0;m<C.nm;m++)for(let c=0;c<NC;c++)mon[m]+=s.cm[m*NC+c];
    ms.forEach(m=>{for(let c=0;c<NC;c++)cat[c]+=s.cm[m*NC+c];esc+=s.escm[m]});
    for(let d=0;d<C.nd;d++)if(set.has(C.dm[d]))days.push(d);
    tot=cat.reduce((a,b)=>a+b,0);
    return {ms,days,tot,esc,cat,mon};
  }
  // dias úteis com atividade na SC (seg-sex e com algum ato)
  function uteis(C,sc,days){return days.filter(d=>C.wd[d]>0&&C.wd[d]<6&&sc.dia[d]>0)}
  function perLabel(D,C,p){return p==='U12'?`últimos 12 meses (${C.mlab[Math.max(0,C.nm-12)].replace('*','')} a ${C.mlab[C.nm-1].replace('*','')})`:C.mlab[+p].replace('*','')+(C.parcial&&+p===C.nm-1?' (parcial, até '+D.fim.split('-').reverse().slice(0,2).join('/')+')':'')}
  function fillPeriods(sel,D,C){
    let o='<option value="U12">Últimos 12 meses (acumulado)</option>';
    for(let m=C.nm-1;m>=0;m--)o+=`<option value="${m}">${C.mlab[m].replace('*','')}${C.parcial&&m===C.nm-1?' (parcial)':''}</option>`;
    sel.innerHTML=o;
  }
  // Gráficos padrão
  function chartDia(id,C,s,u,days,media){
    const lab=days.map(d=>C.dlab[d]),val=days.map(d=>s.dia[d]);
    const col=days.map(d=>(C.wd[d]===0||C.wd[d]===6)?'#b9c3d6':MAIN);
    upd(id,{data:{labels:lab,datasets:[
      {type:'bar',label:'Atos',data:val,backgroundColor:col,borderRadius:2,maxBarThickness:28,order:2},
      {type:'line',label:'Média por dia útil',data:days.map(()=>Math.round(media)),borderColor:INK,borderWidth:2,borderDash:[6,4],pointRadius:0,pointHitRadius:0,order:1}]},
      options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
        plugins:{legend:{display:false},tooltip:tip({title:c=>{const d=days[c[0].dataIndex];return ['dom','seg','ter','qua','qui','sex','sáb'][C.wd[d]]+', '+C.dlab[d]+'/'+String(C.mlab[C.dm[d]]).slice(4,6)},label:c=>c.dataset.label+': '+fmt(c.parsed.y)})},
        scales:{x:{grid:{display:false},ticks:{maxRotation:0,autoSkip:true,maxTicksLimit:days.length>40?14:31}},y:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}}}}});
  }
  function chartMes(id,C,u,ms){
    const set=new Set(ms),all=ms.length>1;
    const idx=[...Array(C.nm).keys()].slice(-12);
    const val=idx.map(m=>u.mon[m]);
    upd(id,{data:{labels:idx.map(m=>C.mlab[m]),datasets:[{type:'bar',label:'Atos',data:val,backgroundColor:idx.map(m=>all||set.has(m)?MAIN:MAIN+'55'),borderRadius:{topLeft:4,topRight:4},borderSkipped:'bottom',maxBarThickness:46}]},
      options:{maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:tip({label:c=>fmt(c.parsed.y)+' atos'})},
        scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}}}}});
  }
  function chartAtiv(id,D,cat,tot){
    const ord=cat.map((v,i)=>[v,i]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
    upd(id,{type:'bar',data:{labels:ord.map(x=>D.cats[x[1]]),datasets:[{data:ord.map(x=>x[0]),backgroundColor:MAIN,borderRadius:{topRight:4,bottomRight:4},borderSkipped:'left',maxBarThickness:22}]},
      options:{indexAxis:'y',maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:tip({label:c=>fmt(c.parsed.x)+' atos ('+pct(c.parsed.x/tot)+')'})},
        scales:{x:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}},y:{grid:{display:false},ticks:{color:INK}}}}});
  }
  return {MESN,fmt,fmt1,pct,GCOL,MAIN,INK,MUTED,GRID,GOLD,ESC,NC,tip,upd,charts,cal,series,add,push,perMonths,summarize,uteis,perLabel,fillPeriods,chartDia,chartMes,chartAtiv};
})();

/* Painel por unidade (sem pessoas) */
function PainelUnidades(D){
  const {fmt,fmt1,pct,GCOL,tip,upd,charts,GRID,INK}=Core;
  const C=Core.cal(D);
  const S=D.ojs.map(()=>Core.series(C.nd,C.nm));
  for(const [d,o,c,n] of D.cel)Core.push(S[o],C,d,c,n);
  const grpOf=o=>Object.keys(D.grupos).find(g=>D.grupos[g].includes(o));
  const keyOjs=k=>k==='SC'?D.ojs:(D.grupos[k]||[k]);
  const unitS=k=>keyOjs(k).reduce((a,o)=>Core.add(a,S[D.ojs.indexOf(o)]),Core.series(C.nd,C.nm));
  const label=k=>k==='SC'?'toda a Secretaria Conjunta':(D.grupos[k]?'grupo '+k:k);
  const SC=unitS('SC');
  document.getElementById('pill-periodo').textContent='Dados de '+D.inicio.split('-').reverse().join('/')+' a '+D.fim.split('-').reverse().join('/');
  document.getElementById('pill-fonte').textContent='PJe/SAO · consulta em '+D.consulta;
  const su=document.getElementById('sel-un'),sp=document.getElementById('sel-per');
  let o='<option value="SC">Toda a Secretaria Conjunta</option>';
  Object.keys(D.grupos).forEach(g=>{o+=`<optgroup label="${g}"><option value="${g}">${g} (todas)</option>`+D.grupos[g].map(x=>`<option value="${x}">${x}</option>`).join('')+'</optgroup>'});
  su.innerHTML=o;Core.fillPeriods(sp,D,C);
  const h=decodeURIComponent(location.hash.slice(1)).split('|');
  if(h[0]&&[...su.options].some(x=>x.value===h[0]))su.value=h[0];
  if(h[1]&&[...sp.options].some(x=>x.value===h[1]))sp.value=h[1];
  su.onchange=sp.onchange=render;

  function render(){
    const k=su.value,p=sp.value,s=unitS(k),u=Core.summarize(s,C,p),sc=Core.summarize(SC,C,p);
    const ut=Core.uteis(C,SC,u.days),media=ut.length?ut.reduce((a,d)=>a+s.dia[d],0)/ut.length:0;
    const ci=u.cat.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);
    const per=Core.perLabel(D,C,p);
    let pico,picoSub;
    if(p==='U12'){const ms=u.ms;const im=ms.reduce((a,m)=>u.mon[m]>u.mon[a]?m:a,ms[0]);pico=C.mlab[im].replace('*','');picoSub=fmt(u.mon[im])+' atos no mês'}
    else{const id=u.days.reduce((a,d)=>s.dia[d]>s.dia[a]?d:a,u.days[0]);pico=C.dlab[id];picoSub=fmt(s.dia[id])+' atos no dia'}
    let pess='—',pessSub='';
    const ojIdx=D.ojs.indexOf(k);
    if(k==='SC'||ojIdx>=0){const arr=k==='SC'?D.ativos_sc:D.ativos[k];const v=u.ms.map(m=>arr[m]);pess=p==='U12'?fmt(v.reduce((a,b)=>a+b,0)/v.length):fmt(v[0]);pessSub=p==='U12'?'média mensal de pessoas com atos':'pessoas com atos no mês'}
    document.getElementById('kpis').innerHTML=`
     <div class="kpi"><div class="lbl">Total de atos</div><div class="val">${fmt(u.tot)}</div><div class="sub">${k==='SC'?per:pct(u.tot/sc.tot)+' do total da SC'}</div></div>
     <div class="kpi"><div class="lbl">Média por dia útil</div><div class="val">${fmt(media)}</div><div class="sub">${ut.length} dias úteis com atividade</div></div>
     <div class="kpi"><div class="lbl">${p==='U12'?'Mês':'Dia'} com mais atos</div><div class="val">${pico}</div><div class="sub">${picoSub}</div></div>
     <div class="kpi"><div class="lbl">Atividade principal</div><div class="val" style="font-size:1.2rem">${D.cats[ci[0][1]]}</div><div class="sub">${pct(ci[0][0]/(u.tot||1))} dos atos · depois ${D.cats[ci[1][1]]}</div></div>
     ${pess!=='—'?`<div class="kpi"><div class="lbl">Pessoas com atos</div><div class="val">${pess}</div><div class="sub">${pessSub}</div></div>`:''}
     <div class="kpi muted"><div class="lbl">Escaninho (fora do total)</div><div class="val">${fmt(u.esc)}</div><div class="sub">movimentações, só informativo</div></div>`;
    // destaque
    let txt;
    if(p==='U12'){
      const n=C.nm,full=C.parcial?n-1:n,a=[full-3,full-2,full-1].filter(m=>m>=0),b=[full-6,full-5,full-4].filter(m=>m>=0);
      const avg=ms=>ms.reduce((x,m)=>x+u.mon[m],0)/(ms.length||1),va=avg(a),vb=avg(b),v=vb?va/vb-1:0;
      txt=`<strong>${label(k)[0].toUpperCase()+label(k).slice(1)}:</strong> ${fmt(u.tot)} atos nos ${per}. Nos três últimos meses completos (${a.map(m=>C.mlab[m]).join(', ')}), a média foi de ${fmt(va)} atos por mês, ${Math.abs(v)<0.005?'estável':(v>0?'acima':'abaixo')} ${Math.abs(v)<0.005?'':'('+pct(Math.abs(v))+') '}em relação aos três meses anteriores (${fmt(vb)}/mês). As atividades que mais pesam são ${D.cats[ci[0][1]]}, ${D.cats[ci[1][1]]} e ${D.cats[ci[2][1]]}.`;
    }else{
      const m=+p,prev=m-1;
      let comp='';
      if(prev>=0){const pd=Core.summarize(s,C,String(prev)),pu=Core.uteis(C,SC,pd.days),pm=pu.length?pu.reduce((a,d)=>a+s.dia[d],0)/pu.length:0,v=pm?media/pm-1:0;
        comp=` A média por dia útil ficou ${Math.abs(v)<0.005?'estável':(v>0?'acima':'abaixo')} ${Math.abs(v)<0.005?'':'('+pct(Math.abs(v))+') '}em relação a ${C.mlab[prev]} (${fmt(pm)} por dia útil).`}
      txt=`<strong>${label(k)[0].toUpperCase()+label(k).slice(1)} em ${per}:</strong> ${fmt(u.tot)} atos em ${ut.length} dias úteis.${comp}`;
    }
    document.getElementById('destaque').innerHTML=txt;
    document.getElementById('diario-lead').textContent=`Atos por dia em ${label(k)} — ${per}. Barras cinza são fins de semana; a linha tracejada é a média por dia útil (${fmt(media)}).`;
    document.getElementById('mensal-lead').textContent=`Atos por mês em ${label(k)} nos últimos 12 meses.${C.parcial?' * Mês corrente parcial.':''}${p!=='U12'?' O mês escolhido aparece em destaque.':''}`;
    document.getElementById('ativ-lead').textContent=`Distribuição dos atos de ${label(k)} entre os 15 tipos de atividade — ${per}. Passe o mouse para ver quantidade e percentual.`;
    document.getElementById('comp-lead').textContent=`Total por órgão julgador no período escolhido — ${per}. Cada cor é um grupo. Clique numa barra para abrir a unidade.`;
    Core.chartDia('c-dia',C,s,u,u.days,media);
    Core.chartMes('c-mes',C,u,u.ms);
    Core.chartAtiv('c-ativ',D,u.cat,u.tot);
    // comparativo
    const sel=new Set(keyOjs(k));
    const vals=D.ojs.map((oj,i)=>Core.summarize(S[i],C,p).tot);
    upd('c-oj',{type:'bar',data:{labels:D.ojs,datasets:[{data:vals,backgroundColor:D.ojs.map(oj=>GCOL[grpOf(oj)]+(k==='SC'||sel.has(oj)?'':'55')),borderRadius:{topRight:4,bottomRight:4},borderSkipped:'left',maxBarThickness:18}]},
      options:{indexAxis:'y',maintainAspectRatio:false,onClick:(e,el)=>{if(el.length){su.value=D.ojs[el[0].index];render();document.getElementById('diario').scrollIntoView({behavior:'smooth'})}},
        onHover:(e,el)=>{e.native.target.style.cursor=el.length?'pointer':'default'},
        plugins:{legend:{display:false},tooltip:tip({title:c=>c[0].label+' ('+grpOf(c[0].label)+')',label:c=>fmt(c.parsed.x)+' atos'})},
        scales:{x:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}},y:{grid:{display:false},ticks:{color:INK,font:{size:11}}}}}});
    document.querySelectorAll('#tbl tr[data-oj]').forEach(tr=>tr.classList.toggle('sel',k!=='SC'&&sel.has(tr.dataset.oj)));
    history.replaceState(null,'','#'+encodeURIComponent(k+'|'+p));
  }
  function staticParts(){
    document.getElementById('leg-grupos').innerHTML=Object.keys(D.grupos).map(g=>`<span><i style="background:${GCOL[g]}"></i>${g}</span>`).join('');
    const gs=Object.keys(D.grupos),idx=[...Array(C.nm).keys()].slice(-12);
    upd('c-grupos',{type:'line',data:{labels:idx.map(m=>C.mlab[m]),datasets:gs.map(g=>{const u=Core.summarize(unitS(g),C,'U12');return {label:g,data:idx.map(m=>u.mon[m]),borderColor:GCOL[g],backgroundColor:GCOL[g],borderWidth:2,pointRadius:3,pointHoverRadius:5,pointBorderColor:'#fff',pointBorderWidth:2,tension:.2}})},
      options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:Object.assign(tip({label:c=>c.dataset.label+': '+fmt(c.parsed.y)}),{displayColors:true,boxPadding:4})},
        scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:GRID},ticks:{callback:v=>fmt(v)}}}}});
    let h='<tr><th class="l">Unidade</th>'+idx.map(m=>`<th>${C.mlab[m]}</th>`).join('')+'<th>Total</th><th>Escaninho*</th></tr>';
    const row=(name,k,cls,oj)=>{const u=Core.summarize(unitS(k),C,'U12');return `<tr class="${cls||''} click" data-k="${k}" ${oj?`data-oj="${oj}"`:''}><td class="l">${name}</td>${idx.map(m=>`<td>${fmt(u.mon[m])}</td>`).join('')}<td><strong>${fmt(u.tot)}</strong></td><td class="esc">${fmt(u.esc)}</td></tr>`};
    gs.forEach(g=>{D.grupos[g].forEach(o=>h+=row(o,o,'',o));h+=row(g+' (total)',g,'grp')});
    h+=row('Secretaria Conjunta','SC','tot');
    const t=document.getElementById('tbl');t.innerHTML=h;
    t.onclick=e=>{const tr=e.target.closest('tr[data-k]');if(tr){su.value=tr.dataset.k;sp.value='U12';render();document.getElementById('diario').scrollIntoView({behavior:'smooth'})}};
  }
  staticParts();render();
}
