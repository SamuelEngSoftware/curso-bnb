{
const $=i=>document.getElementById(i),E=Estado,TOT=AULAS.length;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const semAc=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):(localStorage.setItem(k,v),true)}catch(e){return null}};
const lj=(k,p)=>{try{return JSON.parse(ls(k))??p}catch(e){return p}};
const plural=(n,a,b)=>n+' '+(n===1?a:b);

/* ---------- dados: guarda aqui e envia para a conta ---------- */
const IDX={};AULAS.forEach(a=>IDX[a.i]=a.n);
/* os simulados moram em um registro próprio, que não é aula */
IDX.SIM=9999;IDX.REL=9998;
const cod=n=>AULAS[n-1].i;
/* S é guardado pelo código fixo do assunto, nunca pela posição na fila */
let S={},REM={},pend=new Set(),col=null,uid=null,conta='abrindo',rodando=new Set(),lido=false;
{const g=lj('curso-estado',{});for(const k in g)if(IDX[k])S[k]=E.junta(g[k]);pend=new Set(lj('curso-pend',[]))}
let localOk=true;
const guarda=()=>{localOk=!!ls('curso-estado',JSON.stringify(S));ls('curso-pend',JSON.stringify([...pend]))};
const doc=n=>S[cod(n)]||E.novo();
function sinc(){
  const t=conta==='ok'?(pend.size?'Sincronizando…':Object.keys(pendT).length?(falhaT?'Rabiscos guardados aqui, ainda não enviados':'Sincronizando…'):'Sincronizado'):conta==='abrindo'?'Sincronizando…':conta==='chave'?'Salvo só neste aparelho':conta==='longe'?'Sem conexão. Guardado neste aparelho':localOk?'Salvo neste aparelho':'Não consegui salvar aqui';
  /* o desenho diz a situação; as palavras ficam para o leitor de tela e para quem tocar */
  const k=conta==='chave'||/^Não consegui/.test(t)?'erro':/…$/.test(t)?'indo':/^Sem conexão|não enviados$/.test(t)?'longe':/^Sincronizado|na sua conta$/.test(t)?'ok':'aqui',b=$('sinc');
  if(b.dataset.k!==k)b.dataset.k=k;if($('sinct').textContent!==t)$('sinct').textContent=t;
}
const muda=(n,f)=>mudaK(cod(n),f);
function mudaK(k,f){
  const d=E.junta(JSON.parse(JSON.stringify(S[k]||E.novo())));f(d);S[k]=d;pend.add(k);guarda();sinc();envia(k);desenha();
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
      if(gist)await gh('/gists/'+gist,'PATCH',b);else gist=(await gh('/gists','POST',{description:'Progresso do Hub BNB (criado pelo aplicativo)',public:false,...b})).id;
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
/* ---- rabiscos: um gist por matéria, um arquivo por aula, separados do progresso ---- */
const RAB=/^rabiscos-bnb-([A-Z]{2})[0-9]+[.]json$/,arqR=k=>'rabiscos-bnb-'+k+'.json';
let pendT=lj('curso-tinta-pend',{}),vistoT=lj('curso-tinta-visto',{}),gT=lj('curso-tinta-gist',{}),ocT=false,dnvT=false,relT=null,falhaT=false;
const poeT=()=>{ls('curso-tinta-pend',JSON.stringify(pendT));ls('curso-tinta-visto',JSON.stringify(vistoT));ls('curso-tinta-gist',JSON.stringify(gT))};
/* o horário do GitHub vai só até o segundo: mudança muito recente é lida de novo na próxima vez */
const firme=t=>Date.now()-Date.parse(t)>10000?t:'';
const agendaT=ms=>{if(!chave)return;clearTimeout(relT);relT=setTimeout(sincT,ms)};
let primT=0;
Tinta.mudou=k=>{pendT[k]=(pendT[k]||0)+1;poeT();if(!chave)return;sinc();
  /* enquanto a pessoa escreve, junta tudo e envia de tempos em tempos */
  if(!primT||Date.now()-primT>30000)primT=Date.now();agendaT(Math.max(300,Math.min(8000,primT+15000-Date.now())))};
async function sincT(){
  if(!chave||conta==='chave')return;if(ocT){dnvT=true;return}ocT=true;clearTimeout(relT);primT=0;const minha=chave;
  try{
    if(!ls('curso-tinta-enviado')){for(const k of await Tinta.todas())pendT[k]=(pendT[k]||0)+1;poeT();ls('curso-tinta-enviado','1')}
    const M={};
    for(let p=1;p<=10;p++){const l=await gh('/gists?per_page=100&page='+p);for(const g of l){const n=Object.keys(g.files||{}).find(x=>RAB.test(x));if(n)(M[n.match(RAB)[1]]=M[n.match(RAB)[1]]||[]).push(g)}if(l.length<100)break}
    const pre=k=>k.slice(0,2);
    /* a lista do GitHub pode demorar a mostrar um arquivo novo; se ele foi mesmo apagado, este aparelho envia tudo de novo */
    for(const m in gT)if(!(M[m]||[]).some(g=>g.id===gT[m])){try{(M[m]=M[m]||[]).push(await gh('/gists/'+gT[m]))}catch(e){if(e.s!==404)throw e;delete gT[m];for(const k of await Tinta.todas())if(pre(k)===m)pendT[k]=(pendT[k]||0)+1;poeT()}}
    const grupos=new Set([...Object.keys(M),...Object.keys(pendT).filter(k=>IDX[k]).map(pre)]);
    for(const m of grupos){
      const gs=(M[m]||[]).sort((x,y)=>x.created_at<y.created_at?-1:1),meus=()=>Object.keys(pendT).filter(k=>IDX[k]&&pre(k)===m),quebrados=new Set();
      if(!meus().length&&gs.every(g=>vistoT[g.id]===g.updated_at))continue;
      for(const g0 of gs){
        const g=await gh('/gists/'+g0.id);
        for(const n in g.files){const c=n.match(RAB);if(!c)continue;const k=n.slice(13,-5);if(!IDX[k])continue;const f=g.files[n];
          let o;try{o=JSON.parse(f.truncated?await(await fetch(f.raw_url,{signal:limite(40000)})).text():f.content);if(!o||o.curso!=='bnb'||!o.t)throw 0}catch(e){if(e&&e.name)if(e.name!=='SyntaxError')throw e;quebrados.add(k);continue}
          if(chave!==minha)return;
          if(await Tinta.recebe(k,o)&&g0===gs[0]&&!pendT[k])pendT[k]=1;
        }
        vistoT[g0.id]=firme(g.updated_at);poeT();
      }
      const env=meus().filter(k=>!quebrados.has(k));if(!env.length)continue;
      const antes={},files={};for(const k of env){antes[k]=pendT[k];files[arqR(k)]={content:JSON.stringify({curso:'bnb',...await Tinta.pacote(k)})}}
      if(chave!==minha)return;
      const g=gs[0]?await gh('/gists/'+gs[0].id,'PATCH',{files}):await gh('/gists','POST',{description:'Rabiscos do Hub BNB (criado pelo aplicativo)',public:false,files});
      if(chave!==minha)return;
      vistoT[g.id]=firme(g.updated_at);gT[m]=g.id;for(const k of env)if(pendT[k]===antes[k])delete pendT[k];poeT();
    }
    falhaT=false;
  }catch(e){falhaT=true}
  finally{ocT=false;sinc();if(dnvT){dnvT=false;agendaT(500)}else if(chave&&!falhaT&&Object.keys(pendT).length)agendaT(8000)}
}
const zeraT=()=>{vistoT={};gT={};try{localStorage.removeItem('curso-tinta-enviado')}catch(e){}poeT()};
addEventListener('online',()=>agendaT(500));
document.addEventListener('visibilitychange',()=>{if(!chave)return;if(document.hidden){if(Object.keys(pendT).length)setTimeout(sincT,50)}else agendaT(300)});
setInterval(()=>{if(chave&&!document.hidden)sincT()},60000);
function liga2(){
  if(ligando)return;
  const c=($('chv')?$('chv').value:'').trim();if(!c){avisa('Cole a chave primeiro.');return}
  ligando=true;const bt=document.querySelector('[data-a=liga]');if(bt)bt.textContent='Ligando…';
  chave=c;gist='';erroS='';conta='abrindo';sinc();sincroniza().then(()=>{ligando=false;if(bt&&bt.isConnected)bt.textContent='Ligar sincronização';if(conta==='ok'){ls('curso-chave',c);zeraT();sincT();avisa('Pronto, aparelho ligado.');desenha()}else if(conta==='longe'){chave='';clearTimeout(rel);conta='so-aqui';sinc();avisa('Sem conexão agora. Tente de novo com internet.')}else{chave='';clearTimeout(rel);sinc();desenha()}});
}
function desliga(){chave='';gist='';erroS='';clearTimeout(rel);try{localStorage.removeItem('curso-chave');localStorage.removeItem('curso-gist')}catch(e){}clearTimeout(relT);zeraT();conta='so-aqui';sinc();desenha();avisa('Desligado. Seu progresso continua neste aparelho.')}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&chave&&pend.size)sincroniza()});
setInterval(()=>{if(chave&&!document.hidden&&conta!=='chave')sincroniza()},60000);
const painel=()=>chave&&conta!=='chave'
  ?`<h2>Sincronização</h2><p style="max-width:66ch">Ligada. O que você marca e rabisca aqui aparece nos outros aparelhos que tiverem a mesma conta do GitHub ligada.</p><div class="bts"><button class="bt2" data-a="agora">Sincronizar agora</button><button class="sut" data-a="desliga">Desligar neste aparelho</button></div>`
  :`<h2>Sincronizar celular e computador</h2>${erroS?`<p class="er" role="alert">${esc(erroS)}</p>`:''}<p style="max-width:66ch">Usa a sua conta do GitHub. Faça isto uma vez em cada aparelho:</p><ol style="max-width:62ch;padding-left:24px"><li><a href="https://github.com/settings/tokens/new?scopes=gist&description=Hub%20BNB" target="_blank" rel="noopener">Abra a página de chaves do GitHub</a>. Só a opção “gist” deve estar marcada. Em “Expiration”, escolha “No expiration”.</li><li>Toque em “Generate token” e copie a chave.</li><li>Cole aqui embaixo.</li></ol><label style="display:block;max-width:440px;font-weight:600">Chave do GitHub<input id="chv" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;min-height:50px;font:inherit;padding:0 12px;border:2px solid var(--mut);border-radius:4px;background:var(--bg);color:var(--ink);margin:4px 0 14px"></label><div class="bts"><button class="bt1" data-a="liga">Ligar sincronização</button>${chave?'<button class="sut" data-a="desliga">Desligar neste aparelho</button>':''}</div><p style="max-width:66ch;margin-top:14px"><small>A chave fica guardada só neste navegador e dá acesso apenas aos seus gists, que são notas do GitHub. Não a envie para ninguém.</small></p>`;
