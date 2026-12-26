{
const $=i=>document.getElementById(i),E=Estado,TOT=AULAS.length;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const semAc=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):(localStorage.setItem(k,v),true)}catch(e){return null}};
const lj=(k,p)=>{try{return JSON.parse(ls(k))??p}catch(e){return p}};
const plural=(n,a,b)=>n+' '+(n===1?a:b);

/* ---------- dados: guarda aqui e envia para a conta ---------- */
const IDX={};AULAS.forEach(a=>IDX[a.i]=a.n);
const cod=n=>AULAS[n-1].i;
/* S é guardado pelo código fixo do assunto, nunca pela posição na fila */
let S={},REM={},pend=new Set(),col=null,uid=null,conta='abrindo',rodando=new Set(),lido=false;
{const g=lj('curso-estado',{});for(const k in g)if(IDX[k])S[k]=E.junta(g[k]);pend=new Set(lj('curso-pend',[]))}
let localOk=true;
const guarda=()=>{localOk=!!ls('curso-estado',JSON.stringify(S));ls('curso-pend',JSON.stringify([...pend]))};
const doc=n=>S[cod(n)]||E.novo();
function sinc(){
  const t=conta==='ok'?(pend.size?'Sincronizando…':'Sincronizado'):conta==='abrindo'?'Sincronizando…':conta==='chave'?'Salvo só neste aparelho':conta==='longe'?'Sem conexão. Guardado neste aparelho':localOk?'Salvo neste aparelho':'Não consegui salvar aqui';
  if($('sinc').textContent!==t)$('sinc').textContent=t;
}
function muda(n,f){
  const k=cod(n),d=JSON.parse(JSON.stringify(doc(n)));f(d);S[k]=d;pend.add(k);guarda();sinc();envia(k);desenha();
}
const ARQ='progresso-curso-bnb.json';let chave=ls('curso-chave')||'',gist=ls('curso-gist')||'',erroS='',ocup=false,dnv=false,rel=null;
const envia=()=>agenda(1200);
function agenda(ms){if(!chave)return;clearTimeout(rel);rel=setTimeout(sincroniza,ms)}
const limite=ms=>{const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal};
let ligando=false;
async function gh(p,method='GET',b){
  const r=await fetch('https://api.github.com'+p,{method,cache:'no-store',signal:limite(20000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+chave,...(b?{'Content-Type':'application/json'}:{})},body:b?JSON.stringify(b):undefined});
  if(!r.ok)throw{s:r.status,lim:r.headers.get('x-ratelimit-remaining')==='0'};return r.json();
}
async function acha(){
  for(let p=1;p<=10;p++){const l=await gh('/gists?per_page=100&page='+p),m=l.filter(g=>g.files&&g.files[ARQ]).sort((x,y)=>x.created_at<y.created_at?-1:1)[0];if(m)return m.id;if(l.length<100)break}
  return '';
}
/* Lê o que está na conta, junta com o deste aparelho e grava só se houver novidade. Nunca substitui às cegas. */
async function sincroniza(){
  if(!chave)return;if(ocup){dnv=true;return}ocup=true;clearTimeout(rel);const minha=chave;if(pend.size||conta!=='ok'){conta='abrindo';sinc()}
  try{
    let g=null;
    if(gist)try{g=await gh('/gists/'+gist)}catch(e){if(e.s!==404)throw e;gist=''}
    if(!g){gist=await acha();if(gist)g=await gh('/gists/'+gist)}
    const R0={};const f=g&&g.files[ARQ];
    if(f){const t=f.truncated?await(await fetch(f.raw_url,{signal:limite(20000)})).text():f.content;let o;try{o=JSON.parse(t)}catch(e){throw{s:'arquivo'}}if(!o||o.curso!=='bnb'||!o.estado)throw{s:'arquivo'};for(const k in o.estado)if(o.estado[k]&&typeof o.estado[k]==='object')R0[k]=E.junta(o.estado[k])}
    if(chave!==minha)return;
    let mudou=false;const T={...R0};
    for(const k in R0)if(IDX[k]){const q=E.junta(S[k],R0[k]);if(!E.igual(q,S[k]||null)){S[k]=q;mudou=true}}
    for(const k in S)T[k]=S[k];
    guarda();
    if(!f||!E.igual(T,R0)){
      const b={files:{[ARQ]:{content:JSON.stringify({curso:'bnb',estado:T})}}};
      if(gist)await gh('/gists/'+gist,'PATCH',b);else gist=(await gh('/gists','POST',{description:'Progresso do Curso BNB (criado pelo aplicativo)',public:false,...b})).id;
    }
    if(chave!==minha)return;
    ls('curso-gist',gist);for(const k of [...pend])if(E.igual(S[k],T[k]))pend.delete(k);guarda();
    conta='ok';erroS='';if(mudou)desenha();
  }catch(e){
    if(chave!==minha)return;
    const s=e&&e.s;
    if(s==='arquivo'){conta='chave';erroS='O arquivo de progresso na sua conta do GitHub não abriu. Não mexi nele. Seu progresso continua neste aparelho.'}
    else if(!s||s>=500||s===429||e.lim){conta='longe';agenda(60000)}
    else{conta='chave';erroS=s===401?'O GitHub não aceitou a chave. Ela pode ter vencido ou sido copiada pela metade.':'A chave não tem permissão para gravar. Crie outra com a opção “gist” marcada.'}
  }finally{ocup=false;sinc();if(tela==='evolucao')desenha();if(dnv){dnv=false;agenda(300)}else if(chave&&pend.size&&conta==='ok')agenda(1200)}
}
function liga2(){
  if(ligando)return;
  const c=($('chv')?$('chv').value:'').trim();if(!c){avisa('Cole a chave primeiro.');return}
  ligando=true;const bt=document.querySelector('[data-a=liga]');if(bt)bt.textContent='Ligando…';
  chave=c;gist='';erroS='';conta='abrindo';sinc();sincroniza().then(()=>{ligando=false;if(bt&&bt.isConnected)bt.textContent='Ligar sincronização';if(conta==='ok'){ls('curso-chave',c);avisa('Pronto, aparelho ligado.');desenha()}else if(conta==='longe'){chave='';clearTimeout(rel);conta='so-aqui';sinc();avisa('Sem conexão agora. Tente de novo com internet.')}else{chave='';clearTimeout(rel);sinc();desenha()}});
}
function desliga(){chave='';gist='';erroS='';clearTimeout(rel);try{localStorage.removeItem('curso-chave');localStorage.removeItem('curso-gist')}catch(e){}conta='so-aqui';sinc();desenha();avisa('Desligado. Seu progresso continua neste aparelho.')}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&chave&&pend.size)sincroniza()});
setInterval(()=>{if(chave&&!document.hidden&&conta!=='chave')sincroniza()},60000);
const painel=()=>chave&&conta!=='chave'
  ?`<h2>Sincronização</h2><p style="max-width:66ch">Ligada. O que você marca aqui aparece nos outros aparelhos que tiverem a mesma conta do GitHub ligada.</p><div class="bts"><button class="bt2" data-a="agora">Sincronizar agora</button><button class="sut" data-a="desliga">Desligar neste aparelho</button></div>`
  :`<h2>Sincronizar celular e computador</h2>${erroS?`<p class="er" role="alert">${esc(erroS)}</p>`:''}<p style="max-width:66ch">Usa a sua conta do GitHub. Faça isto uma vez em cada aparelho:</p><ol style="max-width:62ch;padding-left:24px"><li><a href="https://github.com/settings/tokens/new?scopes=gist&description=Curso%20BNB" target="_blank" rel="noopener">Abra a página de chaves do GitHub</a>. Só a opção “gist” deve estar marcada. Em “Expiration”, escolha “No expiration”.</li><li>Toque em “Generate token” e copie a chave.</li><li>Cole aqui embaixo.</li></ol><label style="display:block;max-width:440px;font-weight:600">Chave do GitHub<input id="chv" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;min-height:50px;font:inherit;padding:0 12px;border:2px solid var(--ln);border-radius:4px;background:var(--bg);color:var(--ink);margin:4px 0 14px"></label><div class="bts"><button class="bt1" data-a="liga">Ligar sincronização</button>${chave?'<button class="sut" data-a="desliga">Desligar neste aparelho</button>':''}</div><p style="max-width:66ch;margin-top:14px"><small>A chave fica guardada só neste navegador e dá acesso apenas aos seus gists, que são notas do GitHub. Não a envie para ninguém.</small></p>`;
