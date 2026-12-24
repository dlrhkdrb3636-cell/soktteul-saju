/* ===== 신년운세 리포트 화면 v3 (속뜰) ===== */
(function(){
const st=document.createElement('style');st.id='ny3css';st.textContent=`
.sec .body p,.card p,.answer p{text-wrap:pretty}.sec .body p{margin:0 0 20px;font-size:16.5px;line-height:1.9}
.body h4{display:flex;align-items:center;gap:8px;color:var(--navy);font:700 17px 'Gowun Batang',serif;margin:26px 0 10px;padding-top:18px;border-top:1px dashed var(--line)}
.body h4:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--red);flex:none}
.body h4.q{border:0;padding:0;margin:20px 0 8px}
.body ul{margin:0 0 12px;padding:0;list-style:none}.body li{position:relative;padding:10px 12px 10px 30px;margin:6px 0;background:#fbf6ec;border-radius:12px;font-size:15.5px;line-height:1.7}.body li:before{content:'·';position:absolute;left:14px;top:8px;color:var(--red);font-weight:700;font-size:20px}
.stamp{display:inline-grid;place-items:center;min-width:58px;height:58px;padding:0 8px;border:3px double var(--red);border-radius:50%;color:var(--red)!important;font:700 17px 'Gowun Batang',serif;transform:rotate(-8deg);background:#fff}
.pv{display:flex;align-items:center;gap:14px;background:linear-gradient(135deg,#fff,#fbf3e4);border:1px solid #ead7ae;border-radius:16px;padding:14px 16px;margin:4px 0 8px}.pv p{margin:0!important;font:700 16px/1.6 'Gowun Batang',serif;color:var(--navy)!important}
.ggrid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:6px 0 10px}.ggrid div{background:#fbf6ec;border-radius:12px;padding:10px 2px;text-align:center}.ggrid small{display:block;font-size:11.5px;color:var(--gray)!important;line-height:1.3;margin-bottom:6px}.ggrid b{font:700 15px 'Gowun Batang',serif;color:var(--red)!important}
.mon{display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0}.mon .m{flex:none;width:52px;height:52px;border-radius:12px;display:grid;place-items:center;font:700 17px 'Gowun Batang',serif;color:#fff!important;background:var(--wood)}.mon.bad .m{background:var(--fire)}.mon p{margin:0!important;font-size:15.5px!important;line-height:1.75}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}.chips span{padding:6px 14px;border-radius:99px;background:#f4ead8;color:#7b5d33!important;font-weight:700;font-size:14.5px}.chips.bad span{background:#f8e3df;color:#9a352c!important}
.dec{width:100%;border-collapse:separate;border-spacing:0;margin:6px 0 12px;border:1px solid var(--line);border-radius:14px;overflow:hidden;font-size:15px}.dec td{padding:12px 14px;border-bottom:1px solid var(--line);background:#fff}.dec tr:last-child td{border:0}.dec td:last-child{text-align:right;font-weight:700;color:var(--red)!important;white-space:nowrap}
.qa{background:#fff;border:1px solid #ead7ae;border-radius:16px;padding:6px 16px 4px;margin:12px 0}.qa h4{border:0!important;padding:0!important;margin:12px 0 8px!important;color:var(--red)!important}.qa h4:before{display:none}
.letter{background:linear-gradient(180deg,#fffdf8,#f8efdd);border:1px solid #e6d3a9;border-radius:18px;padding:20px 18px;margin:18px 0 6px}.letter h4{border:0!important;padding:0!important;margin:0 0 12px!important;justify-content:center;font-size:18px!important}.letter h4:before{display:none}
.month-hd{display:flex;align-items:center;gap:10px;margin:30px 0 6px}.month-hd b{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--navy);color:#F2DFAE!important;font:700 16px 'Gowun Batang',serif}.month-hd span{font:700 17px 'Gowun Batang',serif;color:var(--navy)!important}
.sj{background:var(--paper);border:1px solid var(--line);border-radius:18px;margin:16px 0;padding:22px 16px}.sj *{color:var(--ink)}
.sj h2{font:700 20px 'Gowun Batang',serif;color:var(--navy)!important;margin:0 0 4px;text-align:center}.sj .sub{text-align:center;font-size:13.5px;color:var(--gray)!important;margin:0 0 16px}
.sj h5{font:700 16px 'Gowun Batang',serif;color:var(--navy)!important;margin:26px 0 10px;padding-top:18px;border-top:1px dashed var(--line)}.sj h5 small{font:13px 'Gowun Dodum';color:var(--gray)!important;margin-left:6px}
.wt{width:100%;border-collapse:collapse;table-layout:fixed;text-align:center;font-size:13px}.wt th{font:700 13px 'Gowun Dodum';color:var(--gray)!important;padding:6px 0}.wt th.me{color:var(--red)!important}.wt td{padding:5px 2px;border-top:1px solid #efe6d6;line-height:1.35}.wt td.rh{color:var(--gray)!important;font-size:12px;width:52px}
.tile{display:grid;place-items:center;height:56px;border-radius:12px;color:#fff!important;font:700 26px/1 'Noto Serif KR',serif}.tile small{display:block;font:11px 'Gowun Dodum';color:#fff!important;opacity:.9;margin-top:3px}
.pent{display:block;margin:0 auto;max-width:300px;width:100%}
.ratio{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;align-items:end;height:150px;margin:6px 0 4px}.ratio div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}.ratio i{width:100%;border-radius:10px 10px 4px 4px;display:block}.ratio b{font:700 13px 'Gowun Dodum';margin-top:6px}.ratio em{font-style:normal;font-size:11.5px;color:var(--gray)!important}
.rows div{display:flex;justify-content:space-between;align-items:center;padding:11px 12px;border-bottom:1px solid #efe6d6;font-size:15px}.rows div.hi{background:#fff;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.06);border:0}.rows b{font-weight:700}.rows span{color:var(--gray)!important}
.yg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}.yg div{background:#fbf6ec;border-radius:14px;padding:12px 4px}.yg small{display:block;font-size:12.5px;color:var(--gray)!important}.yg .c{width:52px;height:52px;margin:8px auto 6px;border-radius:50%;display:grid;place-items:center;font:700 22px 'Noto Serif KR',serif;border:2px solid}.yg p{margin:0;font-size:12.5px;color:var(--gray)!important;line-height:1.45}
.scale{display:flex;justify-content:space-between;align-items:center;position:relative;margin:16px 4px 6px}.scale:before{content:'';position:absolute;left:8px;right:8px;top:9px;height:3px;background:#ecd9d3}.scale div{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12.5px;color:var(--gray)!important}.scale i{width:20px;height:20px;border-radius:50%;display:block}.scale div.on{color:var(--navy)!important;font-weight:700}.scale div.on i{box-shadow:0 0 0 4px rgba(168,50,45,.18);transform:scale(1.25)}
.kick{margin:28px 0 0;padding-top:18px;border-top:1px dashed var(--line);font-size:13px;font-weight:700;letter-spacing:.08em;color:var(--red)!important}.body h4.nt{border:0;padding:0;margin:4px 0 10px;font-size:18px}.body h4.nt:before{display:none}
.easy{background:#fbf6ec;border-radius:14px;padding:12px 14px;font-size:14.5px;line-height:1.75;margin:10px 0 0}
`;document.getElementById('ny3css')?.remove();document.head.appendChild(st);
})();