const tudo=()=>agenda(100);
async function liga(){lido=true;conta=chave?'abrindo':'so-aqui';sinc();desenha();if(chave){sincroniza();agendaT(1500)}}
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
$('sinc').onclick=()=>{const t=$('sinct').textContent;avisa({ok:'Sincronizado. Está tudo na sua conta.',indo:'Sincronizando…',longe:t+(/conexão/.test(t)?'. Envio quando a internet voltar.':'.'),aqui:'Salvo só neste aparelho. Para sincronizar, veja a aba Evolução.',erro:t+'. Veja o motivo na aba Evolução.'}[$('sinc').dataset.k])};
let tAv;function avisa(t,desf,rot='Desfazer'){
  const a=$('aviso');clearTimeout(tAv);a.textContent='';const s=document.createElement('span');s.textContent=t;a.append(s);
  if(desf){const b=document.createElement('button');b.textContent=rot;const at=document.activeElement.dataset||{};b.onclick=()=>{a.hidden=true;desf();refoca(`main:not([hidden]) [data-a="${at.a}"][data-n="${at.n}"]`,at.n)};a.append(b)}
  a.hidden=false;tAv=setTimeout(()=>{a.hidden=true},9000);
}
/* baixa sem sair da aula; no iPhone abre o compartilhar, porque o app instalado não tem botão de voltar no PDF */
async function pdf(e,b,n){
  if(location.protocol==='file:')return;e.preventDefault();if(b.dataset.on)return;b.dataset.on=1;b.textContent='Baixando…';
  const nome='Aula '+n+' - '+AULAS[n-1].t.replace(/[^\p{L}\d ]+/gu,' ').replace(/ +/g,' ').trim()+'.pdf';
  try{
    const r=await fetch(b.getAttribute('href'));if(!r.ok)throw 0;const d=new Blob([await r.arrayBuffer()],{type:'application/pdf'}),f=new File([d],nome,{type:'application/pdf'});
    let foi=false;
    if((/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&navigator.canShare&&navigator.canShare({files:[f]}))try{await navigator.share({files:[f]});foi=true}catch(x){foi=x.name==='AbortError'}
    if(!foi){const u=URL.createObjectURL(d),l=document.createElement('a');l.href=u;l.download=nome;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);avisa('PDF salvo nos seus downloads.')}
  }catch(x){avisa('Não consegui baixar o PDF. Ele precisa de internet.')}
  delete b.dataset.on;b.textContent='Baixar em PDF';
}
const apaga=(n,ids)=>muda(n,d=>{for(const i of ids)if(d.regs[i])d.regs[i]={...d.regs[i],x:1}});
/* apagado sempre vence entre aparelhos; por isso desfazer cria uma cópia nova */
const volta=(n,ids)=>muda(n,d=>{for(const i of ids){const {x,...r}=d.regs[i]||{};if(r.d)d.regs[E.id()]=r}});
const apagaE=(n,ids)=>muda(n,d=>{for(const i of ids)if(d.er[i])d.er[i]={x:1}});
const poeE=(d,t)=>{const i=E.id();d.er[i]={d:E.dataLocal(),t,q:Date.now()};return i};
let dlgFn=null;
/* o campo de erro só aparece quando a conta mostra que houve erro */
const veErro=()=>{if(dlgTipo==='x')return;const f=+$('dF').value,a=$('dA').value.trim();$('dXl').hidden=!(f>0&&a!==''&&+a<f)};
let dlgTipo='';
function prepara(tipo){dlgTipo=tipo;const so=tipo==='x';document.querySelector('.cps').hidden=so;document.querySelector('.qd').hidden=so;$('dXl').hidden=!so;$('dX').value='';$('dE').textContent=''}
function anota(n,id){
  prepara('x');const at=id&&(doc(n).er||{})[id];$('dlgt').textContent=at?'Mudar a anotação':'Caderno de erros';$('dlgp').textContent=AULAS[n-1].t+'.';
  $('dXt').textContent=at?'Anotação':'O que você errou ou confundiu?';$('dXs').hidden=!!at;if(at)$('dX').value=at.t;
  dlgFn=()=>{
    const L=E.linhas($('dX').value);if(!L.length){$('dE').textContent='Escreva uma frase.';return}
    $('dlg').close();
    if(at){muda(n,d=>{d.er[id]={...at,t:L.join(' '),q:Date.now()}});avisa('Anotação mudada.');return}
    let ids=[];muda(n,d=>{ids=L.map(t=>poeE(d,t))});avisa(L.length>1?'Erros anotados.':'Erro anotado.',()=>apagaE(n,ids));
  };
  $('dlg').showModal();$('dX').focus();
}
$('dF').addEventListener('input',veErro);$('dA').addEventListener('input',veErro);
function pede(n,tipo){
  prepara(tipo);$('dXt').textContent='O que você errou? Se quiser, anote.';$('dXs').hidden=false;
  const rev=tipo==='r';$('dlgt').textContent=rev?'Revisão feita':'Questões do TEC';
  $('dlgp').textContent=AULAS[n-1].t+(rev?'. Fez questões do TEC? Se não fez, deixe em branco.':'. Quantas você fez agora?');
  $('dF').value=$('dA').value='';$('dD').value=$('dD').max=E.dataLocal();$('dE').textContent='';document.querySelector('.qd').open=false;
  dlgFn=()=>{
    const r=E.confere($('dF').value,$('dA').value,$('dD').value,E.dataLocal(),!rev);
    if(r.erro){$('dE').textContent=r.erro;return}
    const id=E.id(),reg={d:r.d,t:tipo},L=r.f>r.a?E.linhas($('dX').value):[];let ids=[];if(r.f){reg.f=r.f;reg.a=r.a}
    $('dlg').close();muda(n,d=>{d.regs[id]=reg;ids=L.map(t=>poeE(d,t))});avisa(rev?'Revisão guardada.':'Questões guardadas.',()=>{apaga(n,[id]);if(ids.length)apagaE(n,ids)});
  };
  $('dlg').showModal();if(!rev)$('dF').focus();else $('dS').focus();
}
$('dlg').querySelector('form').addEventListener('submit',e=>{e.preventDefault();dlgFn&&dlgFn()});$('dC').onclick=()=>$('dlg').close();
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const n=+b.dataset.n;
  if(b.dataset.a==='marca')marca(n);
  else if(b.dataset.a==='q'||b.dataset.a==='r')pede(n,b.dataset.a);
  else if(b.dataset.a==='apaga'){const i=[b.dataset.i];apaga(n,i);avisa('Registro apagado.',()=>volta(n,i))}
  else if(b.dataset.a==='erro')anota(n);
  else if(b.dataset.a==='muda')anota(n,b.dataset.i);
  else if(b.dataset.a==='sei'||b.dataset.a==='naosei'){const i=b.dataset.i,ok=b.dataset.a==='sei'?1:0,poe=v=>muda(n,d=>{if(d.er[i]&&!d.er[i].x)d.er[i]={...d.er[i],ok:v,q:Date.now()}});poe(ok);if(ok)avisa('Boa. A anotação saiu da lista, mas continua guardada.',()=>poe(0))}
  else if(b.dataset.a==='tiraerro'){const i=b.dataset.i,v=doc(n).er[i];apagaE(n,[i]);avisa('Anotação apagada.',()=>muda(n,d=>{d.er[E.id()]={...v,q:Date.now()}}))}
  else if(b.dataset.a==='outra')sorteia();
  else if(b.dataset.a==='maish')dlgH(null,'');
  else if(b.dataset.a==='perh'){perH=b.dataset.k;perK=0;fatH='';ls('curso-hper',perH);desenha()}
  else if(b.dataset.a==='andah'){perK=Math.max(0,perK+ +b.dataset.k);fatH='';desenha()}
  else if(b.dataset.a==='fatia'){fatH=fatH===b.dataset.k?'':b.dataset.k;desenha()}
  else if(b.dataset.a==='mudah')dlgH(b.dataset.i,b.dataset.c);
  else if(b.dataset.a==='tirah'){const {i,c}=b.dataset,v=(S[docH(c)].ho||{})[i];mudaK(docH(c),d=>{d.ho[i]={x:1}});avisa('Registro apagado.',()=>mudaK(docH(c),d=>{d.ho[E.id()]={...v,q:Date.now()}}))}
  else if(b.dataset.a==='fsim'){simO=b.dataset.o;simP=null;desenha()}
  else if(b.dataset.a==='ver'){mat=b.dataset.m;$('busca').value='';[...$('filt').children].forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===mat));location.hash='inicio'}
  else if(b.dataset.a==='tirasim'){const i=b.dataset.i,v=(S.SIM.si||{})[i];mudaK('SIM',d=>{d.si[i]={x:1}});avisa('Simulado apagado.',()=>mudaK('SIM',d=>{d.si[E.id()]={...v,q:Date.now()}}))}
  else if(b.dataset.a==='todosh'){maisH=true;desenha()}
  else if(b.dataset.a==='todas'){$('filt').firstChild.click();$('busca').focus()}
  else if(b.dataset.a==='mais'){vermais=true;desenha()}
  else if(b.dataset.a==='csv')baixa();else if(b.dataset.a==='liga')liga2();else if(b.dataset.a==='desliga')desliga();else if(b.dataset.a==='agora')Promise.all([sincroniza(),sincT()]).then(()=>avisa(conta==='ok'?'Sincronizado.':'Não consegui agora. Seu progresso está guardado aqui.'));else if(b.dataset.a==='leva')leva();else if(b.dataset.a==='traz')traz();
  else if(b.dataset.a==='pdf')pdf(e,b,n);
  else if(b.dataset.a==='tec'){const t=AULAS[n-1].c;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>avisa('Copiado.'),()=>avisa(t))}
});

