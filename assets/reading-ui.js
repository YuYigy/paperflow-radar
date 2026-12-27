(() => {
  'use strict';
  const detail=document.querySelector('.paper-detail'),content=detail?.querySelector('.detail-content');if(!content)return;
  const toc=[...detail.querySelectorAll('.toc a[href]')].map(link=>({link,section:document.getElementById(link.hash.slice(1))})).filter(x=>x.section);
  const bar=document.createElement('div');bar.className='reading-toolbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','解读阅读工具');
  const position=document.createElement('div');position.className='reading-position';const label=document.createElement('span');label.id='reading-position-label';label.textContent='解读页位置 0%';
  const progress=document.createElement('progress');progress.max=100;progress.value=0;progress.setAttribute('aria-labelledby',label.id);position.append(label,progress);
  const jumpLabel=document.createElement('label');jumpLabel.className='reading-jump-label';jumpLabel.textContent='跳到';const jump=document.createElement('select');jump.id='reading-jump';jump.setAttribute('aria-label','跳转到解读章节');
  for(const {link,section}of toc)jump.add(new Option(link.textContent,section.id));jumpLabel.append(jump);
  const focus=document.createElement('button');focus.type='button';focus.id='reading-focus';focus.textContent='专注阅读';focus.setAttribute('aria-pressed','false');
  const size=document.createElement('button');
  size.id='reading-size';size.type='button';size.textContent='大字';
  size.title='放大中英文正文';size.setAttribute('aria-label','大字阅读');
  const pref='paperflow:reading-size:v1:'+new URL(document.body.dataset.prefix||'./',document.baseURI).pathname;
  function scale(large){
    document.body.classList.toggle('large-type',large);
    size.setAttribute('aria-pressed',String(large));
    size.title=large?'恢复正文字号':'放大中英文正文';
  }
  let large=false;
  try {large=localStorage.getItem(pref)==='large';} catch { /* use normal size */ }
  scale(large);
  size.addEventListener('click',()=>{
    large=!large;
    keepReading(()=>scale(large));
    try {if(large)localStorage.setItem(pref,'large');else localStorage.removeItem(pref);}
    catch {size.title='只在本页生效，浏览器未允许保存偏好';}
  });
  bar.append(position,jumpLabel,size,focus);detail.querySelector('.detail-layout').before(bar);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function moveTo(target){target.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});}
  jump.addEventListener('change',()=>{const target=document.getElementById(jump.value);if(target){moveTo(target);const url=new URL(location.href);url.hash=target.id;history.replaceState(null,'',url);}});
  // Anchor the line that is being read, relative to the bottom of the toolbar.
  // Viewport percentages drift when bilingual text wraps, or navigation disappears.
  function rememberLine() {
    const edge=bar.getBoundingClientRect().bottom;
    const rect=content.getBoundingClientRect();
    if(rect.top>edge+18 || rect.bottom<edge+28 || scrollY<1)return null;
    // At a jump destination preserve the section heading and the gap above it.
    const heading=toc.find(x=>content.contains(x.section) &&
      Math.abs(x.section.getBoundingClientRect().top-edge)<27);
    let point=heading?.section;
    if(!point){
      const x=rect.left+rect.width*.31;
      for(const gap of [22,44,74]){
        const y=edge+gap;
        const pos=document.caretPositionFromPoint?.(x,y);
        const range=pos?document.createRange():document.caretRangeFromPoint?.(x,y);
        if(!range)continue;
        if(pos){range.setStart(pos.offsetNode,pos.offset);range.collapse(true);}
        if(range.startContainer.nodeType!==Node.TEXT_NODE || !content.contains(range.startContainer))continue;
        if(range.getBoundingClientRect().height>0){point=range;break;}
      }
    }
    if(!point)point=document.elementFromPoint(rect.left+rect.width/2,edge+24)?.closest('p,li,textarea,select,summary,h2,h3,section');
    if(!point || (point.nodeType && !content.contains(point)))return null;
    const offset=point.getBoundingClientRect().top-edge;
    return ()=>{
      const next=point.getBoundingClientRect();
      if(!next.height)return;
      const inset=(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight;
      const shift=next.top-offset-inset;
      if(Math.abs(shift)>.5)window.scrollBy({top:shift,behavior:'instant'});
    };
  }
  function keepReading(fn) {
    const restore=rememberLine();
    fn();
    restore?.();
    schedule();
  }
  document.getElementById('rail-toggle')?.addEventListener('click',()=>{
    const restore=rememberLine();
    if(restore)requestAnimationFrame(restore);
  },true);
  function toggleFocus(){
    const active=document.body.classList.toggle('focus-reading');
    focus.textContent=active?'退出专注':'专注阅读';
    focus.setAttribute('aria-pressed',String(active));
  }
  focus.addEventListener('click',()=>keepReading(toggleFocus));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&
      document.body.classList.contains('focus-reading')&&!document.querySelector('dialog[open]')){
      keepReading(toggleFocus);
      focus.focus({preventScroll:true});
    }
  });
  let frame=0;
  function update(){
    frame=0;const top=bar.getBoundingClientRect().bottom+24,rect=content.getBoundingClientRect();
    const value=Math.round(Math.max(0,Math.min(100,(top-rect.top)/Math.max(1,rect.height-(innerHeight-top))*100)));
    progress.value=value;label.textContent=`解读页位置 ${value}%`;
    const ordered=toc.filter(x=>!x.section.closest('#note-dock')).map(x=>({...x,y:x.section.getBoundingClientRect().top})).sort((a,b)=>a.y-b.y);
    const current=ordered.filter(x=>x.y<=top+12).at(-1)||ordered[0];
    for(const entry of toc){if(entry.section===current?.section)entry.link.setAttribute('aria-current','location');else entry.link.removeAttribute('aria-current');}
    if(current&&document.activeElement!==jump)jump.value=current.section.id;
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  addEventListener('scroll',schedule,{passive:true});
  document.getElementById('note-pin')?.addEventListener('click',schedule);
  document.getElementById('contents-pin')?.addEventListener('click',schedule);addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(content);new ResizeObserver(schedule).observe(detail);schedule();
})();
