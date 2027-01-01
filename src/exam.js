// Geometry is in map coordinates (x, y, floor height). A cell can span several storeys.
export function classroomLookup(rooms){
 const cells=new Map(),cell=x=>Math.floor(x/16),key=(x,y)=>x*65536+y;
 for(const room of rooms){
    if(room.dorm||!['classroom','lecture'].includes(room.kind))continue;
    const [x,y,z]=room.centre,w=room.width/2,d=room.depth/2;
    const radius=Math.hypot(w,d);
    const box={room,x,y,z,c:Math.cos(room.a),s:Math.sin(room.a),w,d,top:room.kind==='lecture'?2.4:.6};
    for(let i=cell(x-radius);i<=cell(x+radius);i++)for(let j=cell(y-radius);j<=cell(y+radius);j++){
       const k=key(i,j);
       if(!cells.has(k))cells.set(k,[]);
       cells.get(k).push(box)
    }
 }
 return ([x,y,z])=>{
    const boxes=cells.get(key(cell(x),cell(y)));
    if(!boxes)return null;
    for(const b of boxes){
       if(z<b.z-.18||z>b.z+b.top)continue;
       const dx=x-b.x,dy=y-b.y;
       if(Math.abs(dx*b.c+dy*b.s)<b.w-.1&&Math.abs(dy*b.c-dx*b.s)<b.d-.1)return b.room
    }
    return null
 }
}

const paper=[
 {subject:'语文',type:'成语辨析',
  question:'大家推选小林主持校运会开幕式。他果然 ____ ，出色地完成了任务。',
  choices:['不孚众望','不负众望','望尘莫及','望其项背'],answer:1,
  why:'“不负众望”指没有辜负大家的期望。“不孚众望”指不能使大家信服。'},
 {subject:'数学',type:'脑筋急转弯',
  question:'√4 的算术平方根是多少？',
  choices:['2','±2','4','√2'],answer:3,
  why:'先算 √4 = 2。题目还要再开一次平方，2 的算术平方根是 √2。'},
 {subject:'英语',type:'短语填空',
  question:'“have ____ in one’s stomach” 表示紧张、不安。空格里应该填什么？',
  choices:['sparrows','cucumbers','butterflies','bees'],answer:2,
  why:'固定搭配 have butterflies in one’s stomach 表示心里紧张、忐忑不安，butterflies 要用复数。'}
];
const letters='ABCD';
const book=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 .6M5 13l4 .6M15 9.6l4-.6M15 13.6l4-.6"/></svg>`;
const pencil=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6M8 16l1-4L19 2l3 3-10 10zM16 5l3 3"/></svg>`;

