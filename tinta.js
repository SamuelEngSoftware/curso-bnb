/* Caneta: escrever por cima da aula. Cada risco fica preso ao trecho em que foi feito,
   e no modo de escrita a folha tem sempre a mesma largura, em qualquer aparelho. */
window.Tinta=(()=>{
const LARG=880,GR={c:[1.7,2.8,4.6],m:[15,23,32]},NC={c:['Preto','Azul','Vermelho','Verde'],m:['Amarelo','Verde','Rosa','Azul']},ESP=320;
const IC={
 c:'<path d="M4 20l1.2-4.6L16.6 4a1.9 1.9 0 0 1 2.7 0l.7.7a1.9 1.9 0 0 1 0 2.7L8.6 18.8z"/><path d="M14.4 6.2l3.4 3.4"/>',
 m:'<path d="M9 14.5L17.4 4.4l3.6 3L12.600 17.500z"/><path d="M9 14.500l-1.600 3.700 1.400 1.200 3.800-1.900"/><path d="M3 21h9" stroke-width="3"/>',
 b:'<path d="M8.300 19.500l-4.200-4.200a1.700 1.700 0 0 1 0-2.400L12.600 4.400a1.700 1.700 0 0 1 2.400 0l4.600 4.600a1.700 1.700 0 0 1 0 2.400l-8.100 8.100z"/><path d="M8.400 8.600l7 7M8.300 19.500H20"/>',
 d:'<path d="M8.500 5L4 9.500 8.500 14"/><path d="M4 9.500h10a5.500 5.500 0 0 1 0 11h-3"/>',
 r:'<path d="M15.500 5L20 9.500 15.500 14"/><path d="M20 9.500H10a5.500 5.500 0 0 0 0 11h3"/>',
 e:'<path d="M4 4h16M4 20h16M12 7.500v9M9 10l3-2.500L15 10M9 14l3 2.500L15 14"/>',
 x:'<path d="M5 12.500l4.500 4.500L19 7"/>'};
const ic=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const pega=(k,p)=>{try{return JSON.parse(localStorage.getItem(k))??p}catch(e){return p}},poe=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const svgEl=(t,a)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);return e};
const hash=s=>{let h=5381;for(const c of s.replace(/\s+/g,' ').trim())h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};

/* ---------- guarda no aparelho ---------- */
let bd;
const banco=()=>bd=bd||new Promise((ok,no)=>{const r=indexedDB.open('curso-tinta',1);r.onupgradeneeded=()=>r.result.createObjectStore('aula');r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();bd=null};ok(r.result)};r.onerror=()=>{bd=null;no(r.error)}});
const junta=(a,b)=>{const t={...a.t};for(const k in b.t)if(!t[k]||!t[k].x)t[k]=b.t[k];const e={...a.e};for(const k in b.e)if(!e[k]||b.e[k].q>=e[k].q)e[k]=b.e[k];return{t,e}};
async function le(k){const d=await banco();return new Promise((ok,no)=>{const r=d.transaction('aula').objectStore('aula').get(k);r.onsuccess=()=>ok(r.result||{t:{},e:{}});r.onerror=()=>no(r.error)})}
async function grava(k,v){const d=await banco();return new Promise((ok,no)=>{const x=d.transaction('aula','readwrite'),o=x.objectStore('aula'),r=o.get(k);r.onsuccess=()=>o.put(r.result?junta(r.result,v):v,k);x.oncomplete=()=>ok();x.onerror=x.onabort=()=>no(x.error)})}

