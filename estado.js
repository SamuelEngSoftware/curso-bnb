/* Regras do sistema. Sem tela e sem banco: dá para testar sozinho. */
const Estado=(()=>{
const INT=[2,7,30,60],FRACA=7,MIN_Q=5,MIN_PCT=.7;
const dataLocal=(d=new Date())=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch(e){return new Date(d-3*36e5).toISOString().slice(0,10)}};
const dias=s=>{const [a,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(a,m-1,d)/864e5)};
const soma=(s,n)=>new Date((dias(s)+n)*864e5).toISOString().slice(0,10);
const valida=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(dias(s))&&soma(s,0)===s;
const novo=()=>({regs:{},qz:{},er:{},si:{},ho:{}});
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* Junta duas versões do mesmo assunto sem perder registro: une tudo, e o apagado vence. */
function junta(a,b){
  a=a||novo();b=b||novo();const r=novo();
  for(const o of [a.regs,b.regs])for(const k in o||{}){const v=o[k],w=r.regs[k];if(!w||(v&&v.x))r.regs[k]=v}
  for(const o of [a.qz,b.qz])for(const k in o||{}){const v=o[k],w=r.qz[k];if(!w||v.t>w.t||(v.t===w.t&&!v.c))r.qz[k]=v}
  /* caderno de erros, simulados e horas: vale a última edição, e o apagado vence */
  for(const c of ['er','si','ho'])for(const o of [a[c],b[c]])for(const k in o||{}){const v=o[k],w=r[c][k];if(!v||w&&w.x)continue;if(!w||v.x||v.q>w.q||(v.q===w.q&&canon(v)>canon(w)))r[c][k]=v}
  return r;
}
const canon=v=>v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>k+':'+canon(v[k])).join()+'}':JSON.stringify(v);
const igual=(a,b)=>canon(a)===canon(b);
const regs=d=>Object.entries((d&&d.regs)||{}).filter(([,r])=>r&&!r.x&&valida(r.d)).map(([k,r])=>({id:k,...r})).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id<b.id?-1:1);
const erros=d=>Object.entries((d&&d.er)||{}).filter(([,r])=>r&&!r.x&&typeof r.t==='string'&&r.t.trim()).map(([k,r])=>({id:k,...r})).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id<b.id?-1:1);
/* simulados em ordem de data, com os totais */
const sims=d=>Object.entries((d&&d.si)||{}).filter(([,r])=>r&&!r.x&&r.m&&valida(r.d)).map(([k,r])=>{const m={};let f=0,a=0;for(const c in r.m){const F=num((r.m[c]||[])[0]),A=Math.min(num((r.m[c]||[])[1]),F);if(F){m[c]=[F,A];f+=F;a+=A}}return{...r,id:k,m,f,a,w:[0,1,2].map(i=>num((r.w||[])[i]))}}).filter(s=>s.f).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id<b.id?-1:1);
/* horas de estudo: cada registro é {d:dia, s:segundos}; a chave 'r' é o relógio, não um registro */
const horas=d=>Object.entries((d&&d.ho)||{}).filter(([k,r])=>k!=='r'&&r&&!r.x&&valida(r.d)&&num(r.s)).map(([k,r])=>({id:k,...r})).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.q-b.q);
const totalH=d=>horas(d).reduce((s,r)=>s+r.s,0);
/* o relógio guarda só a hora em que começou; por isso conta com o site fechado */
const conta=(r,agora=Date.now())=>!r||!r.a?0:num(r.s)+(r.i?Math.max(0,Math.floor((agora-r.i)/1000)):0);
const textoH=s=>{const t=Math.floor(s/60),h=Math.floor(t/60),m=t%60;return h?h+' h'+(m?' '+m+' min':''):m+' min'};
/* período do gráfico: k=0 é o atual, 1 o anterior… a semana começa na segunda */
const MESES='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
function periodo(p,k=0,hoje=dataLocal()){
  const [A,M]=hoje.split('-').map(Number),z=n=>String(n).padStart(2,'0');
  if(p==='d'){const d=soma(hoje,-k);return{de:d,ate:d,nome:k?k===1?'Ontem':dataBR(d):'Hoje'}}
  if(p==='s'){const de=soma(hoje,-((dias(hoje)+3)%7)-7*k),ate=soma(de,6);return{de,ate,nome:k?dataBR(de).slice(0,5)+' a '+dataBR(ate):'Esta semana'}}
  if(p==='m'){const t=A*12+M-1-k,a=Math.floor(t/12),m=t%12;return{de:`${a}-${z(m+1)}-01`,ate:`${a}-${z(m+1)}-31`,nome:MESES[m][0].toUpperCase()+MESES[m].slice(1)+' de '+a}}
  if(p==='a')return{de:`${A-k}-01-01`,ate:`${A-k}-12-31`,nome:String(A-k)};
  return{de:'0000-00-00',ate:'9999-99-99',nome:'Desde o começo'};
}
function confereH(h,m,d,hoje=dataLocal()){
  h=String(h).trim();m=String(m).trim();if(d!==undefined){if(!valida(d))return{erro:'Escolha uma data.'};if(d>hoje)return{erro:'Essa data ainda não chegou.'}}
  if(!/^\d{0,2}$/.test(h)||!/^\d{0,3}$/.test(m))return{erro:'Use só números inteiros.'};
  const s=(+h||0)*3600+(+m||0)*60;if(!s)return{erro:'Preencha as horas ou os minutos.'};if(s>86400)return{erro:'Passou de 24 horas. Confira os números.'};return{s};
}
/* cada ponto da linha é a média das porcentagens dele e dos dois anteriores */
const media3=v=>v.map((_,i)=>{const p=v.slice(Math.max(0,i-2),i+1);return p.reduce((s,x)=>s+x.a/x.f,0)/p.length});
/* confere o formulário: campos {codigo:[fiz,acertei]} em texto */
function confereSim(campos,w,d,hoje=dataLocal()){
  if(!valida(d))return{erro:'Escolha a data do simulado.'};if(d>hoje)return{erro:'Essa data ainda não chegou.'};
  const m={},ok=x=>/^\d{1,3}$/.test(x);let f=0,a=0;
  for(const c in campos){const [F,A]=campos[c].map(x=>String(x).trim());if(F===''&&A==='')continue;if(!ok(F)||!ok(A))return{erro:'Preencha os dois campos com números inteiros.',onde:c};if(+F===0&&+A===0)continue;if(+A>+F)return{erro:'Você não pode acertar mais do que fez.',onde:c};m[c]=[+F,+A];f+=+F;a+=+A}
  if(!f)return{erro:'Preencha pelo menos uma matéria.'};
  const W=w.map(x=>String(x).trim());if(W.some(x=>x!==''&&!ok(x)))return{erro:'Em “por que errou”, use só números inteiros.',onde:'w'};
  const n=W.map(x=>+x||0),s=n[0]+n[1]+n[2];if(s>f-a)return{erro:`Você errou ${f-a}, mas os motivos somam ${s}.`,onde:'w'};
  return{d,m,f,a,w:n};
}
/* uma anotação por linha */
const linhas=t=>[...new Set(String(t).split(/\n+/).map(x=>x.replace(/\s+/g,' ').trim().slice(0,400)).filter(Boolean))].slice(0,30);
const num=v=>Number.isInteger(v)&&v>0?v:0;
function resumo(d,hoje=dataLocal()){
  const R=regs(d);let f=0,a=0;for(const r of R){const F=num(r.f);f+=F;a+=Math.min(num(r.a),F)}
  const s={est:R.some(r=>r.t==='e'),f,a,pct:f?a/f:null,ultimo:null,nivel:0,revs:R.filter(r=>r.t==='r').length,proxima:null,pronta:false,regs:R};
  const est=R.filter(r=>r.t!=='q');if(est.length)s.ultimo=est[est.length-1].d;
  if(!s.est)return s;
  let ie=-1;R.forEach((r,i)=>{if(r.t==='e')ie=i});
  if(ie<0)return s;
  const base=R[ie];let ult=base.d;s.proxima=soma(ult,INT[0]);
  // Agrupa por dia: duas revisões no mesmo dia valem por uma, com as questões somadas.
  const pd=new Map();
  for(const r of R){if(r.t==='e'||r.d<base.d)continue;const p=pd.get(r.d)||{r:0,f:0,a:0};if(r.t==='r')p.r=1;p.f+=num(r.f);p.a+=Math.min(num(r.a),num(r.f));pd.set(r.d,p)}
  for(const [dia,p] of pd){
    const mal=p.f>=MIN_Q&&p.a/p.f<MIN_PCT;
    if(p.r){
      if(mal)s.nivel=Math.min(s.nivel,1);else if(dia>=s.proxima)s.nivel=Math.min(s.nivel+1,3);
      s.proxima=soma(dia,INT[s.nivel]);
    }else if(mal){const c=soma(dia,FRACA);if(c<s.proxima)s.proxima=c}
    s.fraca=mal;
  }
  s.pronta=s.proxima<=hoje;return s;
}
/* Desempenho recente: últimas 20 questões registradas */
function recente(d){let f=0,a=0;for(const r of regs(d).reverse()){const F=num(r.f);if(!F)continue;f+=F;a+=Math.min(num(r.a),F);if(f>=20)break}return f>=MIN_Q?a/f:null}
/* Confere o que a pessoa digitou. Devolve {erro} ou {f,a,d}. */
function confere(f,a,d,hoje=dataLocal(),obrig=true){
  f=String(f).trim();a=String(a).trim();
  if(!valida(d))return{erro:'Escolha uma data.'};
  if(d>hoje)return{erro:'Essa data ainda não chegou.'};
  if(f===''&&a==='')return obrig?{erro:'Preencha quantas você fez e quantas acertou.'}:{d};
  if(!/^\d{1,4}$/.test(f)||!/^\d{1,4}$/.test(a))return{erro:'Preencha os dois campos com números inteiros.'};
  f=+f;a=+a;if(f<1)return{erro:'O número de questões feitas precisa ser maior que zero.'};
  if(a>f)return{erro:'Você não pode acertar mais do que fez.'};
  return{f,a,d};
}
/* Arredonda para baixo: 99,6% não vira 100%. Com menos de 10 questões, mostra a conta. */
const pct=(a,f)=>!f?'':Math.min(100,Math.floor(100*a/f))+'%';
const nota=(a,f)=>!f?'':f<10?a+' de '+f:pct(a,f);
/* Só o que é diferente do que já está na conta */
function difere(v,rem){const o={};rem=rem||novo();for(const g of ['regs','qz','er','si','ho'])for(const k in v[g])if(!igual(v[g][k],(rem[g]||{})[k]||null))(o[g]=o[g]||{})[k]=v[g][k];return o}
const dataBR=s=>s?s.split('-').reverse().join('/'):'';
return{periodo,horas,totalH,conta,textoH,confereH,sims,media3,confereSim,erros,linhas,dataLocal,soma,dias,novo,id,junta,igual,regs,resumo,recente,confere,pct,nota,difere,dataBR,INT,MIN_Q,MIN_PCT};
})();
if(typeof module!=='undefined')module.exports=Estado;