const tudo=()=>agenda(100);
async function liga(){lido=true;conta=chave?'abrindo':'so-aqui';sinc();desenha();if(chave)sincroniza()}
/* marcações feitas na primeira versão do curso */
function antigas(){
  if(ls('curso-migrado'))return;const v=lj('curso-feitas',[]);
  if(Array.isArray(v))for(const n of new Set(v))if(Number.isInteger(n)&&AULAS[n-1]&&!doc(n).regs.mig)muda(n,d=>{d.regs.mig={d:E.dataLocal(),t:'e'}});
  ls('curso-migrado','1');
}
addEventListener('online',tudo);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tudo();if(dia!==E.dataLocal())desenha()}});
addEventListener('storage',e=>{if(e.key==='curso-estado'&&e.newValue){try{const g=JSON.parse(e.newValue);for(const k in g)S[k]=E.junta(S[k],g[k]);desenha()}catch(x){}}});

/* ---------- ações ---------- */
const estudada=d=>E.regs(d).some(r=>r.t==='e');
function marca(n){
  if(!estudada(doc(n))){const id=E.id();muda(n,d=>{d.regs[id]={d:E.dataLocal(),t:'e'}});avisa('Marcada como estudada.',()=>apaga(n,[id]))}
  else{const ids=E.regs(doc(n)).filter(r=>r.t==='e').map(r=>r.id);apaga(n,ids);avisa('Desmarcada. Suas questões continuam guardadas.',()=>volta(n,ids))}
}
let tAv;function avisa(t,desf){
  const a=$('aviso');clearTimeout(tAv);a.textContent='';const s=document.createElement('span');s.textContent=t;a.append(s);
  if(desf){const b=document.createElement('button');b.textContent='Desfazer';b.onclick=()=>{a.hidden=true;desf()};a.append(b)}
  a.hidden=false;tAv=setTimeout(()=>{a.hidden=true},9000);
}
const apaga=(n,ids)=>muda(n,d=>{for(const i of ids)if(d.regs[i])d.regs[i]={...d.regs[i],x:1}});
/* apagado sempre vence entre aparelhos; por isso desfazer cria uma cópia nova */
const volta=(n,ids)=>muda(n,d=>{for(const i of ids){const {x,...r}=d.regs[i]||{};if(r.d)d.regs[E.id()]=r}});
let dlgFn=null;
function pede(n,tipo){
  const rev=tipo==='r';$('dlgt').textContent=rev?'Revisão feita':'Questões do TEC';
  $('dlgp').textContent=AULAS[n-1].t+(rev?'. Fez questões do TEC? Se não fez, deixe em branco.':'. Quantas você fez agora?');
  $('dF').value=$('dA').value='';$('dD').value=$('dD').max=E.dataLocal();$('dE').textContent='';document.querySelector('.qd').open=false;
  dlgFn=()=>{
    const r=E.confere($('dF').value,$('dA').value,$('dD').value,E.dataLocal(),!rev);
    if(r.erro){$('dE').textContent=r.erro;return}
    const id=E.id(),reg={d:r.d,t:tipo};if(r.f){reg.f=r.f;reg.a=r.a}
    $('dlg').close();muda(n,d=>{d.regs[id]=reg});avisa(rev?'Revisão guardada.':'Questões guardadas.',()=>apaga(n,[id]));
  };
  $('dlg').showModal();if(!rev)$('dF').focus();else $('dS').focus();
}
$('dlg').querySelector('form').addEventListener('submit',e=>{e.preventDefault();dlgFn&&dlgFn()});$('dC').onclick=()=>$('dlg').close();
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const n=+b.dataset.n;
  if(b.dataset.a==='marca')marca(n);
  else if(b.dataset.a==='q'||b.dataset.a==='r')pede(n,b.dataset.a);
  else if(b.dataset.a==='apaga'){const i=[b.dataset.i];apaga(n,i);avisa('Registro apagado.',()=>volta(n,i))}
  else if(b.dataset.a==='mais'){vermais=true;desenha()}
  else if(b.dataset.a==='csv')baixa();else if(b.dataset.a==='liga')liga2();else if(b.dataset.a==='desliga')desliga();else if(b.dataset.a==='agora')sincroniza().then(()=>avisa(conta==='ok'?'Sincronizado.':'Não consegui agora. Seu progresso está guardado aqui.'));else if(b.dataset.a==='leva')leva();else if(b.dataset.a==='traz')traz();
  else if(b.dataset.a==='tec'){const t=AULAS[n-1].c;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>avisa('Copiado.'),()=>avisa(t))}
});

