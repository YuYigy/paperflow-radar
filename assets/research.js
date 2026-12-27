"use strict";
(() => {
  const base=new URL(document.body.dataset.prefix||'./',document.baseURI), key='paperflow:research:v1:'+base.pathname;
  const schema='paperflow.research-workspace/v1', $=id=>document.getElementById(id);
  const stamp=()=>new Date().toISOString(), empty=()=>({schema,profile:{core:'',explore:'',include:'',exclude:'',mode:'core',updated_at:'1970-01-01T00:00:00.000Z'},compare:[],authors:[],questions:[]});
  let state=empty(),blocked=false,items=[],catalog=[];
  const string=(s,n)=>typeof s==='string'&&s.length<=n, date=s=>string(s,40)&&/^\d{4}-\d\d-\d\dT/.test(s)&&Number.isFinite(Date.parse(s));
  const id=s=>string(s,200)&&/^[a-zA-Z0-9_-]+$/.test(s), unique=a=>new Set(a).size===a.length;
  function validate(v){
    const p=v?.profile?{mode:'core',...v.profile}:null;
    if(v?.schema!==schema||!p||!['core','explore'].includes(p.mode)||!['core','explore','include','exclude'].every(k=>string(p[k],500))||!date(p.updated_at)||!Array.isArray(v.compare)||v.compare.length>4||!v.compare.every(id)||!unique(v.compare)||!Array.isArray(v.authors)||v.authors.length>500||!v.authors.every(a=>string(a,160)&&a.trim())||!Array.isArray(v.questions)||v.questions.length>1000)throw Error('备份格式或数量不符合要求');
    const questions=v.questions.map(value=>{const q={evidence:'',...value};
      if(!id(q.id)||!string(q.title,300)||!q.title.trim()||!['hypothesis','evidence','gaps','next'].every(k=>string(q[k],5000))||!['idea','reading','testing','closed'].includes(q.status)||!date(q.updated_at)||!Array.isArray(q.records)||q.records.length>100||!q.records.every(r=>id(r.record_id)&&Number.isInteger(r.revision)&&r.revision>0)||!unique(q.records.map(r=>r.record_id)))throw Error('问题记录格式不正确');
      return {id:q.id,title:q.title,hypothesis:q.hypothesis,evidence:q.evidence,gaps:q.gaps,next:q.next,status:q.status,updated_at:q.updated_at,records:q.records.map(r=>({record_id:r.record_id,revision:r.revision}))};
    });
    if(!unique(questions.map(q=>q.id)))throw Error('问题编号重复');
    return {schema,profile:Object.fromEntries(['core','explore','include','exclude','mode','updated_at'].map(k=>[k,p[k]])),compare:[...v.compare],authors:[...new Map(v.authors.map(a=>[a.trim().toLowerCase(),a.trim()])).values()],questions};
  }
  (window.PaperFlowBackupAdapters ||= {}).research={key,schema,label:'研究偏好、作者与选题',validate:validate,empty:()=>(empty())};
  function message(text){const node=$('research-status')||$('app-notice');if(node){node.textContent=text;node.hidden=false;}}
  const profileDraft = $('profile-form') ? PaperDraftGuard.watch($('profile-form'), message) : null;
  const questionDraft = $('question-form') ? PaperDraftGuard.watch($('question-form'), message) : null;
  let stored;
  function read(){blocked=false;try{const raw=localStorage.getItem(key);stored=raw;state=raw===null?empty():validate(JSON.parse(raw));}catch(_){blocked=true;state=empty();message('研究空间存储不可用或格式损坏。已停止写入并保留原始数据；请先导出备份检查。');}}
  function save(next) {
    if (blocked) { message('存储不可用，未覆盖原始数据。'); return false; }
    try {
      next=validate(next);
      if (localStorage.getItem(key) !== stored) {
        read();
        window.dispatchEvent(new Event('paperflow:research-changed'));
        message('另一页刚更新了记录。已保留草稿，请核对后再保存。');
        return false;
      }
      const raw=JSON.stringify(next);
      localStorage.setItem(key,raw);
      stored=raw;
      state=next;
      window.dispatchEvent(new Event('paperflow:research-changed'));
      return true;
    } catch (_) {
      message('保存未完成。请检查输入长度、数量或浏览器存储空间。');
      return false;
    }
  }
  const copy=()=>JSON.parse(JSON.stringify(state));
  function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function button(text,action,value){const n=el('button',text);n.type='button';n.dataset[action]=value;return n;}
  const paperTitle=i=>i.title_zh||i.title||i.record_id;
  function paperLink(i){const n=el('a',paperTitle(i));n.href=new URL('items/'+encodeURIComponent(i.record_id)+'.html',base);return n;}
  function sourceLink(url,label){const n=el('a',label);try{const u=new URL(url);if(u.protocol==='https:'||u.protocol==='http:'){n.href=u.href;n.rel='noreferrer';}}catch(_){}return n;}
  function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  const words=s=>s.toLowerCase().split(/[,，;；\n]/).map(s=>s.trim()).filter(Boolean);
  function preference(item){const p=state.profile,text=[item.title,item.title_zh,item.summary_zh,...(item.topics||[])].join(' ').toLowerCase();const core=!!p.core&&(item.topics||[]).includes(p.core),explore=!!p.explore&&(item.topics||[]).includes(p.explore),hits=words(p.include).filter(w=>PaperAttributes.keywordMatch([text], w));return {score:(core?(p.mode==='core'?6:3):0)+(explore?(p.mode==='explore'?6:3):0)+Math.min(hits.length,5)*2,excluded:words(p.exclude).some(w=>PaperAttributes.keywordMatch([text], w)),reason:[core?'核心方向':'',explore?'探索方向':'',hits.length?'匹配：'+hits.slice(0,3).join('、'):''].filter(Boolean).join(' · ')};}
  window.PaperFlowResearch=Object.freeze({version:1,preference,getState:copy});
  read();
  function syncButtons(){for(const b of document.querySelectorAll('[data-compare]')){const yes=state.compare.includes(b.dataset.compare);b.textContent=yes?'已加入对比':'加入对比';b.setAttribute('aria-pressed',String(yes));}if($('compare-count'))$('compare-count').textContent=String(state.compare.length);}
  function metricText(i){return i.metrics?.length?i.metrics.map(m=>`${m.name}：${m.value} ${m.unit}\n条件：${m.conditions||'待补充'}；依据：${m.basis||'待补充'}\n定位：${m.locator||'待补充'}\n来源：${m.source_url||i.source_url}`).join('\n\n'):'未提供经过核对的结构化指标；不据此比较性能优劣。';}
  function sections(i){return [['研究重点',i.summary_zh||'暂无解读'],['来源事实',(i.facts||[]).map(f=>f.text+'（'+f.locator+'）').join('\n')||'待补充'],['指标与实验条件',metricText(i)],['AI 研究启发',(i.ai_inference||[]).join('\n')||'未提供'],['证据缺口',(i.missing_evidence||[]).join('\n')||'待全文核查']];}
  function selected(){return state.compare.map(id=>items.find(i=>i.record_id===id)).filter(Boolean);}
  function renderCompare(){const host=$('compare-list');if(!host)return;host.replaceChildren();if(state.compare.length<2)host.append(el('p','请从精选解读或论文详情选入 2–4 篇论文。','fine'));for(const id of state.compare){const i=items.find(i=>i.record_id===id),card=el('article',undefined,'comparison-card');card.append(button('移出对比','removeCompare',id));if(!i){card.append(el('p','此论文已不在当前公开版本中：'+id));host.append(card);continue;}const h=el('h3');h.append(paperLink(i));card.append(h,el('p',`${i.venue_info.abbr} · ${i.venue_info.rank_label} · ${i.published_at||'日期待查'}`,'fine'),el('p',`证据：${i.evidence_status} · 修订 ${i.revision}`,'fine'));for(const [title,text] of sections(i))card.append(el('h4',title),el('p',text,'preserve-lines'));for(const f of i.facts||[])card.append(sourceLink(f.source_url,'事实来源 · '+f.locator));card.append(sourceLink(i.source_url,'原始来源'));host.append(card);}}
  function loadProfile(){if(!$('profile-form'))return;for(const field of ['core','explore','include','exclude','mode']){const node=$('profile-'+field),value=state.profile[field];if(node.tagName==='SELECT'&&value&&![...node.options].some(o=>o.value===value))node.add(new Option(value,value));node.value=value;}profileDraft.bind(state.profile);}
  const normalized=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  let authorLoad;
  function loadAuthors() {
    if (authorLoad) return;
    authorLoad = Promise.allSettled([PaperFlow.getReadingIndex(), PaperCatalogData.load()]).then(([local, pages]) => {
      if (local.status === 'fulfilled') items = local.value;
      if (pages.status === 'fulfilled') catalog = pages.value.papers;
      if (local.status === 'rejected' || pages.status === 'rejected') {
        message('部分题录加载失败，匹配范围不完整。可以刷新页面重试。');
      }
      authorLoad = true;
      renderAuthors();
    });
  }
  function renderAuthors(){
    const host=$('author-list');if(!host)return;host.replaceChildren();
    if (state.authors.length && authorLoad !== true) {
      host.append(el('p', '正在核对 ' + state.authors.length + ' 位作者的题录…', 'fine'));
      loadAuthors();
      return;
    }
    if(!state.authors.length)host.append(el('p','还没有关注作者。可在论文详情直接关注，也可在上方输入完整署名。','fine'));for(const name of state.authors){const panel=el('section',undefined,'author-group'),h=el('h3',name);panel.append(h,button('取消关注','unfollow',name));const merged=new Map();for(const i of [...items,...catalog]){if((i.authors||[]).some(a=>typeof a==='string'&&normalized(a)===normalized(name))){const k=(i.doi||i.record_id||i.source_url||i.title).toLowerCase();if(!merged.has(k))merged.set(k,i);}}const matches=[...merged.values()].sort((a,b)=>(b.published_at||b.date||'').localeCompare(a.published_at||a.date||''));panel.append(el('p',matches.length?'本站匹配 '+matches.length+' 条；同名身份待核对。':'当前收录范围内尚无匹配结果。','fine'));const list=el('ul',undefined,'topic-papers');for(const i of matches.slice(0,30)){const li=el('li');li.append(items.includes(i)?paperLink(i):sourceLink(i.source_url,paperTitle(i)),el('span',(i.published_at||i.date||'日期待查')+' · '+(items.includes(i)?'已审核解读':'题录，未精读'),'fine'));list.append(li);}if(matches.length>30)panel.append(el('p','此处显示最近 30 条，可到刊会题录继续按作者检索。','fine'));panel.append(list);host.append(panel);}}
  const statusLabels={idea:'初步问题',reading:'查阅证据',testing:'准备验证',closed:'暂告一段落'};
  function renderQuestions(){const host=$('question-list');if(!host)return;host.replaceChildren();if(!state.questions.length)host.append(el('p','先记下一个值得继续追问的问题。','fine'));for(const q of [...state.questions].sort((a,b)=>b.updated_at.localeCompare(a.updated_at))){const card=el('article',undefined,'question-card');card.append(el('p',statusLabels[q.status]+' · '+q.updated_at.slice(0,10),'fine'),el('h3',q.title));for(const [label,text] of [['个人假设',q.hypothesis],['支持与反对证据',q.evidence],['证据缺口',q.gaps],['下一步验证',q.next]])if(text)card.append(el('h4',label),el('p',text,'preserve-lines'));for(const r of q.records){const i=items.find(i=>i.record_id===r.record_id),p=el('p');if(i)p.append(paperLink(i),el('span',i.revision===r.revision?' · 修订 '+r.revision:' · 解读已修订，请重新核对关联证据','fine'));else p.textContent='关联论文暂不在公开版本：'+r.record_id;card.append(p);}const actions=el('div',undefined,'actions');actions.append(button('编辑','editQuestion',q.id),button('删除','deleteQuestion',q.id));card.append(actions);host.append(card);}}
  function render(){syncButtons();renderCompare();renderAuthors();renderQuestions();}
  function follow(name){name=name.trim();if(!name)return;const next=copy();if(!next.authors.some(a=>normalized(a)===normalized(name)))next.authors.push(name);if(!save(next))return false;message('已关注 '+name+'。可在“关注作者”页查看匹配论文。');return true;}
  let editingPapers = new Map();
  const picker = $('question-records') ? PaperPicker.attach('question', $('question-records')) : null;
  function clearQuestion(){
    editingPapers.clear();
    $('question-form').reset();
    $('question-id').value='';
    for (const option of $('question-records').options) option.selected=false;
    picker.reset();
    questionDraft.bind();
  }
  document.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.compare){const next=copy();if(next.compare.includes(d.compare))next.compare=next.compare.filter(i=>i!==d.compare);else if(next.compare.length>=4){message('最多对比 4 篇，请先在“论文对比”页移出一篇。');return;}else next.compare.push(d.compare);if(save(next))message('对比清单已更新，可在“论文对比”页查看。');}
    if(d.removeCompare){const next=copy();next.compare=next.compare.filter(i=>i!==d.removeCompare);save(next);}
    if(d.follow)follow(d.follow);
    if(d.unfollow){const next=copy();next.authors=next.authors.filter(a=>a!==d.unfollow);save(next);}
    if(d.editQuestion){const q=state.questions.find(q=>q.id===d.editQuestion);if(!q||!questionDraft.discard())return;for(const k of ['id','title','hypothesis','evidence','gaps','next'])$('question-'+k).value=q[k];$('question-state').value=q.status;const select=$('question-records');for(const r of q.records)if(![...select.options].some(o=>o.value===r.record_id))select.add(new Option('已撤下：'+r.record_id,r.record_id));for(const o of select.options)o.selected=q.records.some(r=>r.record_id===o.value);editingPapers=new Map(q.records.map(r=>[r.record_id,r.revision]));picker.reset();questionDraft.bind(q);message('正在编辑已保存的问题。');$('question-title').focus();}
    if(d.deleteQuestion&&($('question-id').value!==d.deleteQuestion||questionDraft.discard())&&confirm('删除这个研究问题？可先导出备份。')){const next=copy();next.questions=next.questions.filter(q=>q.id!==d.deleteQuestion);if(save(next)&&$('question-id').value===d.deleteQuestion)clearQuestion();}
  });
  $('profile-form')?.addEventListener('submit',event=>{
    event.preventDefault();
    if(profileDraft.moved(state.profile) &&
       !confirm('其他标签页已更改偏好。确定使用本页设置覆盖最新偏好吗？取消可继续编辑。')){
      message('本页的设置已保留，尚未覆盖另一页的偏好。');return;
    }
    const next=copy();
    next.profile=Object.fromEntries(['core','explore','include','exclude','mode'].map(k=>[k,$('profile-'+k).value.trim()]));
    next.profile.updated_at=stamp();
    if(save(next)){ loadProfile();message('研究偏好已保存，推荐阅读将按新偏好排序。'); }
  });
  $('profile-reset')?.addEventListener('click',()=>{
    if(!profileDraft.discard() || !confirm('确定将已保存的推荐偏好恢复为默认值吗？'))return;
    const next=copy();
    next.profile={...empty().profile,updated_at:stamp()};
    if(save(next)){loadProfile();message('已恢复默认推荐。');}
  });
  $('author-form')?.addEventListener('submit',event=>{
    event.preventDefault();
    if(follow($('author-name').value)) $('author-name').value='';
  });
  $('question-cancel')?.addEventListener('click',()=>{
    if(questionDraft.discard()){ clearQuestion();message('可以填写新的问题。'); }
  });
  $('question-form')?.addEventListener('submit',event=>{
    event.preventDefault();
    const next=copy(),id=$('question-id').value,prior=next.questions.find(q=>q.id===id);
    const action=id ? questionDraft.copyOnConflict(prior) : 'same';
    if(action==='keep')return;
    const qid=(!id || action==='copy')?crypto.randomUUID():id;
    const q={id:qid,title:$('question-title').value.trim(),hypothesis:$('question-hypothesis').value,
      evidence:$('question-evidence').value,gaps:$('question-gaps').value,next:$('question-next').value,
      status:$('question-state').value,updated_at:stamp(),records:[...$('question-records').selectedOptions].map(o=>({
        record_id:o.value,revision:editingPapers.get(o.value)||items.find(i=>i.record_id===o.value)?.revision||1
      }))};
    next.questions=next.questions.filter(q=>q.id!==qid);next.questions.push(q);
    if(save(next)){clearQuestion();message(action==='copy'?'已另存为新问题，另一份记录保持原样。':'研究问题已保存。');}
  });
  const md=s=>String(s).replace(/[\\`*_{}\[\]<>#|]/g,'\\$&');
  $('compare-clear')?.addEventListener('click',()=>{const next=copy();next.compare=[];save(next);});
  $('compare-export')?.addEventListener('click',()=>{if(selected().length<2){message('请先选择至少 2 篇论文。');return;}download('paperflow-comparison.md','# 论文证据对比\n\n缺少统一条件时，不据此判断性能优劣。\n\n'+selected().map(i=>'## '+md(paperTitle(i))+'\n\n'+md(i.venue_info.abbr+' · '+i.evidence_status+' · 修订 '+i.revision)+'\n\n'+sections(i).map(([t,s])=>'### '+t+'\n\n'+md(s)).join('\n\n')+'\n\n原始来源：'+i.source_url).join('\n\n'),'text/markdown;charset=utf-8');});
  $('question-export')?.addEventListener('click',()=>download('paperflow-questions.md','# 个人研究选题本\n\n'+state.questions.map(q=>'## '+md(q.title)+'\n\n'+statusLabels[q.status]+'\n\n'+[['个人假设',q.hypothesis],['支持与反对证据',q.evidence],['证据缺口',q.gaps],['下一步验证',q.next],['关联论文',q.records.map(r=>r.record_id+' @'+r.revision).join('\n')]].map(([t,s])=>'### '+t+'\n\n'+md(s)).join('\n\n')).join('\n\n'),'text/markdown;charset=utf-8'));
  // Research backups are exported and reviewed at the data center.
  window.addEventListener('paperflow:research-changed',render);
  window.addEventListener('storage',event=>{
    if(event.key!==key && event.key!==null)return;
    read();
    if(!profileDraft?.dirty())loadProfile();
    else if(profileDraft.moved(state.profile))message('其他页面修改了偏好。本页的修改仍在，保存时请核对。');
    if(questionDraft && $('question-id').value && questionDraft.moved(state.questions.find(q=>q.id===$('question-id').value)))
      message('其他页面修改或移除了这条问题。草稿保留在本页，保存时可另存一份。');
    window.dispatchEvent(new Event('paperflow:research-changed'));
  });
  syncButtons();loadProfile();
  for(const name of ['profile','question','author']){
    const form=$(name+'-form');
    if(!form)continue;
    form.querySelector('button[type="submit"]').disabled=false;
    $(name+'-startup')?.remove();
  }
  if($('compare-list')||$('question-list'))($('compare-list') ? PaperFlow.getItems() : PaperFlow.getReadingIndex()).then(data=>{items=data;const select=$('question-records');
    if(select){
      const known=new Map([...select.options].map(o=>[o.value,o]));
      const papers=items.filter(i=>['paper','preprint'].includes(i.kind) && !i.is_demo);
      for(const i of papers){
        if(known.has(i.record_id))known.get(i.record_id).textContent=paperTitle(i);
        else select.add(new Option(paperTitle(i),i.record_id));
      }
      picker.ready(papers,questionDraft);
    }
    render();}).catch(()=>{render();message('论文数据暂时无法读取，已保留个人研究记录。');});
  renderAuthors();
})();
