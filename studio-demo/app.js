'use strict';
{
const $=(s,r=document)=>r.querySelector(s), nt=n=>'NT$'+n.toLocaleString('en-US'), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pic=(n,alt)=>`<img src="img/${n}.jpg" alt="${alt}">`;

/* ---- 內容（全部是示意，換成業主資料就好） ---- */
const SERVICES=[
 {id:'clear',cat:'skin',name:'澄淨基礎',en:'Clear',min:75,price:2600,need:'清潔',txt:'溫和清潔、手工清粉刺與保濕收尾，第一次來從這裡開始。'},
 {id:'refine',cat:'skin',name:'細緻毛孔',en:'Refine',min:90,price:3200,need:'清潔',txt:'針對粉刺與粗糙部位加強軟化，讓膚觸更平整。'},
 {id:'calm',cat:'skin',name:'舒緩維穩',en:'Calm',min:75,price:2800,need:'舒緩',txt:'換季、乾燥、容易泛紅時的低刺激護理。'},
 {id:'dew',cat:'skin',name:'水光潤澤',en:'Dew',min:80,price:3400,need:'保濕',txt:'多層次補水，適合長時間待在冷氣房的肌膚。'},
 {id:'glow',cat:'skin',name:'勻亮煥采',en:'Glow',min:90,price:3600,need:'提亮',txt:'整理暗沉粗糙，讓光澤回到臉上。'},
 {id:'back',cat:'skin',name:'背部淨膚',en:'Back',min:90,price:3900,need:'清潔',txt:'背部清潔、粉刺整理與保濕，夏天前很適合。'},
 {id:'snow',cat:'ritual',name:'初雪',en:'First Snow',min:60,price:3000,txt:'以嗅香、溫石和臉部按摩，給緊繃的一天一個停頓。'},
 {id:'haze',cat:'ritual',name:'晴嵐',en:'Clear Haze',min:90,price:4200,txt:'加上立體撥筋，照顧咬肌、眼周與肩頸的緊繃。'},
 {id:'moon',cat:'ritual',name:'月白',en:'Moon White',min:120,price:5200,txt:'從頭皮、肩頸到臉部的完整養護，最長也最安靜的一堂。'},
 {id:'neck',cat:'body',name:'肩頸舒展',en:'Shoulder',min:45,price:2200,txt:'久坐與低頭族的單區放鬆。'},
 {id:'waist',cat:'body',name:'腰腹溫養',en:'Core',min:60,price:2800,txt:'溫熱儀器搭配手技，舒緩腰腹的緊繃感。'},
 {id:'leg',cat:'body',name:'腿部輕盈',en:'Leg',min:60,price:2800,txt:'久站久坐後的腿部按摩與舒展。'}];
const CATS={skin:{t:'膚況管理',img:'skin',d:'先看膚況，再決定當天怎麼做。每堂都包含手工清粉刺與保濕。'},ritual:{t:'靜儀系列',img:'ritual',d:'把聲音、溫度和手技排成一段完整的休息。'},body:{t:'身體舒展',img:'silk',d:'針對單一部位的溫熱與手技養護。'},deal:{t:'優惠方案',img:'cream',d:'優惠擇一使用，不與其他方案併用。'}};
const DEALS=[['首次體驗','85 折','第一次預約膚況管理適用，限一次。'],['生日當月','9 折','壽星本人出示證件，課程全品項適用。'],['介紹朋友','各折 NT$200','朋友完成首次課程後，兩個人都能折抵下一次。'],['儲值 NT$10,000','課程 9 折','餘額可以在 LINE 會員中心查看。'],['儲值 NT$20,000','課程 85 折','可與一位家人共用。']];
const FLOW={snow:[['靜心',5,'入座、選擇當日嗅香'],['溫石肩頸',15,'以溫熱石頭放鬆肩頸'],['臉部按摩',25,'緩慢連續的手技'],['面膜靜息',10,'敷面時不打擾'],['喚醒',5,'整肌保養與熱茶']],haze:[['靜心',5,'入座、選擇當日嗅香'],['溫石肩頸',15,'以溫熱石頭放鬆肩頸'],['立體撥筋',30,'依當天緊繃的位置調整力道'],['臉部按摩',20,'緩慢連續的手技'],['面膜靜息',15,'敷面時不打擾'],['喚醒',5,'整肌保養與熱茶']],moon:[['靜心',5,'入座、選擇當日嗅香'],['頭皮舒壓',20,'梳理頭皮與後頸'],['溫石肩頸',20,'以溫熱石頭放鬆肩頸'],['立體撥筋',30,'依當天緊繃的位置調整力道'],['臉部按摩',25,'緩慢連續的手技'],['面膜靜息',15,'敷面時不打擾'],['喚醒',5,'整肌保養與熱茶']]};
const TEAM=[
 {id:'cheng',name:'以澄',en:'Cheng',img:'t1',role:'主理人，膚況管理',txt:'擅長粉刺與出油肌膚的長期管理。動作俐落，會把每一步在做什麼說清楚，也會誠實告訴妳哪些不需要做。',cats:['skin'],only:1},
 {id:'qing',name:'若晴',en:'Qing',img:'t2',role:'美容師，敏感與乾燥肌',txt:'步調慢、力道輕，很在意清粉刺時的感受。第一次做臉或怕痛的人，可以先從若晴開始。',cats:['skin','body']},
 {id:'zhi',name:'月知',en:'Zhi',img:'t3',role:'美容師，靜儀系列與身體',txt:'手勁沉穩，擅長撥筋與肩頸。課程中話不多，想好好睡一覺的人很適合。',cats:['ritual','body']}];
const CARE=[['課前三天',['暫停酸類、A 醇與去角質產品','近期做過雷射或正在使用處方藥，請先問過醫師，並在預約時告訴我們','當天可以只擦防曬，不用特地素顏趕來']],['課後當天',['溫和清潔，保養簡單就好','避開三溫暖、熱瑜伽與長時間日曬','清粉刺的部位有點泛紅時，先不要上厚重底妝']],['課後一週',['加強保濕與防曬','脫屑或粉刺浮出時不要用手摳','有任何不舒服，拍照傳 LINE 給我們；症狀持續或加重請就醫']]];
const RULES=[['預約與改期',['請填寫完整中文姓名與手機','目前可以預約到下個月底','改期或取消請在 3 天前告知']],['遲到與定金',['遲到超過 15 分鐘，當天課程可能需要縮短或改期','24 小時內臨時取消，下次預約會先收 50% 定金']],['來店提醒',['空間不大，恕無法陪同等候','可使用現金、轉帳與 LINE Pay']]];
const svc=id=>SERVICES.find(s=>s.id===id), who=id=>id==='any'?{name:'不指定老師',cats:['skin','ritual','body']}:TEAM.find(t=>t.id===id);

/* ---- 狀態 ---- */
let cat='skin',need='全部',flow='haze',B={step:0};
const rules=()=>RULES.map(([t,l],i)=>`<details ${i?'':'open'}><summary>${t}</summary><ul>${l.map(x=>`<li>${x}</li>`).join('')}</ul></details>`).join('');
const row=s=>`<div class="row"><h3>${s.name}<small>${s.en}</small></h3><div class="p">${nt(s.price)}</div><p>${s.txt}</p><div class="m">${s.min} 分鐘</div><button class="link more" data-pick="${s.id}">預約${s.name}</button></div>`;

const V={
home:()=>`<section class="hero"><figure>${pic('hero','窗光下的白色陶器與梅色精華瓶')}</figure><div><h1>讓肌膚，<br>回到安靜的白</h1><p>霽，是雨雪過後放晴的天色。我們從看懂妳今天的膚況開始，只做需要的，不多做。</p><div class="acts"><a class="btn" href="#book">線上預約</a><a class="btn line" href="#menu">看服務價目</a></div></div></section>
<section><div class="head"><h2>三種照顧方式</h2><a class="more" href="#menu">全部服務與價格</a></div><div class="series">
<a class="big" href="#menu" data-cat="skin"><figure>${pic('skin','白色檯座上的精華瓶與面霜')}</figure><h3>膚況管理</h3><p>清潔、舒緩、保濕、提亮，依當天的肌膚狀態調整。</p><p class="from">${nt(2600)} 起</p></a>
<a href="#ritual"><figure>${pic('ritual','金屬缽與疊起的白色石頭')}</figure><h3>靜儀系列</h3><p>聲音、溫度與手技，排成一段完整的休息。</p><p class="from">${nt(3000)} 起</p></a>
<a href="#menu" data-cat="body"><figure>${pic('silk','流動的白色絲綢')}</figure><h3>身體舒展</h3><p>肩頸、腰腹、腿部，一次專心照顧一個地方。</p><p class="from">${nt(2200)} 起</p></a></div></section>
<section class="offer"><h2>第一次來，可以這樣開始</h2>${DEALS.slice(0,3).map(d=>`<div><p>${d[0]}</p><b>${d[1]}</b><p>${d[2]}</p></div>`).join('')}</section>
<section class="split"><div><h2>找到適合妳的老師</h2><p class="lead">有人俐落，有人輕柔，有人安靜。預約時可以指定老師，也可以交給我們安排。</p><p style="margin-top:24px"><a class="more" href="#team">認識三位老師</a></p></div><figure style="aspect-ratio:4/3">${pic('t2','白色陶瓶與枝條')}</figure></section>
<section class="wide"><a href="#space" aria-label="看空間">${pic('bed','灑進窗光的白色護理室')}</a></section>
<section class="split pearl"><h2>一次只接一位客人，<br>時間就是妳的</h2><div><p class="lead" style="margin-top:0">從選老師到完成預約大約一分鐘。加入 LINE 會員後，可以查預約、儲值餘額和每次的療程紀錄。</p><div class="acts" style="margin-top:26px"><a class="btn" href="#book">線上預約</a><button class="btn line" data-line>加入 LINE</button></div></div></section>`,

menu:()=>`<section class="page"><h1>服務價目</h1><p class="lead">價格都寫清楚。當天看過膚況後如果想換項目，會先跟妳確認再開始。</p></section><section><div class="tabs">${Object.entries(CATS).map(([k,c])=>`<button data-cat="${k}" aria-pressed="${k===cat}">${c.t}</button>`).join('')}</div><div class="menu"><figure>${pic(CATS[cat].img,CATS[cat].t+'示意圖')}</figure><div><p class="lead" style="margin:0 0 20px">${CATS[cat].d}</p>${cat==='deal'?DEALS.map(d=>`<div class="deal"><h3>${d[0]}</h3><b>${d[1]}</b><p>${d[2]}</p></div>`).join(''):(cat==='skin'?`<div class="chips">${['全部','清潔','舒緩','保濕','提亮'].map(n=>`<button data-need="${n}" aria-pressed="${n===need}">${n}</button>`).join('')}</div>`:'')+SERVICES.filter(s=>s.cat===cat&&(cat!=='skin'||need==='全部'||s.need===need)).map(row).join('')+(cat==='ritual'?'<p style="margin-top:22px"><a class="more" href="#ritual">看每一堂的完整流程</a></p>':'')}</div></div></section>`,

ritual:()=>{const s=svc(flow),f=FLOW[flow],mx=Math.max(...f.map(x=>x[1]));return `<section class="split"><div><h1>靜儀系列</h1><p class="lead">不趕時間，也不需要聊天。從一個聲音開始，讓身體一點一點鬆開。</p></div><figure style="aspect-ratio:4/3">${pic('ritual','金屬缽與白色石頭')}</figure></section><section class="pearl"><div class="tabs">${Object.keys(FLOW).map(k=>`<button data-flow="${k}" aria-pressed="${k===flow}">${svc(k).name}</button>`).join('')}</div><div class="split" style="align-items:start"><div><h2>${s.name}</h2><p class="lead">${s.txt}</p><p style="font:400 30px/1.4 var(--serif);margin:22px 0">${nt(s.price)}<span style="font-size:18px;color:var(--soft);margin-left:14px">${s.min} 分鐘</span></p><button class="btn" data-pick="${s.id}">預約${s.name}</button><p class="note">各步驟時間會依當天狀態調整，建議前後多留 20 分鐘。</p></div><ol class="steps">${f.map(x=>`<li><div>${x[1]} 分鐘<i style="width:${x[1]/mx*100}%"></i></div><div><h3>${x[0]}</h3><p>${x[2]}</p></div></li>`).join('')}</ol></div></section>`},

team:()=>`<section class="page"><h1>老師與案例</h1><p class="lead">每位老師的節奏不一樣，選一個妳覺得舒服的。</p></section><section class="people">${TEAM.map(t=>`<article><figure>${pic(t.img,t.name+'的形象圖，之後換成本人照片')}</figure><div><h2>${t.name}<small>${t.en}</small></h2><p class="role">${t.role}${t.only?'（目前僅服務舊客）':''}</p><p>${t.txt}</p><div class="acts">${t.only?'<button class="btn line" data-line>舊客請用 LINE 預約</button>':`<button class="btn" data-who="${t.id}">預約${t.name}</button>`}</div></div></article>`).join('')}</section>
<section class="pearl split"><div><h2>案例會這樣呈現</h2><p class="lead">左右拖曳就能比較前後。正式版會放客人同意公開的照片，並註明課程與次數。</p><p class="note">圖片是電腦繪製的材質示意，不是真實案例。實際感受因人而異，美容課程不能取代醫療。</p></div><div class="cmp"><img src="img/rough.jpg" alt="粗糙材質示意"><img src="img/smooth.jpg" alt="平滑材質示意"><span style="left:14px">之前</span><span style="right:14px">之後</span><input id="cmp" type="range" min="0" max="100" value="50" aria-label="拖曳比較前後"></div></section>`,

space:()=>`<section class="page"><h1>空間</h1><p class="lead">白牆、窗光和一張床。沒有推銷，也沒有等候區的人來人往。</p></section><section><div class="gal"><figure>${pic('bed','護理室')}</figure><figure>${pic('desk','接待檯')}</figure><figure>${pic('lounge','諮詢角落與梅色單椅')}</figure></div></section><section class="pearl info"><div><h3>怎麼來</h3><p>捷運中山站步行約 6 分鐘（示意）。完整地址會在預約成功後，跟著確認訊息一起給妳。</p></div><div><h3>營業時間</h3><p>週二至週六 11:00–20:00<br>週日、週一公休</p></div><div><h3>到店前</h3><p>請提早 5 分鐘抵達就好。空間不大，恕無法陪同等候。</p></div></section>`,

care:()=>`<section class="split"><div><h1>課前課後</h1><p class="lead">做臉只有一個多小時，其他時間怎麼照顧，一樣重要。</p></div><figure style="aspect-ratio:4/3">${pic('cream','白瓷盤裡的乳霜')}</figure></section><section class="pearl info">${CARE.map(([t,l])=>`<div><h3>${t}</h3><ul class="dash">${l.map(x=>`<li>${x}</li>`).join('')}</ul></div>`).join('')}</section><section><h2 style="margin-bottom:20px">預約須知</h2>${rules()}<p style="margin-top:36px"><a class="btn" href="#book">線上預約</a></p></section>`,

book:()=>bookView()};

/* ---- 預約 ---- */
const pad=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>{const d=new Date;d.setHours(0,0,0,0);return d},WD='日一二三四五六';
const lastDay=()=>{const t=today();return new Date(t.getFullYear(),t.getMonth()+2,0)};
const slots=k=>{const d=new Date(k+'T00:00'),s=svc(B.svc),w=d.getDay();if(!s||w<2&&w>=0||d<=today()||d>lastDay())return[];const out=[];for(let m=660;m+s.min<=1200;m+=30){const h=(d.getDate()*7+d.getMonth()*5+m/30*11+(B.who||'').length*3)%10;if(h<4)out.push(pad(m/60|0)+':'+pad(m%60))}return out};
const dayTxt=k=>{const d=new Date(k+'T00:00');return `${d.getMonth()+1} 月 ${d.getDate()} 日（${WD[d.getDay()]}）`};
const summary=()=>{const s=svc(B.svc);return `<aside class="sum"><h3>妳的預約</h3><dl><dt>老師</dt><dd>${B.who?who(B.who).name:'尚未選擇'}</dd><dt>服務</dt><dd>${s?s.name+'，'+s.min+' 分鐘':'尚未選擇'}</dd><dt>時間</dt><dd>${B.date?dayTxt(B.date)+(B.time?' '+B.time:''):'尚未選擇'}</dd></dl>${s?`<p class="t">${nt(s.price)}</p>`:''}</aside>`};
function bookView(){
 if(B.step===4)return `<section><div class="book"><div><h1>預約流程完成</h1><p class="lead">${esc(B.name)}，這是示範，沒有真的送出預約。正式版會在這裡收到 LINE 確認訊息，前一天再提醒一次。</p><div class="acts" style="margin-top:28px"><button class="btn" data-again>再試一次</button><button class="btn line" data-line>加入 LINE 會員</button></div></div>${summary()}</div></section>`;
 let h='';
 if(B.step===0)h=`<h2>想找哪位老師？</h2><p class="lead" style="margin-bottom:22px">不確定的話，選「不指定」就好。</p><button class="opt n" data-who="any" aria-pressed="${B.who==='any'}"><div><b>不指定老師</b><span>依時段與服務安排，可選時間最多</span></div><em></em></button>`+TEAM.map(t=>`<button class="opt" data-who="${t.id}" aria-pressed="${B.who===t.id}" ${t.only?'disabled':''}><img src="img/${t.img}.jpg" alt=""><div><b>${t.name}</b><span>${t.role}</span></div><em style="font-size:15px">${t.only?'僅服務舊客':''}</em></button>`).join('');
 if(B.step===1)h=`<h2>想做什麼？</h2><p class="lead" style="margin-bottom:22px">當天看過膚況還可以再調整。</p>`+who(B.who).cats.map(c=>`<h3 class="sub" style="margin-bottom:12px">${CATS[c].t}</h3>`+SERVICES.filter(s=>s.cat===c).map(s=>`<button class="opt n" data-svc="${s.id}" aria-pressed="${B.svc===s.id}"><div><b>${s.name}</b><span>${s.min} 分鐘，${s.txt}</span></div><em>${nt(s.price)}</em></button>`).join('')).join('');
 if(B.step===2){const t=today(),off=B.off||0,f=new Date(t.getFullYear(),t.getMonth()+off,1),n=new Date(f.getFullYear(),f.getMonth()+1,0).getDate();let c=[...WD].map(x=>`<span>${x}</span>`).join('')+'<i></i>'.repeat(f.getDay());for(let i=1;i<=n;i++){const k=key(new Date(f.getFullYear(),f.getMonth(),i));c+=`<button data-date="${k}" aria-label="${dayTxt(k)}" aria-pressed="${B.date===k}" ${slots(k).length?'':'disabled'}>${i}</button>`}
  h=`<h2 style="margin-bottom:20px">哪一天方便？</h2><div class="mon"><button data-off="0" aria-label="上個月" ${off?'':'disabled'}>‹</button><h3>${f.getFullYear()} 年 ${f.getMonth()+1} 月</h3><button data-off="1" aria-label="下個月" ${off?'disabled':''}>›</button></div><div class="cal">${c}</div><p class="note">灰色數字是公休或已約滿，目前開放到下個月底。</p>${B.date?`<h3 class="sub">${dayTxt(B.date)}可以約的時間</h3><div class="slots">${slots(B.date).map(x=>`<button data-time="${x}" aria-pressed="${B.time===x}">${x}</button>`).join('')}</div>`:''}`}
 if(B.step===3)h=`<h2 style="margin-bottom:22px">留下聯絡資料</h2><label class="fld">中文姓名<input id="f-name" data-f="name" autocomplete="off" value="${esc(B.name||'')}" placeholder="例如：王小美"><span class="err" id="e-name"></span></label><label class="fld">手機<input id="f-phone" data-f="phone" inputmode="tel" autocomplete="off" value="${esc(B.phone||'')}" placeholder="0912345678"><span class="err" id="e-phone"></span></label><label class="fld">想先告訴老師的事（選填）<textarea id="f-note" data-f="note" rows="3" placeholder="例如：最近比較乾、怕痛">${esc(B.note||'')}</textarea></label><h3>預約須知</h3>${rules()}<label class="agree"><input type="checkbox" id="f-agree" ${B.agree?'checked':''}>我已閱讀並同意預約須知</label><span class="err" id="e-agree"></span><p class="note">這是示範頁，填的資料不會送出或儲存。</p>`;
 const ok=[B.who,B.svc,B.date&&B.time,1][B.step];
 return `<section><div class="book"><div><ol class="prog">${['老師','服務','時間','資料'].map((x,i)=>`<li class="${i<=B.step?'on':''}">${x}</li>`).join('')}</ol>${h}<div class="foot">${B.step?'<button class="btn line" data-go="-1">上一步</button>':'<span></span>'}<button class="btn" data-go="1" ${ok?'':'disabled'}>${B.step===3?'完成預約':'下一步'}</button></div></div>${summary()}</div></section>`}

/* ---- 畫面切換 ---- */
const main=$('#main'),nav=$('#nav'),tog=$('#tog');
const page=()=>{const h=location.hash.slice(1);return V[h]?h:'home'};
const draw=top=>{const p=page();main.innerHTML=V[p]();nav.querySelectorAll('a').forEach(a=>a.hash==='#'+p?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));if(top)scrollTo(0,0)};
const menuOpen=o=>{nav.classList.toggle('open',o);tog.setAttribute('aria-expanded',o);tog.textContent=o?'關閉':'選單'};
const go=p=>{if(page()===p)draw(true);else location.hash=p};
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.className='on';clearTimeout(tt);tt=setTimeout(()=>t.className='',2600)};
tog.onclick=()=>menuOpen(!nav.classList.contains('open'));
addEventListener('hashchange',()=>{menuOpen(false);draw(true)});
nav.addEventListener('click',()=>menuOpen(false));
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cat],[data-need],[data-flow],[data-pick],[data-who],[data-svc],[data-date],[data-time],[data-off],[data-go],[data-again],[data-line]');if(!b||b.disabled)return;const d=b.dataset;
 if('line'in d)return toast(`正式版會開啟店家的 ${d.line||'LINE 官方帳號'}`);
 if(d.cat){cat=d.cat;need='全部';if(b.tagName==='BUTTON')draw();return}
 if(d.need){need=d.need;return draw()}
 if(d.flow){flow=d.flow;return draw()}
 if(d.pick){B={step:2,who:'any',svc:d.pick};return go('book')}
 if(d.who){const same=B.who===d.who;if(page()!=='book'){B={step:1,who:d.who};return go('book')}B.who=d.who;if(!same){B.date=B.time=null;if(B.svc&&!who(d.who).cats.includes(svc(B.svc).cat))B.svc=null}return draw()}
 if(d.svc){if(B.svc!==d.svc)B.date=B.time=null;B.svc=d.svc;return draw()}
 if(d.date){B.date=d.date;B.time=null;draw();$('.slots').scrollIntoView({block:'nearest'});return}
 if(d.time){B.time=d.time;return draw()}
 if(d.off){B.off=+d.off;return draw()}
 if('again'in d){B={step:0};return draw(true)}
 if(d.go){if(d.go==='1'&&B.step===3){const er={name:/^[\u3400-\u9fff·]{2,10}$/.test((B.name||'').trim())?'':'請填完整中文姓名',phone:/^09\d{8}$/.test((B.phone||'').replace(/[\s-]/g,''))?'':'請填 09 開頭的 10 碼手機',agree:B.agree?'':'請先勾選同意預約須知'};for(const k in er)$('#e-'+k).textContent=er[k];const bad=Object.keys(er).find(k=>er[k]);if(bad)return $('#f-'+bad).focus()}
  B.step+=+d.go;draw(true)}
});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='cmp')t.parentNode.style.setProperty('--x',t.value+'%');if(t.dataset.f)B[t.dataset.f]=t.value;const er=$('#e-'+t.id.slice(2));if(er)er.textContent='';if(t.id==='f-agree')B.agree=t.checked});
const hot=window.claude?.hot;hot?.snapshot?.(()=>({B,cat,need,flow}));
const start=d=>{if(d?.B){B=d.B;cat=d.cat||cat;need=d.need||need;flow=d.flow||flow}draw()};
hot?.ready?hot.ready(start):start(hot?.data);
}
