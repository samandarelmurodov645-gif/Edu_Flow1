(()=>{
const C=window.MS_CONFIG, app=document.getElementById('app'), top_=document.getElementById('top'), pad=document.getElementById('pad');
let session=null; try{session=JSON.parse(localStorage.getItem('ms_session'))}catch(e){}
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const math=el=>renderMathInElement(el,{delimiters:[{left:'$',right:'$',display:false}],throwOnError:false});
const tex=s=>katex.renderToString(s,{throwOnError:false});
const date=s=>new Date(s).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const LV=['','Тренировка','Развитие','Повышенный','Контроль'];
const ordT=(a,b)=>((a.level??2)-(b.level??2))||(a.id-b.id);
function topicStat(tests,by){const bs=tests.map(t=>by[t.id]?Math.max(...by[t.id].map(a=>a.max?Math.round(a.score/a.max*1000)/10:0)):null);
  const need=Math.min(2,tests.length)||1,passed=bs.filter(b=>b!==null&&b>=80).length,tried=bs.filter(b=>b!==null).length;
  const prog=Math.min(1,bs.reduce((m,b)=>m+(b===null?0:Math.min(b,80)/80),0)/need);
  return{bs,need,passed,tried,prog:Math.round(prog*100),status:passed>=need?'done':tried?'going':'new'}}
const ST={done:['освоена','good'],going:['в процессе','mid'],new:['новая','']};
const mdl=s=>{const out=[];let ul=[],ex=[],tb=[];
  const fl=()=>{if(ul.length)out.push('<ul>'+ul.map(x=>'<li>'+inl(x)+'</li>').join('')+'</ul>');if(ex.length)out.push('<div class="ex">'+ex.map(inl).join('<br>')+'</div>');
    if(tb.length)out.push('<table class="lt">'+tb.filter(l=>!/^\|[-|\s]+\|$/.test(l)).map((l,k)=>'<tr>'+l.split('|').slice(1,-1).map(c=>(k?'<td>':'<th>')+inl(c.trim())+(k?'</td>':'</th>')).join('')+'</tr>').join('')+'</table>');ul=[];ex=[];tb=[]};
  String(s||'').split('\n').forEach(l=>{
    if(/^- /.test(l)){if(ex.length||tb.length)fl();ul.push(l.slice(2))}
    else if(/^> ?/.test(l)){if(ul.length||tb.length)fl();ex.push(l.replace(/^> ?/,''))}
    else if(/^\|/.test(l)){if(ul.length||ex.length)fl();tb.push(l)}
    else{fl();if(/^## /.test(l))out.push('<h4>'+inl(l.slice(3))+'</h4>');else if(l.trim())out.push('<p>'+inl(l)+'</p>')}});
  fl();return out.join('')};
const inl=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const fmtT=n=>n==null?'—':n<60?n+' с':Math.floor(n/60)+' мин'+(n%60?' '+n%60+' с':'');
const tOf=a=>a.active!=null?a.active:a.secs;
const mn=sec=>sec>=3600?Math.floor(sec/3600)+' ч '+Math.round(sec%3600/60)+' мин':sec>=60?Math.round(sec/60)+' мин':sec+' с';
function traceInfo(a){const tr=a.trace;if(!tr||!Array.isArray(tr.v)||!tr.v.length)return null;
  const ev=Object.values(tr.a||{}).filter(x=>Array.isArray(x)&&x.length>=2).map(x=>({t:x[0],act:x[1]})).sort((p,q)=>p.t-q.t),end=new Date(a.at).getTime(),n=ev.length,fl=[];
  const first=tr.v[0],total=Math.max(0,Math.round((end-first)/1000)),last=n?ev[n-1].t:null,idle=last==null?null:Math.round((end-last)/1000);
  let burst=0;{let j=0;for(let i=0;i<n;i++){while(ev[i].t-ev[j].t>180000)j++;burst=Math.max(burst,i-j+1)}}
  const gaps=ev.slice(1).map((e,i)=>e.act-ev[i].act).sort((p,q)=>p-q),med=gaps.length?gaps[Math.floor(gaps.length/2)]:null;
  if(n>=6&&burst>=Math.max(6,Math.ceil(n*.7)))fl.push(`${burst} из ${n} ответов введены за 3 минуты — как будто переписывал готовое`);
  if(n>=8&&med!==null&&med<4)fl.push(`между ответами в среднем ${med} с активной работы — без раздумий`);
  if(idle!==null&&idle>=600&&tr.v.length>=2)fl.push(`после последнего ответа до сдачи ${mn(idle)}, заходов в тест: ${tr.v.length} — отметил, вышел и вернулся сдать`);
  else if(tr.v.length>=3)fl.push(`заходов в тест: ${tr.v.length}`);
  const act=a.active!=null?a.active:null;if(act!=null&&total>=900&&act<total*.25)fl.push(`от первого захода ${mn(total)}, а реально в тесте только ${mn(act)}`);
  return{visits:tr.v.length,total,act,idle,burst,n,med,fl}}
const isFast=a=>{const t=tOf(a);return t!=null&&t<(a.detail?a.detail.length:1)*4};
const pct=(a)=>Math.round(a.score/a.max*1000)/10;
// approximate: the real exam scores with the Rasch model; we apply its thresholds to the percentage
const certLevel=p=>p>=70?'A+':p>=65?'A':p>=60?'B+':p>=55?'B':p>=50?'C+':p>=46?'C':'ниже C';
// school classes: 5-point grade from the percentage (85/70/50)
const gradeOf=p=>p>=85?'5':p>=70?'4':p>=50?'3':'2';
const isCert=c=>!c||c==='cert';
const lvl=(c,p)=>isCert(c)?certLevel(p):'оценка '+gradeOf(p);
const CATS=[['cert','Нац. сертификат'],['5','5 класс'],['6','6 класс'],['7','7 класс'],['8','8 класс'],['9','9 класс']];
const catName=c=>(CATS.find(x=>x[0]===(c||'cert'))||[0,'—'])[1];
const ownCat=cl=>{const m=String(cl||'').match(/\b([5-9])/);return /сертиф/i.test(cl||'')?'cert':m?m[1]:'cert'};

async function rpc(fn,args={}){
  if(!C.url)throw new Error('Сайт ещё не подключён к базе (config.js)');
  const res=await fetch(C.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:C.key,...(C.key.startsWith('eyJ')?{Authorization:'Bearer '+C.key}:{})},body:JSON.stringify(args)});
  const data=await res.json().catch(()=>null);
  if(!res.ok){if(data&&data.message==='AUTH'){logout();throw new Error('Войдите заново')}throw new Error(data?.message||'Ошибка сервера. Проверьте интернет.')}
  if(data&&data.error)throw new Error(data.error);
  return data;
}
const auth=(fn,a={})=>rpc(fn,{p_token:session.token,...a});
function logout(){store.del('ms_session');store.del('ms_last');session=null;location.hash='';route()}
function header(){
  const page=location.hash.slice(1).split('/')[0]||'home';
  const tab=(h,t,on)=>`<a href="#${h}" class="${on?'on':''}">${t}</a>`;
  top_.innerHTML=`<a class="brand" href="#home"><i>∑</i><span>Математика<small>тесты и подготовка</small></span></a>`+(session?`<nav>${tab('home','Тесты',page!=='dash'&&page!=='msgs')}${session.role==='teacher'?tab('dash','Дашборд',page==='dash')+tab('msgs','Сообщения',page==='msgs'):''}</nav>
  <span class="who">${esc(session.name)}<small>${esc(session.class)}</small></span><button type="button" id="out">Выйти</button>`:'');
  const o=document.getElementById('out');if(o)o.onclick=async()=>{try{await auth('ms_logout')}catch(e){}logout()};
}
const closeModal=()=>document.getElementById('modal')?.remove();
function ask(html,yes,no='Вернуться к тесту'){
  closeModal();
  const m=document.createElement('div');m.id='modal';m.innerHTML=`<div class="box" role="dialog" aria-modal="true">${html}<div class="row end"><button type="button" class="ghost" id="no">${no}</button><button type="button" id="yes">${yes}</button></div></div>`;
  document.body.appendChild(m);
  return new Promise(res=>{const done=v=>{m.remove();res(v)};
    m.onclick=e=>{if(e.target===m)done(false);const g=e.target.closest('[data-jump]');if(g){done(false);document.getElementById('q'+g.dataset.jump).scrollIntoView({behavior:'smooth'})}};
    m.querySelector('#no').onclick=()=>done(false);m.querySelector('#yes').onclick=()=>done(true)});
}

// ---------- sign in / sign up
function authView(reg){
  app.innerHTML=`<div class="auth"><section class="hero"><h1>Тесты по математике</h1>
  <ul><li>Тесты для 5–9 классов и варианты национального сертификата</li><li>Сразу после сдачи — результат и разбор каждой ошибки</li><li>Для сертификата — примерный уровень от C до A+</li></ul></section>
  <div class="card"><h2>${reg?'Регистрация':'Вход'}</h2><form id="f">
  ${reg?'<label>Имя и фамилия</label><input name="name" required maxlength="80"><label>Что вы готовите?</label><select name="class" required><option value="">Выберите…</option><option>5 класс</option><option>6 класс</option><option>7 класс</option><option>8 класс</option><option>9 класс</option><option>Нац. сертификат</option></select>':''}
  <label>Логин (придумайте, без пробелов)</label><input name="login" required autocomplete="username" autocapitalize="none" maxlength="30">
  <label>Пароль (не меньше 6 символов)</label><input name="pw" type="password" required minlength="6" autocomplete="${reg?'new-password':'current-password'}">
  <p class="err" id="e"></p><button class="wide-btn">${reg?'Создать аккаунт':'Войти'}</button></form>
  <p class="center"><a href="#${reg?'login':'register'}">${reg?'У меня уже есть аккаунт':'Впервые здесь? Зарегистрироваться'}</a></p></div></div>`;
  document.getElementById('f').onsubmit=async ev=>{ev.preventDefault();const d=new FormData(ev.target);
    try{session=await rpc(reg?'ms_register':'ms_login',reg?{p_login:d.get('login'),p_name:d.get('name'),p_class:d.get('class'),p_password:d.get('pw')}:{p_login:d.get('login'),p_password:d.get('pw')});
      store.set('ms_session',session);location.hash='home';route()}catch(e){document.getElementById('e').textContent=e.message}};
}

// ---------- list of tests
let show='all', cat=null;
const ICO=[[/дробь|дроби/i,'🍕'],[/процент|отношен|пропорц/i,'📊'],[/уравнен|текстов/i,'⚖️'],[/геометр|площад|объём|угл|треугол/i,'📐'],[/логик|комбинат|вероятн/i,'🎲'],[/функц|график|координат/i,'📈'],[/степен|корн|многочлен|алгебр/i,'🧮'],[/единиц|измерен/i,'📏'],[/натуральн|делим|НОД|числ/i,'🔢'],[/повтор|итог|микс|вариант/i,'🔁'],[/повышен/i,'🚀']];
const ico=n=>(ICO.find(([r])=>r.test(n))||[0,'📘'])[1];
const tone=(p,c)=>isCert(c)?(p>=55?'good':p>=46?'mid':'low'):(p>=70?'good':p>=50?'mid':'low');
const chartSvg=(pts,{h=170,max=100}={})=>{const W=560,L=34,R=14,T=12,B=26,n=pts.length,X=i=>n>1?L+i*(W-L-R)/(n-1):(L+W-R)/2,Y=v=>T+(h-T-B)*(1-Math.min(v,max)/max);
  const line=pts.map((p,i)=>X(i)+','+Y(p.y)).join(' '),area=n>1?`M${X(0)},${Y(0)} L${line.replace(/ /g,' L')} L${X(n-1)},${Y(0)}Z`:'';
  const step=Math.max(1,Math.ceil(n/8));
  return `<svg viewBox="0 0 ${W} ${h}" class="pchart" role="img"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4bdb" stop-opacity=".28"/><stop offset="1" stop-color="#5b4bdb" stop-opacity="0"/></linearGradient></defs>`
  +[0,50,100].map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e6f3"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" class="ax">${v}</text>`).join('')
  +`<line x1="${L}" x2="${W-R}" y1="${Y(70)}" y2="${Y(70)}" stroke="#22a06b" stroke-dasharray="5 4" opacity=".7"/><text x="${W-R}" y="${Y(70)-4}" text-anchor="end" class="ax" fill="#22a06b">70%</text>`
  +(area?`<path d="${area}" fill="url(#pg)"/>`:'')+(n>1?`<polyline points="${line}" fill="none" stroke="#5b4bdb" stroke-width="2.5" stroke-linejoin="round"/>`:'')
  +pts.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p.y)}" r="4.5" fill="${p.y>=70?'#22a06b':p.y>=50?'#5b4bdb':'#e0693c'}" stroke="#fff" stroke-width="1.5"><title>${esc(p.tip)}</title></circle>`).join('')
  +pts.map((p,i)=>i%step===0||i===n-1?`<text x="${X(i)}" y="${h-8}" text-anchor="middle" class="ax">${esc(p.x)}</text>`:'').join('')+'</svg>'};
const dm=s=>new Date(s).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'});
let msgs=[];
async function home(){
  const h=await auth('ms_home');
  msgs=[];if(session.role!=='teacher'){try{msgs=await auth('ms_msg_list')}catch(e){}}
  draw(h);
  if(msgs.some(m=>!m.read))auth('ms_msg_read').catch(()=>{});
}
function draw(h){
  const by={};h.attempts.forEach(a=>(by[a.test_id]??=[]).push(a));
  const catOf=t=>t.mix?'cert':(t.category||'cert');
  const cnt=c=>h.tests.filter(t=>!t.mix&&!t.rev&&(c==='all'||t.category===c)).length;
  if(cat===null){cat=store.get('ms_cat_'+session.login);if(!cat){const o=ownCat(session.class);cat=session.role==='teacher'?'all':o}}
  const chips=[['all','Все тесты'],...CATS];
  if(!chips.some(([k])=>k===cat))cat='all';
  const vis=t=>cat==='all'||catOf(t)===cat;
  const open=h.tests.filter(t=>t.published&&!t.mix&&!t.rev&&vis(t)),solved=open.filter(t=>by[t.id]),bests=h.tests.filter(t=>(t.published||t.mix)&&vis(t)&&by[t.id]).map(t=>Math.max(...by[t.id].map(pct)));
  const avg=bests.length?Math.round(bests.reduce((a,b)=>a+b,0)/bests.length*10)/10:null;
  const draftN=t=>Object.values(store.get(`ms_draft_${session.login}_${t.id}`)||{}).filter(v=>String(v).trim()).length;
  const card=t=>{const a=by[t.id]||[],last=a[0],best=a.length?Math.max(...a.map(pct)):null,d=draftN(t),c=catOf(t);
    const [name,...rest]=t.title.split(' — ');
    return `<article class="test ${a.length?'done':''}" data-s="${a.length?'done':'new'}"><header><b>${esc(name)}</b>${a.length?`<span class="badge ${tone(best,c)}">${lvl(c,best)}</span>`:d?'<span class="badge draft">черновик</span>':''}</header>
    <div class="muted">${cat==='all'&&!t.mix?esc(catName(c))+' · ':''}${esc(rest.join(' — '))}${t.published||t.mix?'':' · скрыт от учеников'}</div>
    <div class="meta">${a.length?`Лучший результат <b>${best}%</b> · попыток: ${a.length}`:d?`Заполнено ответов: ${d}`:`${t.questions} заданий`}</div>
    <div class="bar"><i class="${a.length?tone(best,c):''}" style="width:${a.length?best:0}%"></i></div>
    <div class="row"><button type="button" data-t="${t.id}" class="${a.length?'ghost':''}">${d?'Продолжить':a.length?'Пересдать':'Решать'}</button>${last?`<button type="button" class="link" data-a="${last.id}">Разбор ошибок</button>`:''}</div></article>`};
  const groups=list=>{const gs=new Map();
    list.slice().sort((a,b)=>(b.mix-a.mix)||(CATS.findIndex(c=>c[0]===catOf(a))-CATS.findIndex(c=>c[0]===catOf(b)))||((a.torder??500)-(b.torder??500))||(a.id-b.id)).forEach(t=>{
      const nm=t.mix?'Ваши варианты (микс)':(t.topic||'Другое'),key=(cat==='all'&&!t.mix?catName(catOf(t))+' · ':'')+nm;
      if(!gs.has(key))gs.set(key,{name:key,items:[]});gs.get(key).items.push(t)});
    return [...gs.values()]};
  const shown=h.tests.filter(vis);
  const CHK=new Set(['Повторение курса 5–6 классов','Повторение и смешанные тесты','Итоговые варианты','Повышенный уровень (С)']);
  const pathMode=/^[5-9]$/.test(cat);let tlist=[],nextIdx=-1;
  if(pathMode){const mp=new Map();open.filter(t=>!CHK.has(t.topic)).forEach(t=>{const k=t.topic||'Другое';if(!mp.has(k))mp.set(k,[]);mp.get(k).push(t)});
    tlist=[...mp].map(([name,ts])=>{ts.sort(ordT);return{name,ts,o:Math.min(...ts.map(t=>t.torder??500)),st:topicStat(ts,by)}}).sort((a,b)=>a.o-b.o);nextIdx=tlist.findIndex(x=>x.st.status!=='done')}
  const doneN=tlist.filter(x=>x.st.status==='done').length;
  const hasT=(c,n)=>h.tests.some(t=>t.category===c&&t.topic===n&&t.published&&!t.mix&&!t.rev);
  const certHtml=cat==='cert'?`<section class="path"><h2>📚 Курс подготовки к сертификату <small>${CERT.length} тем</small></h2><p class="muted">Темы идут в порядке учебника IDC «Математика, I часть». Откройте тему: краткая теория с примерами, затем тренировка по тестам.</p><div class="topics">${CERT.map((c,i)=>`<a class="tcard" href="#cert/${i}"><span class="no">${i+1}</span><div class="grow"><b>${esc(c.t)}</b><div class="muted">${h.tests.filter(t=>t.category==='cert'&&t.topic===c.t&&t.published).length?'есть тесты':'теория'}</div></div></a>`).join('')}</div></section><h2 class="sec">Варианты экзамена</h2>`:'';
  const pathHtml=pathMode&&tlist.length?`<section class="path"><h2>🧭 Путь обучения · ${esc(catName(cat))} <small>освоено тем: ${doneN} из ${tlist.length}</small></h2><p class="muted">Идите по темам сверху вниз: прочитайте теорию → решите тесты по порядку → после ошибок пройдите «Работу над ошибками». Тема считается освоенной, когда в двух тестах набрано 80% и больше.</p><div class="topics">${tlist.map((x,i)=>`<a class="tcard ${x.st.status}" href="#topic/${cat}/${encodeURIComponent(x.name)}"><span class="no">${x.st.status==='done'?'✓':ico(x.name)}</span><div class="grow"><b>${esc(x.name)}</b><div class="muted">тестов: ${x.ts.length} · решено: ${x.st.tried}${LESSONS[x.name]?' · есть теория':''}</div><div class="bar"><i class="${ST[x.st.status][1]}" style="width:${x.st.prog}%"></i></div></div>${i===nextIdx?'<em class="here">▶ начни здесь</em>':`<span class="badge ${ST[x.st.status][1]}">${ST[x.st.status][0]}</span>`}</a>`).join('')}</div></section>`:'';
  const levelStat=avg===null?'—':cat==='all'?'—':lvl(cat,avg);
  const TT=Object.fromEntries(h.tests.map(t=>[t.id,t]));
  const asg=(h.assigned||[]).map(x=>({...x,t:TT[x.test_id],done:(by[x.test_id]||[]).some(a=>new Date(a.at)>=new Date(x.at))})).filter(x=>x.t);
  const dueTxt=d=>{if(!d)return'';const dd=new Date(d+'T23:59:59'),left=Math.ceil((dd-Date.now())/864e5);return left<0?'<b class="late">срок прошёл</b>':'до '+new Date(d).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})+(left<=1?' · <b class="late">скоро!</b>':'')};
  const asgHtml=asg.length?`<section class="card assign"><h2>📌 Задание от учителя</h2>${asg.map(x=>`<div class="arow ${x.done?'ok':''}"><div class="grow"><b>${esc(x.t.title.split(' — ')[0])}</b><div class="muted">${esc(x.t.title.split(' — ').slice(1).join(' — '))}${x.done||!x.due?'':' · '+dueTxt(x.due)}</div></div>${x.done?'<span class="badge good">выполнено</span>':`<button type="button" data-t="${x.test_id}">Решать</button>`}</div>`).join('')}</section>`:'';
  let recHtml='';
  if(session.role!=='teacher'){
    const top={};open.forEach(t=>{const tp=t.topic||'Другое',a=by[t.id];(top[tp]??={s:0,n:0});if(a){top[tp].s+=Math.max(...a.map(pct));top[tp].n++}});
    const avgT=tp=>top[tp].n?top[tp].s/top[tp].n:null;
    const weak=solved.map(t=>({t,b:Math.max(...by[t.id].map(pct))})).filter(x=>x.b<70).sort((a,b)=>a.b-b.b).slice(0,2);
    const fresh=open.filter(t=>!by[t.id]&&!asg.some(x=>x.test_id===t.id)).map(t=>({t,w:avgT(t.topic||'Другое')})).sort((a,b)=>(a.w??60)-(b.w??60)||(a.t.torder??500)-(b.t.torder??500)||a.t.id-b.t.id);
    const cur=pathMode&&nextIdx>=0?tlist[nextIdx]:null,pn=cur&&cur.ts.find(t=>!by[t.id]),nxt=pn?{t:pn,w:cur.st.tried?65:null,path:cur.name}:fresh[0],items=[...weak.map(x=>({t:x.t,why:`пересдать — лучший результат ${x.b}%`})),...(nxt?[{t:nxt.t,why:nxt.path?`следующий шаг в теме «${nxt.path}»`:nxt.w!=null&&nxt.w<70?`слабая тема: «${nxt.t.topic||'Другое'}»`:`новый тест: «${nxt.t.topic||'Другое'}»`}]:[])];
    if(items.length)recHtml=`<section class="card assign rec"><h2>🎯 Что решать дальше</h2>${items.map(x=>`<div class="arow"><div class="grow"><b>${esc(x.t.title.split(' — ')[0])}</b><div class="muted">${esc(x.t.title.split(' — ').slice(1).join(' — '))} · ${esc(x.why)}</div></div><button type="button" class="ghost" data-t="${x.t.id}">Открыть</button></div>`).join('')}</section>`}
  const dset=new Set(h.attempts.map(a=>new Date(a.at).toDateString()));let streak=0;{const d=new Date();if(!dset.has(d.toDateString()))d.setDate(d.getDate()-1);while(dset.has(d.toDateString())){streak++;d.setDate(d.getDate()-1)}}
  const cheer=!solved.length?'Начни с любого теста — первый шаг самый важный 🚀':avg>=80?'Блестящий результат, так держать! 🏆':avg>=60?'Хороший ход, ещё немного — и будет отлично! 💪':'Каждый тест делает тебя сильнее. Разбирай ошибки! 🌱';
  const mdate=x=>new Date(x).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const msgHtml=msgs.length?`<section class="card msgs"><h2>💬 Сообщения от учителя${msgs.some(m=>!m.read)?` <span class="badge new">новое: ${msgs.filter(m=>!m.read).length}</span>`:''}</h2>${msgs.slice(0,5).map(m=>`<div class="msg ${m.read?'':'unread'}">${m.pinned?'📌 ':''}${m.private?'<span class="muted">лично тебе · </span>':''}<span class="muted">${mdate(m.at)}</span><p>${esc(m.body).replace(/\n/g,'<br>')}</p></div>`).join('')}${msgs.length>5?`<details><summary class="muted">Ещё сообщения (${msgs.length-5})</summary>${msgs.slice(5).map(m=>`<div class="msg"><span class="muted">${mdate(m.at)}</span><p>${esc(m.body).replace(/\n/g,'<br>')}</p></div>`).join('')}</details>`:''}</section>`:'';
  let progHtml='';{const TT=Object.fromEntries(h.tests.map(t=>[t.id,t.title])),asc=h.attempts.slice().sort((a,b)=>new Date(a.at)-new Date(b.at)).slice(-20);
    if(session.role!=='teacher'&&asc.length>=2){const v=asc.map(pct),k=Math.min(5,Math.floor(v.length/2)),m=x=>x.reduce((a,b)=>a+b,0)/x.length,d=Math.round(m(v.slice(-k))-m(v.slice(-2*k,-k)));
      const tr=v.length>=4?(d>3?`📈 Растёшь: последние попытки на ${d}% лучше предыдущих`:d<-3?`📉 Последние попытки на ${-d}% слабее — разбери ошибки`:'➡️ Результат стабильный'):'Реши ещё несколько тестов — и тренд станет виден';
      progHtml=`<section class="card prog"><h2>📈 Мой прогресс</h2><p class="muted">${tr}. Точки — твои последние ${asc.length} попыток (наведи — увидишь тест).</p>${chartSvg(asc.map(a=>({x:dm(a.at),y:pct(a),tip:(TT[a.test_id]||'Тест')+' — '+pct(a)+'%'})))}</section>`}}
  app.innerHTML=`<section class="summary"><div><h1>Привет, ${esc(session.name.split(' ')[0]||session.name)}! 👋</h1><p class="cheer">${cheer}</p><div class="chips2"><span class="pill">🔥 Серия: <b>${streak}</b> ${streak===1?'день':streak>=2&&streak<=4?'дня':'дней'}</span><span class="pill">⭐ Решено тестов: <b>${solved.length}</b></span></div>
  <div class="stats"><div><b>${solved.length}<small> / ${open.length}</small></b><span>тестов решено</span></div><div><b>${avg===null?'—':avg+'%'}</b><span>средний лучший результат</span></div><div><b>${levelStat}</b><span>${cat==='cert'?'примерный уровень':'итог'}</span></div></div></div>
  <div class="actions"><button type="button" id="rnd">🎲 Случайный тест<small>готовый вариант, сначала из нерешённых</small></button>${cat==='cert'?'<button type="button" id="mix">🧩 Новый вариант<small>45 заданий из разных тестов</small></button>':''}</div><p class="err" id="e"></p></section>
  ${msgHtml}${progHtml}${asgHtml}${recHtml}<p class="muted" style="margin:14px 0 4px">Выберите свой раздел:</p><div class="seg" id="cats">${chips.map(([k,n])=>`<button type="button" data-c="${k}" class="${k===cat?'on':''}">${n}</button>`).join('')}</div>
  <div class="seg" id="seg" ${pathMode?'hidden':''}>${[['all','Все'],['new','Не решённые'],['done','Решённые']].map(([k,n])=>`<button type="button" data-f="${k}">${n}</button>`).join('')}</div>
  ${certHtml}${pathHtml}${pathMode?'<h2 class="sec">Проверь себя и повтори</h2>':''}${groups(pathMode?shown.filter(t=>CHK.has(t.topic)||t.rev||t.mix):cat==='cert'?shown.filter(t=>!CERT.some(c=>c.t===t.topic)):shown).map(g=>`<section class="grp"><h2 class="topic">${esc(g.name)} <small>${g.items.length}</small></h2><div class="tests">${g.items.map(card).join('')}</div></section>`).join('')}<p class="muted center" id="none" hidden>${cat==='all'?(h.tests.length?'Здесь пока пусто.':'Тестов пока нет.'):cnt(cat)?'Здесь пока пусто.':'Тесты для этого раздела скоро появятся.'}</p>`;
  const apply=()=>{let n=0;app.querySelectorAll('.test').forEach(c=>{c.hidden=show!=='all'&&c.dataset.s!==show;if(!c.hidden)n++});
    app.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===show));app.querySelectorAll('.grp').forEach(g=>g.hidden=!g.querySelector('.test:not([hidden])'));document.getElementById('none').hidden=n>0};
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{show=b.dataset.f;apply()});apply();
  app.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{cat=b.dataset.c;store.set('ms_cat_'+session.login,cat);draw(h)});
  app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>location.hash='test/'+b.dataset.t);
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>location.hash='result/'+b.dataset.a);
  const mx=document.getElementById('mix');
  if(mx)mx.onclick=async ()=>{
    const started=h.tests.find(t=>t.mix&&!by[t.id]&&draftN(t));
    if(started&&!await ask('<h3>Есть незаконченный вариант</h3><p>Если собрать новый, ответы в незаконченном пропадут.</p>','Собрать новый','Назад'))return;
    mx.disabled=true;
    try{const r=await auth('ms_mix');if(started)store.del(`ms_draft_${session.login}_${started.id}`);location.hash='test/'+r.id}
    catch(e){mx.disabled=false;document.getElementById('e').textContent=e.message}};
  document.getElementById('rnd').onclick=()=>{const fresh=open.filter(t=>!by[t.id]),pool=fresh.length?fresh:open;if(pool.length)location.hash='test/'+pool[Math.floor(Math.random()*pool.length)].id;else document.getElementById('e').textContent='В этом разделе пока нет тестов'};
  fold(app);
}