/* ---------- telas ---------- */
let mat='',tela='inicio',dia=E.dataLocal(),vermais=false,R=[];
const calc=()=>{dia=E.dataLocal();R=AULAS.map(a=>E.resumo(doc(a.n),dia))};
const caixa=(n,r)=>`<button class="cx" role="checkbox" aria-checked="${r.est}" data-a="marca" data-n="${n}" aria-label="Estudada: ${esc(AULAS[n-1].t)}"><i></i></button>`;
function prontas(){return AULAS.filter(a=>R[a.n-1].pronta).map(a=>{const p=E.recente(doc(a.n));return{a,b:p!==null&&p<E.MIN_PCT?0:1,q:R[a.n-1].proxima}}).sort((x,y)=>x.b-y.b||(x.b&&x.q!==y.q?(x.q<y.q?-1:1):x.a.n-y.a.n)).map(x=>x.a)}
const erradas=n=>Object.entries(doc(n).qz||{}).filter(([,v])=>v&&!v.c).map(([k])=>k);
const html=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};
/* cada aula é uma palavra da folha; estudada fica grifada */
const folha=(v,vez)=>`<div class="tx" aria-hidden="true">${v.map(a=>`<i style="--w:${16+Math.min(60,a.t.length)}"${R[a.n-1].est?' class="gr"':a.n===vez?' class="vez"':''} title="${esc(a.t)}"></i>`).join('')}</div>`;
const daVez=()=>{const u=AULAS[(IDX[ls('curso-ultima')]||0)-1],cont=!!u&&!R[u.n-1].est;return{cont,a:cont?u:AULAS.find(a=>!R[a.n-1].est)}};
let vistas=null;
function tInicio(){
  const {a,cont}=daVez(),pr=prontas(),e=R.filter(r=>r.est).length;
  const novas=new Set(vistas?AULAS.filter(x=>R[x.n-1].est&&!vistas.has(x.n)).map(x=>x.n):[]);vistas=new Set(AULAS.filter(x=>R[x.n-1].est).map(x=>x.n));
  html($('cartoes'),(a?`<a class="prox" href="#aula-${a.n}"><b>${esc(a.t)}</b><span>${esc(a.m)}, aula ${a.n} da fila</span><i>${cont?'Continuar de onde parei':e?'Abrir a próxima aula':'Começar por esta aula'}</i></a>`:`<a class="prox" href="#revisar"><b>Todas as aulas estudadas</b><span>A fila acabou. Agora é só manter fresco.</span><i>Ir para Revisar</i></a>`)+(pr.length?`<a class="rever" href="#revisar-${pr[0].n}"><span>Boa para rever: <b>${esc(pr[0].t)}</b></span></a>`:''));
  html($('folha'),folha(AULAS,a&&a.n)+`<p>${e?`O curso inteiro numa folha. O que está grifado você já estudou: ${plural(e,'aula','aulas')} de ${TOT}.`:`O curso inteiro numa folha: ${TOT} aulas. Cada uma que você estudar fica grifada aqui.`}</p>`);
  const t=semAc($('busca').value.trim());
  html($('lista'),['Alta','Média','Baixa'].map(p=>{const v=AULAS.filter(a=>a.p===p&&(!mat||a.m===mat)&&(!t||t.split(/\s+/).every(x=>semAc(a.t+' '+a.m+' '+a.k).includes(x))));
    return v.length?`<h3 class="imp">Importância ${p.toLowerCase()}<span>${v.filter(x=>R[x.n-1].est).length} de ${v.length}</span></h3><ol class="i${semAc(p)}">`+v.map(x=>{const est=R[x.n-1].est,vez=a&&x.n===a.n;return `<li class="lin${est?' gr':vez?' vez':''}${novas.has(x.n)?' nova':''}"><a class="it" href="#aula-${x.n}"><span>${x.n}</span><span><b>${esc(x.t)}</b><small>${vez?`<em>${cont?'Você parou aqui':'É a próxima'}</em> `:''}${esc(x.m)}</small></span></a>${caixa(x.n,R[x.n-1])}</li>`}).join('')+'</ol>':''}).join('')||(mat?`<p class="nada">Nada em ${esc(mat)} com essa busca.</p><button class="bt2" data-a="todas">Buscar em todas as matérias</button>`:'<p class="nada">Nenhum assunto com esse nome. Tente uma palavra mais curta.</p>'));
}
const CADERNO='<svg viewBox="34 8 286 206" aria-hidden="true"><path class="pg" d="M36 14h196a6 6 0 0 1 6 6v186H42a6 6 0 0 1-6-6z"/><path class="mg" d="M66 14v192"/><path class="mk" d="M82 47h104v18H82zM82 75h62v18H82zM82 131h84v18H82z"/><path class="ls" d="M86 56h96M86 84h54M86 140h76"/><path class="lt" d="M196 56h24M154 84h62M86 112h118M176 140h36M86 168h92"/><g transform="translate(196 196) rotate(-38)"><path class="cp" d="M0-15h62v30H0a5 5 0 0 1-5-5v-20a5 5 0 0 1 5-5z"/><path class="cr" d="M62-13h54a4 4 0 0 1 4 4V9a4 4 0 0 1-4 4H62z"/><path class="cl" d="M6-8h40"/></g></svg>';
function vazio(){
  const {a}=daVez(),e=R.some(r=>r.est);
  return `<div class="vazio">${CADERNO}<div><h2>${e?'Nada para rever agora':'Ainda não tem nada aqui'}</h2><p>${e?'Está tudo fresco. As aulas que você estudou aparecem aqui quando for uma boa hora de rever.':'Quando você marcar uma aula como estudada, ela aparece aqui alguns dias depois para você rever.'}</p>${a?`<p class="sg">Se quiser, siga com <b>${esc(a.t)}</b>.</p><a class="bt1" href="#aula-${a.n}">Abrir a aula</a>`:`<a class="bt1" href="#inicio">Ver todas as aulas</a>`}</div></div>`;
}
function tRevisar(){
  const pr=prontas(),v=vermais?pr:pr.slice(0,3),er=AULAS.map(a=>[a,erradas(a.n)]).filter(x=>x[1].length);
  html($('revisar'),`<h1>Revisar</h1>${v.length||er.length?'<p>O que você já estudou volta sozinho para cá. Pode deixar para outro dia; nada se perde.</p>':''}`+
   (v.length?v.map(a=>{const r=R[a.n-1];return `<div class="rv"><div><b>${esc(a.t)}</b><small>${esc(a.m)}${r.f?`. No TEC, você acertou ${E.nota(r.a,r.f)}`:''}</small></div><div class="bts"><a class="bt1" href="#revisar-${a.n}" aria-label="Abrir revisão: ${esc(a.t)}">Abrir revisão</a><button class="bt2" data-a="r" data-n="${a.n}" aria-label="Já revisei: ${esc(a.t)}">Já revisei</button></div></div>`}).join('')+(pr.length>v.length?`<button class="sut" data-a="mais">Ver outros</button>`:'')
    :vazio())+
   (er.length?`<section class="erros"><h2>Questões do curso que você errou</h2><p>Quando você acerta, a questão sai daqui.</p>`+er.map(([a,q])=>`<div class="rv"><div><b>${esc(a.t)}</b><small>${plural(q.length,'questão','questões')}</small></div><div class="bts"><a class="bt2" href="#refazer-${a.n}" aria-label="Refazer: ${esc(a.t)}">Refazer</a></div></div>`).join('')+'</section>':'')+cartaoTreino()+caderno());
}
const lisE=(n,L)=>`<ul class="ces">${L.map(x=>`<li${x.ok?' class="ap"':''}><p>${esc(x.t)}</p><div class="ac">${x.ok?`<button class="sut" data-a="naosei" data-n="${n}" data-i="${esc(x.id)}">Voltar para a lista</button><button class="sut" data-a="tiraerro" data-n="${n}" data-i="${esc(x.id)}">Apagar</button>`:`<button class="sut" data-a="sei" data-n="${n}" data-i="${esc(x.id)}">Já aprendi</button><button class="sut" data-a="muda" data-n="${n}" data-i="${esc(x.id)}">Mudar</button>`}</div></li>`).join('')}</ul>`;
function caderno(){
  const ab=new Set([...$('revisar').querySelectorAll('details[open]')].map(x=>x.dataset.k)),o=k=>`data-k="${k}"${ab.has(k)?' open':''}`;
  const T=AULAS.map(a=>[a,E.erros(doc(a.n))]).filter(x=>x[1].length),P=T.map(([a,l])=>[a,l.filter(x=>!x.ok)]).filter(x=>x[1].length),J=T.map(([a,l])=>[a,l.filter(x=>x.ok)]).filter(x=>x[1].length);
  return `<section class="bloco"><h2>Caderno de erros</h2><p>${P.length?'O que você errou no TEC, por assunto. Quando não errar mais, toque em “Já aprendi”.':J.length?'Você já aprendeu tudo o que tinha anotado.':'Quando errar no TEC, anote aqui em uma frase o que confundiu. A anotação volta para você na revisão daquele assunto.'}</p>`+
    P.map(([a,l])=>`<details class="mat" ${o('ce'+a.i)}><summary><b>${esc(a.t)}</b><small>${esc(l[l.length-1].t)}</small><span>${plural(l.length,'erro','erros')}</span></summary>${lisE(a.n,l)}<p style="margin:10px 0 0"><button class="sut" data-a="erro" data-n="${a.n}">Anotar outro</button></p></details>`).join('')+
    (J.length?`<details class="mat" ${o('ceok')}><summary><b>Já aprendi</b><small>Ficam guardadas aqui</small><span>${J.reduce((s,x)=>s+x[1].length,0)}</span></summary>${J.map(([a,l])=>`<p style="margin:16px 0 4px"><b>${esc(a.t)}</b></p>${lisE(a.n,l)}`).join('')}</details>`:'')+
    (P.length||J.length?'':`<p>Para anotar, abra uma aula ou o <a href="#edital">Edital</a> e toque em “Anotar um erro”.</p>`)+'</section>';
}
const paraTreino=()=>AULAS.filter(a=>R[a.n-1].est);
const cartaoTreino=()=>`<section class="bloco"><h2>Treino misturado</h2><p>Questões sorteadas das aulas que você já estudou, sem dizer de qual assunto é cada uma. É assim que a prova faz. Sem limite de tempo e sem nota; pare quando quiser.</p>${paraTreino().length>1?'<a class="bt1" href="#treino">Treinar misturado</a>':'<p>Fica disponível quando você tiver duas aulas marcadas como estudadas.</p>'}</section>`;
/* erros do assunto dentro da própria aula */
function tMeus(){const el=$('meus');if(!el||!nAula)return;const L=E.erros(doc(nAula)).filter(x=>!x.ok);html(el,L.length?`<section class="meus"><h2>${modo?'Antes de começar, seus erros neste assunto':'Seus erros neste assunto'}</h2>${lisE(nAula,L)}</section>`:'')}
const NT={e:'Estudei',r:'Revisei',q:'Questões'};
function tEdital(){
  const ab=new Set([...$('edital').querySelectorAll('details[open]')].map(x=>x.dataset.k));
  const o=(k)=>`data-k="${k}"${ab.has(k)?' open':''}`;
  html($('edital'),`<h1>Edital</h1><p>Edital de 2022 do BNB, ajustado para a FGV. Anote aqui as questões que fizer no TEC.</p>`+ORD.map(m=>{
    const v=AULAS.filter(a=>a.m===m),e=v.filter(a=>R[a.n-1].est).length,f=v.reduce((s,a)=>s+R[a.n-1].f,0),c=v.reduce((s,a)=>s+R[a.n-1].a,0);
    return `<details class="mat" ${o('m'+ORD.indexOf(m))}><summary><b${e===v.length?' class="gr"':''}>${esc(m)}</b><small>${esc(v.slice(0,4).map(a=>a.t).join(', '))}</small><span>${e} de ${v.length}${f?`<br>${E.nota(c,f)} no TEC`:''}</span></summary>`+v.map(a=>{const r=R[a.n-1];
      return `<div class="mt${r.est?' gr':''}">${caixa(a.n,r)}<div><a class="n" href="#aula-${a.n}"><span>${esc(a.t)}</span></a><small>Importância ${a.p.toLowerCase()}, aula ${a.n} da fila</small>${r.f?`<div class="nums"><span>Fiz ${r.f}</span><span>Acertei ${r.a}</span><span>Errei ${r.f-r.a}</span>${r.f>9?`<b>${E.pct(r.a,r.f)}</b>`:''}</div>`:''}<div class="par"><button class="sut" data-a="q" data-n="${a.n}" aria-label="Anotar questões: ${esc(a.t)}">Anotar questões</button><button class="sut" data-a="erro" data-n="${a.n}" aria-label="Anotar um erro: ${esc(a.t)}">Anotar um erro</button></div>
      <details ${o('d'+a.n)}><summary>Texto do edital, filtro do TEC e histórico</summary><p>${a.e?'<b>Edital de 2022:</b> '+esc(a.e):'Não estava no edital de 2022. Entrou porque a FGV costuma cobrar.'}</p><p><b>No TEC:</b> ${esc(a.c)} <button class="sut" data-a="tec" data-n="${a.n}">Copiar</button></p>${r.regs.length?`<ul class="hist">${r.regs.slice().reverse().map(x=>`<li><span>${E.dataBR(x.d)}: ${(NT[x.t]||'').toLowerCase()}${x.f?`, acertei ${x.a} de ${x.f}`:''}</span><button class="sut" data-a="apaga" data-n="${a.n}" data-i="${esc(x.id)}" aria-label="Apagar registro de ${E.dataBR(x.d)}">Apagar</button></li>`).join('')}</ul>`:''}${r.proxima&&!r.pronta?`<p>Volta para Revisar em ${E.dataBR(r.proxima)}.</p>`:''}</details></div></div>`}).join('')+'</details>'}).join(''));
}
/* ---------- simulados ---------- */
const ORIG={p:['Prova antiga','Provas antigas'],t:['TEC','TEC'],c:['Cursinho','Cursinhos']};
/* o código da matéria são as duas primeiras letras do código das aulas dela */
const CM={};AULAS.forEach(a=>CM[a.i.slice(0,2)]=a.m);const MSIM=()=>[...ORD.map(m=>[Object.keys(CM).find(c=>CM[c]===m),m]),['XX','Outras matérias']];
const nomeM=c=>CM[c]||'Outras matérias',nomeS=s=>s.n||ORIG[s.o]?.[0]||'Simulado';
let simO='',simP=null;
const estudadasEm=d=>AULAS.filter(a=>E.regs(doc(a.n)).some(r=>r.t==='e'&&r.d<=d)).length;
function tSims(){
  const T=E.sims(S.SIM),tipos=[...new Set(T.map(s=>s.o))];if(simO&&!tipos.includes(simO))simO='';
  const V=T.filter(s=>!simO||s.o===simO),bot=`<a class="bt1" href="#simulado">Registrar simulado</a>`;
  if(!T.length)return `<section class="sims"><h2>Simulados</h2><p>Fez uma prova antiga, um simulado do TEC ou de cursinho? Registre aqui, e você vê a linha subir e em quais matérias está perdendo mais pontos.</p>${bot}</section>`;
  const ab=new Set([...$('evolucao').querySelectorAll('details[open]')].map(x=>x.dataset.k)),u=V[V.length-1],M=E.media3(V),um=V.slice(-3),pc=x=>Math.floor(x*100+1e-9)+'%';
  const per={},w=[0,0,0];for(const s of um){for(const c in s.m){const p=per[c]=per[c]||[0,0];p[0]+=s.m[c][0];p[1]+=s.m[c][1]}s.w.forEach((x,i)=>w[i]+=x)}
  const L=Object.entries(per).map(([c,[f,a]])=>({c,f,a,e:f-a})).filter(x=>x.e).sort((x,y)=>y.e-x.e),mx=L[0]?.e||1,quais=um.length>1?`Nos últimos ${um.length} simulados`:'Neste simulado',sw=w[0]+w[1]+w[2],iw=w.indexOf(Math.max(...w)),emp=w.filter(x=>x===w[iw]).length>1;
  return `<section class="sims"><h2>Simulados</h2>${tipos.length>1?`<div class="filt" role="group" aria-label="Escolher o tipo de simulado">${['',...Object.keys(ORIG).filter(o=>tipos.includes(o))].map(o=>`<button data-a="fsim" data-o="${o}" data-n="${o||0}" aria-pressed="${simO===o}">${o?ORIG[o][1]:'Todos'}</button>`).join('')}</div>`:''}
  <p>No último, você acertou <b>${u.a} de ${u.f}</b> (${E.pct(u.a,u.f)}).${V.length>2?` A média dos três últimos é <b>${pc(M[M.length-1])}</b>.`:''}${V.length>1&&!simO&&tipos.length>1?' Provas de origens diferentes têm dificuldades diferentes; para comparar melhor, escolha um tipo.':''}</p>
  ${V.length>1?grafico(V,M):'<p>A linha da evolução aparece a partir do segundo simulado.</p>'}
  <p style="margin-top:20px">${bot}</p>
  ${L.length?`<h3>Onde você está perdendo pontos</h3><p>${quais}, quantas questões cada matéria te custou.</p><ul class="perd">${L.map(x=>`<li><div><b>${esc(nomeM(x.c))}</b> <span>perdeu ${x.e} de ${x.f}</span></div>${CM[x.c]?`<button class="sut" data-a="ver" data-m="${esc(CM[x.c])}" aria-label="Ver as aulas de ${esc(CM[x.c])}">Ver aulas</button>`:'<span></span>'}<div class="bar" style="width:${100*x.e/mx}%"></div></li>`).join('')}</ul>`:`<h3>Onde você está perdendo pontos</h3><p>${quais}, em nenhuma matéria. Acertou tudo.</p>`}
  ${sw?`<h3>Por que errou</h3><p>${quais}: <b>${w[0]}</b> por não saber, <b>${w[1]}</b> por confundir e <b>${w[2]}</b> por desatenção. ${emp?'':['O que mais ajuda agora é seguir a fila das aulas.','O que mais ajuda agora é revisar e usar o caderno de erros.','O que mais ajuda agora é ler o enunciado até o fim antes de olhar as alternativas.'][iw]}</p>`:''}
  <h3>Todos os registros</h3><div class="lsim">${V.slice().reverse().map(s=>{const e=estudadasEm(s.d);return `<details class="mat" data-k="s${esc(s.id)}"${ab.has('s'+s.id)?' open':''}><summary><b>${esc(nomeS(s))}</b><small>${ORIG[s.o]?ORIG[s.o][0]+', ':''}${E.dataBR(s.d)}${num(s.h)?', '+E.textoH(s.h):''}</small><span>${s.a} de ${s.f}<br>${E.pct(s.a,s.f)}</span></summary><p style="margin:0 0 6px">${e?`Nesse dia você tinha ${plural(e,'aula estudada','aulas estudadas')}.`:'Nesse dia você ainda não tinha aulas marcadas como estudadas.'}</p><table class="tsim"><thead><tr><th>Matéria</th><th>Fiz</th><th>Acertei</th><th>Errei</th></tr></thead><tbody>${MSIM().filter(([c])=>s.m[c]).map(([c,m])=>`<tr><td>${esc(m)}</td><td>${s.m[c][0]}</td><td>${s.m[c][1]}</td><td>${s.m[c][0]-s.m[c][1]}</td></tr>`).join('')}</tbody></table><div class="bts" style="margin-top:10px"><a class="bt2" href="#simulado-${esc(s.id)}">Mudar</a><button class="sut" data-a="tirasim" data-n="0" data-i="${esc(s.id)}">Apagar</button></div></details>`}).join('')}</div></section>`;
}
const estreita=matchMedia('(max-width:760px)');estreita.addEventListener('change',()=>{if(tela==='evolucao')desenha()});
function grafico(V,M){
  const W=estreita.matches?372:700,H=estreita.matches?220:250,x0=44,x1=W-14,y0=14,y1=H-34,n=V.length,X=i=>n>1?x0+14+(x1-x0-28)*i/(n-1):x0,Y=p=>y1-(y1-y0)*p,f=v=>Math.round(v*10)/10,passo=Math.max(1,Math.ceil(n/(estreita.matches?5:8)));
  const dm=d=>d.slice(8)+'/'+d.slice(5,7);
  return `<figure class="gsim"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Porcentagem de acerto em cada simulado, do mais antigo ao mais novo">${[0,.25,.5,.75,1].map(p=>`<path class="gr" d="M${x0} ${Y(p)}H${x1}"/><text x="${x0-8}" y="${Y(p)+5}" text-anchor="end">${p*100}%</text>`).join('')}${V.map((s,i)=>(n-1-i)%passo?'':`<text x="${f(X(i))}" y="${H-10}" text-anchor="middle">${dm(s.d)}</text>`).join('')}${n>2?`<path class="me" d="${M.map((p,i)=>i<2?'':(i===2?'M':'L')+f(X(i))+' '+f(Y(p))).join('')}"/>`:''}${V.map((s,i)=>`<g tabindex="0" role="button" data-s="${esc(s.id)}" aria-pressed="${simP===s.id}" aria-label="${esc(nomeS(s))}, ${E.dataBR(s.d)}, ${E.pct(s.a,s.f)}"><circle class="al" cx="${f(X(i))}" cy="${f(Y(s.a/s.f))}" r="${Math.min(24,Math.max(12,(x1-x0)/n/2))}"/><circle class="pt" cx="${f(X(i))}" cy="${f(Y(s.a/s.f))}" r="6"/></g>`).join('')}</svg><p class="lgs"><span><i class="a"></i>Cada simulado</span>${n>2?'<span><i class="b"></i>Média dos três últimos até ali</span>':''}</p><p class="fala" role="status">${falaS(V.find(s=>s.id===simP))}</p></figure>`;
}
const falaS=s=>s?`${esc(nomeS(s))}, ${E.dataBR(s.d)}: ${s.a} de ${s.f}, ${E.pct(s.a,s.f)}.`:'<span style="font-weight:400;color:var(--mut)">Toque em um ponto para ver qual foi.</span>';
const tocaS=e=>{const g=e.target.closest&&e.target.closest('.gsim g[data-s]');if(!g||e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();simP=g.dataset.s;const F=g.closest('figure');F.querySelectorAll('g[data-s]').forEach(x=>x.setAttribute('aria-pressed',x===g));F.querySelector('.fala').innerHTML=falaS(E.sims(S.SIM).find(s=>s.id===simP))};
$('evolucao').addEventListener('click',tocaS);$('evolucao').addEventListener('keydown',tocaS);
function formSim(id){
  const el=$('simulado'),at=id&&S.SIM&&(S.SIM.si||{})[id]&&!S.SIM.si[id].x?S.SIM.si[id]:null;if(id&&!at){location.hash='simulado';return}
  const r=at?{n:at.n,o:at.o,d:at.d,m:at.m,w:at.w,h:at.h?[Math.floor(at.h/3600)||'',Math.floor(at.h/60)%60||'']:[]}:lj('curso-sim-rascunho',null)||{},hoje=E.dataLocal(),v=(c,i)=>esc(r.m&&r.m[c]?r.m[c][i]??'':'');
  el._h='';el.innerHTML=`<h1>${at?'Mudar simulado':'Registrar simulado'}</h1><p>Preencha só as matérias que caíram. O resto fica em branco.</p><form class="fsim" novalidate>
  <fieldset><legend>De onde é</legend><div class="org">${Object.entries(ORIG).map(([o,[t]])=>`<label><input type="radio" name="o" value="${o}"${(r.o||'p')===o?' checked':''}><span>${t}</span></label>`).join('')}</div></fieldset>
  <label class="ln">Nome, se quiser<input name="n" maxlength="80" autocomplete="off" placeholder="Ex.: FGV, TJ-SC 2026" value="${esc(r.n||'')}"></label>
  <label class="ln">Data<input name="d" type="date" max="${hoje}" value="${esc(r.d||hoje)}"></label>
  <fieldset class="tmp"><legend>Quanto tempo levou, se quiser</legend><small>Se já contou este simulado no relógio, deixe em branco.</small><label><input name="hh" inputmode="numeric" autocomplete="off" maxlength="2" value="${esc(r.h&&r.h[0]||'')}"> horas</label><label><input name="hm" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(r.h&&r.h[1]||'')}"> minutos</label></fieldset>
  <div class="lm cb"><span>Matéria</span><span style="text-align:center">Fiz</span><span style="text-align:center">Acertei</span></div>
  ${MSIM().map(([c,m])=>`<div class="lm" data-c="${c}"><span>${esc(m)}${c==='XX'?'<small>Ou tudo junto, se a prova não separa</small>':''}</span><input inputmode="numeric" autocomplete="off" maxlength="3" aria-label="${esc(m)}: fiz" value="${v(c,0)}"><input inputmode="numeric" autocomplete="off" maxlength="3" aria-label="${esc(m)}: acertei" value="${v(c,1)}"></div>`).join('')}
  <div class="lm tot"><span>Total</span><span id="stF">0</span><span id="stA">0</span></div>
  <h2>Por que errou</h2><p>Se quiser, conte os erros de cada tipo. Aproxime mesmo.</p>
  ${[['Não sabia','Assunto que não vi ou não entendi'],['Confundi','Sabia, mas troquei uma coisa por outra'],['Desatenção','Li errado ou marquei errado']].map(([t,s],i)=>`<div class="lm lw" data-c="w"><span>${t}<small>${s}</small></span><input inputmode="numeric" autocomplete="off" maxlength="3" aria-label="${t}" value="${r.w&&r.w[i]?esc(r.w[i]):''}"></div>`).join('')}
  <p class="er" role="alert" id="stE"></p><div class="bts"><button class="bt1" type="submit">Salvar simulado</button><a class="bt2" href="#evolucao">Cancelar</a></div></form>`;
  const fm=el.querySelector('form'),le=()=>{const m={};fm.querySelectorAll('.lm[data-c]:not(.lw)').forEach(l=>{m[l.dataset.c]=[...l.querySelectorAll('input')].map(x=>x.value)});return{n:fm.n.value.trim(),o:fm.o.value,d:fm.d.value,m,w:[...fm.querySelectorAll('.lw input')].map(x=>x.value),h:[fm.hh.value.trim(),fm.hm.value.trim()]}};
  const soma=()=>{const z=le(),t=i=>Object.values(z.m).reduce((s,x)=>s+(/^\d+$/.test(x[i].trim())?+x[i]:0),0);$('stF').textContent=t(0);$('stA').textContent=t(1);if(!at)ls('curso-sim-rascunho',JSON.stringify(z))};
  fm.addEventListener('input',e=>{soma();const l=e.target.closest('.lm');if(l)fm.querySelectorAll(`.lm[data-c="${l.dataset.c}"]`).forEach(x=>x.classList.remove('ruim'))});if(at)soma();else{const z=le();$('stF').textContent=Object.values(z.m).reduce((s,x)=>s+(+x[0]||0),0);$('stA').textContent=Object.values(z.m).reduce((s,x)=>s+(+x[1]||0),0)}
  fm.addEventListener('submit',e=>{
    e.preventDefault();const z=le(),c=E.confereSim(z.m,z.w,z.d);fm.querySelectorAll('.ruim').forEach(x=>x.classList.remove('ruim'));
    if(c.erro){$('stE').textContent=(c.onde&&c.onde!=='w'?nomeM(c.onde)+': ':'')+c.erro;const l=fm.querySelector(`.lm[data-c="${c.onde}"]`);if(l){fm.querySelectorAll(`.lm[data-c="${c.onde}"]`).forEach(x=>x.classList.add('ruim'));l.querySelector('input').focus()}return}
    const th=z.h[0]||z.h[1]?E.confereH(...z.h):{s:0};if(th.erro){$('stE').textContent='No tempo do simulado: '+th.erro;fm.hh.focus();return}
    const k=id||E.id();mudaK('SIM',d=>{d.si[k]={n:z.n,o:z.o,d:c.d,m:c.m,w:c.w,...(th.s?{h:th.s}:{}),q:Date.now()}});if(!at)try{localStorage.removeItem('curso-sim-rascunho')}catch(x){}
    simP=k;location.hash='evolucao';setTimeout(()=>avisa(at?'Simulado mudado.':'Simulado registrado.',at?null:()=>mudaK('SIM',d=>{d.si[k]={x:1}})),60);
  });
}
function tEvolucao(){
  if(false){html($('evolucao'),`<h1>Evolução</h1><p>${conta==='abrindo'?'Abrindo seus dados…':'Ainda não consegui abrir seus dados. Nada foi perdido; tente de novo quando a internet voltar.'}</p>`);return}
  const e=R.filter(r=>r.est).length,f=R.reduce((s,r)=>s+r.f,0),c=R.reduce((s,r)=>s+r.a,0);
  const vez=daVez().a;
  html($('evolucao'),`<h1>Evolução</h1><div class="frase"><p>${e?`Você já estudou <mark>${plural(e,'aula','aulas')}</mark> de ${TOT}${E.pct(e,TOT)==='0%'?'':`, ${E.pct(e,TOT)} do edital`}.`:`O curso tem ${TOT} aulas. Cada uma que você estudar fica grifada aqui.`}</p><p>${f?`No TEC, fez ${plural(f,'questão','questões').replace(f,f.toLocaleString('pt-BR'))} e acertou ${c.toLocaleString('pt-BR')}${f>9?` (${E.pct(c,f)})`:''}.`:'Quando você anotar questões do TEC, seus acertos aparecem aqui.'}</p></div>${tHoras()}${tSims()}
  <h2>Por matéria</h2><div class="evs" style="margin-top:12px">`+ORD.map(m=>{const v=AULAS.filter(a=>a.m===m),n=v.filter(a=>R[a.n-1].est).length,F=v.reduce((s,a)=>s+R[a.n-1].f,0),C=v.reduce((s,a)=>s+R[a.n-1].a,0);
   return `<section class="ev"><h2>${esc(m)}</h2><span>${n} de ${v.length}</span>${folha(v,vez&&vez.n)}${F?`<div class="br"><span>${F<10?`No TEC, acertou ${C} de ${F}`:`No TEC, acertou ${E.pct(C,F)} em ${F.toLocaleString('pt-BR')} questões`}</span><i><u style="width:${100*C/F}%"></u></i></div>`:''}</section>`}).join('')+'</div>'+`<p style="margin-top:26px"><button class="sut" data-a="csv">Baixar uma cópia para abrir no Excel</button></p>${painel()}<h2>Cópia de segurança</h2><p style="max-width:66ch">Guarda seu progresso em um arquivo. Ao abrir uma cópia, ela soma com o que já existe, sem apagar nada.</p><div class="bts"><button class="bt1" data-a="leva">Salvar cópia do progresso</button><button class="bt2" data-a="traz">Abrir uma cópia</button></div>`);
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
  const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"',L=[['Ordem','Importância','Matéria','Assunto','Estudado','Fiz','Acertei','Errei','% de acerto','Último estudo ou revisão','Revisões','Horas de estudo','Erros anotados']];
  AULAS.forEach((a,i)=>{const r=R[i];L.push([a.n,a.p,a.m,a.t,r.est?'Sim':'Não',r.f||'',r.f?r.a:'',r.f?r.f-r.a:'',E.pct(r.a,r.f),E.dataBR(r.ultimo),r.revs||'',(E.totalH(doc(a.n))/3600||'').toLocaleString('pt-BR',{maximumFractionDigits:2}),E.erros(doc(a.n)).map(x=>x.t).join(' | ')])});
  for(const c of [...ORD.map(m=>'G-'+preA(m)),'REV','SIM']){const h=soltas().reduce((s,x)=>x.c===c?s+x.s:s,0);if(h)L.push(['','',materiaH(c),nomeH(c),'','','','','','','',(h/3600).toLocaleString('pt-BR',{maximumFractionDigits:2}),''])}
  try{await down.save({filename:'estudos-bnb.csv',data:'\ufeff'+L.map(l=>l.map(q).join(';')).join('\r\n')})}catch(e){avisa('A cópia não foi baixada.')}
}
const ORD=['Português','Raciocínio Lógico','Lógica de Programação','Arquitetura de Software','Engenharia de Software','Linguagens e Tecnologias','Banco de Dados','Computação em Nuvem','Segurança e LGPD','Governança, SO e Redes'];
/* ---------- relógio de estudo ---------- */
/* c é o código do assunto; G-PT é a matéria em geral (vários assuntos), REV mistura matérias e SIM é simulado.
   Os três últimos moram no registro REL, com o tipo no campo c. */
const aulaH=c=>AULAS.find(a=>a.i===c),materiaH=c=>/^G-/.test(c)?CM[c.slice(2)]:'',valeH=c=>c==='REV'||c==='SIM'||!!materiaH(c)||!!aulaH(c);
const relogio=()=>{const r=((S.REL||{}).ho||{}).r;return r&&r.a&&valeH(r.a)?r:null};
const docH=c=>aulaH(c)?c:'REL',tipoH=c=>c==='REV'||aulaH(c)?{}:{c},nomeH=c=>c==='REV'?'Revisão geral':c==='SIM'?'Simulado':materiaH(c)?materiaH(c)+', geral':aulaH(c).t;
const soltas=()=>E.horas(S.REL).map(x=>({...x,c:x.c&&valeH(x.c)?x.c:'REV'}));
/* escolha em dois passos: matéria e, dentro dela, geral ou um assunto */
const preA=c=>Object.keys(CM).find(k=>CM[k]===c);
function poeO(c){
  const a=aulaH(c),m=a?a.m:materiaH(c);
  $('hA').innerHTML=ORD.map(x=>`<option value="${preA(x)}">${esc(x)}</option>`).join('')+'<option value="REV">Várias matérias</option><option value="SIM">Simulado</option>';
  $('hA').value=m?preA(m):c;poeS(a?c:'');
}
function poeS(c){const p=$('hA').value,m=CM[p];$('hOn').hidden=!m;$('hO').innerHTML=m?`<option value="">Geral, vários assuntos</option>`+AULAS.filter(a=>a.m===m).map(a=>`<option value="${a.i}">${esc(a.t)}</option>`).join(''):'';$('hO').value=c||''}
const leO=()=>{const p=$('hA').value;return CM[p]?$('hO').value||'G-'+p:p};
$('hA').addEventListener('change',()=>poeS(''));
const aquiH=()=>tela==='aula'&&nAula?cod(nAula):tela==='revisar'||tela==='treino'?'REV':'';
const poeR=v=>mudaK('REL',d=>{const at=d.ho.r;d.ho.r={...v,q:Math.max(Date.now(),(at&&at.q||0)+1)}});
const LONGO=3*3600e3;
function comecaR(c){const t=Date.now();poeR({a:c,k:E.id(),d:E.dataLocal(),s:0,i:t})}
function pausaR(){const r=relogio();if(r)poeR(r.i?{...r,s:E.conta(r),i:0}:{...r,i:Date.now(),v:0})}
/* devolve o que guardou; menos de um minuto não vira registro */
function fechaR(s){
  const r=relogio();if(!r)return null;const t0=s??E.conta(r),t=t0<60?0:Math.round(t0/60)*60,c=docH(r.a);/* minutos cheios: assim as somas sempre batem */
  if(t>=60)mudaK(c,d=>{const at=d.ho[r.k];d.ho[r.k]={...tipoH(r.a),d:r.d,s:t,q:Math.max(Date.now(),(at&&at.q||0)+1)}});
  poeR({a:''});return t>=60?{c:r.a,i:r.k,s:t}:null;
}
function terminaR(s){const g=fechaR(s);if(g)avisa(`Guardado: ${E.textoH(g.s)} em ${nomeH(g.c)}.`,()=>dlgH(g.i,g.c),'Corrigir');else avisa('Menos de um minuto. Não guardei.')}
function trocaR(){const c=aquiH();if(!c)return;const g=fechaR();comecaR(c);avisa(g?`Guardei ${E.textoH(g.s)} em ${nomeH(g.c)}. Agora conta nesta.`:'Agora conta nesta.')}
const relEl=$('rel'),relB=$('relB');let tR=null,tF=null,aberto=false;
const digital=s=>`${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
/* recolhido é só uma bolinha, sem número correndo; o tempo aparece ao tocar e some sozinho */
function pintaR(){
  const r=relogio(),c=aquiH();relEl.hidden=!r&&tela==='simulado';relEl.dataset.k=r?(r.i?'on':'pausa'):'';if(!r)aberto=false;relEl.classList.toggle('ab',aberto);
  const rot=r?`Relógio ${r.i?'contando':'pausado'}: ${nomeH(r.a)}`:'Começar a contar o tempo';relB.setAttribute('aria-label',rot);relB.title=rot;
  if(r)relB.setAttribute('aria-expanded',aberto);else relB.removeAttribute('aria-expanded');
  clearTimeout(tR);
  if(aberto){const h=digital(E.conta(r));if($('relN').textContent!==h)$('relN').textContent=h;$('relP').setAttribute('aria-label',r.i?'Pausar':'Continuar');if(r.i&&!document.hidden)tR=setTimeout(pintaR,1000-(Date.now()-r.i)%1000+15)}
  poeL();
}
function abreR(v){aberto=v;clearTimeout(tF);pintaR();if(v)tF=setTimeout(()=>{if(relEl.matches(':has(:focus-visible)')||relEl.matches(':hover')&&matchMedia('(hover:hover)').matches)abreR(true);else abreR(false)},5000)}
let arr=null,arrastou=false;
/* lugar: encosta no lado mais perto e guarda a altura; vale só para este aparelho */
let lug=lj('curso-rel-lugar',null);if(!lug||!['e','d'].includes(lug.l)||!(lug.y>=0&&lug.y<=1))lug={l:'e',y:1};
const faixa=l=>{const nav=innerWidth<=760&&!document.documentElement.classList.contains('escrevendo')?88:8;return[8,Math.max(8,innerHeight-48-Math.max(nav,l==='d'?nav+(innerWidth<=760?72:84):0))]};
function poeL(){if(arrastou&&arr)return;const [a,b]=faixa(lug.l);relEl.style.left=lug.l==='e'?'6px':'auto';relEl.style.right=lug.l==='d'?'6px':'auto';relEl.style.top=Math.round(a+(b-a)*lug.y)+'px';relEl.classList.toggle('dir',lug.l==='d')}
const guardaL=(l,topo)=>{const [a,b]=faixa(l);lug={l,y:b>a?Math.min(1,Math.max(0,(topo-a)/(b-a))):1};ls('curso-rel-lugar',JSON.stringify(lug));poeL()};
/* sem isto o navegador pode achar que é um arrastar de texto e cancelar o nosso */
relB.addEventListener('dragstart',e=>e.preventDefault());relB.addEventListener('mousedown',e=>e.preventDefault());
relB.addEventListener('pointerdown',e=>{if(e.button)return;const q=relB.getBoundingClientRect();arrastou=false;arr={x:e.clientX,y:e.clientY,dx:e.clientX-q.left,dy:e.clientY-q.top};relB.setPointerCapture(e.pointerId)});
relB.addEventListener('pointermove',e=>{
  if(!arr)return;if(!arrastou){if(Math.hypot(e.clientX-arr.x,e.clientY-arr.y)<8)return;arrastou=true;if(aberto)abreR(false);relEl.classList.add('move')}
  relEl.style.right='auto';relEl.style.left=Math.min(innerWidth-46,Math.max(2,e.clientX-arr.dx))+'px';relEl.style.top=Math.min(innerHeight-46,Math.max(2,e.clientY-arr.dy))+'px';
});
const solta=e=>{if(!arr)return;arr=null;relEl.classList.remove('move');if(arrastou){const q=relB.getBoundingClientRect();guardaL(q.left+q.width/2<innerWidth/2?'e':'d',q.top)}else if(e.type==='pointerup')tocaR()};
relB.addEventListener('pointerup',solta);relB.addEventListener('pointercancel',solta);
relB.addEventListener('keydown',e=>{const q=relB.getBoundingClientRect(),v={ArrowLeft:['e',0],ArrowRight:['d',0],ArrowUp:[lug.l,-48],ArrowDown:[lug.l,48]}[e.key];if(v){e.preventDefault();guardaL(v[0],q.top+v[1])}});
/* no toque vale o soltar do dedo; o clique fica para teclado e leitor de tela */
relB.addEventListener('click',e=>{if(!e.detail)tocaR()});
function tocaR(){
  if(relogio()){abreR(!aberto);return}
  const c=aquiH();if(c){comecaR(c);avisa(`Contando em ${nomeH(c)}.`)}else dlgC();
}
addEventListener('resize',poeL);document.addEventListener('pointerdown',e=>{if(aberto&&!relEl.contains(e.target))abreR(false)});
$('relP').onclick=()=>{pausaR();abreR(true)};$('relF').onclick=()=>{abreR(false);terminaR()};$('relT').onclick=()=>{abreR(false);dlgR()};
/* o assunto do relógio e a aula aberta são diferentes: avisa, sem mexer em nada */
function outraR(){const r=relogio(),c=aquiH();if(r&&r.i&&c&&c!==r.a&&tela!=='revisar'&&!(aulaH(c)&&aulaH(c).m===materiaH(r.a)))avisa(`O relógio está contando em ${nomeH(r.a)}.`,trocaR,'Trocar para esta')}
/* ficou ligado muito tempo: pergunta uma vez ao voltar */
function longoR(){const r=relogio();if(r&&r.i&&!document.querySelector('dialog[open]')&&Date.now()-Math.max(r.i,r.v||0)>LONGO)dlgR(true)}
const dh=$('dlgh');let dhFn=null;
const poeC=s=>{$('hH').value=Math.floor(s/3600)||'';$('hM').value=Math.floor(s/60)%60||'';$('hE').textContent=''};
function dlgR(longo){
  const r=relogio();if(!r)return;const s=E.conta(r),c=aquiH();$('hTm').hidden=false;$('hAl').hidden=false;poeO(r.a);
  $('hT').textContent=longo?'Ainda está certo?':'Relógio de estudo';
  $('hP').textContent=longo?`O relógio está ligado em “${nomeH(r.a)}” há ${E.textoH((Date.now()-r.i)/1000)} seguidas. Se você parou antes, corrija o tempo aqui.`:'Se esqueceu de ligar ou de parar, corrija aqui. Dá para mudar o assunto também.';
  $('hDl').hidden=true;poeC(s);const h0=$('hH').value,m0=$('hM').value;
  /* sem mexer nos campos, vale o tempo exato */
  const tempo=()=>{if($('hH').value===h0&&$('hM').value===m0)return E.conta(relogio());const z=E.confereH($('hH').value,$('hM').value);if(z.erro){$('hE').textContent=z.erro;return null}return z.s};
  $('hB').innerHTML=`<button class="bt1" type="submit">${r.i?(longo?'Continuar estudando':'Continuar contando'):'Voltar a contar'}</button><button class="bt2" type="button" data-h="fim">Terminar e guardar</button>`;
  $('hX').innerHTML=(!longo&&c&&c!==r.a?`<button class="sut" type="button" data-h="troca">Guardar e contar ${c==='REV'?'na revisão geral':'na aula aberta'}</button>`:'')+'<button class="sut" type="button" data-h="joga">Descartar este tempo</button>';
  dhFn=q=>{
    const at=relogio();if(!at){dh.close();return}
    if(q==='joga'){dh.close();poeR({a:''});avisa('Tempo descartado.',()=>poeR(at));return}
    if(q==='troca'){dh.close();trocaR();return}
    const t=tempo(),a=leO();if(t===null)return;dh.close();
    if(q==='fim'){if(a!==at.a)poeR({...at,a});terminaR(t)}else{const n=Date.now();poeR({...at,a,s:t,i:n,v:n})}
  };
  dh.showModal();$('hB').firstChild.focus();
}
/* começar fora de uma aula: escolhe a matéria e, se quiser, o assunto */
function dlgC(){
  $('hT').textContent='O que você vai estudar?';$('hP').textContent='Se for um caderno com vários assuntos da mesma matéria, deixe em “Geral”.';
  const u=ls('curso-hult'),l=ls('curso-ultima');poeO(u&&valeH(u)?u:l&&aulaH(l)?l:AULAS[0].i);$('hAl').hidden=false;$('hTm').hidden=true;$('hDl').hidden=true;$('hE').textContent='';
  $('hB').innerHTML='<button class="bt1" type="submit">Começar</button><button class="bt2" type="button" data-h="sai">Cancelar</button>';$('hX').innerHTML='';
  dhFn=q=>{dh.close();if(q==='sai'||relogio())return;const c=leO();ls('curso-hult',c);comecaR(c);avisa(`Contando em ${nomeH(c)}.`)};
  dh.showModal();$('hA').focus();
}
/* anotar na mão ou corrigir um registro */
function dlgH(i,c){
  const at=i&&((S[docH(c)]||{}).ho||{})[i],l=ls('curso-ultima');$('hT').textContent=at?'Corrigir as horas':'Anotar horas';$('hP').textContent=at?'Mude o que precisar.':'Fez um caderno com vários assuntos da mesma matéria? Deixe em “Geral”.';
  poeO(at?c:l&&aulaH(l)?'G-'+l.slice(0,2):'G-'+preA(ORD[0]));$('hAl').hidden=false;$('hTm').hidden=false;$('hDl').hidden=false;$('hD').max=E.dataLocal();$('hD').value=at?at.d:E.dataLocal();poeC(at?at.s:0);
  $('hB').innerHTML='<button class="bt1" type="submit">Salvar</button><button class="bt2" type="button" data-h="sai">Cancelar</button>';$('hX').innerHTML='';
  dhFn=q=>{
    if(q==='sai'){dh.close();return}
    const z=E.confereH($('hH').value,$('hM').value,$('hD').value);if(z.erro){$('hE').textContent=z.erro;return}
    /* mudou de assunto: apaga o antigo e cria outro, porque o apagado sempre vence entre aparelhos */
    const k=leO(),muda=at&&k!==c,n=at&&!muda?i:E.id(),v={...tipoH(k),d:$('hD').value,s:z.s,q:Math.max(Date.now(),at&&at.q+1||0)};dh.close();
    if(muda)mudaK(docH(c),d=>{d.ho[i]={x:1}});mudaK(docH(k),d=>{d.ho[n]=v});avisa(at?'Horas corrigidas.':`Guardado: ${E.textoH(z.s)} em ${nomeH(k)}.`);
  };
  dh.showModal();(at?$('hH'):$('hA')).focus();
}
dh.querySelector('form').addEventListener('submit',e=>{e.preventDefault();dhFn&&dhFn('ok')});
dh.addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(b&&dhFn)dhFn(b.dataset.h)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){pintaR();longoR()}else clearTimeout(tR)});
function tHoras(){
  const ab=new Set([...$('evolucao').querySelectorAll('details[open]')].map(x=>x.dataset.k)),o=k=>`data-k="${k}"${ab.has(k)?' open':''}`;
  const todos=[...AULAS.flatMap(a=>E.horas(doc(a.n)).map(x=>({...x,c:a.i}))),...soltas()].sort((x,y)=>x.d<y.d?1:x.d>y.d?-1:y.q-x.q),vis=todos.slice(0,maisH?1e4:30),Z=E.sims(S.SIM).filter(x=>num(x.h)),mais='<button class="bt2" data-a="maish" data-n="0">Anotar horas</button>';
  if(!todos.length&&!Z.length)return `<section class="sims hrs"><h2>Horas de estudo</h2><p>Abra uma aula e toque na bolinha com o triângulo, no canto da tela. O relógio continua contando enquanto você faz questões no TEC, e as horas de cada assunto aparecem aqui.</p>${mais}</section>`;
  const P=E.periodo(perH,perK,dia),den=x=>x.d>=P.de&&x.d<=P.ate,V0=todos.filter(den),V=V0.filter(x=>x.c!=='SIM'),est=V.reduce((s,x)=>s+x.s,0),sim=Z.filter(den).reduce((s,x)=>s+x.h,0)+V0.reduce((s,x)=>x.c==='SIM'?s+x.s:s,0),prim=[...todos,...Z].reduce((s,x)=>x.d<s?x.d:s,'9999');
  const ac=(a,f)=>f?`${f<10?`${a} de ${f}`:E.pct(a,f)} no TEC`:'',pc=h=>{const p=100*h/est;return p<1?'<1%':Math.round(p)+'%'};
  /* cada matéria tem sempre a mesma cor, em qualquer período */
  const L=ORD.map((m,i)=>{const A=AULAS.filter(a=>a.m===m),v=A.map(a=>({a,h:V.reduce((s,x)=>x.c===a.i?s+x.s:s,0)})).filter(x=>x.h).sort((x,y)=>y.h-x.h);const ge=V.reduce((s,x)=>x.c==='G-'+preA(m)?s+x.s:s,0);return{i,m,v,ge,h:v.reduce((s,x)=>s+x.h,ge),f:A.reduce((s,a)=>s+R[a.n-1].f,0),c:A.reduce((s,a)=>s+R[a.n-1].a,0)}}).concat({i:'r',m:'Revisão geral',v:null,h:V.reduce((s,x)=>x.c==='REV'?s+x.s:s,0)}).filter(x=>x.h).sort((x,y)=>y.h-x.h);
  if(!L.some(x=>String(x.i)===fatH))fatH='';const F=L.find(x=>String(x.i)===fatH);
  return `<section class="sims hrs"><h2>Horas de estudo</h2>
  <div class="perio" role="group" aria-label="Período">${[['d','Dia'],['s','Semana'],['m','Mês'],['a','Ano'],['t','Tudo']].map(([k,t])=>`<button data-a="perh" data-n="${k}" data-k="${k}" aria-pressed="${perH===k}">${t}</button>`).join('')}</div>
  <div class="quand">${perH==='t'?'':`<button data-a="andah" data-n="-" data-k="1" aria-label="Período anterior"${prim<P.de?'':' disabled'}><i></i></button>`}<b>${P.nome}</b>${perH==='t'?'':`<button class="pf" data-a="andah" data-n="+" data-k="-1" aria-label="Período seguinte"${perK?'':' disabled'}><i></i></button>`}</div>
  ${est?`<div class="rosca"><svg viewBox="0 0 240 240" role="img" aria-label="Horas por matéria. Os números estão na lista abaixo.">${rosca(L,est)}</svg><div class="cen" aria-live="polite"><b>${E.textoH(F?F.h:est)}</b><span>${F?esc(F.m)+', '+pc(F.h):'no total'}</span></div></div>`+
  L.map(x=>{const cab=`<b><i class="amos" style="--c:var(--h${x.i})"></i>${esc(x.m)}</b><small>${x.v?(x.v.length?plural(x.v.length,'assunto','assuntos')+(x.ge?' e geral':''):'Geral')+(perH==='t'&&x.f?', '+ac(x.c,x.f):''):'Revisão e treino que misturam matérias'}</small><span><strong>${E.textoH(x.h)}</strong><br>${pc(x.h)}</span>`;
    return x.v?`<details class="mat" ${o('h'+x.i)}><summary>${cab}</summary><ul class="lh">${x.ge?`<li><div><b>Geral</b><small>Vários assuntos juntos</small></div><span>${E.textoH(x.ge)}</span></li>`:''}${x.v.map(({a,h})=>`<li><a href="#aula-${a.n}">${esc(a.t)}</a><span>${E.textoH(h)}${perH==='t'&&R[a.n-1].f?'<br>'+ac(R[a.n-1].a,R[a.n-1].f):''}</span></li>`).join('')}</ul></details>`:`<div class="mat so">${cab}</div>`}).join(''):'<p class="nada">Nada anotado neste período.</p>'}
  ${sim?`<p class="fora">À parte, <b>${E.textoH(sim)}</b> de simulado.</p>`:''}
  <p style="margin:20px 0 26px">${mais}</p>`+
  (todos.length?`<details class="mat" ${o('hreg')}><summary><b>Todos os registros</b><small>Para corrigir ou apagar</small><span>${todos.length}</span></summary><ul class="lh">${vis.map(x=>`<li><div>${esc(nomeH(x.c))}<small>${E.dataBR(x.d)}, ${E.textoH(x.s)}</small></div><div class="ac"><button class="sut" data-a="mudah" data-n="0" data-c="${x.c}" data-i="${esc(x.id)}">Corrigir</button><button class="sut" data-a="tirah" data-n="0" data-c="${x.c}" data-i="${esc(x.id)}">Apagar</button></div></li>`).join('')}</ul>${todos.length>vis.length?'<button class="sut" data-a="todosh">Ver os mais antigos</button>':''}</details>`:'')+'</section>';
}
let perH=ls('curso-hper')||'t',perK=0,fatH='';if(!'dsmat'.includes(perH))perH='t';
function rosca(L,T){
  const c=120,r=112,q=70,pt=(a,R)=>(c+R*Math.sin(a)).toFixed(2)+' '+(c-R*Math.cos(a)).toFixed(2);let a=0;
  return L.map(x=>{const b=a+2*Math.PI*x.h/T,g=b-a>Math.PI?1:0,d=L.length===1?`M${c} ${c-r}A${r} ${r} 0 1 1 ${c-.01} ${c-r}ZM${c} ${c-q}A${q} ${q} 0 1 0 ${c+.01} ${c-q}Z`:`M${pt(a,r)}A${r} ${r} 0 ${g} 1 ${pt(b,r)}L${pt(b,q)}A${q} ${q} 0 ${g} 0 ${pt(a,q)}Z`;a=b;
    return `<path data-a="fatia" data-n="${x.i}" data-k="${x.i}" d="${d}" style="fill:var(--h${x.i})"${fatH&&fatH!==String(x.i)?' class="ap"':''}><title>${esc(x.m)}: ${E.textoH(x.h)}</title></path>`}).join('');
}
const num=v=>Number.isInteger(v)&&v>0?v:0;let maisH=false;
const TELAS={inicio:tInicio,revisar:tRevisar,edital:tEdital,evolucao:tEvolucao,treino:()=>{},simulado:()=>{},aula:()=>{acaoAula();tMeus()}};
const refoca=(id,n)=>foca(document.querySelector(id)||document.querySelector(`main:not([hidden]) [data-a=q][data-n="${n}"]`)||document.querySelector('main:not([hidden]) h1'));
function desenha(){
  const at=document.activeElement,id=at&&at.dataset&&at.dataset.a?`main:not([hidden]) [data-a="${at.dataset.a}"][data-n="${at.dataset.n}"]`:null;
  calc();TELAS[tela]();pintaR();
  if(id&&!document.contains(at))refoca(id,at.dataset.n);
}
$('filt').innerHTML=['',...ORD].map(m=>`<button data-m="${esc(m)}" aria-pressed="${m===''}">${m?esc(m):'Todas'}</button>`).join('');
$('filt').addEventListener('click',e=>{const b=e.target.closest('button');if(b){mat=b.dataset.m;[...$('filt').children].forEach(x=>x.setAttribute('aria-pressed',x===b));tInicio()}});
$('busca').addEventListener('input',tInicio);

/* ---------- aula ---------- */
const aula=$('aula');let nAula=0,modo='',soltaIndice=()=>{};
function widTV(el){
  const s={P:true,Q:false},L=[['P ∧ Q','e',(p,q)=>p&&q],['P ∨ Q','ou',(p,q)=>p||q],['P ⊻ Q','ou...ou',(p,q)=>p!==q],['P → Q','se...então',(p,q)=>!p||q],['Q → P','se...então, invertido',(p,q)=>!q||p],['P ↔ Q','se e somente se',(p,q)=>p===q]];
  const d=()=>{el.innerHTML=`<div class="bt">${['P','Q'].map(k=>`<button class="sw" data-k="${k}" aria-pressed="${s[k]}">${k}: ${s[k]?'verdadeira':'falsa'}</button>`).join('')}</div><div class="rs">${L.map(([a,b,f])=>`<div><span><b>${a}</b> ${b}</span><b class="${f(s.P,s.Q)?'v':'f'}">${f(s.P,s.Q)?'V':'F'}</b></div>`).join('')}</div>`};
  el.addEventListener('click',e=>{const b=e.target.closest('.sw');if(b){const k=b.dataset.k;s[k]=!s[k];d();el.querySelector(`[data-k=${k}]`).focus()}});d();
}
const qid=q=>{let h=5381;for(const c of q.querySelector('p').textContent.replace(/\s+/g,' '))h=(h*33^c.codePointAt(0))>>>0;return 'q'+h.toString(36)};
const desce=el=>{const h=el.offsetHeight;el.style.overflow='clip';move(el,[{height:0,opacity:0},{height:h+'px',opacity:1}],240);setTimeout(()=>el.style.overflow='',260)};
function quiz(q,iq,n,fim){
  const c=+q.dataset.c,ol=q.querySelector('ol.a'),ex=q.querySelector('.exp'),ops=document.createElement('div');ops.className='ops';
  [...ol.children].forEach((li,i)=>{const b=document.createElement('button');b.className='op';b.innerHTML=`<b>${'ABCDE'[i]}</b><span>${li.innerHTML}</span>`;b.onclick=()=>{
    [...ops.children].forEach((x,j)=>{x.disabled=true;if(j===c)x.classList.add('ok');else if(j===i)x.classList.add('no')});
    ex.querySelector('.vd')?.remove();const p=document.createElement('p');p.className='vd';p.textContent=i===c?'Certo, letra '+'ABCDE'[c]+'.':'Você marcou '+'ABCDE'[i]+'. A resposta é a letra '+'ABCDE'[c]+'.';ex.prepend(p);ex.hidden=false;foca(p);
    if(!ex.querySelector('.de')){const r=document.createElement('button');r.className='de';r.textContent='Responder de novo';r.onclick=()=>{[...ops.children].forEach(x=>{x.disabled=false;x.classList.remove('ok','no')});ex.hidden=true;ops.children[0].focus()};ex.append(r)}
    if(fim)fim(ex,i===c);desce(ex);
    const at=doc(n).qz[iq],ok=i===c?1:0;if(!at||at.c!==ok)muda(n,d=>{d.qz[iq]={c:ok,t:Date.now()}});
  };ops.append(b)});
  ol.replaceWith(ops);ex.hidden=true;
}
function acaoAula(){
  const el=$('acao');if(!el||!nAula)return;const r=R[nAula-1],n=nAula,nx=AULAS.find(a=>a.n>n&&!R[a.n-1].est);
  if(modo==='refazer'){html(el,`<p>${erradas(n).length?'As que você acertar saem de Revisar.':'<b>Nenhuma questão errada neste assunto.</b>'}</p><div class="bts"><a class="bt1" href="#revisar">Voltar para Revisar</a></div>`);return}
  html(el,(r.est?`<p><b>Aula estudada.</b>${r.pronta?' Terminou a revisão? Toque em “Já revisei”.':''}</p>`:`<p><b>Terminou?</b> Marque, e o assunto volta em Revisar daqui a alguns dias.</p>`)+`<div class="bts">${r.est?(modo||r.pronta?`<button class="bt1" data-a="r" data-n="${n}">Já revisei</button>`:nx?`<a class="bt1" href="#aula-${nx.n}">Próxima aula</a>`:''):`<button class="bt1" data-a="marca" data-n="${n}">Marcar como estudada</button>`}<button class="bt2" data-a="q" data-n="${n}">Anotar questões do TEC</button><button class="bt2" data-a="erro" data-n="${n}">Anotar um erro</button><button class="bt2" data-a="tec" data-n="${n}">Copiar filtro do TEC</button>${r.est?`<button class="sut" data-a="marca" data-n="${n}">Desmarcar</button>`:''}</div>${r.f?`<p style="margin:14px 0 0">No TEC, neste assunto: ${r.a} de ${r.f} ${r.f>9?` (${E.pct(r.a,r.f)})`:''}.</p>`:''}`);
}
/* índice da aula: três grupos, com a seção atual marcada */
function indice(n){
  const nav=aula.querySelector('.nav'),vir=aula.querySelector('.virada'),hs=[...aula.querySelectorAll('.txt h2')],G=[['Do zero',[]],['Na prova',[]],['Treinar e rever',[]]];
  let g=0;hs.forEach((h,j)=>{
    h.id='p'+j;h.tabIndex=-1;
    if(vir&&vir.compareDocumentPosition(h)&4)g=Math.max(g,1);
    for(let x=h.nextElementSibling;x&&x.tagName!=='H2';x=x.nextElementSibling)if(x.matches('.quiz,.rev'))g=2;
    const L=G[g][1],cheio=h.textContent.trim(),ja=t=>L.some(x=>x[1]===t);
    let t=j?h.dataset.n||cheio:'Comece por aqui';if(ja(t)||t===G[g][0])t=ja(cheio)?cheio+', continuação':cheio;
    L.push([j,t,G[g][0]]);
  });
  nav.innerHTML=`<button class="indb" type="button" aria-expanded="false" aria-controls="indl"><span></span><b></b><i></i></button><div class="indl" id="indl">${G.filter(x=>x[1].length).map(([t,L],i)=>`<p><button type="button" aria-expanded="false" aria-controls="ig${i}">${t}<i></i></button></p><ul id="ig${i}">${L.map(([j,s])=>`<li><a href="#aula-${n}" data-v="p${j}"><span>${esc(s)}</span></a></li>`).join('')}</ul>`).join('')}</div>`;
  const b=nav.firstChild,l=nav.lastChild,as=[...l.querySelectorAll('a')],info=G.flatMap(x=>x[1]);let at=-1,fila=0;
  /* só a parte em que você está fica aberta; as outras abrem no toque */
  const gs=[...l.querySelectorAll('p>button')],grupo=(x,v)=>x.setAttribute('aria-expanded',v);gs.forEach(x=>x.onclick=()=>grupo(x,x.getAttribute('aria-expanded')!=='true'));
  const abreL=v=>{b.setAttribute('aria-expanded',v);nav.classList.toggle('ab',v);if(v)rola()};
  const rola=()=>{const a=as[at];if(a)l.scrollTop+=a.getBoundingClientRect().top-l.getBoundingClientRect().top-l.clientHeight*.4};
  const ve=()=>{fila=0;let k=0;const era=at;const lim=innerHeight*.35;hs.forEach((h,j)=>{if(h.getBoundingClientRect().top<lim)k=j});
    if(k===at)return;as[at]?.removeAttribute('aria-current');at=k;as[k].setAttribute('aria-current','location');b.children[0].textContent=info[k][2];b.children[1].textContent=info[k][1];
    if(era<0||info[era][2]!==info[k][2])gs.forEach(x=>grupo(x,x.textContent===info[k][2]));rola()};
  const pede=()=>{fila=fila||requestAnimationFrame(ve)},ac=new AbortController(),o={signal:ac.signal,passive:true};
  addEventListener('scroll',pede,o);addEventListener('resize',pede,o);
  b.onclick=()=>abreL(!nav.classList.contains('ab'));
  document.addEventListener('click',e=>{if(!nav.contains(e.target)||e.target.closest('[data-v]'))abreL(false)},o);
  nav.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('ab')){abreL(false);b.focus()}});
  soltaIndice=()=>{ac.abort();cancelAnimationFrame(fila);soltaIndice=()=>{}};ve();
}
const texto=async a=>{let h;h=TEXTO[a.f];if(!h)throw 0;return h};
/* ---------- treino misturado: uma questão por vez, sem dizer o assunto ---------- */
let vistasT=new Set(),ultT='';
async function sorteia(){
  const el=$('treino'),A0=paraTreino();calc();
  const topo='<h1>Treino misturado</h1>';
  if(A0.length<2){html(el,topo+'<p>Marque pelo menos duas aulas como estudadas, e as questões delas aparecem aqui misturadas.</p><a class="bt1" href="#inicio">Ver as aulas</a>');return}
  /* sorteia primeiro a matéria, para as maiores não tomarem conta; prefere assunto diferente do anterior */
  const sort=v=>v[Math.floor(Math.random()*v.length)];let esc1=null;
  try{
    for(let t=0;t<60&&!esc1;t++){
      if(t===40)vistasT.clear();
      const ms=[...new Set(A0.map(a=>a.m))],cand=A0.filter(a=>a.i!==ultT),m=sort(ms),v=cand.filter(a=>a.m===m);if(!v.length)continue;
      const a=sort(v),tp=document.createElement('template');tp.innerHTML=await texto(a);
      const qz=doc(a.n).qz||{},Q=[...tp.content.querySelectorAll('.q')].map(q=>({q,id:qid(q)})).filter(x=>!vistasT.has(a.i+x.id));if(!Q.length)continue;
      /* errada antes aparece mais; certa antes, menos */
      const P=Q.map(x=>qz[x.id]?qz[x.id].c?1:5:2);let s=Math.random()*P.reduce((x,y)=>x+y,0),i=0;while(i<Q.length-1&&(s-=P[i])>0)i++;esc1={a,...Q[i]};
    }
    if(!esc1)throw 0;
  }catch(e){html(el,topo+'<p>Não consegui abrir as questões agora.</p><button class="bt1" data-a="outra">Tentar de novo</button>');return}
  if(tela!=='treino')return;
  const {a,q,id}=esc1;vistasT.add(a.i+id);ultT=a.i;el._h='';el.innerHTML=topo+'<p>Antes de responder, pense: de que assunto é?</p><div class="txt tre"></div>';
  const cx=el.querySelector('.tre'),nq=document.importNode(q,true);cx.append(nq);
  quiz(nq,id,a.n,()=>{
    if(cx.querySelector('.deq'))return;const d=document.createElement('div');d.className='deq';
    d.innerHTML=`<p>Era de <b>${esc(a.t)}</b>, em ${esc(a.m)}.</p><div class="bts"><button class="bt1" data-a="outra">Próxima questão</button><a class="bt2" href="#aula-${a.n}">Abrir a aula</a><a class="bt2" href="#revisar">Parar</a></div>`;cx.append(d);
  });
  scrollTo(0,0);foca(el.querySelector('h1'));move(cx,[{opacity:0},{opacity:1}],170);
}
async function abre(n,md){
  const a=AULAS[n-1];if(!a){location.hash='inicio';return}
  const rota=location.hash;nAula=n;modo=md;$('acao')?.removeAttribute('id');soltaIndice();Tinta.sai();scrollTo(0,0);aula.className='aula';
  aula.innerHTML='<div class="g"><p style="padding-top:40px">Abrindo a aula…</p></div>';
  let h;try{h=await texto(a)}catch(e){if(location.hash===rota)aula.innerHTML=`<div class="g"><p style="padding-top:40px">A aula não carregou.</p><p class="bts"><button class="bt1" id="denovo">Tentar de novo</button><a class="bt2" href="#inicio">Voltar</a></p></div>`,$('denovo').onclick=()=>abre(n,md);return}
  if(location.hash!==rota)return;
  const pr=AULAS[n-2],nx=AULAS[n];
  aula.innerHTML=`<div class="pg"><div class="cab"><div class="g"><p class="onde"><b>${esc(a.m)}</b><span>Aula ${n}, importância ${a.p.toLowerCase()}</span></p><h1>${esc(a.t)}</h1><p class="res"></p><div class="rapido">${md?`<a class="bt2" href="#aula-${n}">Ver a aula completa</a>`:`<a class="bt2" href="#revisar-${n}">Fazer só a revisão</a><a class="bt2 pdf" data-a="pdf" data-n="${n}" href="pdf/${a.f.replace('html','pdf')}" download>Baixar em PDF</a>`}</div></div></div><div class="g corpo">${md?'':'<nav class="nav" aria-label="Partes da aula"></nav>'}<div class="col">${md?'<div id="meus"></div>':''}<div class="txt">${h}</div><div class="acao" id="acao"></div>${md?'':'<div id="meus"></div>'}${md?'':`<div class="fim">${pr?`<a href="#aula-${pr.n}"><span>Aula anterior</span>${esc(pr.t)}</a>`:'<span></span>'}${nx?`<a class="prx" href="#aula-${nx.n}"><span>Aula seguinte</span>${esc(nx.t)}</a>`:'<span></span>'}</div>`}</div></div></div>`;
  const rs=aula.querySelector('.txt .resumo');if(rs){aula.querySelector('.res').innerHTML=md?(md==='refazer'?(erradas(n).length?'Só as questões que você errou.':'Você já acertou todas.'):'Tente responder antes de reler. O resumo fica no fim.'):rs.innerHTML;rs.remove()}
  aula.querySelector('.txt .tec')?.remove();
  const qs=[...aula.querySelectorAll('.q')],er0=erradas(n);
  const ids=qs.map(qid);qs.forEach((q,i)=>quiz(q,ids[i],n));aula.querySelectorAll('[data-w=tv]').forEach(widTV);
  if(md){
    aula.classList.add('so-rev');const cx=aula.querySelector('.quiz');aula.querySelector('.txt').prepend(cx);
    const er=er0.map(x=>ids.indexOf(x)).filter(i=>i>=0).sort((a,b)=>a-b);if(er.length<er0.length)muda(n,d=>{for(const k of er0)if(!ids.includes(k))d.qz[k]={c:1,t:Date.now()}});
    if(md==='refazer')qs.forEach((q,i)=>q.classList.toggle('dp',!er.includes(i)));
    const aj=document.createElement('p');aj.className='ajr';aj.innerHTML='<button class="bt2">Ver o resumo e as pegadinhas</button>';aj.firstChild.onclick=()=>{aula.classList.add('ver');aj.remove()};cx.after(aj);
  }else{
    indice(n);
    ls('curso-ultima',cod(n));
  }
  calc();acaoAula();tMeus();document.title=a.t+', Hub BNB';if(!md)Tinta.monta(aula,cod(n),avisa,true);
  const lugar=md||R[n-1].est?0:lj('curso-lugar',{})[cod(n)],alvo=lugar&&marcos()[lugar];
  if(alvo){alvo.scrollIntoView();if(aula.classList.contains('cad'))scrollBy(0,-70);foca(alvo);avisa('Aberta onde você parou.')}else foca(aula.querySelector('h1'));
}
aula.addEventListener('click',e=>{const l=e.target.closest('[data-v]');if(l){e.preventDefault();const h=$(l.dataset.v);h.focus({preventScroll:true});h.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}});
/* guarda o trecho em que a leitura parou, não o pixel: vale mesmo com a tela girada */
const marcos=()=>[...aula.querySelectorAll('.txt>*:not(.esp),.q')];
let tLugar;addEventListener('scroll',()=>{clearTimeout(tLugar);tLugar=setTimeout(()=>{
  if(tela!=='aula'||modo||!$('acao'))return;const g=lj('curso-lugar',{});let i=0;marcos().forEach((x,j)=>{if(x.offsetHeight&&x.getBoundingClientRect().top<=90)i=j});
  g[cod(nAula)]=i;ls('curso-lugar',JSON.stringify(g));
},200)},{passive:true});
const parado=matchMedia('(prefers-reduced-motion:reduce)');
const move=(el,q,ms)=>{if(el&&el.animate&&!parado.matches)el.animate(q,{duration:ms,easing:'cubic-bezier(.25,.8,.35,1)'})};
/* entrar na aula vem da direita; voltar, da esquerda; entre abas, só esmaece */
let antes=null,lado=0;
const chega=el=>{if(antes!==null)move(el,lado?[{opacity:0,translate:lado*36+'px 0'},{opacity:1,translate:'0 0'}]:[{opacity:0},{opacity:1}],lado?230:170)};
let abriu=false;
/* leva teclado e leitor de tela junto com a tela nova */
function foca(el){if(!abriu||!el)return;if(!el.matches('a,button,input,summary'))el.tabIndex=-1;el.focus({preventScroll:true})}
function rota(){
  clearTimeout(tLugar);
  if($('dlg').open)$('dlg').close();if(dh.open)dh.close();$('aviso').hidden=true;
  const m=location.hash.match(/^#(aula|revisar|refazer)-(\d+)$/),t=m?'aula':(location.hash.slice(1).replace(/^simulado-.*/,'simulado')||'inicio');
  tela=TELAS[t]?t:'inicio';vermais=false;
  for(const k of ['casa','revisar','edital','evolucao','treino','simulado','aula'])$(k).hidden=k!==(tela==='inicio'?'casa':tela);
  const ab=m?(m[1]==='aula'?'inicio':'revisar'):tela==='treino'?'revisar':tela==='simulado'?'evolucao':tela;document.querySelectorAll('.abas a').forEach(x=>x.getAttribute('href')==='#'+ab?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));
  const era=antes,vai=m?+m[2]:0;lado=era===null||!era&&!vai?0:!era?1:!vai?-1:vai<era?-1:1;
  if(m){abre(+m[2],m[1]==='aula'?'':m[1]).then(()=>{chega(aula.querySelector('.pg'));antes=vai;pintaR();outraR()});return}
  soltaIndice();Tinta.sai();nAula=0;scrollTo(0,0);if(tela==='treino'){calc();sorteia()}if(tela==='simulado')formSim(location.hash.slice(10));document.title=(tela==='inicio'?'':{revisar:'Revisar',edital:'Edital',evolucao:'Evolução',treino:'Treino misturado',simulado:'Registrar simulado'}[tela]+', ')+'Hub BNB';desenha();const mn=$(tela==='inicio'?'casa':tela);foca(mn.querySelector('h1'));chega(mn);antes=0;
}
addEventListener('hashchange',rota);rota();abriu=true;sinc();liga();setTimeout(longoR,1500);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if('serviceWorker' in navigator&&location.protocol!=='file:'){const tinha=!!navigator.serviceWorker.controller,t0=Date.now();navigator.serviceWorker.addEventListener('controllerchange',()=>{if(tinha&&Date.now()-t0<15000&&!document.querySelector('dialog[open]')&&!ligando&&!($('chv')&&$('chv').value))location.reload()});navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
