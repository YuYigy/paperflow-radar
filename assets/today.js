"use strict";
(() => {
  const base=new URL('./',document.baseURI),key='paperflow:visits:v1:'+base.pathname;
  const {select, explain, populate, elements} = PaperReadingList;
  const topic = document.getElementById('today-topic'), list = document.getElementById('today-list');
  const ack=document.getElementById('today-ack');let seen=null,blocked=false,view='recommended';
  function readSeen(){try{const raw=localStorage.getItem(key);if(!raw)return null;const value=JSON.parse(raw);if(value.schema!=='paperflow.visits/v1'||!value.records||typeof value.records!=='object'||Array.isArray(value.records)||Object.entries(value.records).some(([id,rev])=>!id||!Number.isInteger(rev)||rev<1))throw Error('invalid');return value;}catch(_){blocked=true;ack.disabled=true;return null;}}
  seen=readSeen();
  function render() {
    const {all:ranked, recommended, pending:ongoing} = select(topic.value);
    const changes = seen ? ranked.filter(r => seen.records[r.record_id] !== r.revision) : [];
    const {authors, profile} = PaperFlowResearch.getState();
    const names = new Set(authors.map(a => a.trim().toLowerCase()));
    const following = changes.filter(r => r.pref.score > 0 ||
      r.i.attributes.authors.some(a => names.has(a.trim().toLowerCase())));
    const group = {recommended, changes, following, continue:ongoing, all:ranked}[view];
    const visible = group.map(r => elements.get(r.record_id));
    const show = new Set(visible);
    for (const card of elements.values()) {
      if (card.hidden === show.has(card)) card.hidden = !card.hidden;
    }
    populate(visible);
    let at = list.querySelector('.card');
    for (const r of group) {
      const card = elements.get(r.record_id);
      if (card !== at) list.insertBefore(card, at);
      at = card.nextElementSibling;
      let hint = card.querySelector('.daily-reason');
      if (!hint) {
        hint = document.createElement('p');
        hint.className = 'daily-reason fine';
        card.prepend(hint);
      }
      const changed = seen && seen.records[r.record_id] !== r.revision;
      const note = changed ? (seen.records[r.record_id] ? ' · 解读已修订' : ' · 新增解读') : '';
      hint.textContent = (view === 'recommended' ? explain(r) : r.reason) + note;
    }
    document.getElementById('today-profile-note').textContent=profile&&[profile.core,profile.explore,profile.include,profile.exclude].some(Boolean)?'已应用本机研究偏好；“全部阅读候选”保留完整列表。':'当前使用默认推荐，可设置核心方向与探索方向。';
    document.getElementById('daily-recommend-count').textContent=String(recommended.length);
    document.getElementById('daily-new-count').textContent=seen?String(changes.length):'—';
    document.getElementById('daily-continue-count').textContent=String(ongoing.length);
    document.getElementById('daily-visit-note').textContent=blocked?'访问存储不可用，已保留原记录并停止写入。':seen?'与上次明确确认的版本比较，只在此浏览器保存。':'首次使用，确认本版后开始记录新增与修订。';
    document.getElementById('today-count').textContent=group.length+' 篇';
    document.getElementById('today-empty').hidden=group.length>0;
    document.getElementById('today-empty-note').textContent=['changes','following'].includes(view)&&!seen?'先点击“记为已查看本版更新”，下次即可发现新增与修订。':view==='following'?'暂无匹配关注的新增与修订；可到研究空间设置方向、关键词或关注作者。':'可以切换方向或浏览全部候选。';
    for(const b of document.querySelectorAll('[data-today-view]'))b.setAttribute('aria-pressed',String(b.dataset.todayView===view));
  }
  document.addEventListener('click',event=>{const button=event.target.closest('[data-today-view]');if(button){view=button.dataset.todayView;render();}const tag=event.target.closest('[data-filter-topic]');if(tag){topic.value=tag.dataset.filterTopic;render();}});
  topic.addEventListener('input',render);
  ack.addEventListener('click',()=>{if(blocked)return;const snapshot={schema:'paperflow.visits/v1',records:Object.fromEntries(select().all.map(r=>[r.record_id,r.revision]))};try{localStorage.setItem(key,JSON.stringify(snapshot));seen=snapshot;render();}catch(_){blocked=true;ack.disabled=true;render();}});
  window.addEventListener('paperflow:discovery-changed',render);
  window.addEventListener('paperflow:reading-changed',render);
  window.addEventListener('paperflow:research-changed',render);
  window.addEventListener('storage',event=>{if(event.key===key||event.key===null){seen=readSeen();render();}});
  render();
  document.getElementById('paper-fallback')?.remove();
})();