// ---------- solving
const img=q=>q.svg&&q.svg.startsWith('<svg')&&q.svg.length<20000?`<img class="fig" alt="Чертёж" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(q.svg)}">`:(q.img&&q.img.startsWith('data:image/png;base64,')?`<img class="fig" alt="Чертёж" src="${esc(q.img)}">`:'');
const L='ABCDEF';
function preview(raw){if(!raw.trim())return{html:'',ok:false,empty:true};try{const p=MSMath.parse(raw);return{html:tex(p.tex),ok:true,p}}catch(e){return{html:'<span class="err">Запись пока не читается — проверьте скобки и знаки</span>',ok:false}}}
async function solve(id){
  const t=await auth('ms_test',{p_test:+id}), key=`ms_draft_${session.login}_${id}`, ans=store.get(key)||{};
  const akey=`ms_act_${session.login}_${id}`;let act=+(store.get(akey)||0),lastInt=Date.now();
  const trkey=`ms_tr_${session.login}_${id}`,tr=store.get(trkey)||{v:[],a:{}};if(!Array.isArray(tr.v))tr.v=[];if(!tr.a||typeof tr.a!=='object')tr.a={};tr.v.push(Date.now());if(tr.v.length>30)tr.v=tr.v.slice(-30);store.set(trkey,tr);
  const rec=u=>{const e=tr.a[u];tr.a[u]=e?[e[0],e[1],Date.now(),act]:[Date.now(),act,Date.now(),act];store.set(trkey,tr)};
  const bump=()=>{lastInt=Date.now()};['keydown','pointerdown','scroll','touchstart','input'].forEach(ev=>window.addEventListener(ev,bump,{passive:true,capture:true}));
  const tick=setInterval(()=>{if(!document.getElementById('send')){clearInterval(tick);offAway();return}if(!document.hidden&&Date.now()-lastInt<60000){act++;if(act%5===0)store.set(akey,act)}},1000);
  // Защита: учёт выходов из вкладки, запрет копирования, водяной знак
  const wkey=`ms_away_${session.login}_${id}`,aw=store.get(wkey)||{n:0,s:0};let awayAt=null;
  const goAway=()=>{if(awayAt===null)awayAt=Date.now()};
  const goBack=()=>{if(awayAt!==null){const d=Math.round((Date.now()-awayAt)/1000);awayAt=null;if(d>=2){aw.n++;aw.s+=d;store.set(wkey,aw)}}};
  const onVis=()=>document.hidden?goAway():goBack();
  document.addEventListener('visibilitychange',onVis);window.addEventListener('blur',goAway);window.addEventListener('focus',goBack);
  const offAway=()=>{document.removeEventListener('visibilitychange',onVis);window.removeEventListener('blur',goAway);window.removeEventListener('focus',goBack)};
  secure(true);
  let lastGroup=null;
  app.innerHTML=`<div class="solvebar"><div class="line"><div class="grow"><b>${esc(t.title)}</b><div class="muted" id="count"></div></div>
  <button type="button" class="ghost" id="toggle" aria-expanded="false">Задания ▾</button><button type="button" id="send2">Сдать</button></div>
  <div class="bar"><i id="prog"></i></div><div class="nav" id="nav" hidden>${t.questions.map(q=>`<a data-go="${q.num}">${q.num}</a>`).join('')}</div></div>
  <p class="muted">Ответы сохраняются на этом устройстве, пока вы не сдадите тест. Десятичные дроби пишите через запятую.</p>`+
  t.questions.map(q=>{let head='';
    if(q.kind==='match'&&q.group!==lastGroup){lastGroup=q.group;head=`<div class="card"><b>Соотнесите задания с ответами A–F</b><p>${esc(q.group)}</p>${img(q)}<div class="row">${q.options.map((o,i)=>`<span>${L[i]}) ${esc(o)}</span>`).join('')}</div></div>`}
    let body='';
    if(q.kind==='choice')body=q.options.map((o,i)=>`<label class="opt"><input type="radio" name="q${q.num}" value="${L[i]}" ${ans[q.num]===L[i]?'checked':''}><b>${L[i]})</b><span>${esc(o)}</span></label>`).join('');
    else if(q.kind==='match')body=`<div class="row">${q.options.map((o,i)=>`<label class="opt"><input type="radio" name="q${q.num}" value="${L[i]}" ${ans[q.num]===L[i]?'checked':''}><b>${L[i]}</b> <span>${esc(o)}</span></label>`).join('')}</div>`;
    else body=q.parts.map(p=>`${q.parts.length>1?`<p><b>${p.id==='a'?'а':'б'})</b> ${esc(p.text)}</p>`:'<p class="muted hint">Введите ответ числом. Дробь — через /, например 3/4.</p>'}<input class="ans" inputmode="none" autocomplete="off" spellcheck="false" data-u="${q.num}${p.id}" value="${esc(ans[q.num+p.id]||'')}" placeholder="Нажмите и наберите ответ"><div class="preview"></div>`).join('');
    return head+`<div class="card" id="q${q.num}"><span class="num">${q.num}</span>${q.kind==='match'?esc(q.text):esc(q.text)}${q.kind==='match'?'':img(q)}${body}</div>`}).join('')+
  `<div class="card finish"><p class="err" id="e"></p><button type="button" id="send" class="wide-btn">Сдать тест</button></div>`;
  math(app);
  const filled=n=>{const q=t.questions[n-1];return q.kind==='open'?q.parts.every(p=>(ans[n+p.id]||'').trim()):!!ans[n]};
  const mark=()=>{let n=0;app.querySelectorAll('[data-go]').forEach(a=>{const f=filled(+a.dataset.go);a.classList.toggle('f',f);if(f)n++});
    document.getElementById('count').textContent=`Отвечено: ${n} из ${t.questions.length}`;document.getElementById('prog').style.width=n/t.questions.length*100+'%'};
  const nav=document.getElementById('nav'),tg=document.getElementById('toggle'),openNav=v=>{nav.hidden=!v;tg.setAttribute('aria-expanded',v);tg.textContent=v?'Задания ▴':'Задания ▾'};
  tg.onclick=()=>openNav(nav.hidden);
  app.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>{openNav(false);document.getElementById('q'+a.dataset.go).scrollIntoView({behavior:'smooth'})});
  app.querySelectorAll('input[type=radio]').forEach(r=>r.onchange=()=>{ans[r.name.slice(1)]=r.value;store.set(key,ans);rec(r.name.slice(1));mark()});
  app.querySelectorAll('input.ans').forEach(i=>{const out=i.nextElementSibling,upd=()=>{ans[i.dataset.u]=i.value;store.set(key,ans);if(i.value.trim())rec(i.dataset.u);out.innerHTML=preview(i.value).html;mark()};
    i.oninput=upd;i.onpaste=e=>e.preventDefault();i.ondrop=e=>e.preventDefault();i.onfocus=()=>showPad(i);if(i.value)out.innerHTML=preview(i.value).html});
  mark();
  const submit=async ()=>{
    const send={},unreadable=[];let empty=0;
    for(const q of t.questions){if(q.kind!=='open'){if(ans[q.num])send[q.num]=ans[q.num];else empty++;continue}
      for(const p of q.parts){const u=q.num+p.id,raw=(ans[u]||'').trim();if(!raw){empty++;continue}const r=preview(raw);
        if(r.ok)send[u]={raw:raw.slice(0,200),s:r.p.s,v:r.p.v};else{unreadable.push(q.num+(p.id==='a'?'а':'б'));send[u]={raw:raw.slice(0,200)}}}}
    const left=t.questions.filter(q=>!filled(q.num)).map(q=>q.num);
    const ok=await ask(`<h3>Сдать тест?</h3>${left.length?`<p>Без полного ответа остались задания (нажмите на номер, чтобы вернуться):</p><div class="nav">${left.map(n=>`<a data-jump="${n}">${n}</a>`).join('')}</div>`:'<p>Вы ответили на все задания.</p>'}${unreadable.length?`<p class="err">Не читаются ответы: ${unreadable.join(', ')} — они будут засчитаны как неверные.</p>`:''}`,'Сдать');
    if(!ok)return;
    const btns=['send','send2'].map(i=>document.getElementById(i));btns.forEach(x=>x.disabled=true);
    try{goBack();const r=await auth('ms_submit',{p_test:+id,p_answers:send,p_active:act,p_away:aw.n,p_awaysecs:aw.s,p_trace:tr});store.del(key);store.del(akey);store.del(wkey);store.del(trkey);offAway();clearInterval(tick);location.hash='result/'+r.id}
    catch(e){btns.forEach(x=>x.disabled=false);document.getElementById('e').textContent=e.message;document.getElementById('e').scrollIntoView({behavior:'smooth',block:'center'})}};
  document.getElementById('send').onclick=submit;document.getElementById('send2').onclick=submit;
}