const EL={목:['나무','var(--wood)','#5B8C5A','木'],화:['불','var(--fire)','#C4503C','火'],토:['흙','var(--earth)','#BE965A','土'],금:['쇠','var(--metal)','#8E949A','金'],수:['물','var(--water)','#3F6496','水']};
const GAN={갑:['목','甲'],을:['목','乙'],병:['화','丙'],정:['화','丁'],무:['토','戊'],기:['토','己'],경:['금','庚'],신:['금','辛'],임:['수','壬'],계:['수','癸']};
const JI={자:['수','子'],축:['토','丑'],인:['목','寅'],묘:['목','卯'],진:['토','辰'],사:['화','巳'],오:['화','午'],미:['토','未'],신:['금','申'],유:['금','酉'],술:['토','戌'],해:['수','亥']};
const EASY={목:'자라고 뻗어 나가는 힘 — 시작, 성장, 고집',화:'밝히고 드러내는 힘 — 표현, 열정, 조급함',토:'받쳐 주고 버티는 힘 — 안정, 믿음, 중재',금:'자르고 정리하는 힘 — 결단, 원칙, 마무리',수:'스며들고 생각하는 힘 — 지혜, 감수성, 걱정'};
/* 긴 문단은 3문장씩 나눠 읽기 쉽게 */
function para3(t){return String(t??'').split(/\n+/).map(s=>s.trim()).filter(Boolean).flatMap(p=>{const ss=(p.match(/[^.!?。]+(?:[.!?。]+["'”’)]*|$)\s*/g)||[p]).map(x=>x.trim()).filter(Boolean);const out=[];for(let i=0;i<ss.length;i+=3)out.push(ss.slice(i,i+3));return out}).map(g=>'<p>'+g.map(esc).join('<br>')+'</p>').join('')}
const GRADE_KEYS=new Set(['grade']);
function monthCards(arr,bad){return arr.map(x=>typeof x==='number'?`<div class="mon${bad?' bad':''}"><div class="m">${x}월</div></div>`:`<div class="mon${bad?' bad':''}"><div class="m">${esc(x.month)}월</div><p>${esc(x.why||'')}</p></div>`).join('')}
function val(v,k){if(v==null||v==='')return'';
 if(typeof v==='string')return k==='grade'?`<span class="stamp">${esc(v)}</span>`:para3(v);
 if(typeof v==='number')return `<p>${esc(v)}</p>`;
 if(Array.isArray(v)){
  if(k==='goodMonths'||k==='cautionMonths'){if(v.every(x=>typeof x==='number'))return `<div class="chips${k==='cautionMonths'?' bad':''}">${v.map(x=>`<span>${x}월</span>`).join('')}</div>`;return monthCards(v,k==='cautionMonths')}
  if(v.every(x=>typeof x==='number'))return `<div class="chips">${v.map(x=>`<span>${x}월</span>`).join('')}</div>`;
  if(k==='decisions')return `<table class="dec">${v.map(d=>`<tr><td>${esc(d.label)}</td><td>${esc(d.when)}</td></tr>`).join('')}</table>`;
  if(k==='answers')return v.map(x=>`<div class="qa"><h4 class="q">Q. ${esc(x.q)}</h4>${para3(x.a)}</div>`).join('');
  if(v.every(x=>typeof x==='string'))return k==='dayMaster'?v.map(x=>`<div class="bubble">${esc(x)}</div>`).join(''):k==='places'?`<div class="chips">${v.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:'<ul>'+v.map(x=>{const i=x.indexOf(':');return '<li>'+(i>0&&i<24?`<b>${esc(x.slice(0,i))}</b> — ${esc(x.slice(i+1).trim())}`:esc(x))+'</li>'}).join('')+'</ul>';
  return v.map(x=>val(x)).join('')}
 if(k==='preview'&&v.grade)return `<div class="pv"><span class="stamp">${esc(v.grade)}</span><p>${esc(v.line||'')}</p></div>`;
 if(k==='categories')return `<div class="ggrid">${Object.entries(v).map(([a,b])=>`<div><small>${esc(a.replace('/','·'))}</small><b>${esc(b)}</b></div>`).join('')}</div>`;
 if(k==='letter')return `<div class="letter"><h4>${esc(v.title||'')}</h4>${para3(v.body)}</div>`;
 if(v.title&&v.body)return `<h4>${esc(v.title)}</h4>${v.subtitle?`<p><b>${esc(v.subtitle)}</b></p>`:''}${para3(v.body)}`;
 if(v.phrase)return `<div class="quote">“${esc(v.phrase)}”</div>${para3(v.reason)}`;
 return Object.entries(v).map(([kk,vv])=>{const lab=L[kk]!==undefined?L[kk]:'';if(lab&&vv&&typeof vv==='object'&&!Array.isArray(vv)&&vv.title&&vv.body)return `<div class="kick">${esc(lab)}</div><h4 class="nt">${esc(vv.title)}</h4>${vv.subtitle?`<p><b>${esc(vv.subtitle)}</b></p>`:''}${para3(vv.body)}`;return (lab?`<h4>${esc(lab)}</h4>`:'')+val(vv,kk)}).join('')}
Object.assign(L,{grade:'',line:'',month:'',why:'',label:'',when:'',body:'',title:'',reason:'',phrase:'',q:'',a:'',preview:'',gradeTitle:'',gradeDesc:'',categories:'분야별 운세 등급',goodMonths:'좋은 달',cautionMonths:'조심할 달',timing:'인연이 오는 시기와 장소',places:'',months:'',flow:'올해의 흐름',partner:'올해 만날 사람',opportunity:'나에게 찾아오는 기회',caution:'조심해야 할 일과 사람',exam:'시험·합격운',contract:'문서·계약운',overall:'',check:'점검할 것',boost:'계약운을 높이는 법',advice:'올해의 조언',decisions:'중요한 결정 시기',decisionsBody:'',helper:'도움이 되는 사람',avoid:'멀리할 사람',subtitle:'',answers:'',letter:'',closing:'',crisis:'찾아올 수 있는 위기',sentence:'이달의 한 문장'});

function sajuSection(r,o){const d=r.data||{},a=d.분석||{},t=a.원국표,name=(o&&o.name)||'';if(!t)return'';
 const cols=[['hour','시','태어난 시간'],['day','일','나 자신'],['month','월','태어난 달'],['year','년','태어난 해']];
 const tile=(ch,map)=>{const m=map[ch];if(!m)return `<div class="tile" style="background:#c9bfae">?<small>모름</small></div>`;const e=EL[m[0]];return `<div class="tile" style="background:${e[2]}">${m[1]}<small>${ch} · ${e[0]}</small></div>`};
 const row=(lab,f)=>`<tr><td class="rh">${lab}</td>${cols.map(([k])=>`<td>${t[k]?f(t[k]):'-'}</td>`).join('')}</tr>`;
 let h=`<section class="sj" id="s-won"><h2>${esc(name?name+'님의 사주':'나의 사주')}</h2><p class="sub">태어난 날의 여덟 글자로 본 타고난 기운이에요</p>`;
 h+=`<table class="wt"><tr><th></th>${cols.map(([k,l,s])=>`<th class="${k==='day'?'me':''}">${l}${k==='day'?' ★':''}<br><small style="font-weight:400">${s}</small></th>`).join('')}</tr>`;
 h+=row('하늘 글자',x=>tile(x.천간,GAN))+row('땅 글자',x=>tile(x.지지,JI));
 h+=row('하늘 역할',x=>esc(x.천간십성||''))+row('땅 역할',x=>esc(x.지지십성||''))+row('기운의 때',x=>esc(x.십이운성||''))+row('타고난 별',x=>esc([x.신살,...(x.귀인||[])].filter(Boolean).join(' · ')||'-'))+'</table>';
 const cnt=d.오행개수||{},rat=a.오행비율||{},ks=['목','화','토','금','수'];
 // 오각형: 나무(위)부터 시계방향
 const P=ks.map((k,i)=>{const ang=-Math.PI/2+i*2*Math.PI/5;return[150+105*Math.cos(ang),130+105*Math.sin(ang)]});
 let svg=`<svg class="pent" viewBox="0 0 300 270" aria-label="오행 분포">`;
 for(let i=0;i<5;i++){const [x1,y1]=P[i],[x2,y2]=P[(i+1)%5];svg+=`<path d="M${x1} ${y1} Q ${(x1+x2)/2+((x1+x2)/2-150)*.18} ${(y1+y2)/2+((y1+y2)/2-130)*.18} ${x2} ${y2}" stroke="#9fb6d6" stroke-width="2" fill="none" stroke-dasharray="0"/>`}
 for(let i=0;i<5;i++){const [x1,y1]=P[i],[x2,y2]=P[(i+2)%5];svg+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e2a39a" stroke-width="1.4" stroke-dasharray="4 4"/>`}
 ks.forEach((k,i)=>{const [x,y]=P[i],e=EL[k],n=cnt[k]??0;svg+=`<circle cx="${x}" cy="${y}" r="25" fill="#fff" stroke="${e[2]}" stroke-width="${n?3:1.5}"/><text x="${x}" y="${y+8}" text-anchor="middle" font-family="Noto Serif KR,serif" font-weight="700" font-size="22" fill="${e[2]}">${e[3]}</text><text x="${x}" y="${y+44}" text-anchor="middle" font-size="13" font-weight="700" fill="${e[2]}">${e[0]} ${n}개</text>`});
 svg+=`</svg>`;
 h+=`<h5>다섯 기운의 분포<small>겉으로 드러난 글자 수</small></h5>${svg}<p class="sub" style="margin:2px 0 0">파란 선은 서로 살려 주는 흐름, 붉은 점선은 서로 누르는 흐름이에요</p>`;
 const mx=Math.max(1,...ks.map(k=>rat[k]?.비율||0));
 h+=`<h5>실제 기운의 세기<small>숨은 글자까지 계산한 비율</small></h5><div class="ratio">${ks.map(k=>{const e=EL[k],v=rat[k]?.비율||0;return `<div><em>${v}%</em><i style="height:${Math.max(6,v/mx*110)}px;background:${e[2]}"></i><b style="color:${e[2]}">${e[0]}</b></div>`}).join('')}</div>`;
 const top=ks.reduce((p,k)=>(rat[k]?.비율||0)>(rat[p]?.비율||0)?k:p,'목');
 h+=`<div class="rows">${ks.map(k=>`<div class="${k===top?'hi':''}"><b style="color:${EL[k][2]}">${EL[k][0]} ${EL[k][3]}</b><span><b style="color:var(--ink)">${rat[k]?.비율??0}%</b> · ${esc(rat[k]?.판정||'')}</span></div>`).join('')}</div>`;
 h+=`<div class="easy"><b>${EL[top][0]} 기운이 가장 강해요.</b> ${EASY[top]}</div>`;
 const y=a.용신||{};
 if(y.용신){const c3=[['용신','꼭 필요한 기운',y.용신,'부족해서 채우면 좋아요'],['희신','도와주는 기운',y.희신,'필요한 기운을 거들어 줘요'],['기신','조심할 기운',y.기신,'넘치면 지치기 쉬워요']];
  h+=`<h5>나에게 필요한 기운</h5><div class="yg">${c3.map(([n,s,k,p])=>{const e=EL[k]||['?','','#999','?'];return `<div><small>${s}</small><div class="c" style="color:${e[2]};border-color:${e[2]}">${e[3]}</div><b style="color:${e[2]}">${e[0]}</b><p>${p}</p></div>`}).join('')}</div>`}
 const s=a.신강신약;if(s&&s.levels){const easy={극약:'기운이 아주 약해 도움을 받으면 힘이 나요',태약:'기운이 많이 약한 편이에요',신약:'기운이 조금 약한 편이에요',중화:'기운이 고르게 균형 잡혀 있어요',신강:'기운이 센 편이에요',태강:'기운이 아주 센 편이에요',극왕:'기운이 매우 강해 넘치기 쉬워요'};const cols7=['#f6cfc9','#efb2a9','#e7978c','#de7c70','#d26255','#bd4a3e','#a8322d'];
  h+=`<h5>타고난 기운의 크기</h5><div class="scale">${s.levels.map((l,i)=>`<div class="${l===s.level?'on':''}"><i style="background:${cols7[i]}"></i>${l}</div>`).join('')}</div><div class="easy"><b>${esc(s.level)}</b> — ${easy[s.level]||''}</div>`}
 if(a.올해_대운&&a.올해_대운.pillar)h+=`<h5>지금 지나고 있는 10년의 흐름</h5><div class="easy"><b>${a.올해_대운.age}세</b>부터 시작된 10년 흐름 속에 있어요. 10년마다 바뀌는 큰 계절 같은 흐름이에요.</div>`;
 return h+'</section>'}

function renderNewyear(r,o){window.__nyR=true;const c=r.chapters||{};const name=(o&&o.name)||'';document.getElementById('topName').textContent=name?name+'님의 풀이':'';
 let h=`<section class="hero"><div class="ttl">2027 신년운세</div><h1>${esc(name?name+'님의 정미년':'당신의 정미년')}</h1><div class="who"><img src="${FACE}" alt=""><div class="bub">${esc(r.summary||'')}</div></div></section>`;
 const parts=[];if(c.prologue)parts.push([NT[0],val(c.prologue)]);
 ['ch1','ch2','ch3','ch4','ch5','ch6'].forEach((k,i)=>{if(!c[k])return;const x={...c[k]};let top='';
  if(k==='ch1'&&x.grade){top=`<div class="pv"><span class="stamp">${esc(x.grade)}</span><p>${esc(x.gradeTitle||x.preview||'')}</p></div>${para3(x.gradeDesc)}`;delete x.grade;delete x.gradeTitle;delete x.gradeDesc;delete x.preview}
  parts.push([NT[i+1],top+val(x)])});
 if(c.ch7)parts.push([NT[7],(c.ch7.months||[]).map(m=>`<div class="month-hd"><b>${m.month}월</b><span>${m.sentence&&m.sentence.phrase?esc(m.sentence.phrase):''}</span></div>${val({opportunity:m.opportunity,caution:m.caution})}${m.sentence&&m.sentence.reason?`<h4>이달의 한 문장</h4><div class="quote">“${esc(m.sentence.phrase)}”</div>${para3(m.sentence.reason)}`:''}`).join('')]);
 if(c.ch8)parts.push([NT[8],val(c.ch8)]);if(c.ch9)parts.push([NT[9],val(c.ch9.answers,'answers')+val(c.ch9.letter,'letter')]);
 h+=`<nav class="toc"><a href="#s-won">나의 사주</a>${parts.map((p,i)=>`<a href="#s${i}">${esc(p[0].split(':')[0])}</a>`).join('')}</nav>`;
 if(parts[0])h+=section(0,parts[0][0],'',parts[0][1],true);
 h+=sajuSection(r,o)||wonguk(o&&o.pillars,name);
 parts.slice(1).forEach((p,i)=>h+=section(i+1,p[0],'',p[1],i<1));
 if(r.crisisNotice)h+=`<section class="card">${para3(r.crisisNotice)}</section>`;
 h+=tail();app.innerHTML=h}
function section(i,title,basis,body,open){return `<details class="sec" id="s${i}"${open?' open':''}><summary><span class="num">${window.__nyR?(i===0?'序':i):(NUM[i]||i+1)}</span><h3>${esc(title)}</h3><span class="arr">▾</span></summary><div class="body">${body}</div></details>`}