/* ---------- telas ---------- */
let mat='',tela='inicio',dia=E.dataLocal(),vermais=false,R=[];
const calc=()=>{dia=E.dataLocal();R=AULAS.map(a=>E.resumo(doc(a.n),dia))};
const caixa=(n,r)=>`<button class="cx" role="checkbox" aria-checked="${r.est}" data-a="marca" data-n="${n}" aria-label="Estudada: ${esc(AULAS[n-1].t)}"><i></i></button>`;
function prontas(){return AULAS.filter(a=>R[a.n-1].pronta).map(a=>{const p=E.recente(doc(a.n));return{a,b:p!==null&&p<E.MIN_PCT?0:1,q:R[a.n-1].proxima}}).sort((x,y)=>x.b-y.b||(x.b&&x.q!==y.q?(x.q<y.q?-1:1):x.a.n-y.a.n)).map(x=>x.a)}
const erradas=n=>Object.entries(doc(n).qz||{}).filter(([,v])=>v&&!v.c).map(([k])=>k);
const html=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};
function tInicio(){
  const falta=AULAS.filter(a=>!R[a.n-1].est),u=AULAS[(IDX[ls('curso-ultima')]||0)-1],cont=u&&!R[u.n-1].est,a=cont?u:falta[0],pr=prontas();
  html($('cartoes'),(a?`<a class="prox" href="#aula-${a.n}">${cont?'Continue de onde parou':falta.length<TOT?'Próxima aula':'Comece por aqui'}<b>${esc(a.t)}</b><i>Abrir a aula</i></a>`:`<a class="prox" href="#revisar">A fila acabou<b>Todas as aulas estudadas</b><i>Ir para Revisar</i></a>`)+(pr.length?`<a class="rever" href="#revisar-${pr[0].n}">Boa para rever<b>${esc(pr[0].t)}</b></a>`:''));
  const t=semAc($('busca').value.trim());
  html($('lista'),['Alta','Média','Baixa'].map(p=>{const v=AULAS.filter(a=>a.p===p&&(!mat||a.m===mat)&&(!t||semAc(a.t+' '+a.m+' '+a.k).includes(t)));
    return v.length?`<h2>Importância ${p.toLowerCase()}</h2><ol>`+v.map(a=>`<li class="lin">${caixa(a.n,R[a.n-1])}<a class="it" href="#aula-${a.n}"><span>${a.n}</span><span><b>${esc(a.t)}</b><small>${esc(a.m)}</small></span></a></li>`).join('')+'</ol>':''}).join('')||'<p>Nenhum assunto com esse nome. Tente uma palavra mais curta.</p>');
}
function tRevisar(){
  const pr=prontas(),v=vermais?pr:pr.slice(0,3),er=AULAS.map(a=>[a,erradas(a.n)]).filter(x=>x[1].length);
  html($('revisar'),`<h1>Revisar</h1><p>O que você já estudou volta sozinho para cá. Pode deixar para outro dia; nada se perde.</p>`+
   (v.length?v.map(a=>{const r=R[a.n-1];return `<div class="rv"><div><b>${esc(a.t)}</b><small>${esc(a.m)}${r.f?` · ${E.nota(r.a,r.f)} no TEC`:''}</small></div><div class="bts"><a class="bt1" href="#revisar-${a.n}">Abrir revisão</a><button class="bt2" data-a="r" data-n="${a.n}">Já revisei</button></div></div>`}).join('')+(pr.length>v.length?`<button class="sut" data-a="mais">Ver outros</button>`:'')
    :`<p><b>Nada para rever agora.</b> Se quiser, siga para a <a href="#inicio">próxima aula</a>.</p>`)+
   (er.length?`<h2>Questões do curso que você errou</h2><p>Acertou, ela sai daqui.</p>`+er.map(([a,q])=>`<div class="rv"><div><b>${esc(a.t)}</b><small>${plural(q.length,'questão','questões')}</small></div><div class="bts"><a class="bt2" href="#refazer-${a.n}">Refazer</a></div></div>`).join(''):''));
}
const NT={e:'Estudei',r:'Revisei',q:'Questões'};
function tEdital(){
  const ab=new Set([...$('edital').querySelectorAll('details[open]')].map(x=>x.dataset.k));
  const o=(k)=>`data-k="${k}"${ab.has(k)?' open':''}`;
  html($('edital'),`<h1>Edital</h1><p>Edital de 2022 do BNB, ajustado para a FGV. Anote aqui as questões que fizer no TEC.</p>`+ORD.map(m=>{
    const v=AULAS.filter(a=>a.m===m),e=v.filter(a=>R[a.n-1].est).length,f=v.reduce((s,a)=>s+R[a.n-1].f,0),c=v.reduce((s,a)=>s+R[a.n-1].a,0);
    return `<details class="mat" ${o('m'+ORD.indexOf(m))}><summary>${esc(m)}<span>${e} de ${v.length}${f?' · '+E.nota(c,f)+' no TEC':''}</span></summary>`+v.map(a=>{const r=R[a.n-1];
      return `<div class="mt">${caixa(a.n,r)}<div><a class="n" href="#aula-${a.n}">${esc(a.t)}</a><small>Importância ${a.p.toLowerCase()} · ${a.n}º da fila</small>${r.f?`<div class="nums"><span>Fiz ${r.f}</span><span>Acertei ${r.a}</span><span>Errei ${r.f-r.a}</span>${r.f>9?`<b>${E.pct(r.a,r.f)}</b>`:''}</div>`:''}<button class="sut" data-a="q" data-n="${a.n}">Anotar questões</button>
      <details ${o('d'+a.n)}><summary>Texto do edital, filtro do TEC e histórico</summary><p>${a.e?'<b>Edital de 2022:</b> '+esc(a.e):'Não estava no edital de 2022. Entrou porque a FGV costuma cobrar.'}</p><p><b>No TEC:</b> ${esc(a.c)} <button class="sut" data-a="tec" data-n="${a.n}">Copiar</button></p>${r.regs.length?`<ul class="hist">${r.regs.slice().reverse().map(x=>`<li><span>${E.dataBR(x.d)} · ${NT[x.t]||''}${x.f?` · ${x.a} de ${x.f}`:''}</span><button class="sut" data-a="apaga" data-n="${a.n}" data-i="${esc(x.id)}" aria-label="Apagar registro de ${E.dataBR(x.d)}">Apagar</button></li>`).join('')}</ul>`:''}${r.proxima&&!r.pronta?`<p>Volta para Revisar em ${E.dataBR(r.proxima)}.</p>`:''}</details></div></div>`}).join('')+'</details>'}).join(''));
}
const barra=(r,p,t)=>`<div class="br" data-r="${r}"><i><u style="width:${p}%"></u></i><span>${t}</span></div>`;
function tEvolucao(){
  if(false){html($('evolucao'),`<h1>Evolução</h1><p>${conta==='abrindo'?'Abrindo seus dados…':'Ainda não consegui abrir seus dados. Nada foi perdido; tente de novo quando a internet voltar.'}</p>`);return}
  const e=R.filter(r=>r.est).length,f=R.reduce((s,r)=>s+r.f,0),c=R.reduce((s,r)=>s+r.a,0);
  html($('evolucao'),`<h1>Evolução</h1><div class="tres"><div><b>${E.pct(e,TOT)||'0%'}</b><span>do edital: ${plural(e,'assunto estudado','assuntos estudados')} de ${TOT}</span></div><div><b>${f?E.nota(c,f):'–'}</b><span>de acerto no TEC${f?'':' (aparece quando você anotar questões)'}</span></div><div><b>${f.toLocaleString('pt-BR')}</b><span>${f===1?'questão feita':'questões feitas'} no TEC</span></div></div>
  <div class="ev t"><span>Matéria</span><span>Estudado</span><span>Acerto no TEC</span></div>`+ORD.map(m=>{const v=AULAS.filter(a=>a.m===m),n=v.filter(a=>R[a.n-1].est).length,F=v.reduce((s,a)=>s+R[a.n-1].f,0),C=v.reduce((s,a)=>s+R[a.n-1].a,0);
   return `<div class="ev"><b>${esc(m)}</b>${barra('Estudado',100*n/v.length,n+' de '+v.length)}${F?barra('Acerto no TEC',100*C/F,F<10?E.nota(C,F):E.pct(C,F)+' em '+F):'<span class="br" data-r="Acerto no TEC">Sem questões ainda</span>'}</div>`}).join('')+`<p style="margin-top:26px"><button class="sut" data-a="csv">Baixar uma cópia para abrir no Excel</button></p>${painel()}<h2>Cópia de segurança</h2><p style="max-width:66ch">Guarda seu progresso em um arquivo. Ao abrir uma cópia, ela soma com o que já existe, sem apagar nada.</p><div class="bts"><button class="bt1" data-a="leva">Salvar cópia do progresso</button><button class="bt2" data-a="traz">Abrir uma cópia</button></div>`);
}
const down={async save({filename,data}){const u=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=filename;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)}};
async function leva(){
  const nome='progresso-bnb-'+E.dataLocal()+'.txt',txt=JSON.stringify({curso:'bnb',estado:S});
  const f=new File([txt],nome,{type:'text/plain'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
  await down.save({filename:nome,data:txt});avisa('Cópia salva nos seus downloads.');
}
function traz(){
  const i=document.createElement('input');i.type='file';i.accept='.txt,.json,text/plain,application/json';
  i.onchange=async()=>{
    let g;try{const o=JSON.parse(await i.files[0].text());if(o.curso!=='bnb'||!o.estado||typeof o.estado!=='object')throw 0;g=o.estado}catch(e){avisa('Este arquivo não é uma cópia do progresso do curso.');return}
    const antes=S;S={...S};for(const k in g)if(IDX[k]&&g[k]&&typeof g[k]==='object')S[k]=E.junta(S[k],g[k]);
    guarda();sinc();desenha();avisa(localOk?'Progresso somado ao deste aparelho.':'Não consegui salvar aqui.',()=>{S=antes;guarda();desenha()});
  };i.click();
}
async function baixa(){
  const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"',L=[['Ordem','Importância','Matéria','Assunto','Estudado','Fiz','Acertei','Errei','% de acerto','Último estudo ou revisão','Revisões']];
  AULAS.forEach((a,i)=>{const r=R[i];L.push([a.n,a.p,a.m,a.t,r.est?'Sim':'Não',r.f||'',r.f?r.a:'',r.f?r.f-r.a:'',E.pct(r.a,r.f),E.dataBR(r.ultimo),r.revs||''])});
  try{await down.save({filename:'estudos-bnb.csv',data:'\ufeff'+L.map(l=>l.map(q).join(';')).join('\r\n')})}catch(e){avisa('A cópia não foi baixada.')}
}
const ORD=['Português','Raciocínio Lógico','Lógica de Programação','Arquitetura de Software','Engenharia de Software','Linguagens e Tecnologias','Banco de Dados','Computação em Nuvem','Segurança e LGPD','Governança, SO e Redes'];
const TELAS={inicio:tInicio,revisar:tRevisar,edital:tEdital,evolucao:tEvolucao,aula:()=>acaoAula()};
function desenha(){
  const at=document.activeElement,id=at&&at.dataset&&at.dataset.a?`[data-a="${at.dataset.a}"][data-n="${at.dataset.n}"]`:null;
  calc();TELAS[tela]();
  if(id&&!document.contains(at)){const x=document.querySelector(id);x&&x.focus({preventScroll:true})}
}
$('filt').innerHTML=['',...ORD].map(m=>`<button data-m="${esc(m)}" aria-pressed="${m===''}">${m?esc(m):'Todas'}</button>`).join('');
$('filt').addEventListener('click',e=>{const b=e.target.closest('button');if(b){mat=b.dataset.m;[...$('filt').children].forEach(x=>x.setAttribute('aria-pressed',x===b));tInicio()}});
$('busca').addEventListener('input',tInicio);

/* ---------- aula ---------- */
const aula=$('aula');let nAula=0,modo='';
function widTV(el){
  const s={P:true,Q:false},L=[['P ∧ Q','e',(p,q)=>p&&q],['P ∨ Q','ou',(p,q)=>p||q],['P ⊻ Q','ou...ou',(p,q)=>p!==q],['P → Q','se...então',(p,q)=>!p||q],['Q → P','se...então, invertido',(p,q)=>!q||p],['P ↔ Q','se e somente se',(p,q)=>p===q]];
  const d=()=>{el.innerHTML=`<div class="bt">${['P','Q'].map(k=>`<button class="sw" data-k="${k}" aria-pressed="${s[k]}">${k}: ${s[k]?'verdadeira':'falsa'}</button>`).join('')}</div><div class="rs">${L.map(([a,b,f])=>`<div><span><b>${a}</b> ${b}</span><b class="${f(s.P,s.Q)?'v':'f'}">${f(s.P,s.Q)?'V':'F'}</b></div>`).join('')}</div>`};
  el.addEventListener('click',e=>{const b=e.target.closest('.sw');if(b){const k=b.dataset.k;s[k]=!s[k];d();el.querySelector(`[data-k=${k}]`).focus()}});d();
}
const qid=q=>{let h=5381;for(const c of q.querySelector('p').textContent.replace(/\s+/g,' '))h=(h*33^c.codePointAt(0))>>>0;return 'q'+h.toString(36)};
function quiz(q,iq,n){
  const c=+q.dataset.c,ol=q.querySelector('ol.a'),ex=q.querySelector('.exp'),ops=document.createElement('div');ops.className='ops';
  [...ol.children].forEach((li,i)=>{const b=document.createElement('button');b.className='op';b.innerHTML=`<b>${'ABCDE'[i]}</b><span>${li.innerHTML}</span>`;b.onclick=()=>{
    [...ops.children].forEach((x,j)=>{x.disabled=true;if(j===c)x.classList.add('ok');else if(j===i)x.classList.add('no')});
    ex.querySelector('.vd')?.remove();const p=document.createElement('p');p.className='vd';p.setAttribute('role','status');p.textContent=i===c?'Certo, letra '+'ABCDE'[c]+'.':'A resposta é a letra '+'ABCDE'[c]+'.';ex.prepend(p);ex.hidden=false;
    if(!ex.querySelector('.de')){const r=document.createElement('button');r.className='de';r.textContent='Responder de novo';r.onclick=()=>{[...ops.children].forEach(x=>{x.disabled=false;x.classList.remove('ok','no')});ex.hidden=true;ops.children[0].focus()};ex.append(r)}
    const at=doc(n).qz[iq],ok=i===c?1:0;if(!at||at.c!==ok)muda(n,d=>{d.qz[iq]={c:ok,t:Date.now()}});
  };ops.append(b)});
  ol.replaceWith(ops);ex.hidden=true;
}
function acaoAula(){
  const el=$('acao');if(!el||!nAula)return;const r=R[nAula-1],n=nAula,nx=AULAS.find(a=>a.n>n&&!R[a.n-1].est);
  html(el,(r.est?`<p><b>Aula estudada.</b>${r.pronta?' Terminou a revisão? Toque em “Já revisei”.':''}</p>`:`<p><b>Terminou?</b> Marque, e o assunto volta em Revisar daqui a alguns dias.</p>`)+`<div class="bts">${r.est?(modo||r.pronta?`<button class="bt1" data-a="r" data-n="${n}">Já revisei</button>`:nx?`<a class="bt1" href="#aula-${nx.n}">Próxima aula</a>`:''):`<button class="bt1" data-a="marca" data-n="${n}">Marcar como estudada</button>`}<button class="bt2" data-a="q" data-n="${n}">Anotar questões do TEC</button><button class="bt2" data-a="tec" data-n="${n}">Copiar filtro do TEC</button>${r.est?`<button class="sut" data-a="marca" data-n="${n}">Desmarcar</button>`:''}</div>${r.f?`<p style="margin:14px 0 0">No TEC, neste assunto: ${r.a} de ${r.f} ${r.f>9?` (${E.pct(r.a,r.f)})`:''}.</p>`:''}`);
}
async function abre(n,md){
  const a=AULAS[n-1];if(!a){location.hash='inicio';return}
  const rota=location.hash;nAula=n;modo=md;$('acao')?.removeAttribute('id');scrollTo(0,0);aula.className='aula';
  aula.innerHTML='<div class="g"><p style="padding-top:40px">Abrindo a aula…</p></div>';
  let h;try{h=TEXTO[a.f];if(!h)throw 0}catch(e){if(location.hash===rota)aula.innerHTML=`<div class="g"><p style="padding-top:40px">A aula não carregou.</p><p class="bts"><button class="bt1" id="denovo">Tentar de novo</button><a class="bt2" href="#inicio">Voltar</a></p></div>`,$('denovo').onclick=()=>abre(n,md);return}
  if(location.hash!==rota)return;
  const pr=AULAS[n-2],nx=AULAS[n];
  aula.innerHTML=`<div class="g cab"><p>${esc(a.m)} · importância ${a.p.toLowerCase()} · ${n} de ${TOT}</p><h1>${esc(a.t)}</h1><p class="res"></p>${md?`<div class="rapido"><a class="bt2" href="#aula-${n}">Ver a aula completa</a></div>`:`<div class="rapido"><a class="bt2" href="#revisar-${n}">Fazer só a revisão</a></div>`}</div>${md?'':'<div class="g nav" role="navigation" aria-label="Partes da aula"></div>'}<div class="g txt">${h}</div><div class="g"><div class="acao" id="acao"></div>${md?'':`<div class="fim">${pr?`<a href="#aula-${pr.n}">Anterior: ${esc(pr.t)}</a>`:'<span></span>'}${nx?`<a href="#aula-${nx.n}">Próxima: ${esc(nx.t)}</a>`:'<span></span>'}</div>`}</div>`;
  const rs=aula.querySelector('.txt .resumo');if(rs){aula.querySelector('.res').innerHTML=md?(md==='refazer'?'Só as questões que você errou.':'Tente responder antes de reler. O resumo fica no fim.'):rs.innerHTML;rs.remove()}
  aula.querySelector('.txt .tec')?.remove();
  const qs=[...aula.querySelectorAll('.q')],er0=erradas(n);
  const ids=qs.map(qid);qs.forEach((q,i)=>quiz(q,ids[i],n));aula.querySelectorAll('[data-w=tv]').forEach(widTV);
  if(md){
    aula.classList.add('so-rev');const cx=aula.querySelector('.quiz');aula.querySelector('.txt').prepend(cx);
    const er=er0.map(x=>ids.indexOf(x)).filter(i=>i>=0).sort((a,b)=>a-b);if(er.length<er0.length)muda(n,d=>{for(const k of er0)if(!ids.includes(k))d.qz[k]={c:1,t:Date.now()}});
    if(md==='refazer')qs.forEach((q,i)=>q.classList.toggle('dp',!er.includes(i)));
    er.slice().reverse().forEach(i=>{const p=document.createElement('p');p.className='marca-e';p.textContent='Você errou esta antes';qs[i].before(p);cx.prepend(p,qs[i])});
    const aj=document.createElement('p');aj.className='ajr';aj.innerHTML='<button class="bt2">Ver o resumo e as pegadinhas</button>';aj.firstChild.onclick=()=>{aula.classList.add('ver');aj.remove()};cx.after(aj);
  }else{
    aula.querySelector('.nav').innerHTML=[...aula.querySelectorAll('.txt h2')].map((x,j)=>{x.id='p'+j;return `<a href="#aula-${n}" data-v="p${j}">${esc(x.dataset.n||x.textContent)}</a>`}).join('');
    ls('curso-ultima',cod(n));
  }
  calc();acaoAula();document.title=a.t;
}
aula.addEventListener('click',e=>{const l=e.target.closest('[data-v]');if(l){e.preventDefault();$(l.dataset.v).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}});
function rota(){
  if($('dlg').open)$('dlg').close();$('aviso').hidden=true;
  const m=location.hash.match(/^#(aula|revisar|refazer)-(\d+)$/),t=m?'aula':(location.hash.slice(1)||'inicio');
  tela=TELAS[t]?t:'inicio';vermais=false;
  for(const k of ['casa','revisar','edital','evolucao','aula'])$(k).hidden=k!==(tela==='inicio'?'casa':tela);
  const ab=m?(m[1]==='aula'?'inicio':'revisar'):tela;document.querySelectorAll('.abas a').forEach(x=>x.getAttribute('href')==='#'+ab?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));
  if(m)return abre(+m[2],m[1]==='aula'?'':m[1]);
  nAula=0;scrollTo(0,0);document.title='Curso BNB desenvolvimento';desenha();
}
addEventListener('hashchange',rota);rota();sinc();liga();
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if('serviceWorker' in navigator&&location.protocol!=='file:'){const tinha=!!navigator.serviceWorker.controller,t0=Date.now();navigator.serviceWorker.addEventListener('controllerchange',()=>{if(tinha&&Date.now()-t0<15000&&!$('dlg').open&&!ligando&&!($('chv')&&$('chv').value))location.reload()});navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