async function todas(){const d=await banco();return new Promise((ok,no)=>{const r=d.transaction('aula').objectStore('aula').getAllKeys();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
/* para viajar menor: cada ponto vai como diferença do anterior */
const vai1=p=>p.map((v,i)=>i<3?v:v-p[i-3]),vem1=p=>{const o=p.slice();for(let i=3;i<o.length;i++)o[i]+=o[i-3];return o};
const empacota=S=>{const t={};for(const k in S.t){const s=S.t[k];if(s.x)t[k]=1;else{const{id,p,...c}=s;t[k]={...c,p:vai1(p)}}}return{t,e:S.e}};
function abre1(o){
  const S={t:{},e:{}},num=v=>typeof v==='number'&&isFinite(v);
  for(const k in o.t||{}){const s=o.t[k];if(s===1)S.t[k]={x:1};else if(s&&(s.k==='c'||s.k==='m')&&GR[s.k][s.w]&&[0,1,2,3].includes(s.c)&&typeof s.b==='string'&&Array.isArray(s.p)&&s.p.length>=3&&s.p.length%3===0&&s.p.every(num))S.t[k]={k:s.k,c:s.c,w:s.w,b:s.b,i:num(s.i)?s.i:0,id:k,p:vem1(s.p)}}
  for(const k in o.e||{}){const e=o.e[k];if(e&&num(e.h)&&num(e.q))S.e[k]={h:Math.min(Math.max(e.h,0),9600),q:e.q}}
  return S;
}
/* o que a tem e b ainda não tem */
const sobra=(a,b)=>Object.keys(a.t).some(k=>!b.t[k]||a.t[k].x&&!b.t[k].x)||Object.keys(a.e).some(k=>!b.e[k]||a.e[k].q>b.e[k].q);
/* junta o que chegou de outro aparelho; responde se este aqui tem algo que falta lá */
async function recebe(cod,o){
  const N=abre1(o),L=await le(cod);if(sobra(N,L))await grava(cod,N);
  const a=A;if(a&&a.cod===cod){
    await a.pronto;while(A===a&&a.ocupada&&a.ocupada())await new Promise(k=>setTimeout(k,400));
    if(A===a&&sobra(N,a.S)){
      const antes=a.S,j=junta(antes,N),esp=JSON.stringify(j.e)!==JSON.stringify(antes.e);a.S=j;
      if(a.on){if(esp){espacos();pinta()}else for(const k in j.t){if(j.t[k].x)tira(k);else if(!antes.t[k])risca(j.t[k])}}
      marca();
    }
    return sobra(A===a?junta(L,a.S):L,N);
  }
  return sobra(L,N);
}

let A=null; /* aula aberta */
const cfg={f:'c',c:0,m:0,gc:1,gm:1,dedo:false,...pega('curso-caneta',{})};cfg.f='c';
const avisa=(...a)=>A&&A.avisa(...a);

function monta(el,cod,av,abre){
  sai();
  const pg=el.querySelector('.pg');if(!pg)return;
  const a=A={el,pg,cod,avisa:av,S:{t:{},e:{}},on:false,desf:[],ref:[],bl:[],el2:{},esc:1,ac:new AbortController(),tela:null,leu:false};
  const b=document.createElement('button');b.className='lapis';b.type='button';b.setAttribute('aria-label','Escrever nesta aula com a caneta');b.innerHTML=ic('c')+'<i hidden></i>';b.onclick=()=>liga(true);el.append(b);a.bt=b;
  chaves();
  a.pronto=le(cod).then(s=>{if(A!==a)return;a.S=junta(s,a.S);a.leu=true;marca();if(a.on){espacos();pinta()}},()=>{if(A===a){a.leu=true;a.semBanco=true}});
  if(abre&&pega('curso-caderno',false))liga(true,true);
}
function sai(){if(!A)return;salva(true);A.ac.abort();A.ro&&A.ro.disconnect();clearTimeout(A.tp);document.documentElement.classList.remove('escrevendo');A.el.classList.remove('cad');A=null}
const vivos=()=>Object.values(A.S.t).filter(s=>!s.x);
function marca(){const n=vivos().length;A.bt.lastChild.hidden=!n;A.bt.setAttribute('aria-label',n?'Abrir seus rabiscos desta aula':'Escrever nesta aula com a caneta')}

/* ---------- a que trecho cada risco pertence ---------- */
function chaves(){
  const v={};A.bl=[];
  const poe1=(e,k)=>{v[k]=(v[k]||0)+1;if(v[k]>1)k+='.'+v[k];A.bl.push({e,k})};
  poe1(A.pg.querySelector('.cab'),'cab');
  for(const e of A.pg.querySelectorAll('.txt>*:not(.quiz),.txt .q'))poe1(e,e.matches('.wid')?'wid':e.matches('.q')?'q'+hash(e.querySelector('p').textContent):hash(e.textContent));
  poe1(A.pg.querySelector('.acao'),'acao');
}
function mede(){
  if(!A.on)return;
  const w=A.el.clientWidth,e0=A.esc,e1=Math.min(w/LARG,1.2),lido=A.capa.style.height?(90-A.pg.getBoundingClientRect().top)/e0:0;A.esc=e1;A.pg.style.transform=`scale(${A.esc})`;
  const c=A.capa;c.style.width=LARG*A.esc+'px';c.style.height=A.pg.offsetHeight*A.esc+'px';
  /* girou o tablet: continua no mesmo trecho */
  if(e0!==e1&&lido>0)scrollBy({top:A.pg.getBoundingClientRect().top+lido*e1-90,behavior:'instant'});
  const r0=A.pg.getBoundingClientRect().top;A.top={};
  A.bl.forEach(b=>{b.y=(b.e.getBoundingClientRect().top-r0)/A.esc;A.top[b.k]=b.y});
  for(const k in A.gr)for(const g of A.gr[k])g.setAttribute('transform',`translate(0 ${Math.round((A.top[k]??-9999)*100)/100})`);
}
/* o trecho pode ter sido corrigido depois do risco: nesse caso usa a posição dele na aula */
function dono(s){if(A.bl.some(b=>b.k===s.b))return s.b;if(s.b.startsWith('esp:'))return null;const f=A.bl.filter(b=>!b.k.startsWith('esp:'));return(f[Math.min(s.i,f.length-1)]||f[0]).k}
function trechoEm(y){let r=A.bl[0],f=-1;const v=A.bl.slice().sort((p,q)=>p.y-q.y);for(const b of v)if(b.y<=y)r=b;f=A.bl.filter(b=>!b.k.startsWith('esp:')).indexOf(r);return{k:r.k,i:Math.max(f,0),y:r.y}}

/* ---------- desenho ---------- */
/* devolve pedaços com a mesma espessura; as pontas redondas emendam um no outro */
function pedacos(s){
  const p=s.p,n=p.length/3,g=GR[s.k][s.w],X=i=>p[i*3]/10,Y=i=>p[i*3+1]/10,f=v=>Math.round(v*100)/100;
  if(s.k==='m'||n<2){let d=`M${X(0)} ${Y(0)}`;if(n<2)d+='h.01';else{for(let i=1;i<n-1;i++)d+=`Q${X(i)} ${Y(i)} ${f((X(i)+X(i+1))/2)} ${f((Y(i)+Y(i+1))/2)}`;d+=`L${X(n-1)} ${Y(n-1)}`}return[{w:s.k==='m'?g:g*1.15,d}]}
  const L=i=>Math.max(.5,Math.round(g*(.5+p[i*3+2]/100)*2.5)/2.5),o=[];let w=0,d='',ax=X(0),ay=Y(0);
  for(let i=1;i<n;i++){
    const fim=i===n-1,bx=fim?X(i):f((X(i)+X(i+1))/2),by=fim?Y(i):f((Y(i)+Y(i+1))/2),l=L(i);
    if(l!==w){if(d)o.push({w,d});w=l;d=`M${ax} ${ay}`}
    d+=`Q${X(i)} ${Y(i)} ${bx} ${by}`;ax=bx;ay=by;
  }
  o.push({w,d});return o;
}
function grupo(k){
  if(!A.gr[k]){A.gr[k]=[A.sm,A.sc].map(s=>{const g=svgEl('g',{transform:`translate(0 ${A.top[k]??-9999})`});s.append(g);return g})}
  return A.gr[k];
}
function risca(s){
  const k=dono(s);if(k===null)return;const g=svgEl('g',{class:'t'+s.k+s.c});
  for(const p of pedacos(s))g.append(svgEl('path',{d:p.d,'stroke-width':p.w}));
  grupo(k)[s.k==='m'?0:1].append(g);A.el2[s.id]={g,k,s};
}
function tira(id){const x=A.el2[id];if(x){x.g.remove();delete A.el2[id]}}
function pinta(){A.sm.textContent=A.sc.textContent='';A.gr={};A.el2={};mede();for(const s of vivos())risca(s)}

/* ---------- mudanças, desfazer e refazer ---------- */
/* o que foi apagado nunca volta com o mesmo código; desfazer cria uma cópia nova */
function troca(mais,menos){
  for(const s of menos){A.S.t[s.id]={x:1};tira(s.id)}
  const novos=mais.map(s=>({...s,id:novoId()}));for(const s of novos){A.S.t[s.id]=s;risca(s)}
  salva();marca();return novos;
}
const feito=a=>{A.desf.push(a);if(A.desf.length>200)A.desf.shift();A.ref=[];botoes()};
function volta(de,para){
  const a=de.pop();if(!a)return;
  if(a.esp){espaco(a.esp,a.de);para.push({esp:a.esp,de:a.para,para:a.de})}
  else{const nv=troca(a.menos,a.mais);
    /* ações antigas passam a apontar para a cópia nova */
    const m=new Map(a.menos.map((s,i)=>[s.id,nv[i]])),t=l=>l.map(s=>m.get(s.id)||s);
    for(const l of [de,para])for(const y of l)if(!y.esp){y.mais=t(y.mais);y.menos=t(y.menos)}
    para.push({mais:nv,menos:a.mais})}
  botoes();
}
function salva(ja){
  if(!A||!A.mexeu&&ja)return;const a=A;a.mexeu=true;clearTimeout(a.tp);
  const vai=()=>{a.mexeu=false;a.pronto.then(()=>grava(a.cod,a.S)).then(()=>api.mudou(a.cod)).catch(()=>{a.mexeu=true;if(!a.disse){a.disse=true;a.avisa('Não consegui guardar os rabiscos neste aparelho.')}})};
  if(ja)vai();else a.tp=setTimeout(vai,400);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)salva(true)});addEventListener('pagehide',()=>salva(true));

/* ---------- espaço para conta ---------- */
function espacos(){
  A.pg.querySelectorAll('.esp').forEach(e=>e.remove());A.bl=A.bl.filter(b=>!b.k.startsWith('esp:'));
  for(const k in A.S.e)if(A.S.e[k].h)poeEsp(k,A.S.e[k].h);
}
function poeEsp(k,h){
  const i=A.bl.findIndex(b=>b.k===k);if(i<0)return;
  const e=document.createElement('div');e.className='esp';e.style.height=h+'px';e.innerHTML='<span><button type="button" data-e="+">Aumentar</button><button type="button" data-e="x">Fechar espaço</button></span>';
  e.onclick=v=>{const b=v.target.closest('[data-e]');if(!b)return;const de=A.S.e[k].h,para=b.dataset.e==='x'?0:de+ESP;espaco(k,para);feito({esp:k,de,para});if(!para)avisa('Espaço fechado.',()=>volta(A.desf,A.ref))};
  const b=A.bl[i].e;b.matches('.q')?b.append(e):b.after(e);A.bl.push({e,k:'esp:'+k});
}
function espaco(k,h){A.S.e[k]={h,q:Date.now()};espacos();pinta();salva()}

/* ---------- ligar e desligar ---------- */
function liga(v,quieto){
  if(!A||A.on===v)return;const a=A;
  /* mantém na tela o trecho que estava sendo lido */
  const vis=a.bl.filter(b=>b.e.offsetHeight&&!b.k.startsWith('esp:')),ref=vis.filter(b=>b.e.getBoundingClientRect().top<=110).pop(),dy=ref&&ref!==vis[0]?Math.min(ref.e.getBoundingClientRect().top,90):null;
  a.on=v;poe('curso-caderno',v);
  if(v){
    if(!a.barra)faz();
    a.capa=document.createElement('div');a.capa.className='capa';a.pg.before(a.capa);a.capa.append(a.pg);a.barra.hidden=false;
    document.documentElement.classList.add('escrevendo');a.el.classList.add('cad');a.pg.append(a.sm,a.sc);espacos();pinta();a.ro.observe(a.pg);a.ro.observe(a.el);
    if(!quieto&&!pega('curso-caneta-viu',false)){poe('curso-caneta-viu',true);avisa('A caneta escreve. O dedo rola a página e toca nos botões.')}
  }else{
    a.ro.disconnect();a.sm.remove();a.sc.remove();a.pg.querySelectorAll('.esp').forEach(e=>e.remove());a.bl=a.bl.filter(b=>!b.k.startsWith('esp:'));a.capa.before(a.pg);a.capa.remove();a.pg.style.transform='';a.barra.hidden=true;modoEsp(false);
    document.documentElement.classList.remove('escrevendo');a.el.classList.remove('cad');salva(true);
  }
  if(dy!==null)scrollBy({top:ref.e.getBoundingClientRect().top-Math.max(dy,v?80:60),behavior:'instant'});
  botoes();(v?a.barra.querySelector('[data-f=c]'):a.bt).focus({preventScroll:true});
}
function modoEsp(v){A.esperaEsp=v;A.el.classList.toggle('poe-esp',v);if(v)avisa('Toque no trecho onde quer abrir o espaço.')}
function botoes(){
  const b=A.barra;if(!b)return;const k=cfg.f==='m'?'m':'c';
  b.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===cfg.f));
  b.querySelector('.cores').innerHTML=cfg.f==='b'?'':NC[k].map((n,i)=>`<button type="button" class="cor s${k}${i}" data-c="${i}" aria-label="${n}" aria-pressed="${cfg[k]===i}"><i></i></button>`).join('');
  b.querySelector('.gros').innerHTML=cfg.f==='b'?'<span class="dica">Passe por cima do risco para apagar.</span>':['Fina','Média','Grossa'].map((n,i)=>`<button type="button" data-g="${i}" aria-label="Ponta ${n.toLowerCase()}" aria-pressed="${cfg['g'+k]===i}"><i style="height:${[3,6,10][i]}px"></i></button>`).join('');
  b.querySelector('[data-x=d]').disabled=!A.desf.length;b.querySelector('[data-x=r]').disabled=!A.ref.length;
  b.querySelector('[data-x=dedo]').setAttribute('aria-checked',cfg.dedo);A.el.classList.toggle('dedo',cfg.dedo);
}
function faz(){
  const a=A,b=a.barra=document.createElement('div'),o={signal:a.ac.signal};b.className='barra';b.setAttribute('role','toolbar');b.setAttribute('aria-label','Caneta');
  b.innerHTML=`<div class="gb"><button type="button" data-f="c">${ic('c')}<span>Caneta</span></button><button type="button" data-f="m">${ic('m')}<span>Marca-texto</span></button><button type="button" data-f="b">${ic('b')}<span>Borracha</span></button></div><div class="gb cores"></div><div class="gb gros"></div><div class="gb"><button type="button" data-x="d" aria-label="Desfazer">${ic('d')}</button><button type="button" data-x="r" aria-label="Refazer">${ic('r')}</button></div><div class="gb"><button type="button" data-x="e">${ic('e')}<span>Espaço</span></button><details class="mais"><summary aria-label="Mais opções"><i></i><i></i><i></i></summary><div><button type="button" role="switch" data-x="dedo">Escrever com o dedo<i></i></button><button type="button" data-x="limpa">Apagar tudo desta aula</button></div></details></div><button type="button" class="pronto" data-x="sai">${ic('x')}<span>Pronto</span></button>`;
  a.el.prepend(b);
  b.addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t)return;const d=t.dataset,k=cfg.f==='m'?'m':'c';
    if(d.x!=='e'&&a.esperaEsp)modoEsp(false);
    if(d.f)cfg.f=d.f;else if(d.c)cfg[k]=+d.c;else if(d.g)cfg['g'+k]=+d.g;
    else if(d.x==='d')volta(a.desf,a.ref);else if(d.x==='r')volta(a.ref,a.desf);
    else if(d.x==='e')modoEsp(!a.esperaEsp);
    else if(d.x==='dedo'){cfg.dedo=!cfg.dedo;avisa(cfg.dedo?'O dedo agora escreve. Use dois dedos para rolar a página.':'O dedo voltou a rolar a página.')}
    else if(d.x==='limpa'){b.querySelector('.mais').open=false;const v=vivos();if(!v.length)avisa('Esta aula não tem rabiscos.');else{troca([],v);feito({mais:[],menos:v});avisa('Rabiscos desta aula apagados.',()=>volta(a.desf,a.ref))}}
    else if(d.x==='sai')return liga(false);
    poe('curso-caneta',cfg);const f=d.c?`[data-c="${d.c}"]`:d.g?`[data-g="${d.g}"]`:'';botoes();if(f)b.querySelector(f)?.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',e=>{const m=b.querySelector('.mais');if(m.open&&!m.contains(e.target)){m.open=false;if(a.pg.contains(e.target))a.soFecha=true}},{...o,capture:true});
  a.sm=svgEl('svg',{class:'tinta grifo','aria-hidden':'true'});a.sc=svgEl('svg',{class:'tinta traco','aria-hidden':'true'});
  const cv=a.cv=document.createElement('canvas');cv.className='viva';cv.setAttribute('aria-hidden','true');a.el.append(cv);
  a.ro=new ResizeObserver(()=>{if(A===a&&a.on)mede()});
  if(document.fonts)document.fonts.ready.then(()=>{if(A===a&&a.on)mede()});
  caneta(a,o);
}

