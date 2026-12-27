(() => {
  'use strict';
  const base=new URL(document.body.dataset.prefix||'./',document.baseURI), key='paperflow:citations:v1:'+base.pathname;
  const schema='paperflow.citation-requests/v1', el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  let state={schema,requests:[]}, blocked=false;
  function valid(value){
    if(value?.schema!==schema||!Array.isArray(value.requests)||value.requests.length>500)throw Error();
    const ids=new Set();
    return {schema,requests:value.requests.map(r=>{
      if(!r||typeof r.id!=='string'||r.id.length>500||!(/^(W\d+|doi:10\.[^\s<>]+|record:[a-zA-Z0-9-]+)$/.test(r.id))||ids.has(r.id)||!['skim','deep'].includes(r.mode)||typeof r.title!=='string'||r.title.length>2000||typeof r.updated_at!=='string'||r.updated_at.length>40||!Number.isFinite(Date.parse(r.updated_at)))throw Error();
      ids.add(r.id);if(typeof r.url!=='string'||r.url.length>4096)throw Error();const url=new URL(r.url);if(url.protocol!=='https:'||url.username||url.password)throw Error();
      return {id:r.id,title:r.title,url:url.href,mode:r.mode,updated_at:r.updated_at,origin:typeof r.origin==='string'?r.origin.slice(0,200):''};
    })};
  }
  (window.PaperFlowBackupAdapters ||= {}).citations={key,schema,label:'引文阅读队列',validate:valid,empty:()=>({schema,requests:[]})};
  function message(text){const p=document.getElementById('citation-request-status');if(p)p.textContent=text;}
  let stored,importGeneration=0;
  function read(){try{const raw=localStorage.getItem(key);stored=raw;state=raw===null?{schema,requests:[]}:valid(JSON.parse(raw));blocked=false;}catch(_){blocked=true;message('队列暂时无法读取，原数据保留。请先导出备份检查。');}}
  function save(next){
    if(blocked)return false;
    try{next=valid(next);
      if(localStorage.getItem(key)!==stored){read();render();message('队列在其他页面已变化，请核对后重试。');return false;}
      const raw=JSON.stringify(next);localStorage.setItem(key,raw);stored=raw;state=next;render();return true;}catch(_){message('保存失败，请检查浏览器存储空间。');return false;}
  }
  function add(node,mode,origin){read();if(blocked)return false;const requests=state.requests.filter(r=>r.id!==node.id);
    if(requests.length>=500)return false;
    requests.push({id:node.id,title:node.title,url:node.url,mode,origin,updated_at:new Date().toISOString()});return save({schema,requests});
  }
  function render(){
    document.querySelectorAll('[data-citation-queue-count]').forEach(n=>n.textContent=`${state.requests.length} 篇`);
    const list=document.getElementById('citation-request-list');if(!list)return;list.replaceChildren();
    if(blocked){list.append(el('p','队列读取失败；不会覆盖原数据。'));return;}
    if(!state.requests.length)list.append(el('p','还没有引文阅读任务。打开一篇论文的关系图，双击感兴趣的节点开始。'));
    for(const r of [...state.requests].sort((a,b)=>b.updated_at.localeCompare(a.updated_at))){
      const card=el('article');card.className='triage-card';const h=el('h3'),a=el('a',r.title);a.href=r.url;a.rel='noreferrer';h.append(a);
      card.append(h,el('p',`${r.mode==='deep'?'精读':'略读'} · 浏览器阅读安排 · 本机执行情况需查看回执`));
      const actions=el('div');actions.className='actions';const toggle=el('button',r.mode==='deep'?'改为略读':'改为精读'),remove=el('button','移出队列');
      toggle.onclick=()=>{read();const current=state.requests.find(x=>x.id===r.id);if(current)add(current,current.mode==='deep'?'skim':'deep',current.origin);};
      remove.onclick=()=>{read();save({schema,requests:state.requests.filter(x=>x.id!==r.id)});};actions.append(toggle,remove);card.append(actions);list.append(card);
    }
  }
  read();render();
  const list=document.getElementById('citation-request-list');if(list){const link=el('a','查看本机任务回执 →');link.href='processing.html#reading-progress';list.after(link);}
  document.getElementById('citation-request-export')?.addEventListener('click',()=>{
    read();let raw;try{raw=blocked?localStorage.getItem(key):JSON.stringify(state,null,2);}catch(_){message('无法访问浏览器存储。');return;}
    const url=URL.createObjectURL(new Blob([raw||''],{type:'application/json'})),a=el('a');a.href=url;a.download=blocked?'paperflow-citation-recovery.txt':'paperflow-citation-requests.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('已导出。将文件拖到本机 import-paper-requests.cmd 接入待处理任务箱。');
  });
  document.getElementById('citation-request-import')?.addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    const request=++importGeneration;e.target.value='';
    try{
      if(file.size>3*1024*1024)throw Error();
      const raw=await file.text();
      if(request!==importGeneration)return;
      const incoming=valid(JSON.parse(raw.replace(/^\uFEFF/,'')));read();if(blocked)return;
      const merged=new Map(state.requests.map(r=>[r.id,r]));
      let changes=0;
      for(const r of incoming.requests){
        if(!merged.has(r.id))merged.set(r.id,r);
        else if(Date.parse(r.updated_at)>Date.parse(merged.get(r.id).updated_at)){changes++;merged.set(r.id,r);}
      }
      const next=valid({schema,requests:[...merged.values()]});
      if(changes&&!confirm('备份会更新 '+changes+' 条已有的引文请求。确认采用较新版本吗？')){
        message('已取消，原队列保留。');return;
      }
      if(save(next))message('已合并队列，未执行阅读或上传。');
    }catch(_){if(request===importGeneration)message('导入失败。请使用有效队列备份，原数据未更改。');}
  });
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null){read();render();}});
  window.PaperFlowCitationQueue=Object.freeze({add,getState:()=>JSON.parse(JSON.stringify(state))});
})();
