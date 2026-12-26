export function createInbox({people,muted,send,toast,roster,chat,visible,count,read,self,refresh}){
 const $=id=>document.getElementById(id);
 function node(tag,cls,text){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text!=null)e.textContent=text;
    return e
 }
 function button(label,action,cls=''){
    const b=node('button',cls,label);b.type='button';b.onclick=action;return b
 }
 function input(label,limit,value=''){
    const e=node('input');e.placeholder=label;e.setAttribute('aria-label',label);
    e.autocomplete='off';e.maxLength=limit;e.value=value;
    return e
 }
 function row(...items){
    const e=node('div','row pv-row');e.append(...items);return e
 }
 const text=t=>node('span','pv-text',t),hint=t=>node('div','pv-hint',t);
 let previewOpen=document.body.dataset.sport==='local'&&new URLSearchParams(location.search).get('chat')==='private';
 const panel=$('chat'),nav=node('div','pv-tabs'),box=node('div','pv-box'),body=node('div','pv-body');
 const note=node('div','pv-note');note.setAttribute('role','status');
 const pub=button('公共聊天',()=>go('public')),priv=button('私聊 / 小群',()=>go('home'));
 nav.append(pub,priv);box.append(note,body);box.hidden=nav.hidden=true;
 panel.prepend(nav,box);
 const style=node('style');
 style.textContent=`
 #campusLive .pv-tabs{display:flex;gap:4px;background:#eaf1f0;border-radius:12px;padding:3px}
 #campusLive .pv-tabs button{flex:1;font-weight:600;color:#486464;padding:4px}
 #campusLive .pv-tabs [aria-selected=true]{background:white;box-shadow:0 1px 5px #10393621;color:#00695d}
 #campusLive #chat.pv-active>:not(.pv-tabs,.pv-box){display:none!important}
 #campusLive #chat.pv-active{overflow:hidden}
 #campusLive .pv-box,#campusLive .pv-body{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1 1 auto}
 #campusLive .pv-body{height:min(52dvh,445px);overflow:auto;overscroll-behavior:contain}
 #campusLive .pv-body>*{flex:none}
 #campusLive .pv-body .pv-feed{flex:1 1 auto;overflow:auto;min-height:52px;overscroll-behavior:contain;user-select:text}
 #campusLive .pv-note:not(:empty){padding:7px 10px;background:#fff3ce;color:#704510;border-radius:9px}
 #campusLive .pv-note:empty{display:none}
 #campusLive .pv-row{gap:6px;margin:0;align-items:center}
 #campusLive .pv-text{flex:1;min-width:0;overflow-wrap:anywhere;text-align:left}
 #campusLive .pv-title{font-size:15px;font-weight:700}
 #campusLive .pv-hint{font-size:12px;color:#557673;line-height:1.6;overflow-wrap:anywhere}
 #campusLive .pv-body button:not(.primary){color:#00695d;background:#eaf5f2}
 #campusLive .pv-body button:hover{background:#d5ebe6;color:#00554b}
 #campusLive .pv-body button.pv-red{color:#a53e30;background:#fff0ec}
 #campusLive .pv-body .pv-item{display:flex;align-items:center;gap:9px;text-align:left;border-bottom:1px solid #dfebe9;border-radius:0;background:transparent;padding:10px 4px;width:100%}
 #campusLive .pv-dot{display:grid;place-items:center;width:32px;height:32px;flex:none;border-radius:50%;background:#d0eee7;color:#165953;font-weight:700}
 #campusLive .pv-count{background:#b93f36;color:white;font-size:11px;padding:2px 6px;border-radius:16px}
 #campusLive .pv-request{background:#fff3ce;border-radius:12px;color:#60451b;padding:10px}
 #campusLive .pv-request+.pv-request{margin-top:5px}
 #campusLive .pv-card{background:#edf6f4;border-radius:11px;padding:12px;overflow-wrap:anywhere}
 #campusLive .pv-bubble{overflow-wrap:anywhere;white-space:pre-wrap;border-radius:3px 12px 12px 12px;width:fit-content;max-width:88%;padding:8px 11px;margin:3px 0 9px;background:#edf2f3}
 #campusLive .pv-mine{background:#cef2e6;margin-left:auto;border-radius:12px 3px 12px 12px}
 #campusLive .pv-to{color:#076d5a;font-size:12px;font-weight:600;overflow-wrap:anywhere}
 #campusLive .pv-code{font:700 20px monospace;letter-spacing:2px;user-select:all}
 #campusLive .pv-body input[type=checkbox]{flex:none;width:18px;height:18px;accent-color:#00716a}
 #campusLive .pv-body label{display:flex;gap:9px;align-items:center;margin:0;padding:7px 0;cursor:pointer}
 #campusLive #roster .row{margin-bottom:3px;gap:4px}
 #campusLive #roster .row span{overflow-wrap:anywhere;flex:1;min-width:0}
 #campusLive .pv-name{font-size:12px;font-weight:bold;padding:0;color:#00695d;min-height:20px;text-decoration:underline;text-underline-offset:3px}
 #campusLive .pv-line{border-bottom:1px solid #dfebe9;padding:5px 0}
 #campusLive.keyboard #chat.pv-active .pv-tabs{display:none}
 #campusLive.keyboard .pv-body{gap:4px}
 #campusLive.keyboard.compact #chat.pv-active .pv-to{display:none}
 #campusLive.keyboard.compact .pv-body .pv-feed{min-height:28px}
 #campusLive.keyboard #liveCard:has(.pv-active) .tabs{display:none}
 #campusLive .pv-tabs button[aria-selected=false]:hover{background:#d8eae6}
 #campusLive #roster button{min-height:34px}
 #campusLive .pv-tabs button:disabled{opacity:.55}
 @media(max-height:450px){#campusLive .pv-body,#campusLive .pv-box{gap:5px}#campusLive .pv-tabs button{min-height:26px}}
 `;
 $('campusLive').append(style);
 let me='',peers={},rooms=[],requests=[],blocked=[],allow=true,screen='public',rid='',peer='',enabled=false;
 const logs=new Map(),pending=new Map(),drafts=new Map(),unread=new Map(),selected=new Set();
 let createName='',infoTimer,filter='',codeDraft='',titleDraft=null;
 const current=()=>rooms.find(r=>r.id===rid);
 const dm=k=>rooms.find(r=>!r.title&&r.members.some(([id])=>id===k));
 const other=r=>r.members.find(([k])=>k!==me);
 const label=r=>r.title||other(r)?.[1]||'私聊';
 const peerName=k=>people.get(Number(Object.keys(peers).find(uid=>peers[uid]===k)))?.name;
 const isReading=k=>screen==='room'&&rid===k&&visible()&&!document.hidden;
 const total=()=>requests.length+[...unread.values()].reduce((a,b)=>a+b,0);
 function badge(){
    const n=total(),all=count()+n;
    $('unread').textContent=all?' '+all:'';
    priv.textContent='私聊 / 小群'+(n?' · '+n:'');
    pub.textContent='公共聊天'+(count()?' · '+count():'');
    const tab=$('liveCard').querySelector('[data-tab=chat]');
    tab.textContent=all?'聊天 · '+all:'聊天'
 }
 function info(message){
    clearTimeout(infoTimer);note.textContent=message;
    if(!visible()||screen==='public')toast(message);
    infoTimer=setTimeout(()=>note.textContent='',4200)
 }
 function command(...args){
    if(!enabled||!send('private',...args)){info('暂未连接，请稍后再试');return false}
    return true
 }
 function enter(){
    if(screen==='public'){
       read();$('messages').scrollTop=$('messages').scrollHeight
    }else if(screen==='room'){
       unread.delete(rid);scrollEnd()
    }
    badge()
 }
 function go(next,id=rid){
    screen=next;rid=id;note.textContent='';
    if(next==='create'||next==='invite'){selected.clear();filter='';createName=''}
    if(next==='info')titleDraft=null;
    draw();if(visible())enter()
 }
 function avatar(k,name){
    const dot=node('span','pv-dot',name.slice(0,1));
    const uid=Object.keys(peers).find(uid=>peers[uid]===k);
    const color=people.get(+uid)?.color;
    if(color!=null)dot.style.background=$('dyes').children[color]?.querySelector('i')?.style.background||'';
    return dot
 }
 function invite(k){
    if(!enabled||!peerName(k))return toast('同学已离线');
    peer=k;chat();
    const r=dm(k);
    if(r)go('room',r.id);else go('confirm')
 }
 function addInvite(line,key){
    const k=peers[key];
    if(enabled&&k&&!muted.has(key)&&!blocked.includes(k))
       line.append(button('私聊',()=>invite(k)))
 }
 function link(author,key){
    const k=peers[key];
    if(!enabled||!k)return;
    const b=button(author.textContent,()=>invite(k),'pv-name');
    b.title='发起私聊';author.replaceChildren(b)
 }
 function head(title,back='home'){
    const line=row(button('‹ 返回',()=>go(back)),node('div','pv-title pv-text',title));
    body.append(line);return line
 }
 function home(){
    const top=row(node('strong','pv-title pv-text','我的会话'),button('邀请码',()=>go('code')),button('＋ 建群',()=>go('create'),'primary'));
    body.append(top);
    const feed=node('div','pv-feed');body.append(feed);
    for(const q of requests){
       const title=q.name+(q.apply?' 申请加入「'+q.title+'」':q.title?' 邀请你加入「'+q.title+'」':' 想和你私聊');
       const line=row(text(title),button('忽略',()=>command('answer',q.id,'no')),button('接受',()=>command('answer',q.id,'yes'),'primary'));
       line.classList.add('pv-request');feed.append(line)
    }
    for(const r of rooms){
       const item=button('',()=>go('room',r.id),'pv-item');
       const name=label(r),desc=text(name),n=unread.get(r.id);
       desc.append(hint(r.title?'小群 · '+r.members.filter(m=>m[2]).length+' / '+r.members.length+' 在线':other(r)?.[2]?'私聊 · 在线':'私聊 · 暂离'));
       item.append(r.title?node('span','pv-dot','群'):avatar(other(r)[0],name),desc);
       if(n)item.append(node('b','pv-count',n));
       item.append('›');feed.append(item)
    }
    if(!feed.children.length){
       const empty=node('div','pv-card');
       empty.append(node('b','','和同学单独聊聊'),hint('从在线名单或公共消息点昵称发起私聊。对方同意后才能互发消息。'));
       feed.append(empty)
    }
    const setting=node('label'),check=node('input');check.type='checkbox';check.checked=allow;
    check.onchange=()=>{command('allow',check.checked?'yes':'no')};
    setting.append(check,'接收新邀请和入群申请');
    body.append(button('从在线名单发起私聊',()=>$('liveCard').querySelector('[data-tab=people]').click()),setting,
      hint('消息仅发给会话成员，刷新后清空。非端到端加密，请勿发送隐私信息。'))
 }
 function picker(r){
    const creating=screen==='create';
    head(creating?'创建小群':'邀请同学',creating?'home':'info');
    if(creating){
       const name=input('群名（选填）',12,createName);name.oninput=()=>createName=name.value;body.append(name)
    }
    const search=input('搜索在线同学',14,filter);
    const feed=node('div','pv-feed');
    const action=button('',()=>{
       if(creating)command('create',createName,...selected);
       else if(command('invite',rid,...selected))go('room')
    },'primary');
    const limit=creating?11:12-r.members.length;
    function update(){
       action.textContent=creating?(selected.size?'建群并邀请 '+selected.size+' 人':'建群并获取邀请码'):'邀请 '+selected.size+' 人';
       action.disabled=!creating&&!selected.size;
       for(const c of feed.querySelectorAll('input'))c.disabled=!c.checked&&selected.size>=limit
    }
    function list(){
       feed.replaceChildren();
       for(const [uid,p] of people){
          const k=peers[uid];
          if(!k||k===me||blocked.includes(k)||(!creating&&r.members.some(m=>m[0]===k))||!p.name.toLowerCase().includes(filter.toLowerCase()))continue;
          const line=node('label','pv-line'),check=node('input');check.type='checkbox';check.checked=selected.has(k);
          check.onchange=()=>{if(check.checked)selected.add(k);else selected.delete(k);update()};
          line.append(check,avatar(k,p.name),text(p.name));feed.append(line)
       }
       if(!feed.children.length)feed.append(hint('没有符合条件的在线同学'));
       update()
    }
    search.oninput=()=>{filter=search.value;list()};
    body.append(search,feed,hint('最多 12 人 · 需要对方同意 · 全员离线后自动解散'),action);list()
 }
 function manage(r){
    head(r.title?'小群管理':'私聊设置','room');
    const owner=r.title&&r.members[0][0]===me;
    const feed=node('div','pv-feed');body.append(feed);
    if(owner){
       const name=input('群名',12,titleDraft??r.title);name.oninput=()=>titleDraft=name.value;
       feed.append(row(name,button('改名',()=>{command('title',rid,name.value);titleDraft=null})));
       const line=row(button('邀请同学',()=>go('invite')),button(r.code?'换码':'生成邀请码',()=>command('code',rid)));
       if(r.code)line.append(button('停用',()=>command('revoke',rid)));
       line.classList.add('pv-line');feed.append(line);
       if(r.code){
          const copy=button('复制',async()=>{
             try{await navigator.clipboard.writeText(r.code);info('邀请码已复制')}catch{info('可直接选中邀请码复制')}
          });
          feed.append(row(node('span','pv-code',r.code),copy),hint('邀请码仅用于申请，群主同意后才能加入。'))
       }
    }
    for(const [k,name,on] of r.members){
       const line=row(avatar(k,name),text(name+(k===me?'（我）':'')),hint((r.title&&r.members[0][0]===k?'群主 · ':'')+(on?'在线':'暂离')));
       line.classList.add('pv-line');
       if(owner&&k!==me)line.append(button('移出',()=>command('kick',rid,k),'pv-red'));
       feed.append(line)
    }
    if(r.title)feed.append(hint('全员离线后立即解散。群主离开时，在线成员自动接任。'));
    const actions=row(button(r.title?'退出小群':'结束私聊',()=>go('leave'),'pv-red'));
    if(owner)actions.append(button('解散小群',()=>go('close'),'pv-red'));
    body.append(actions)
 }
 function scrollEnd(){const f=$('pvLog');if(f)f.scrollTop=f.scrollHeight}
 function bubble(m){
    const item=node('div');
    if(m.sender!==me)item.append(hint(m.name));
    item.append(node('div','pv-bubble'+(m.sender===me?' pv-mine':''),m.text));return item
 }
 function conversation(r){
    const title=label(r);
    head(title).append(button(r.title?'成员 '+r.members.length:'设置',()=>go('info')));
    const feed=node('div','pv-feed');feed.id='pvLog';feed.setAttribute('role','log');
    feed.append(hint(r.title?'仅本群可见 · 新成员看不到以前的消息':'双方已同意私聊 · 不显示头顶气泡'));
    for(const m of logs.get(rid)||[])feed.append(bubble(m));
    const online=r.members.some(m=>m[0]!==me&&m[2]);
    const form=node('form','row pv-row'),field=input('发给'+title,80,drafts.get(rid)||'');
    field.id='pvWords';field.oninput=()=>drafts.set(rid,field.value);
    const submit=node('button','primary','发送');submit.disabled=field.disabled=!online;
    form.append(field,submit);
    form.onsubmit=e=>{
       e.preventDefault();
       if(online&&field.value.trim()&&command('send',r.id,field.value.trim())){
          pending.set(r.id,field.value);field.value='';drafts.delete(r.id)
       }
    };
    body.append(feed,node('div','pv-to',!online?'暂无其他成员在线，等待加入…':(r.title?'小群 · ':'私聊 · ')+title),form);
    scrollEnd()
 }
 function draw(){
    nav.hidden=!enabled;
    const inside=enabled&&screen!=='public';
    box.hidden=!inside;panel.classList.toggle('pv-active',inside);
    pub.setAttribute('aria-selected',String(!inside));priv.setAttribute('aria-selected',String(inside));
    badge();
    const focus=$('pvWords')&&document.activeElement===$('pvWords');
    body.replaceChildren();
    if(!inside)return;
    const r=current();
    if(screen==='home')home();
    else if(screen==='confirm'){
       head('发起私聊');
       body.append(node('div','pv-card','邀请 '+(peerName(peer)||'已离线的同学')+' 私聊？'),hint('接受前不能发送消息，邀请将在 2 分钟后失效。'),
          button('发送邀请',()=>{go('home');command('dm',peer)},'primary'))
    }else if(screen==='code'){
       head('凭邀请码申请');
       const field=input('输入 6 位邀请码',6,codeDraft);field.oninput=()=>codeDraft=field.value;
       body.append(field,button('申请加入',()=>{go('home');command('apply',field.value);codeDraft=''},'primary'))
    }else if(screen==='create'||screen==='invite')picker(r);
    else if(!r)go('home');
    else if(screen==='room'){conversation(r);if(focus)$('pvWords').focus()}
    else if(screen==='info')manage(r);
    else{
       const close=screen==='close';
       head('确认操作','info');
       body.append(node('div','pv-card',close?'解散后所有成员都将退出，消息会清空。':'退出后会清空本页的会话记录。'),
        button(close?'确认解散':'确认退出',()=>command(close?'close':'leave',rid),'pv-red'))
    }
 }
 function start(){
    let ticket='',pref='yes';
    try{ticket=sessionStorage.getItem('zhyz.dm.ticket')||'';pref=localStorage.getItem('zhyz.dm.allow')||'yes'}catch{}
    send('private','hello',ticket,pref)
 }
 function receive(op,a,b,c,d,e){
    if(op==='ready'){
       if(a!==me){logs.clear();drafts.clear();unread.clear()}
       me=a;enabled=true;
       if(previewOpen){
          previewOpen=false;chat();go('home')
       }
       try{sessionStorage.setItem('zhyz.dm.ticket',b)}catch{}
       draw()
    }else if(op==='peers'){
       peers=a;
       for(const uid of people.keys())if(blocked.includes(peers[uid]))muted.add(uid);
       roster();peopleChanged()
    }else if(op==='state'){
       const fresh=b.some(q=>!requests.some(v=>v.id===q.id));
       rooms=a;requests=b;allow=c;blocked=d;
       try{localStorage.setItem('zhyz.dm.allow',allow?'yes':'no')}catch{}
       for(const map of [logs,drafts,unread])for(const key of map.keys())if(!rooms.some(r=>r.id===key))map.delete(key);
       if(!current()&&['room','info','invite','leave','close'].includes(screen))screen='home';
       for(const uid of people.keys())if(blocked.includes(peers[uid]))muted.add(uid);
       if(fresh)toast('收到新的聊天邀请或申请');
       roster();draw()
    }else if(op==='note'){
       if(pending.has(rid)&&!drafts.has(rid)){
          drafts.set(rid,pending.get(rid));
          if($('pvWords'))$('pvWords').value=drafts.get(rid)
       }
       pending.clear();info(a)
    }
    else if(op==='open'){
       if(visible()&&screen!=='public')go(b==='info'?'info':'room',a);
       else{unread.set(a,1);badge()}
    }else if(op==='joined'){
       if(!isReading(a))unread.set(a,1);
       info('邀请已接受');badge();if(screen==='home')draw()
    }else if(op==='closed'){
       logs.delete(a);drafts.delete(a);unread.delete(a);
       if(a===rid&&['room','info','leave','close','invite'].includes(screen)){go('home');info('会话已结束')}
       badge()
    }else if(op==='message'){
       const r=rooms.find(r=>r.id===a);
       if(!r||blocked.includes(b))return;
       if(b===me)pending.delete(a);
       const list=logs.get(a)||[],m={sender:b,name:c,text:d};
       list.push(m);if(list.length>80)list.shift();logs.set(a,list);
       if(screen==='room'&&a===rid&&$('pvLog')){
          const f=$('pvLog'),tail=f.scrollHeight-f.scrollTop-f.clientHeight<24;
          f.append(bubble(m));if(f.children.length>81)f.children[1].remove();
          if(tail||b===me)scrollEnd()
       }
       if(!isReading(a)&&b!==me){
          unread.set(a,(unread.get(a)||0)+1);toast(r.title?'收到新的小群消息':'收到新的私聊消息');
          badge();if(screen==='home')draw()
       }
    }
 }
 function peopleChanged(){
    if(screen==='create'||screen==='invite'){
       for(const k of selected)if(!peerName(k))selected.delete(k);
       if(!body.contains(document.activeElement))draw()
    }
 }
 function disconnect(){
    pending.clear();enabled=false;peers={};requests=[];rooms=[];screen='public';rid='';unread.clear();note.textContent='';draw()
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&visible())enter()});
 return {receive,enter,start,disconnect,addInvite,link,peopleChanged,badge,
    get privateMode(){return screen!=='public'},
    block(uid,value){if(enabled&&peers[uid])command('block',peers[uid],value?'yes':'no')}
 }
}