export function classroomExam({rooms,position,prepare,resume,nearby,eligible,pet,pond}){
 const $=id=>document.getElementById(id);
 const locate=classroomLookup(rooms);
 const hint=document.createElement('div'),sheet=document.createElement('dialog');
 hint.id='examHint';hint.hidden=true;hint.setAttribute('role','status');
 hint.innerHTML=`${book}<strong>模拟考试</strong><span class="examKey">按 <kbd>C</kbd> 互动</span><span class="examTap">点「互动」参加</span>`;
 sheet.id='examSheet';sheet.setAttribute('aria-labelledby','examTitle');
 sheet.innerHTML=`<header>
  <div class="examBadge">${pencil}</div>
  <div><h2 id="examTitle">模拟考试</h2><div id="examRoom"></div></div>
  <button id="examClose" aria-label="退出考试" title="退出考试">×</button>
 </header>
 <section id="examPaper">
  <div id="examTabs" role="group" aria-label="切换科目"></div>
  <div class="examBody">
   <div id="examType"></div><h3 id="examQuestion" tabindex="-1"></h3>
   <div id="examChoices" role="group" aria-labelledby="examQuestion"></div>
  </div>
  <footer><button id="examPrev">上一题</button><span id="examCount" role="status"></span><button class="examAction" id="examNext"></button></footer>
 </section>
 <section id="examResult" hidden>
  <div id="examGrade"><div><strong id="examScore" tabindex="-1"></strong><div id="examComment"></div></div>
   <div class="examSeal" aria-hidden="true">已阅</div></div>
  <div id="examReview"></div>
  <footer><button id="examRetry">重新答题</button><button class="examAction" id="examLeave">返回教室</button></footer>
 </section>`;
 document.body.append(hint,sheet);
 let room=null,touch=null,idx=0,answers=[],submitted=false;
 const tabs=paper.map((q,i)=>{
    const b=document.createElement('button');
    b.innerHTML=`<span>0${i+1}</span>${q.subject}`;
    b.onclick=()=>show(i);$('examTabs').append(b);
    return b
 });
 function mark(){
    const count=answers.filter(a=>a!==null).length;
    tabs.forEach((b,i)=>{
       b.setAttribute('aria-pressed',String(idx===i));
       b.classList.toggle('answered',answers[i]!==null);
       b.firstChild.textContent=answers[i]===null?'0'+(i+1):'✓'
    });
    for(const [i,b] of [...$('examChoices').children].entries())b.setAttribute('aria-pressed',String(answers[idx]===i));
    $('examCount').textContent='已答 '+count+' / '+paper.length;
    $('examPrev').disabled=idx===0;
    $('examNext').disabled=answers[idx]===null;
    $('examNext').textContent=idx<paper.length-1?'下一题':count===paper.length?'交卷':'继续答题'
 }
 function choose(i){
    answers[idx]=i;mark()
 }
 function show(i){
    idx=i;
    const q=paper[i];
    $('examType').textContent=q.type+'　·　单选题';
    $('examQuestion').textContent=q.question;
    $('examChoices').replaceChildren(...q.choices.map((value,j)=>{
       const b=document.createElement('button'),letter=document.createElement('span');
       letter.textContent=letters[j];b.append(letter,value);b.onclick=()=>choose(j);
       return b
    }));
    mark();sheet.scrollTop=0;
    if(sheet.open)$('examQuestion').focus({preventScroll:true})
 }
 function start(){
    submitted=false;answers=paper.map(()=>null);
    $('examTitle').textContent='模拟考试';$('examPaper').hidden=false;$('examResult').hidden=true;
    show(0)
 }
 function grade(){
    if(submitted||answers.includes(null))return;
    submitted=true;
    const score=paper.filter((q,i)=>answers[i]===q.answer).length;
    $('examPaper').hidden=true;$('examResult').hidden=false;
    $('examTitle').textContent='考试结果';
    $('examScore').textContent='答对 '+score+' / '+paper.length+' 题';
    $('examComment').textContent=['再试一次，留意题目里的细节。','答对了一题，看看另外两题的解析吧。','只差一道，离满分很近了！','全部正确，满分交卷！'][score];
    $('examReview').replaceChildren(...paper.map((q,i)=>{
       const row=document.createElement('article'),right=answers[i]===q.answer;
       row.classList.toggle('correct',right);
       row.innerHTML=`<strong>${right?'✓':'×'}　${q.subject}</strong>
        <span>${right?'答对了':'你选了 '+letters[answers[i]]}　·　答案 ${letters[q.answer]}　${q.choices[q.answer]}</span>
        <p>${q.why}</p>`;
       return row
    }));
    sheet.scrollTop=0;$('examScore').focus({preventScroll:true})
 }
 function next(){
    if(submitted||answers[idx]===null)return;
    if(idx<paper.length-1)show(idx+1);
    else if(answers.includes(null))show(answers.indexOf(null));
    else grade()
 }
 $('examPrev').onclick=()=>{if(idx>0)show(idx-1)};
 $('examNext').onclick=next;$('examRetry').onclick=start;
 $('examLeave').onclick=$('examClose').onclick=()=>sheet.close();
 sheet.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||submitted)return;
    const i=['KeyA','KeyB','KeyC','KeyD'].indexOf(e.code);
    if(i>=0){e.preventDefault();if(!e.repeat)choose(i)}
    if(e.code==='Enter'&&(!e.target.closest('button')||e.target.closest('#examChoices'))){
       e.preventDefault();if(!e.repeat)next()
    }
 });
 let fish=null,cat=null,can=false,timer,visibleUntil=0,lastTarget=null;
 const title=hint.querySelector('strong'),mobileHint=hint.querySelector('.examTap');
 const ripple='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 14q2.5-3 5 0t5 0 5 0 5 0M2 19q2.5-3 5 0t5 0 5 0 5 0M12 2C10 5 9 6 9 8a3 3 0 0 0 6 0c0-2-1-3-3-6Z"/></svg>';
 const paw='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18q7-14 14 0c1 6-5 2-7 2s-8 4-7-2Z"/><ellipse cx="4" cy="10" rx="1.6" ry="2.3"/><ellipse cx="9" cy="5" rx="1.6" ry="2.3"/><ellipse cx="15" cy="5" rx="1.6" ry="2.3"/><ellipse cx="20" cy="10" rx="1.6" ry="2.3"/></svg>';
 function update(){
    const p=$('cover')?null:position();
    let current=p&&locate(p);
    // Jumping or posing in place is not a new room entry.
    if(p&&room&&!current&&p[2]>=room.centre[2]&&p[2]<room.centre[2]+3.2&&locate([p[0],p[1],room.centre[2]])===room)current=room;
    if(sheet.open&&current!==room)sheet.close();
    room=current;
    const action=p&&!room?pond.action:null;
    const ready=action?pond.ready()&&action!=='busy':eligible();
    // Track proximity even while a photo or a petting animation temporarily
    // disables interaction. Only leaving the area rearms the prompt.
    const animal=p&&!room&&!action?nearby():null;
    // A jump, a brief occlusion or switching lenses doesn't count as
    // leaving the cat. Keep the timer independent of button availability.
    const lastHead=typeof lastTarget==='object'?lastTarget?.at:null;
    const stillNear=p&&lastHead&&Math.hypot(p[0]-lastHead.x,p[1]+lastHead.z)<=2&&Math.abs(p[2]-lastHead.y)<2.5;
    const target=action==='busy'?null:action||room||animal||(stillNear?lastTarget:null);
    if(target!==lastTarget){
       if(lastTarget){clearTimeout(timer);visibleUntil=0;lastTarget=null}
       if(target&&ready){
          lastTarget=target;visibleUntil=performance.now()+2000;
          timer=setTimeout(()=>{hint.hidden=true},2000)
       }
    }
    if(animal!==cat||action!==fish){
       fish=action;
       cat=animal;
       title.textContent=fish==='summon'?'水下有动静…':fish==='pat'?'摸摸头':cat?'摸摸猫咪':'模拟考试';
       mobileHint.textContent=fish==='summon'?'点「互动」看看':fish==='pat'?'点「互动」抚摸':cat?'点「互动」抚摸':'点「互动」参加';
       hint.firstElementChild.outerHTML=fish?ripple:cat?paw:book;
       if(touch)touch.innerHTML=(fish?ripple:cat?paw:pencil)+'互动'
    }
    can=!!(ready&&(cat||room||fish));
    const hide=!can||performance.now()>=visibleUntil;
    if(hint.hidden!==hide)hint.hidden=hide;
    if(touch&&touch.disabled===can)touch.disabled=!can
 }
 function interact(){
    if(document.querySelector('dialog[open]')||$('cover'))return;
    update();if(!can)return;
    if(fish){prepare(true);pond.start();update();return}
    const animal=cat;
    prepare(!!animal);
    if(animal){pet(animal);update();return}
    start();
    $('examRoom').textContent=room.wing.replace(/\s/g,'')+' · '+room.floor+' 楼　/　三科单选';
    sheet.showModal();sheet.scrollTop=0;$('examQuestion').focus({preventScroll:true})
 }
 function onTouch(){
    touch=document.createElement('button');touch.id='touchInteract';touch.disabled=!can;
    touch.innerHTML=(fish?ripple:cat?paw:pencil)+'互动';touch.onclick=interact;
    $('touchStick').after(touch)
 }
 sheet.addEventListener('close',()=>{touch?.blur();update();resume()});
 return {update,interact,onTouch,sheet}
}
