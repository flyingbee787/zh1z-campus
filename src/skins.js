// The picker changes the scene in place. Camera shortcuts remain URL-only.
export function skinPicker(buttons, current, select, halt){
 const dialog=document.createElement('dialog');
 dialog.id='festival';dialog.setAttribute('aria-labelledby','skinTitle');
 dialog.innerHTML=`
 <style>
 #festival{width:min(362px,94vw);box-sizing:border-box;padding:18px;border:1px solid #c5e1e5;border-radius:20px;background:#f7fbfb;color:#193943;box-shadow:0 16px 54px #081e3450;max-height:94dvh;overflow:auto;text-align:left}
 #festival::backdrop{background:#081b354f}
 #festival h2{font:700 20px/32px "Microsoft YaHei",sans-serif;letter-spacing:1px;margin:0 0 14px 3px}
 #festival button{font:600 14px/1.35 "Microsoft YaHei",sans-serif;cursor:pointer;box-sizing:border-box;border:0}
 #festival #festClose{float:right;width:32px;height:32px;border-radius:50%;background:#e7f1f2;color:#284953;font:22px/1 sans-serif;padding:0}
 #festival section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
 #festival section button{border:2px solid transparent;border-radius:14px;position:relative;display:flex;flex-direction:column;align-items:center;padding:18px 1px 12px;gap:10px;color:#253f5b}
 #festival #festNormal{background:#e0f2ec;color:#1b6359}
 #festival #festWinter{background:#e4eefc;color:#315a91}
 #festival #festYear{background:#ffe9de;color:#9e3927}
 #festival section button[aria-pressed=true]{border-color:currentColor}
 #festival section button[aria-pressed=true]::after{content:'✓';position:absolute;top:3px;right:6px;font-size:14px}
 #festival button:focus-visible{outline:2px solid #147b8e;outline-offset:2px}
 @media (hover:hover){#festival button:hover{filter:brightness(.96)}}
 #festival svg{width:32px;height:32px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
 .newYear #touchBar .holidaySwitch,.newYear :is(#walkExit,#tools) button.holidaySwitch{background:linear-gradient(120deg,#a51f28,#872338);color:#ffe298}
 </style>
 <button type="button" id="festClose" aria-label="关闭">×</button>
 <h2 id="skinTitle">皮肤</h2>
 <section>
 <button id="festNormal" type="button" data-skin="none"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="7"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3"/></svg>无皮肤</button>
 <button id="festWinter" type="button" data-skin="winter"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 8 13h4l-6 7h5l-6 6h22l-6-6h5l-6-7h4ZM16 26v4M12 30h8M10 15q4 3 11-1M9 22q6 1 12-3"/></svg>圣诞</button>
 <button id="festYear" type="button" data-skin="year"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 3h8M16 3v4M10 7h12M10 23h12M16 23v6M13 26v3m6-3v3"/><rect x="5" y="7" width="22" height="16" rx="8"/><ellipse cx="16" cy="15" rx="5" ry="8"/></svg>新年</button>
 </section>`;
 document.body.append(dialog);
 const choices=[...dialog.querySelectorAll('[data-skin]')];
 function sync(){
    const active=current();
    for(const option of choices)option.setAttribute('aria-pressed',String(option.dataset.skin===active));
    for(const node of buttons){
       node.setAttribute('aria-pressed',String(active!=='none'));
       node.classList.toggle('active',active!=='none');
    }
 }
 for(const node of buttons){
    node.innerHTML='<svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m8 3-6 4 3 5 2-1v10h10V11l2 1 3-5-6-4a4 4 0 0 1-8 0Z"/></svg><span>皮肤</span>';
    node.setAttribute('aria-haspopup','dialog');node.setAttribute('aria-controls',dialog.id);
    node.title='选择皮肤';
    node.onclick=()=>{
       halt();sync();dialog.showModal();
       choices.find(option=>option.dataset.skin===current()).focus({preventScroll:true})
    }
 }
 dialog.addEventListener('keydown',event=>event.stopPropagation());
 dialog.onclick=event=>{
    const button=event.target.closest('button');
    if(event.target===dialog||button?.id==='festClose')dialog.close();
    if(button?.dataset.skin){dialog.close();select(button.dataset.skin)}
 };
 sync();
 return {dialog,sync}
}