// ---------- on-screen keyboard
const KEYS=['7','8','9','/','√(','^','(',')','4','5','6','*','π','^2','[',']','1','2','3','-','∞',';','{','}','0',',','°','+','ln(','log(','tg(','arctg(','←','→','⌫','C','Готово'];
let target=null;
function showPad(i){
  target=i;pad.hidden=false;document.body.classList.add('kb');
  if(!pad.firstChild){pad.innerHTML=`<div class="keys">${KEYS.map(k=>`<button type="button" data-k="${k}"${k==='Готово'?' style="grid-column:span 4"':''}>${k==='*'?'×':k==='/'?'дробь /':k==='^'?'xⁿ':k==='^2'?'x²':k.length>1?k.replace(/\($/,''):k}</button>`).join('')}</div>`;
    pad.onpointerdown=e=>{const b=e.target.closest('button');e.preventDefault();if(!b||!target)return;const k=b.dataset.k,i=target;let a=i.selectionStart,z=i.selectionEnd;
      if(k==='Готово'){pad.hidden=true;document.body.classList.remove('kb');i.blur();return}
      if(k==='←'||k==='→'){const p=Math.max(0,a+(k==='←'?-1:1));i.setSelectionRange(p,p);return}
      if(k==='C')i.value='';else if(k==='⌫'){if(a===z)a=Math.max(0,a-1);i.setRangeText('',a,z,'end')}else i.setRangeText(k,a,z,'end');
      i.dispatchEvent(new Event('input'))}}
}

// ---------- result of one attempt
async function result(id){secure(true);
  const r=await auth('ms_attempt',{p_id:+id}),p=pct(r),d=Object.fromEntries(r.detail.map(x=>[x.u,x]));
  let bestNote='';
  if(session.role!=='teacher'){try{const h=await auth('ms_home'),prev=h.attempts.filter(a=>a.test_id===r.test_id&&a.id!==r.id).map(pct);
    if(prev.length){const b=Math.max(...prev);bestNote=p>b?`<p class="ok-note"><b>Новый лучший результат!</b> Раньше было ${b}%.</p>`:`<p class="muted">Лучший результат сохранён: <b>${Math.max(b,p)}%</b>. Эта попытка: ${p}%.</p>`}
    else bestNote='<p class="muted">Это твой первый результат по этому тесту — он сохранён как лучший. Пересдавай, чтобы улучшить.</p>'}catch(e){}}
  const good=n=>r.detail.filter(x=>x.n===n).every(x=>x.ok);
  const right=r.questions.filter(q=>good(q.num)).length,wrong=r.questions.length-right;
  const ch=p>=85?["🎉","Отлично!"]:p>=70?["👏","Хорошая работа!"]:p>=50?["🙂","Неплохо — есть куда расти"]:["💪","Не сдавайся — разбери ошибки и пересдай"];
  app.innerHTML=`<div class="card result ${p>=70?"party":""}">${p>=70?"<div class=\"confetti\">"+Array.from({length:18},(_,i)=>`<i style="--i:${i}"></i>`).join("")+"</div>":""}<div class="cheerbar"><span>${ch[0]}</span> ${ch[1]}</div><h2>${esc(r.title)}</h2>${session.role==='teacher'?`<p class="muted">${esc(r.student.name)} · ${esc(r.student.class)}</p>`:''}
  <div class="score"><div class="ring ${tone(p,r.category)}" style="--p:${p}"><div><b>${p}%</b><span>${r.score} из ${r.max}</span></div></div>
  <div class="grow"><div class="muted">${isCert(r.category)?'Примерный уровень':'Итог'}</div><div class="big">${isCert(r.category)?certLevel(p):'Оценка '+gradeOf(p)}</div><div class="muted">Заданий без ошибок: <b>${right}</b> · с ошибками или без ответа: <b>${wrong}</b></div></div></div>
  <div class="scale">${(isCert(r.category)?[['ниже C',0,46],['C',46,50],['C+',50,55],['B',55,60],['B+',60,65],['A',65,70],['A+',70,100]]:[['2',0,50],['3',50,70],['4',70,85],['5',85,100]]).map(([n,f,t])=>`<span class="${(isCert(r.category)?certLevel(p):gradeOf(p))===n?'on':''}" style="flex:${n==='ниже C'?3:n==='A+'?2:1}">${n}<small>${f?'от '+f+'%':''}</small></span>`).join('')}</div>
  ${bestNote}<p class="muted">${isCert(r.category)?'Уровень приблизительный: на экзамене балл считается по модели Раша. ':'Оценка по проценту верных ответов: от 85% — «5», от 70% — «4», от 50% — «3». '}Попытка №${r.no}, ${date(r.at)}.${session.role==='teacher'?` Время: <b class="${isFast(r)?'fast':''}">${fmtT(tOf(r))}</b>${r.secs!=null&&r.active!=null?` (с момента открытия ${fmtT(r.secs)})`:''}${isFast(r)?' ⚡ слишком быстро':''}`:''}</p>
  <div class="nav">${r.questions.map(q=>`<a data-go="${q.num}" class="${good(q.num)?'ok':'no'}">${q.num}</a>`).join('')}</div>
  <div class="row" style="margin-top:14px">${session.role!=='teacher'&&wrong>0?`<button type="button" id="rev">🔁 Работа над ошибками<small>мини-тест из твоих ошибок</small></button>`:''}<button type="button" class="${session.role!=='teacher'&&wrong>0?'ghost':''}" id="again">Пересдать</button><button type="button" class="ghost" id="back">К тестам</button></div></div>
  <div class="seg" id="seg"><button type="button" class="on" data-v="all">Все задания</button><button type="button" data-v="bad">Только ошибки (${wrong})</button></div>`+
  r.questions.map(q=>{const key=r.answers[q.num];let body='';
    if(q.kind==='open')body=q.parts.map(part=>{const x=d[q.num+part.id]||{},k=key[part.id];return `${q.parts.length>1?`<p><b>${part.id==='a'?'а':'б'})</b> ${esc(part.text)}</p>`:''}
      <div class="opt ${x.ok?'right':'wrong'}">Ваш ответ: <span class="ans">${esc(x.given||'—')}</span> ${x.ok?'✓':'✗'}</div>${x.ok?'':`<div class="opt right">Правильно: $${esc(k.show)}$</div>`}`}).join('');
    else{const x=d[q.num]||{};body=(q.kind==='match'?`<p class="muted">${esc(q.group)}</p>`:'')+q.options.map((o,i)=>`<div class="opt ${L[i]===key.key?'right':L[i]===x.given?'wrong':''}"><b>${L[i]})</b><span>${esc(o)}</span>${L[i]===x.given?'<span class="muted">— выбрано</span>':''}</div>`).join('')+(x.given?'':'<p class="err">Нет ответа</p>')}
    return `<div class="card q ${good(q.num)?'is-ok':'is-bad'}" id="q${q.num}"><span class="num">${q.num}</span><span class="mark">${good(q.num)?'✓':'✗'}</span> ${q.src?`<span class="muted">(из теста №${q.src})</span> `:''}${esc(q.text)}${img(q)}${body}${key&&key.expl?`<div class="expl"><b>Разбор.</b> ${esc(key.expl)}</div>`:''}</div>`}).join('');
  math(app);
  const only=v=>{app.querySelectorAll('.q.is-ok').forEach(c=>c.hidden=v==='bad');app.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v))};
  app.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>only(b.dataset.v));
  app.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>{const c=document.getElementById('q'+a.dataset.go);if(c.hidden)only('all');c.scrollIntoView({behavior:'smooth'})});
  const rv=document.getElementById('rev');
  if(rv)rv.onclick=async()=>{rv.disabled=true;try{const x=await auth('ms_review',{p_attempt:+id});location.hash='test/'+x.id}catch(e){rv.disabled=false;alert(e.message)}};
  document.getElementById('again').onclick=()=>location.hash='test/'+r.test_id;
  document.getElementById('back').onclick=()=>location.hash='home';
}