/* ---------- caneta na tela ---------- */
function caneta(a,o){
  const pg=a.pg,cv=a.cv;a.ocupada=()=>!!R||performance.now()-ult<1200;let R=null,ult=-1e9,tPerto,naoClica=false,dedos=new Set();
  const escreve=e=>e.pointerType==='pen'||e.pointerType==='mouse'||cfg.dedo;
  const perto=()=>{ult=performance.now();a.el.classList.add('perto');clearTimeout(tPerto);tPerto=setTimeout(()=>a.el.classList.remove('perto'),500)};
  const clic='a[href],button,summary,.sw,input';
  const ponto=e=>{const r=R.r;return[(e.clientX-r.left)/a.esc,(e.clientY-r.top)/a.esc,e.pointerType==='pen'&&e.pressure?e.pressure:.5]};
  function inicio(e){
    if(!a.on)return;if(e.pointerType==='touch')dedos.add(e.pointerId);
    if(e.pointerType==='pen')perto();
    if(R){if(cfg.dedo&&e.pointerType==='touch'&&R.tipo==='touch')cancela();return}
    if(!escreve(e)||e.pointerType==='mouse'&&e.button!==0||cfg.dedo&&dedos.size>1)return;
    if(e.target.closest('.esp button'))return;
    naoClica=false;if(a.soFecha){a.soFecha=false;naoClica=true;setTimeout(()=>naoClica=false,300);return}
    if(a.esperaEsp){const y=(e.clientY-pg.getBoundingClientRect().top)/a.esc,t=trechoEm(y),k=t.k.replace(/^esp:/,''),h=(a.S.e[k]||{}).h||0;R=null;naoClica=true;modoEsp(false);document.getElementById('aviso').hidden=true;if(!a.leu)return;espaco(k,h+ESP);feito({esp:k,de:h,para:h+ESP});e.preventDefault();return}
    const apaga=cfg.f==='b'||e.pointerType==='pen'&&(e.buttons&32||e.buttons&2),k=cfg.f==='m'?'m':'c';
    R={id:e.pointerId,tipo:e.pointerType,r:pg.getBoundingClientRect(),alvo:e.target.closest(clic),x:e.clientX,y:e.clientY,mov:0,apaga,k,c:cfg[k],w:cfg['g'+k],p:[],foi:[],t:performance.now()};
    try{pg.setPointerCapture(e.pointerId)}catch(x){}
    const w=innerWidth,h=innerHeight,q=Math.min(devicePixelRatio||1,3);if(cv.width!==Math.round(w*q)||cv.height!==Math.round(h*q)){cv.width=Math.round(w*q);cv.height=Math.round(h*q)}
    cv.style.width=w+'px';cv.style.height=h+'px';R.q=q;const x=R.cx=cv.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);
    const o0=cv.getBoundingClientRect();x.setTransform(q*a.esc,0,0,q*a.esc,q*(R.r.left-o0.left),q*(R.r.top-o0.top));x.lineCap=x.lineJoin='round';
    if(!apaga){const g=svgEl('g',{class:'t'+k+R.c});(k==='m'?a.sm:a.sc).append(g);x.strokeStyle=getComputedStyle(g).stroke;g.remove();cv.className='viva '+(k==='m'?'grifo':'')}
    mais(e);
  }
  function mais(e){
    const [x,y,p]=ponto(e),v=R.p,n=v.length;
    if(R.apaga){borra(x,y,n?v[n-2]:x,n?v[n-1]:y);v.push(x,y);return}
    if(n&&Math.hypot(x-v[n-3],y-v[n-2])<.7)return;
    /* a força muda aos poucos, para o traço não ficar cheio de degraus */
    v.push(x,y,n?v[n-1]*.6+p*.4:p);
  }
  function mostra(){
    if(!R||R.apaga)return;const v=R.p,x=R.cx,n=v.length/3,g=GR[R.k][R.w];R.fr=0;
    if(R.k==='m'){const s=reto(v);x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);x.restore();x.lineWidth=g;x.beginPath();x.moveTo(s[0],s[1]);for(let i=1;i<s.length/3;i++)x.lineTo(s[i*3],s[i*3+1]);if(s.length<6)x.lineTo(s[0]+.01,s[1]);x.stroke();return}
    for(let i=Math.max(R.at||1,1);i<n;i++){
      const X=j=>v[j*3],Y=j=>v[j*3+1],ax=i>1?(X(i-1)+X(i-2))/2:X(0),ay=i>1?(Y(i-1)+Y(i-2))/2:Y(0);
      x.lineWidth=Math.max(.5,g*(.5+v[(i-1)*3+2]));x.beginPath();x.moveTo(ax,ay);x.quadraticCurveTo(X(i-1),Y(i-1),(X(i-1)+X(i))/2,(Y(i-1)+Y(i))/2);x.stroke();R.at=i+1;
    }
  }
  /* marca-texto quase na horizontal vira uma linha reta */
  function reto(v){const n=v.length;if(n<6)return v;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let i=0;i<n;i+=3){a0=Math.min(a0,v[i]);a1=Math.max(a1,v[i]);b0=Math.min(b0,v[i+1]);b1=Math.max(b1,v[i+1])}
    if(a1-a0<30||b1-b0>Math.max(9,(a1-a0)*.09))return v;const m=(b0+b1)/2;return[a0,m,.5,a1,m,.5]}
  function borra(x,y,px,py){
    const d=Math.hypot(x-px,y-py),n=Math.max(1,Math.ceil(d/5));
    for(const id in a.el2){const {k,s}=a.el2[id],ty=a.top[k];if(!s.cx){let q=[1e9,-1e9,1e9,-1e9];for(let i=0;i<s.p.length;i+=3){q=[Math.min(q[0],s.p[i]/10),Math.max(q[1],s.p[i]/10),Math.min(q[2],s.p[i+1]/10),Math.max(q[3],s.p[i+1]/10)]}Object.defineProperty(s,'cx',{value:q,enumerable:false})}
      const r=7+GR[s.k][s.w]/2,q=s.cx,ax=Math.min(x,px)-r,bx=Math.max(x,px)+r,ay=Math.min(y,py)-r-ty,by=Math.max(y,py)+r-ty;if(q[1]<ax||q[0]>bx||q[3]<ay||q[2]>by)continue;
      let pega1=false;for(let j=0;j<=n&&!pega1;j++){const X=px+(x-px)*j/n,Y=py+(y-py)*j/n-ty;for(let i=0;i<s.p.length&&!pega1;i+=3){const u=s.p[i]/10,w=s.p[i+1]/10,m=i+3<s.p.length?i+3:i,uu=s.p[m]/10-u,ww=s.p[m+1]/10-w,l=uu*uu+ww*ww,z=l?Math.max(0,Math.min(1,((X-u)*uu+(Y-w)*ww)/l)):0;pega1=Math.hypot(X-u-z*uu,Y-w-z*ww)<r}}
      if(pega1){R.foi.push(s);tira(id)}}
  }
  function move(e){
    if(e.pointerType==='pen')perto();
    if(!R||e.pointerId!==R.id)return;R.mov=Math.max(R.mov,Math.hypot(e.clientX-R.x,e.clientY-R.y));
    const l=e.getCoalescedEvents?e.getCoalescedEvents():[];for(const z of l.length?l:[e])mais(z);
    R.fr=R.fr||requestAnimationFrame(mostra);
  }
  const limpa=()=>{const x=cv.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height)};
  function cancela(){if(!R)return;cancelAnimationFrame(R.fr);for(const s of R.foi)risca(s);R=null;limpa()}
  function fim(e){
    dedos.delete(e.pointerId);if(!R||e.pointerId!==R.id)return;
    cancelAnimationFrame(R.fr);const r=R;
    /* toque curto em um botão é toque, não risco */
    if(r.alvo&&r.mov<5&&performance.now()-r.t<450&&!r.foi.length){R=null;limpa();if(r.tipo!=='mouse')r.alvo.click();return}
    naoClica=true;setTimeout(()=>naoClica=false,60);
    if(r.apaga){R=null;if(r.foi.length){troca([],r.foi);feito({mais:[],menos:r.foi})}return}
    mostra();R=null;
    let ym=1e9,v=r.k==='m'?reto(r.p):r.p;for(let i=1;i<v.length;i+=3)ym=Math.min(ym,v[i]);
    const t=trechoEm(ym+2),p=[];for(let i=0;i<v.length;i+=3)p.push(Math.round(v[i]*10),Math.round((v[i+1]-t.y)*10),Math.round(v[i+2]*100));
    const nv=troca([{k:r.k,c:r.c,w:r.w,b:t.k,i:t.i,p}],[]);feito({mais:nv,menos:[]});requestAnimationFrame(()=>{if(!R)limpa()});
  }
  pg.addEventListener('pointerdown',inicio,o);pg.addEventListener('pointermove',move,o);pg.addEventListener('pointerup',fim,o);
  pg.addEventListener('pointercancel',e=>{dedos.delete(e.pointerId);if(R&&e.pointerId===R.id){R.p.length>12&&R.tipo==='pen'&&!R.apaga?(R.alvo=null,fim(e)):cancela()}},o);
  /* segura a rolagem só quando quem encostou foi a caneta, ou o dedo no modo de escrever com o dedo */
  pg.addEventListener('touchstart',e=>{if(!a.on)return;const cn=[...e.changedTouches].some(t=>t.touchType==='stylus');if(cn||R&&(R.tipo==='pen'||cfg.dedo&&e.touches.length<2)){if(e.cancelable)e.preventDefault()}},{...o,passive:false});
  pg.addEventListener('touchmove',e=>{if(R&&e.cancelable)e.preventDefault()},{...o,passive:false});
  /* a palma da mão encostando perto da caneta não aperta botões */
  pg.addEventListener('click',e=>{if(!a.on||!e.isTrusted)return;if(naoClica||e.pointerType==='touch'&&performance.now()-ult<450){e.preventDefault();e.stopPropagation()}},{...o,capture:true});
  pg.addEventListener('contextmenu',e=>{if(a.on)e.preventDefault()},o);pg.addEventListener('dragstart',e=>{if(a.on)e.preventDefault()},o);
}
const api={monta,sai,recebe,todas,mudou(){},pacote:async k=>{await(A&&A.cod===k?A.pronto:0);return empacota(await le(k))}};
return api;
})();
