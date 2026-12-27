/* §2.8 / §3.6. Navigation and reading cues reuse existing storage APIs.
   Do not log searches, mark a visit as reading or store a copy of a note. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const body = document.body;
  const root = new URL(body.dataset.prefix || './',document.baseURI);
  const mobile = matchMedia('(max-width: 900px)');
  const shade = one('.rail-shade'), rail = $('app-rail'), toggle = $('rail-toggle');
  const menu = $('mobile-menu'), holder = one('.desk-body');
  body.classList.add('has-desk');
  let collapsed = false;
  function showMenu(open) {
    const drawer = mobile.matches && open;
    body.classList.toggle('drawer-open',drawer);
    body.classList.toggle('rail-collapsed',!mobile.matches && collapsed);
    menu.setAttribute('aria-expanded',String(drawer));
    shade.hidden = !drawer;
    holder.inert = drawer;
    rail.inert = mobile.matches ? !drawer : collapsed;
    if (drawer) {
      rail.setAttribute('role','dialog');
      rail.setAttribute('aria-modal','true');
      rail.querySelector('[data-close-menu]').focus();
      rail.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
    } else {
      rail.removeAttribute('role');
      rail.removeAttribute('aria-modal');
    }
    toggle.setAttribute('aria-expanded',String(!collapsed));
    toggle.title = collapsed ? '展开侧栏' : '收起侧栏';
    toggle.setAttribute('aria-label',toggle.title);
  }
  function dismiss() {
    showMenu(false);
    if (mobile.matches) menu.focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>{collapsed=!collapsed; showMenu(false);});
  menu.addEventListener('click',()=>showMenu(true));
  for (const close of all('[data-close-menu]')) close.addEventListener('click',dismiss);
  rail.addEventListener('click',e=>{
    if (mobile.matches && e.target.closest('a')) dismiss();
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && body.classList.contains('drawer-open')) {
      e.preventDefault();
      dismiss();
    } else if (e.key==='Tab' && body.classList.contains('drawer-open')) {
      const stops = Array.from(rail.querySelectorAll('a,button,summary')).filter(n=>n.getClientRects().length);
      const first=stops[0],last=stops.at(-1);
      if (e.shiftKey && document.activeElement===first){e.preventDefault(); last.focus();}
      if (!e.shiftKey && document.activeElement===last){e.preventDefault(); first.focus();}
    }
  });
  mobile.addEventListener('change',()=>showMenu(false));
  showMenu(false);
  const current = rail.querySelector('[aria-current]');
  if (!mobile.matches && current) {
    const r = current.getBoundingClientRect(), view = $('rail-nav').getBoundingClientRect();
    if (r.bottom>view.bottom || r.top<view.top) current.scrollIntoView({block:'nearest'});
  }
  for (const group of all('.rail-more')) group.addEventListener('toggle',event=>{
    if (group.open && group.contains(document.activeElement) && event.isTrusted)
      group.scrollIntoView({block:'nearest'});
  });

  function count(key,value) {
    const node=one('[data-count="'+key+'"]');
    if (node) {node.hidden=!value;node.textContent=String(value);}
  }
  function syncProgress() {
    try {
      const list=window.PaperFlow.getReadingEntries();
      for (const node of all('[data-queue]'))
        node.textContent=String(list.filter(entry=>entry.status===node.dataset.queue).length);
      count('workspace',list.length);
      const warning=one('.desk-progress-note');
      if(warning) warning.hidden=true;
    } catch {
      count('workspace',0);
      for (const node of all('[data-queue]')) node.textContent='—';
      const warning=one('.desk-progress-note');
      if(warning) warning.hidden=false;
    }
  }
  function syncCompare() {
    count('compare',window.PaperFlowResearch?.getState()?.compare?.length || 0);
  }
  syncProgress();
  syncCompare();
  window.addEventListener('paperflow:reading-changed',syncProgress);
  window.addEventListener('paperflow:research-changed',syncCompare);
  window.addEventListener('pageshow',e=>{
    if (e.persisted) {showMenu(false);syncProgress();syncCompare();}
  });

  const searchBox=one('.desk-search input[type=search]');
  if (searchBox) {
    const narrow=matchMedia('(max-width:360px)');
    const hint=searchBox.placeholder;
    const hintForWidth=()=>{searchBox.placeholder=narrow.matches?'搜题名或作者':hint;};
    narrow.addEventListener('change',hintForWidth);
    hintForWidth();
  }
  const otherSearch=$('desk-search');
  function searchCatalog(){
    const to=new URL('catalog/',root);
    const query=otherSearch.value.trim();
    if (query) to.searchParams.set('q',query);
    location.assign(to);
  }
  if (otherSearch) {
    otherSearch.addEventListener('keydown',e=>{
      if (e.key==='Enter' && !e.isComposing && e.keyCode!==229) {
        e.preventDefault();
        searchCatalog();
      }
    });
    one('[data-global-submit]').addEventListener('click',searchCatalog);
  }

  const extra=$('filter-extra');
  if (extra) {
    const trigger=one('.filter-trigger'), finish=one('[data-finish-filter]');
    const home=$('home-guide'), controls=one('.desk-filter');
    const query=$('search')||$('catalog-search');
    const reset=$('reset-filters')||$('catalog-reset');
    const parameterLinks=all('[data-transfer-query]');
    const paths = new Map(parameterLinks.map(link=>[link,link.href]));
    const header=one('.site-header');
    function openFilters(open) {
      extra.hidden=!open;
      trigger.setAttribute('aria-expanded',String(open));
      if (open && trigger.getBoundingClientRect().bottom+200>innerHeight)
        trigger.scrollIntoView({block:'start'});
    }
    openFilters(false);
    trigger.addEventListener('click',()=>openFilters(extra.hidden));
    extra.addEventListener('keydown',e=>{
      if (e.key==='Escape' && !e.defaultPrevented) {
        e.stopPropagation();
        openFilters(false);trigger.focus();
      }
    });
    function revealResults() {
      const target = home ? $('research') : controls;
      if (target && (target.getBoundingClientRect().top < header.offsetHeight ||
          target.getBoundingClientRect().top > innerHeight / 3)) {
        target.scrollIntoView({block:'start'});
      }
    }
    // Binding of search and filter controls is owned by filter.js or catalog.js.
    // Wait until their synchronous apply handler has completed before measuring.
    finish.addEventListener('click',()=>requestAnimationFrame(()=>{
      openFilters(false);trigger.focus({preventScroll:true});revealResults();
    }));
    one('[data-search-submit]').addEventListener('click',()=>requestAnimationFrame(revealResults));
    query.addEventListener('keydown',e=>{
      if (e.key==='Enter' && !e.isComposing && e.keyCode!==229)
        requestAnimationFrame(()=>{if (PaperSearchControls.value(query)===query.value.trim()) revealResults();});
    });
    one('[data-restart-search]')?.addEventListener('click',()=>{
      reset.click();query.focus();revealResults();
    });
    function syncFilters(restore=false){
      const edits = Array.from(extra.querySelectorAll('input:not(.select-search-input),select'));
      const active=edits.filter(field=>PaperSearchControls.value(field));
      const total=one('[data-filter-total]');
      total.hidden=!active.length;
      total.textContent=String(active.length);
      trigger.classList.toggle('is-set',Boolean(active.length));
      const term=PaperSearchControls.value(query);
      for (const [link,original] of paths){
        const url=new URL(original);
        if(term) url.searchParams.set('q',term);
        if(link.closest('.desk-result-status'))link.hidden=!term;
        link.href=url.href;
      }
      const chips=controls.querySelector('.active-filters');
      if(home) {
        const filtered=Boolean(term || active.length || !reset.hidden);
        body.classList.toggle('has-query',filtered);
        one('.desk-heading h1').textContent=filtered?'筛选结果':'学习首页';
        if (restore && location.hash==='#research' && !scrollY) requestAnimationFrame(revealResults);
      }
      controls.classList.toggle('has-chips',Boolean(chips?.childElementCount));
      if(restore && active.some(field=>field.id!=='catalog-review'||field.value!=='yes'))
        openFilters(true);
    }
    document.addEventListener('paperflow:filters-restored',()=>syncFilters(true));
    for (const name of ['paperflow:library-filtered','paperflow:catalog-filtered'])
      document.addEventListener(name,()=>syncFilters(false));
    // Keep in-document anchors pointing at the current, possibly filtered document.
    if(home && location.hash==='#research' && !scrollY && !window.navigation?.currentEntry?.getState?.()?.paperflowReturn) requestAnimationFrame(revealResults);

  }

  // On the reading page use the original editor in the side pane, never duplicate it.
  // Keep the originating list in its own tab's history. A strict no-referrer
  // policy can hide the previous URL, even for an internal document.
  const back=$('return-to-list'), nav=window.navigation;
  function localList(href) {
    if (!href) return null;
    let url;
    try {url=new URL(href);} catch {return null;}
    if (url.origin!==root.origin || !url.pathname.startsWith(root.pathname)) return null;
    const path=url.pathname.slice(root.pathname.length);
    return /^(?:index\.html|(?:today|workspace|explore|catalog|conferences|compare|authors|versions|research|triage|reader|discovery|archive)(?:\/|\.html))?$/.test(path) ? url : null;
  }
  if (localList(location.href) && nav?.updateCurrentEntry) {
    // The catalog arrives asynchronously. Restore a link only when going back
    // to the very same list, and only before the reader starts interacting.
    const marker=nav.currentEntry?.getState?.()?.paperflowReturn;
    if(marker?.from===location.href && Number.isFinite(marker.offset) &&
        performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
      const cancel=new AbortController();
      const options={signal:cancel.signal,passive:true};
      for(const type of ['pointerdown','wheel','touchstart','keydown'])
        window.addEventListener(type,()=>cancel.abort(),options);
      function restoreRow(){
        if(cancel.signal.aborted||location.href!==marker.from)return;
        const link=all('main a[href]').find(el=>el.pathname===marker.to &&
          el.origin===root.origin && el.getClientRects().length);
        if(!link)return;
        const offset=Math.min(innerHeight-110,Math.max(76,marker.offset));
        const delta=link.getBoundingClientRect().top-offset;
        if(Math.abs(delta)>3)window.scrollBy({top:delta,behavior:'instant'});
        cancel.abort();
      }
      const afterLayout=()=>requestAnimationFrame(()=>requestAnimationFrame(restoreRow));
      document.addEventListener('paperflow:catalog-filtered',afterLayout,options);
      window.addEventListener('pageshow',afterLayout,options);
      window.setTimeout(()=>cancel.abort(),15000);
    }
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href]');
      if(!link||link.target==='_blank'||event.defaultPrevented||event.button||
          event.shiftKey||event.metaKey||event.ctrlKey||event.altKey) return;
      const to=new URL(link.href);
      if(to.origin!==root.origin || !to.pathname.startsWith(root.pathname+'items/'))return;
      // Preserve the URL and the intended destination without a separate search log.
      const current=nav.currentEntry;
      try {
        nav.updateCurrentEntry({state:{...current.getState(),paperflowReturn:{
          from:location.href, to:to.pathname, offset:Math.round(link.getBoundingClientRect().top)
        }}});
      } catch { /* The browser's Back button still works. */ }
    });
  }
  if (back) {
    const historyEntries=nav?.entries?.()||[];
    let idx=(nav?.currentEntry?.index??0)-1;
    while(idx>=0 && historyEntries[idx]?.sameDocument)idx--;
    const previous=historyEntries[idx], origin=previous?.getState?.()?.paperflowReturn;
    const from=(origin?.to===location.pathname && localList(origin.from)) ||
      localList(previous?.url) || localList(document.referrer);
    if(from) {
      back.href=from.href;
      if (previous && (origin?.from===from.href || previous.url===from.href)) {
        back.addEventListener('click',event=>{
          if (event.defaultPrevented || event.altKey || event.shiftKey || event.metaKey ||
              event.ctrlKey || event.button!==0) return;
          const destination=nav.entries().find(entry=>entry.key===previous.key);
          if(!destination || destination.index>=nav.currentEntry.index)return;
          event.preventDefault();
          history.go(destination.index-nav.currentEntry.index);
        });
      }
    }
  }
  const note=$('personal-note'), dock=$('note-dock'), openNote=$('note-pin');
  if (dock && note && openNote) {
    const anchor=document.createComment('Original note editor position');
    note.before(anchor);
    const wide = matchMedia('(min-width: 1100px)');
    const tabs=one('.detail-aside');
    function pin(on,focus=false) {
      const pinned=on && wide.matches && !body.classList.contains('focus-reading');
      if(pinned && !dock.contains(note))dock.append(note);
      if(!pinned && dock.contains(note))anchor.after(note);
      openNote.setAttribute('aria-pressed',String(pinned));
      $('contents-pin').setAttribute('aria-pressed',String(!pinned));
      tabs.classList.toggle('editing-alongside',pinned);
      dock.hidden=!pinned;
      if(focus || !pinned) tabs.scrollTop=0;
      if(focus && pinned) {
        $('reading-note').focus({preventScroll:true});
        const field=$('reading-note');
        const top=one('.reading-toolbar').offsetHeight+one('.site-header').offsetHeight;
        if(field.getBoundingClientRect().bottom>innerHeight-24 && $('overview').getBoundingClientRect().top>top+20)
          $('overview').scrollIntoView({block:'start',behavior:'instant'});
        const frame=tabs.getBoundingClientRect();
        if(field.getBoundingClientRect().top>frame.bottom-80)tabs.scrollTop=field.getBoundingClientRect().top-frame.top-70;
      }
    }
    openNote.addEventListener('click',()=>pin(true,true));
    $('contents-pin').addEventListener('click',()=>pin(false));
    wide.addEventListener('change',()=>pin(false));
    one('.detail-aside .toc')?.addEventListener('click',e=>{
      if(e.target.closest('a')?.hash==='#personal-note')pin(false);
    });
    document.addEventListener('click',e=>{
      if(e.target.closest('#study-draft,#reading-focus') || e.target.closest('a')?.hash==='#personal-note')
        pin(false);
    },true);
    document.addEventListener('change',e=>{
      if(e.target.id==='reading-jump' && e.target.value==='personal-note')pin(false);
    },true);
    window.addEventListener('hashchange',()=>{if (location.hash==='#personal-note') pin(false);});
  }
})();