// ---------- teacher

async function studentPage(id){
  const d=await auth('ms_dashboard'),st=d.students.find(x=>String(x.id)===String(id));
  if(!st){app.innerHTML='<div class="card err">Ученик не найден</div>';return}
  const T=Object.fromEntries(d.tests.map(t=>[t.id,t])),a=d.attempts.filter(x=>x.user===st.id),asc=a.slice().reverse();
  const nq=x=>x.detail?x.detail.length:1,timed=a.filter(x=>tOf(x)!=null),sec=timed.reduce((m,x)=>m+tOf(x),0),qn=timed.reduce((m,x)=>m+nq(x),0);
  const avg=a.length?Math.round(a.reduce((m,x)=>m+pct(x),0)/a.length*10)/10:null,fastN=a.filter(isFast).length;
  const best={};a.forEach(x=>{best[x.test]=Math.max(best[x.test]??0,pct(x))});
  const tp={};Object.entries(best).forEach(([t,b])=>{const k=(T[t]&&T[t].topic)||(T[t]&&T[t].mix?'Варианты и ошибки':'Другое'),o=tp[k]??={s:0,n:0};o.s+=b;o.n++});
  const topics=Object.entries(tp).map(([k,o])=>({k,n:o.n,p:Math.round(o.s/o.n*10)/10})).sort((x,y)=>x.p-y.p);
  const W=520,H=140,pts=asc.map((x,i)=>[asc.length>1?20+i*(W-40)/(asc.length-1):W/2,H-20-pct(x)*(H-40)/100]);
  const chart=asc.length?`<svg viewBox="0 0 ${W} ${H}" class="spark"><line x1="20" x2="${W-20}" y1="${H-20-70*(H-40)/100}" y2="${H-20-70*(H-40)/100}" stroke="#cbd5cf" stroke-dasharray="4"/><polyline fill="none" stroke="#167a6c" stroke-width="2.5" points="${pts.map(q=>q.join(',')).join(' ')}"/>${pts.map((q,i)=>`<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="${isFast(asc[i])?'#b45309':'#167a6c'}"/>`).join('')}</svg>`:'';
  const lastBy={},bestBy={},cntBy={},rep={};a.forEach(x=>{if(!lastBy[x.test])lastBy[x.test]=x;bestBy[x.test]=Math.max(bestBy[x.test]??0,pct(x));cntBy[x.test]=(cntBy[x.test]||0)+1;(x.detail||[]).forEach(q=>{if(!q.ok){const k=x.test+'|'+q.u,o=rep[k]??={test:x.test,u:q.u,n:0,at:x};o.n++}})});
  const tnm=t=>{const p=(T[t]&&T[t].title||String(t)).split(' — ');return{a:p[0],b:p.slice(1).join(' — ')}};
  const dtop={};Object.values(lastBy).forEach(x=>{const k=(T[x.test]&&T[x.test].topic)||'Другое',o=dtop[k]??={s:0,m:0,w:[]};o.s+=x.score;o.m+=x.max;o.w.push(x)});
  const dlist=Object.entries(dtop).map(([k,o])=>({k,p:Math.round(o.s/o.m*1000)/10,bad:o.m-o.s,m:o.m,w:o.w.slice().sort((x,y)=>pct(x)-pct(y))})).sort((x,y)=>x.p-y.p);
  const weakT=dlist.filter(x=>x.p<70).slice(0,3),again=Object.values(rep).filter(o=>o.n>=2).sort((x,y)=>y.n-x.n).slice(0,12);
  const trs=a.map(x=>({x,ti:traceInfo(x)})).filter(o=>o.ti).slice(0,10);
  const trHtml=a.length?`<div class="card table"><h3>⏱ Как ученик реально решал (последние попытки)</h3>${trs.length?`<table><tr><th>Когда</th><th>Тест</th><th>В тесте по-настоящему</th><th>От 1-го захода до сдачи</th><th>Заходов</th><th>Вне вкладки</th><th>Что заметно</th></tr>${trs.map(({x,ti})=>`<tr><td>${date(x.at)}</td><td><a href="#result/${x.id}">${esc(tnm(x.test).a)}</a></td><td><b>${ti.act!=null?mn(ti.act):'—'}</b></td><td>${mn(ti.total)}</td><td>${ti.visits}</td><td>${x.away?x.away+' раз, '+mn(x.awaysecs||0):'—'}</td><td>${ti.fl.length?`<span class="fast">${ti.fl.join('; ')}</span>`:'<span class="muted">ничего подозрительного</span>'}</td></tr>`).join('')}</table><p class="muted">«В тесте по-настоящему» — только время, когда вкладка открыта и ученик что-то нажимает или вводит. Перерывы и время вне сайта сюда не входят.</p>`:'<p class="muted">Подробный учёт хода решения включён недавно — данные появятся после новых попыток.</p>'}</div>`:'';
  const diag=a.length?`<div class="card diag"><h3>🎯 Где хромает ${esc(st.name.split(' ')[0])} — бить сюда</h3>${weakT.length?`<ol class="hit">${weakT.map(x=>`<li><b>${esc(x.k)}</b> — ${x.p}% верно (ошибок: ${x.bad} из ${x.m}). Начать с: ${x.w.filter(w=>pct(w)<70).slice(0,2).map(w=>`<a href="#result/${w.id}">${esc(tnm(w.test).a)}${tnm(w.test).b?' · '+esc(tnm(w.test).b):''} (${pct(w)}%)</a>`).join(', ')}</li>`).join('')}</ol>`:'<p class="muted">Явно слабых тем нет: везде от 70%. Можно давать более сложные тесты.</p>'}
   ${again.length?`<h4>Ошибки, которые повторяются (ошибся в 2+ попытках)</h4><table><tr><th>Тест</th><th>Задание</th><th>Раз ошибся</th><th></th></tr>${again.map(o=>`<tr><td>${esc(tnm(o.test).a)}${tnm(o.test).b?' <span class="muted">'+esc(tnm(o.test).b)+'</span>':''}</td><td>${esc(o.u)}</td><td><b class="fast">${o.n}</b></td><td><a href="#result/${o.at.id}">смотреть</a></td></tr>`).join('')}</table>`:''}
   <h4>Все темы по последним попыткам (точность по заданиям)</h4><table><tr><th>Тема</th><th>Верно</th><th>Тесты (последняя попытка → лучшая)</th></tr>${dlist.map(x=>`<tr><td>${esc(x.k)}</td><td><b class="${x.p<50?'fast':x.p<70?'mid':''}">${x.p}%</b></td><td>${x.w.map(w=>`<a href="#result/${w.id}">${esc(tnm(w.test).a)}</a> ${pct(w)}→${bestBy[w.test]}%`).join(' · ')}</td></tr>`).join('')}</table></div>`:'';
  app.innerHTML=`<p><a href="#dash">← К панели учителя</a></p>
  <div class="card"><h2 style="margin:0">${esc(st.name)}</h2><p class="muted">${esc(st.class)} · логин ${esc(st.login)}</p>
   <div class="stats"><div><b>${a.length}</b><span>попыток</span></div><div><b>${new Set(a.map(x=>x.test)).size}</b><span>разных тестов</span></div><div><b>${avg===null?'—':avg+'%'}</b><span>средний результат</span></div><div><b>${qn?Math.round(sec/qn*10)/10+' с':'—'}</b><span>в среднем на задание</span></div><div><b class="${fastN?'fast':''}">${fastN}</b><span>слишком быстрых ⚡</span></div></div></div>
  ${diag}${trHtml}${a.length?`<div class="card"><h3>Динамика результатов</h3>${chart}<p class="muted">Каждая точка — попытка, пунктир — 70%. Оранжевые — слишком быстрые.</p></div>
  <div class="card table"><h3>По темам (лучший результат по каждому тесту)</h3><table><tr><th>Тема</th><th>Тестов</th><th>Средний %</th></tr>${topics.map(t=>`<tr><td>${esc(t.k)}</td><td>${t.n}</td><td><b class="${t.p<50?'fast':''}">${t.p}</b>${t.p<50?' — слабая тема':''}</td></tr>`).join('')}</table></div>
  <div class="card table"><h3>Все попытки</h3><table><tr><th>Когда</th><th>Тест</th><th>№</th><th>Балл</th><th>%</th><th>Время</th><th></th></tr>${a.map(x=>`<tr><td>${date(x.at)}</td><td>${esc(T[x.test]?T[x.test].title:x.test)}</td><td>${x.no}</td><td>${x.score}/${x.max}</td><td>${pct(x)}</td><td><span class="${isFast(x)?'fast':''}">${fmtT(tOf(x))}${isFast(x)?' ⚡':''}</span></td><td><a href="#result/${x.id}">открыть</a></td></tr>`).join('')}</table></div>`:'<div class="card"><p class="muted">Этот ученик пока ничего не решал.</p></div>'}`;
  fold(app);
}
function csv(name,rows){
  const cell=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s;return /[";\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=name;a.click();
}
let filter='';
let dtab='';
async function dash(){
  const d=await auth('ms_dashboard'),U=Object.fromEntries(d.students.map(s=>[s.id,s])),T=Object.fromEntries(d.tests.map(t=>[t.id,t.title])),K=Object.fromEntries(d.tests.map(t=>[t.id,t.category])),S=Object.fromEntries(d.tests.map(t=>[t.id,t.src]));
  const classes=[...new Set(d.students.map(s=>s.class))].sort(),students=d.students.filter(s=>!filter||s.class===filter);
  const attempts=d.attempts.filter(a=>!filter||U[a.user].class===filter);
  const fmt=fmtT;
  const tm=a=>{const t=tOf(a);if(t==null)return'<span class="muted">—</span>';const fast=isFast(a);const aw=a.away>0?` <span class="${a.away>=3?'fast':'muted'}" title="Выходов из вкладки: ${a.away}, всего ${fmt(a.awaysecs||0)}">↗${a.away}</span>`:'';return`<span class="${fast?'fast':''}" title="Активная работа. С момента открытия: ${fmt(a.secs)}">${fmt(t)}${fast?' ⚡':''}</span>${aw}`};
  const stat=s=>{const a=attempts.filter(x=>x.user===s.id);const avg=a.length?Math.round(a.reduce((m,x)=>m+pct(x),0)/a.length*10)/10:'';
    return{n:a.length,tests:new Set(a.map(x=>x.test)).size,avg,best:a.length?Math.max(...a.map(pct)):'',last:a.length?date(a[0].at):''}};
  const DAY=864e5,now=Date.now(),lastAt={};attempts.forEach(a=>{const t=new Date(a.at).getTime();if(!(lastAt[a.user]>=t))lastAt[a.user]=t});
  const ago=t=>{if(t===undefined)return'ни разу';const h=Math.floor((now-t)/36e5);return h<48?h+' ч назад':Math.floor(h/24)+' дн назад'};
  const idle=students.filter(s=>!(lastAt[s.id]>now-DAY)).sort((a,b)=>(lastAt[a.id]??-1)-(lastAt[b.id]??-1)||(a.class||'').localeCompare(b.class||'')||a.name.localeCompare(b.name));
  const hard={};attempts.forEach(a=>a.detail.forEach(x=>{const src=S[a.test]?.[parseInt(x.u)]??a.test,k=src+'|'+x.u,h=hard[k]??={test:src,u:x.u,n:0,bad:0};h.n++;if(!x.ok)h.bad++}));
  const worst=Object.values(hard).filter(h=>h.bad).sort((a,b)=>b.bad/b.n-a.bad/a.n||b.n-a.n).slice(0,20);
  const series=new Set();{const g={};d.attempts.forEach(a=>(g[a.user+'|'+a.test]??=[]).push(new Date(a.at).getTime()));
    d.attempts.forEach(a=>{const t=new Date(a.at).getTime();if(g[a.user+'|'+a.test].filter(x=>Math.abs(x-t)<=18e5).length>=3)series.add(a.id)})}
  const why=a=>{const r=[];if(isFast(a))r.push(pct(a)>=60?'очень быстро и почти без ошибок':'очень быстро — похоже, нажимал наугад');if(series.has(a.id))r.push('3+ попытки подряд за 30 минут');const ti=traceInfo(a);if(ti)r.push(...ti.fl);return r};
  const sus=attempts.filter(a=>now-new Date(a.at).getTime()<7*DAY&&why(a).length).slice(0,30);
  const done=(as,st)=>d.attempts.some(a=>a.user===st.id&&a.test===as.test&&new Date(a.at)>=new Date(as.at));
  const asgs=d.assignments||[],nonMix=d.tests.filter(t=>!t.mix);
  const wk7=attempts.filter(a=>now-new Date(a.at).getTime()<7*DAY),avg7=wk7.length?Math.round(wk7.reduce((m,x)=>m+pct(x),0)/wk7.length):null,act24=students.length-idle.length;
  const kpi=(go,ic,val,lbl,tone='')=>`<button type="button" class="kpi ${tone}" data-go-tab="${go}"><i>${ic}</i><b>${val}</b><span>${lbl}</span></button>`;
  app.innerHTML=`<div class="dhead"><div><h1>Панель учителя</h1><p>${filter?esc(filter):'Все классы'} · учеников: ${students.length} · решений всего: ${attempts.length}</p></div>
   <select id="cl" aria-label="Класс"><option value="">Все классы</option>${classes.map(c=>`<option ${c===filter?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
  <div class="kpis">${kpi('over','🔥',act24+'<small> / '+students.length+'</small>','решали за 24 часа',act24?'g':'r')}${kpi('sol','✍️',wk7.length,'решений за 7 дней')}${kpi('over','🎯',avg7===null?'—':avg7+'%','средний результат за 7 дней',avg7===null?'':avg7>=70?'g':avg7>=50?'':'r')}${kpi('att','⚡',sus.length,'подозрительных попыток',sus.length?'r':'g')}</div>
  <div class="dtabs" role="tablist">${[['over','📊 Обзор'],['att','⚠️ Внимание'],['studs','👥 Ученики'],['asg','📌 Задания'],['sol','📝 Решения'],['tests','🗂 Тесты']].map(([k,n])=>`<button type="button" role="tab" data-tab="${k}">${n}</button>`).join('')}</div>
  <div class="card sbars" data-p="over"><h3>📊 Успеваемость учеников ${filter?'· '+esc(filter):''}</h3>${(()=>{const rows=students.map(s=>{const a=attempts.filter(x=>x.user===s.id),b={};a.forEach(x=>{b[x.test]=Math.max(b[x.test]??0,pct(x))});const v=Object.values(b),avg=v.length?Math.round(v.reduce((m,x)=>m+x,0)/v.length):null,asc=a.slice().sort((p,q)=>new Date(p.at)-new Date(q.at)).map(pct),k=Math.min(3,Math.floor(asc.length/2)),tr=asc.length>=4?Math.round(asc.slice(-k).reduce((m,x)=>m+x,0)/k-asc.slice(-2*k,-k).reduce((m,x)=>m+x,0)/k):null;return{s,avg,n:v.length,at:a.length,tr}}).sort((p,q)=>(q.avg??-1)-(p.avg??-1));
    return `<div class="sb">${rows.map(r=>`<a class="sbr" href="#student/${r.s.id}"><span class="nm">${esc(r.s.name)} <small>${esc(r.s.class)}</small></span><span class="trk"><i class="${r.avg===null?'':r.avg>=70?'g':r.avg>=50?'m':'r'}" style="width:${r.avg??0}%"></i></span><span class="val">${r.avg===null?'<span class="muted">не решал</span>':`<b>${r.avg}%</b> <small>${r.n} тест., ${r.at} поп.</small>${r.tr===null?'':r.tr>3?' <span class="up">▲'+r.tr+'</span>':r.tr<-3?' <span class="dn">▼'+(-r.tr)+'</span>':''}`}</span></a>`).join('')}</div><p class="muted">Средний из лучших результатов по каждому тесту. ▲▼ — последние попытки против предыдущих. Нажмите на ученика — откроется подробный разбор, где он хромает.</p>`})()}</div>
  <div class="card" data-p="over"><h3>📈 Динамика ${filter?'класса '+esc(filter):'всех классов'} по неделям</h3>${(()=>{const W7=7*DAY,wk=[];for(let i=7;i>=0;i--){const e=now-i*W7,b=e-W7,a=attempts.filter(x=>{const t=new Date(x.at).getTime();return t>b&&t<=e});wk.push({x:dm(b+1),a})}
    const pts=wk.filter(w=>w.a.length).map(w=>({x:w.x,y:Math.round(w.a.reduce((m,x)=>m+pct(x),0)/w.a.length*10)/10,tip:'Неделя с '+w.x+': средний '+Math.round(w.a.reduce((m,x)=>m+pct(x),0)/w.a.length)+'%, попыток: '+w.a.length}));
    return pts.length?chartSvg(pts)+`<p class="muted">Средний % по неделям (последние 8). Попыток по неделям: ${wk.map(w=>w.a.length).join(' · ')}.</p>`:'<p class="muted">Пока нет решений.</p>'})()}</div>
  <div class="card idle" data-p="att"><h3>${idle.length?'⚠ ':'✅ '}Ничего не решали за последние 24 часа: ${idle.length} из ${students.length}</h3>${idle.length?`<div class="people">${idle.map(s=>`<a class="person ${lastAt[s.id]===undefined?'never':''}" href="#student/${s.id}"><i>${esc(s.name.trim()[0]||'?').toUpperCase()}</i><span><b>${esc(s.name)}</b><small>${esc(s.class)} · ${ago(lastAt[s.id])}</small></span></a>`).join('')}</div>`:'<p class="muted">Все ученики сегодня что-то решали.</p>'}</div>
  <div class="card table sus" data-p="att"><h3>${sus.length?'⚡ ':'✅ '}Подозрительные попытки за 7 дней: ${sus.length}</h3>${sus.length?`<table><tr><th>Когда</th><th>Ученик</th><th>Тест</th><th>%</th><th>Время</th><th>Почему</th><th></th></tr>${sus.map(a=>`<tr><td>${date(a.at)}</td><td><a href="#student/${a.user}">${esc(U[a.user].name)}</a> <span class="muted">${esc(U[a.user].class)}</span></td><td>${esc(T[a.test])}</td><td>${pct(a)}</td><td>${tm(a)}</td><td>${why(a).join('; ')}</td><td><a href="#result/${a.id}">открыть</a></td></tr>`).join('')}</table>`:'<p class="muted">Слишком быстрых попыток и серий подряд нет.</p>'}<p class="muted">Порог: меньше 4 секунд активной работы на задание.</p></div>
  <div class="card table" data-p="studs"><h3>Ученики</h3><table><tr><th>Имя</th><th>Класс</th><th>Логин</th><th>Разных тестов</th><th>Попыток</th><th>Средний %</th><th>Лучший %</th><th>Последний раз</th><th></th></tr>
   ${students.map(s=>{const x=stat(s);return`<tr><td><a href="#student/${s.id}">${esc(s.name)}</a></td><td>${esc(s.class)}</td><td>${esc(s.login)}</td><td>${x.tests}</td><td>${x.n}</td><td>${x.avg}</td><td>${x.best}</td><td>${x.last}</td><td><button class="ghost" data-pw="${s.id}">Новый пароль</button> <button class="danger" data-del="${s.id}">Удалить</button></td></tr>`}).join('')}</table></div>
  <div class="card table asg" data-p="asg"><h3>📌 Задать тест классу</h3>
   <div class="asg-f"><label>Раздел<select id="as-c">${CATS.map(([k,n])=>`<option value="${k}" ${k==='5'?'selected':''}>${n}</option>`).join('')}</select></label><label>Класс<select id="as-k">${classes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><label>Срок сдачи<input type="date" id="as-d"></label><label class="wide">Тест<select id="as-t"></select></label><button id="as-go">Задать</button></div>
   <p class="muted">Ученик увидит задание на главной странице со сроком. Тест станет виден ученикам автоматически.</p>
   ${asgs.length?`<table><tr><th>Тест</th><th>Класс</th><th>Срок</th><th>Сдали</th><th></th></tr>${asgs.map(a=>{const ss=d.students.filter(x=>x.class===a.class),n=ss.filter(x=>done(a,x)).length;return`<tr><td>${esc(T[a.test])}</td><td>${esc(a.class)}</td><td>${a.due?new Date(a.due).toLocaleDateString('ru-RU'):'—'}</td><td><b>${n} из ${ss.length}</b>${n<ss.length?`<div class="muted">не сдали: ${ss.filter(x=>!done(a,x)).map(x=>esc(x.name)).join(', ')}</div>`:''}</td><td><button class="ghost" data-un="${a.id}">Снять</button></td></tr>`}).join('')}</table>`:''}</div>
  <div class="card table" data-p="sol"><h3>Решения</h3><table><tr><th>Когда</th><th>Ученик</th><th>Класс</th><th>Тест</th><th>Попытка</th><th>Балл</th><th>%</th><th>Время</th><th>Уровень</th><th></th></tr>
   ${attempts.slice(0,300).map(a=>`<tr><td>${date(a.at)}</td><td><a href="#student/${a.user}">${esc(U[a.user].name)}</a></td><td>${esc(U[a.user].class)}</td><td>${esc(T[a.test])}</td><td>${a.no}</td><td>${a.score}/${a.max}</td><td>${pct(a)}</td><td>${tm(a)}</td><td>${lvl(K[a.test],pct(a))}</td><td><a href="#result/${a.id}">открыть</a></td></tr>`).join('')}</table></div>
  <div class="card table" data-p="att"><h3>Где чаще всего ошибаются</h3><table><tr><th>Тест</th><th>Задание</th><th>Ошибок</th></tr>${worst.map(h=>`<tr><td>${esc(T[h.test])}</td><td>${esc(h.u)}</td><td>${h.bad} из ${h.n}</td></tr>`).join('')}</table></div>
  <div class="card mgr" data-p="tests"><div class="mgr-h"><div><h3>Тесты и новые вопросы</h3><p class="muted" id="mcnt"></p></div>
   <label class="upl"><input type="file" id="imp" accept=".json" multiple hidden>＋ Загрузить файл теста</label></div>
   <p class="muted">Файл с тем же номером теста обновит его. Переключатель — виден ли тест ученикам; справа — раздел теста.</p><p id="msg" class="muted"></p>
   <div class="mgr-bar"><div class="chips" id="chips">${[['all','Все']].concat(CATS).map(([k,n])=>`<button class="chip${k==='all'?' on':''}" data-k="${k}">${n}<small></small></button>`).join('')}</div>
    <input id="q" type="search" placeholder="Найти тест…"></div>
   <div class="mgr-bulk row"><span class="muted grow" id="vis"></span><button class="ghost" id="bon">Показать все найденные</button><button class="ghost" id="boff">Скрыть все найденные</button></div>
   <div class="mgr-list" id="mlist">${d.tests.filter(t=>!t.mix).map(t=>`<div class="mrow" data-t="${t.id}" data-c="${t.category}" data-s="${esc(t.title.toLowerCase())}"><label class="sw"><input type="checkbox" data-pub="${t.id}" ${t.published?'checked':''}><i></i></label><span class="mt">${esc(t.title)}</span><select data-cat="${t.id}">${CATS.map(([k,n])=>`<option value="${k}" ${k===t.category?'selected':''}>${n}</option>`).join('')}</select></div>`).join('')}</div></div>
  <div class="card dl" data-p="tests"><div><h3>Скачать данные</h3><p class="muted">Файлы открываются в Excel</p></div><div class="dl-b"><button id="c1" class="ghost">Ученики</button><button id="c2" class="ghost">Все попытки</button><button id="c3" class="ghost">Все ответы по заданиям</button><button id="c4">📊 Отчёт за неделю</button></div></div>`;
  const admin=(a,arg)=>auth('ms_admin',{p_action:a,p_arg:arg});
  const act=async f=>{try{await f()}catch(e){alert(e.message)}};
  {const ct=document.getElementById('as-c'),tt=document.getElementById('as-t');const fill=()=>{tt.innerHTML=nonMix.filter(t=>t.category===ct.value).map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join('')||'<option value="">нет тестов</option>'};ct.onchange=fill;fill();
   document.getElementById('as-go').onclick=()=>act(async()=>{if(!tt.value)return alert('Выберите тест');await admin('assign',{test:+tt.value,class:document.getElementById('as-k').value,due:document.getElementById('as-d').value});dash()});
   app.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>act(async()=>{await admin('unassign',{id:+b.dataset.un});dash()}))}
  document.getElementById('c4').onclick=()=>{const wk=d.attempts.filter(a=>now-new Date(a.at).getTime()<7*DAY);
    csv('otchet-nedelya.csv',[['Имя','Класс','Попыток за 7 дней','Разных тестов','Средний %','Активное время, мин','Сек на задание (в среднем)','Подозрительных','Последний раз'],...students.map(s=>{const a=wk.filter(x=>x.user===s.id),all=d.attempts.filter(x=>x.user===s.id),tt=a.filter(x=>tOf(x)!=null),sec=tt.reduce((m,x)=>m+tOf(x),0),q=tt.reduce((m,x)=>m+x.detail.length,0);
      return[s.name,s.class,a.length,new Set(a.map(x=>x.test)).size,a.length?Math.round(a.reduce((m,x)=>m+pct(x),0)/a.length*10)/10:'',Math.round(sec/6)/10,q?Math.round(sec/q*10)/10:'',a.filter(x=>why(x).length).length,all.length?date(all[0].at):'нет']})])};
  document.getElementById('cl').onchange=e=>{filter=e.target.value;dash()};
  const tabTo=k=>{dtab=k;store.set('ms_dtab',k);app.querySelectorAll('[data-p]').forEach(c=>c.hidden=c.dataset.p!==k);app.querySelectorAll('[data-tab]').forEach(t=>{const on=t.dataset.tab===k;t.classList.toggle('on',on);t.setAttribute('aria-selected',on)})};
  app.querySelectorAll('[data-tab]').forEach(t=>t.onclick=()=>tabTo(t.dataset.tab));app.querySelectorAll('[data-go-tab]').forEach(t=>t.onclick=()=>tabTo(t.dataset.goTab));
  tabTo(dtab||store.get('ms_dtab')||'over');
  document.getElementById('c1').onclick=()=>csv('ucheniki.csv',[['Имя','Класс','Логин','Разных тестов','Попыток','Средний %','Лучший %','Последний раз'],...students.map(s=>{const x=stat(s);return[s.name,s.class,s.login,x.tests,x.n,x.avg,x.best,x.last]})]);
  document.getElementById('c2').onclick=()=>csv('popytki.csv',[['Дата','Имя','Класс','Логин','Тест','Попытка','Балл','Максимум','%','Активное время, сек','С момента открытия, сек','Уровень'],...attempts.map(a=>[date(a.at),U[a.user].name,U[a.user].class,U[a.user].login,T[a.test],a.no,a.score,a.max,pct(a),a.active==null?'':a.active,a.secs==null?'':a.secs,lvl(K[a.test],pct(a))])]);
  document.getElementById('c3').onclick=()=>csv('otvety.csv',[['Дата','Имя','Класс','Тест','Попытка','Задание','Ответ ученика','Верно'],...attempts.flatMap(a=>a.detail.map(x=>[date(a.at),U[a.user].name,U[a.user].class,T[a.test],a.no,x.u,x.given??'',x.ok?1:0]))]);
  app.querySelectorAll('[data-pw]').forEach(b=>b.onclick=()=>act(async()=>{const p=prompt('Новый временный пароль для '+U[b.dataset.pw].name+' (не меньше 6 символов)');if(p){await admin('reset_password',{id:+b.dataset.pw,password:p});alert('Пароль изменён')}}));
  app.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>act(async()=>{if(confirm(`Удалить ${U[b.dataset.del].name} и все результаты? Это нельзя отменить.`)){await admin('delete_student',{id:+b.dataset.del});dash()}}));
  let mk='all';const rows=[...app.querySelectorAll('.mrow')];
  const mview=()=>{const q=document.getElementById('q').value.trim().toLowerCase();let vis=0,on=0;
    rows.forEach(r=>{const show=(mk==='all'||r.dataset.c===mk)&&(!q||r.dataset.s.includes(q));r.hidden=!show;if(show){vis++;if(r.querySelector('[data-pub]').checked)on++}});
    document.getElementById('vis').textContent=`Найдено: ${vis}, видны ученикам: ${on}`;
    const all=rows.length,pub=rows.filter(r=>r.querySelector('[data-pub]').checked).length;document.getElementById('mcnt').textContent=`Всего тестов: ${all} · видны ученикам: ${pub}`;
    app.querySelectorAll('#chips .chip').forEach(b=>{const k=b.dataset.k;b.querySelector('small').textContent=' '+rows.filter(r=>k==='all'||r.dataset.c===k).length;b.classList.toggle('on',k===mk)})};
  app.querySelectorAll('#chips .chip').forEach(b=>b.onclick=()=>{mk=b.dataset.k;mview()});
  document.getElementById('q').oninput=mview;
  app.querySelectorAll('[data-pub]').forEach(c=>c.onchange=()=>act(async()=>{try{await admin('publish',{id:+c.dataset.pub,published:c.checked})}catch(e){c.checked=!c.checked;throw e}mview()}));
  app.querySelectorAll('[data-cat]').forEach(c=>c.onchange=()=>act(async()=>{await admin('set_category',{id:+c.dataset.cat,category:c.value});c.closest('.mrow').dataset.c=c.value;mview()}));
  const bulk=v=>act(async()=>{const list=rows.filter(r=>!r.hidden&&r.querySelector('[data-pub]').checked!==v);if(!list.length)return;
    if(!confirm((v?'Показать ученикам':'Скрыть от учеников')+` тестов: ${list.length}?`))return;
    for(const r of list){const c=r.querySelector('[data-pub]');await admin('publish',{id:+c.dataset.pub,published:v});c.checked=v}mview()});
  document.getElementById('bon').onclick=()=>bulk(true);document.getElementById('boff').onclick=()=>bulk(false);mview();
  document.getElementById('imp').onchange=e=>act(async()=>{const m=document.getElementById('msg');let n=0;for(const f of e.target.files){m.textContent='Загружаю '+f.name+'…';await admin('import',JSON.parse(await f.text()));n++}await dash();document.getElementById('msg').textContent='Загружено файлов: '+n});
}


async function topicPage(cat,name){
  const h=await auth('ms_home'),by={};h.attempts.forEach(a=>(by[a.test_id]??=[]).push(a));
  const ts=h.tests.filter(t=>t.published&&!t.mix&&!t.rev&&t.category===cat&&t.topic===name).sort(ordT);
  if(!ts.length){app.innerHTML='<div class="card">Тема не найдена. <a href="#home">На главную</a></div>';return}
  const st=topicStat(ts,by),L=(LESSONS[name]||{}),body=L[cat]||L['*'],nextI=st.bs.findIndex(b=>b===null||b<80);
  const all=h.tests.filter(t=>t.published&&!t.mix&&!t.rev&&t.category===cat&&!['Повторение курса 5–6 классов','Повторение и смешанные тесты','Итоговые варианты','Повышенный уровень (С)'].includes(t.topic));
  const order=[...new Set(all.map(t=>t.topic))].sort((a,b)=>Math.min(...all.filter(t=>t.topic===a).map(t=>t.torder??500))-Math.min(...all.filter(t=>t.topic===b).map(t=>t.torder??500)));
  const ix=order.indexOf(name),prev=order[ix-1],next=order[ix+1];
  app.innerHTML=`<p><a href="#home" id="bk">← Путь обучения</a></p>
  <section class="card topic-head"><div class="grow"><div class="muted">${esc(catName(cat))} · тема ${ix+1} из ${order.length}</div><h1 style="margin:4px 0 10px">${esc(name)}</h1>
   <div class="bar"><i class="${ST[st.status][1]}" style="width:${st.prog}%"></i></div><p class="muted" style="margin:8px 0 0">${st.status==='done'?'🎉 Тема освоена! Можно переходить дальше.':`Освоить тему: набрать 80% и больше в ${st.need===1?'тесте':'двух тестах'}. Уже набрано: ${st.passed} из ${st.need}.`}</p></div><span class="badge ${ST[st.status][1]}">${ST[st.status][0]}</span></section>
  ${body?`<details class="card lesson" ${st.tried?'':'open'}><summary>📘 Теория и примеры <small>${st.tried?'открыть':'прочитайте перед первым тестом'}</small></summary><div class="lbody">${mdl(body)}</div></details>`:''}
  <section class="card"><h2 style="margin-top:0">Тесты по порядку</h2><p class="muted">Идите сверху вниз: сначала тренировка, потом задания посложнее. Ошиблись — откройте «Разбор ошибок» и пройдите мини-тест «Работа над ошибками».</p>
  ${ts.map((t,i)=>{const a=by[t.id]||[],b=st.bs[i],[nm,...rest]=t.title.split(' — ');return`<div class="arow step ${b!==null&&b>=80?'ok':''}"><span class="no">${b!==null&&b>=80?'✓':i+1}</span><div class="grow"><b>${esc(nm)}</b> <span class="lv l${t.level||2}">${LV[t.level||2]}</span><div class="muted">${esc(rest.join(' — '))} · ${t.questions} заданий${a.length?` · лучший результат <b>${b}%</b> · попыток: ${a.length}`:''}</div></div>${i===nextI?'<em class="here">▶ следующий шаг</em>':''}<button type="button" class="${a.length?'ghost':''}" data-t="${t.id}">${a.length?'Пересдать':'Решать'}</button>${a.length?`<button type="button" class="link" data-a="${a[0].id}">Разбор ошибок</button>`:''}</div>`}).join('')}</section>
  <div class="row" style="justify-content:space-between;margin:14px 0">${prev?`<a href="#topic/${cat}/${encodeURIComponent(prev)}">← ${esc(prev)}</a>`:'<span></span>'}${next?`<a href="#topic/${cat}/${encodeURIComponent(next)}">${esc(next)} →</a>`:''}</div>`;
  math(app);
  app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>location.hash='test/'+b.dataset.t);
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>location.hash='result/'+b.dataset.a);
}

async function certPage(i){
  const c=CERT[i];if(!c){location.hash='home';return}
  const h=await auth('ms_home');
  const by={};h.attempts.forEach(x=>(by[x.test_id]??=[]).push(x));const own=h.tests.filter(t=>t.category==='cert'&&t.topic===c.t&&t.published&&!t.mix&&!t.rev).sort(ordT),st=own.length?topicStat(own,by):null;
  const pr=c.p.filter(([k,n])=>h.tests.some(t=>t.category===k&&t.topic===n&&t.published&&!t.mix&&!t.rev));
  app.innerHTML=`<p><a href="#home">← Курс подготовки</a></p>
  <section class="card"><div class="muted">Тема ${+i+1} из ${CERT.length}</div><h1 style="margin:4px 0 0">${esc(c.t)}</h1></section>
  <section class="card"><div class="lbody">${mdl(c.b)}</div></section>
  ${own.length?`<section class="card"><h2 style="margin-top:0">Тесты по теме <span class="badge ${ST[st.status][1]}" style="vertical-align:middle">${ST[st.status][0]}</span></h2><p class="muted">Решите тесты по порядку. Тема освоена, когда в ${st.need===1?'тесте':'двух тестах'} набрано 80% и больше.</p>${own.map((t,k)=>{const a=by[t.id]||[],b=st.bs[k];return`<div class="arow step ${b!==null&&b>=80?'ok':''}"><span class="no">${b!==null&&b>=80?'✓':k+1}</span><div class="grow"><b>${esc(t.title.split(' — ')[0])}</b><div class="muted">${t.questions} заданий${a.length?` · лучший результат <b>${b}%</b> · попыток: ${a.length}`:''}</div></div><button type="button" class="${a.length?'ghost':''}" data-t="${t.id}">${a.length?'Пересдать':'Решать'}</button>${a.length?`<button type="button" class="link" data-a="${a[0].id}">Разбор ошибок</button>`:''}</div>`}).join('')}</section>`:''}
  ${pr.length?`<section class="card"><h2 style="margin-top:0">Тренировка по теме</h2><div class="topics">${pr.map(([k,n])=>`<a class="tcard" href="#topic/${k}/${encodeURIComponent(n)}"><span class="no">▶</span><div class="grow"><b>${esc(n)}</b><div class="muted">${esc(catName(k))} · тесты и теория</div></div></a>`).join('')}</div></section>`:''}
  <div class="row" style="justify-content:space-between;margin:14px 0">${i>0?`<a href="#cert/${i-1}">← ${esc(CERT[i-1].t)}</a>`:'<span></span>'}${CERT[+i+1]?`<a href="#cert/${+i+1}">${esc(CERT[+i+1].t)} →</a>`:''}</div>`;
  math(app);
  app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>location.hash='test/'+b.dataset.t);
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>location.hash='result/'+b.dataset.a);
}
function secure(on){
  document.body.classList.toggle('secure',!!on);
  let w=document.getElementById('wm');
  if(!on){if(w)w.remove();return}
  const who=((session&&(session.name||session.login))||'')+' · '+((session&&session.login)||'');
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='360' height='220'><text x='20' y='120' transform='rotate(-24 180 110)' font-family='sans-serif' font-size='17' fill='rgba(20,60,50,0.11)'>${who.replace(/[<>&']/g,'')}</text></svg>`;
  if(!w){w=document.createElement('div');w.id='wm';document.body.appendChild(w)}
  w.style.cssText=`position:fixed;inset:0;z-index:40;pointer-events:none;background:url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}
const blockEv=e=>{if(!document.body.classList.contains('secure'))return;if(e.target&&e.target.closest&&e.target.closest('input,textarea'))return;e.preventDefault()};
['copy','cut','contextmenu','dragstart','selectstart'].forEach(ev=>document.addEventListener(ev,blockEv));
document.addEventListener('keydown',e=>{if(!document.body.classList.contains('secure'))return;const k=(e.key||'').toLowerCase();
  if((e.ctrlKey||e.metaKey)&&['p','s','u','a','c'].includes(k)&&!(e.target.closest&&e.target.closest('input')&&k!=='p'&&k!=='s'&&k!=='u'))e.preventDefault();
  if(k==='printscreen'){try{navigator.clipboard.writeText('')}catch(_){}}});

function fold(root,shut=/Решения|ошибаются|Все попытки|По темам|Динамика|Тесты и новые|Скачать|Все темы|Отправленные|Ученики|Ошибки, которые/){
  const ds=store.get('ms_fold')||{};
  [...root.children].forEach(c=>{if(c.tagName==='DETAILS'||!(c.classList.contains('card')||c.tagName==='SECTION')||c.classList.contains('summary')||c.classList.contains('solvebar'))return;const h=c.querySelector(':scope > h1, :scope > h2, :scope > h3');if(!h)return;
    const key=h.textContent.replace(/[0-9]+/g,'#').trim().slice(0,40),d=document.createElement('details'),sm=document.createElement('summary');
    d.className=c.className+' fold';d.open=key in ds?!!ds[key]:!shut.test(h.textContent);sm.appendChild(h);d.appendChild(sm);while(c.firstChild)d.appendChild(c.firstChild);c.replaceWith(d);
    sm.onclick=()=>setTimeout(()=>{const m=store.get('ms_fold')||{};m[key]=d.open;store.set('ms_fold',m)},0)})}
async function msgsPage(){
  const [d,list]=await Promise.all([auth('ms_dashboard'),auth('ms_msg_list')]);
  const classes=[...new Set(d.students.map(s=>s.class))].sort();
  const mdate=x=>new Date(x).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const who=m=>m.user?`ученику ${esc(m.uname||'')}`:m.class?`всему: ${esc(m.class)}`:'всем ученикам';
  app.innerHTML=`<div class="card"><h2 style="margin-top:0">💬 Написать ученикам</h2>
  <form id="mf" class="asg-f"><label>Кому<select id="mto"><option value="">Всем ученикам</option>${classes.map(c=>`<option value="c:${esc(c)}">Весь ${esc(c)}</option>`).join('')}<optgroup label="Одному ученику">${d.students.slice().sort((x,y)=>x.name.localeCompare(y.name,'ru')).map(s=>`<option value="u:${s.id}">${esc(s.name)} · ${esc(s.class)} · логин: ${esc(s.login)}</option>`).join('')}</optgroup></select></label>
  <label style="grid-column:1/-1">Сообщение<textarea id="mb" rows="4" maxlength="2000" placeholder="Например: завтра контрольная по дробям, повторите тесты 5.У3 и 5.У4"></textarea></label>
  <label class="chk"><input type="checkbox" id="mp"> 📌 Закрепить сверху</label>
  <button type="submit" id="ms">Отправить</button></form><p class="err" id="me"></p>
  <p class="muted">Ученики увидят сообщение на главной странице сразу после входа.</p></div>
  <div class="card"><h3>Отправленные (${list.length})</h3>${list.length?list.map(m=>`<div class="msg"><div class="row"><span class="grow">${m.pinned?'📌 ':''}<b>${who(m)}</b> <span class="muted">· ${mdate(m.at)}</span></span><span class="badge ${m.read>=m.to&&m.to?'ok':''}">прочитали ${m.read} из ${m.to}</span><button type="button" class="ghost" data-del="${m.id}">Удалить</button></div><p>${esc(m.body).replace(/\n/g,'<br>')}</p></div>`).join(''):'<p class="muted">Пока ничего не отправлено.</p>'}</div>`;
  document.getElementById('mf').onsubmit=async e=>{e.preventDefault();const v=document.getElementById('mto').value,body=document.getElementById('mb').value.trim(),er=document.getElementById('me'),b=document.getElementById('ms');er.textContent='';
    if(!body){er.textContent='Напишите текст сообщения';return}
    b.disabled=true;try{await auth('ms_msg_send',{p_class:v.startsWith('c:')?v.slice(2):null,p_user:v.startsWith('u:')?+v.slice(2):null,p_body:body,p_pinned:document.getElementById('mp').checked});await msgsPage()}catch(x){er.textContent=x.message;b.disabled=false}};
  app.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirm('Удалить сообщение у всех учеников?'))return;try{await auth('ms_msg_delete',{p_id:+b.dataset.del});await msgsPage()}catch(x){alert(x.message)}});
  fold(app);
}
async function route(){
  secure(false);pad.hidden=true;document.body.classList.remove('kb');closeModal();header();
  const [page,arg,arg2]=location.hash.slice(1).split('/');
  app.classList.toggle('wide',page==='dash'||page==='student');
  if(!session)return authView(page==='register');
  try{
    if(page==='cert')await certPage(arg);else if(page==='topic')await topicPage(arg,decodeURIComponent(arg2||''));else if(page==='test')await solve(arg);else if(page==='result')await result(arg);
    else if(page==='student'&&session.role==='teacher')await studentPage(arg);else if(page==='dash'&&session.role==='teacher')await dash();else if(page==='msgs'&&session.role==='teacher')await msgsPage();else await home();
    if(page!=='test'&&page!=='result'&&page!=='dash')fold(app);
    window.scrollTo(0,0);
    if(restoreY!=null){const y=restoreY;restoreY=null;setTimeout(()=>window.scrollTo(0,y),60)}
    saveLast();
  }catch(e){app.innerHTML=`<div class="card err">${esc(e.message)}</div>`}
}
// Запоминаем, где ученик остановился: при повторном входе по ссылке открываем ту же страницу и место
let restoreY=null;
function saveLast(){if(!session||!location.hash||location.hash==='#register')return;store.set('ms_last',{h:location.hash,y:Math.round(window.scrollY),u:session.user||session.login||session.id||1})}
let st=0;window.addEventListener('scroll',()=>{clearTimeout(st);st=setTimeout(saveLast,300)},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveLast()});
window.addEventListener('pagehide',saveLast);
if(session){const l=store.get('ms_last');
  if(l&&l.h){if(!location.hash||location.hash==='#'){restoreY=l.y||0;history.replaceState(null,'',l.h)}else if(location.hash===l.h)restoreY=l.y||0}}
window.onhashchange=route;route();
})();
