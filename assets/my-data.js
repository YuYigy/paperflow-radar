'use strict';
(() => {
  if(!document.getElementById('data-center'))return;
  const adapters=window.PaperFlowBackupAdapters || {},$=id=>document.getElementById(id),schema='paperflow.personal-backup/v1';
  const groups=['reading','research','discovery','metrics','citations'];
  const ready=groups.length===Object.keys(adapters).length &&
    groups.every(k=>adapters[k]?.key && typeof adapters[k].validate==='function' && typeof adapters[k].empty==='function') &&
    !!window.PaperFlowMetricContext && !!window.PaperFlowNoteMerge && !!window.PaperFlowRecordMerge;
  if(!ready){
    $('data-startup').textContent='部分备份工具未加载，完整备份与恢复已暂停。请刷新后重试，原记录保留。';
    return;
  }
  let pending=null, generation=0;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const message=t=>$('data-status').textContent=t;
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  function snapshot(){return Object.fromEntries(Object.entries(adapters).map(([k,a])=>[k,localStorage.getItem(a.key)]));}
  function decode(raw,k){const a=adapters[k];return a.validate(raw===null?a.empty():JSON.parse(raw));}
  function summary(k,v){
    if(k==='research')return `${v.questions.length} 个选题 · ${v.authors.length} 位作者 · ${v.compare.length} 篇对比`;
    if(k==='discovery')return `${v.searches.length} 个检索 · ${v.triage.length} 条筛选`;
    return (v.entries||v.requests).length+' 条记录';
  }
  function download(data,part='all',recovery=false){
    const text=recovery ? data : JSON.stringify(data,null,2);
    const u=URL.createObjectURL(new Blob([text],{type:recovery?'text/plain;charset=utf-8':'application/json'}));
    const a=el('a','');a.href=u;
    a.download='paperflow-'+part+'-'+new Date().toISOString().slice(0,10)+(recovery?'-recovery.txt':'.json');
    a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }
  function refresh(){
    const boxes=[];
    $('data-summary').replaceChildren();
    for(const k of groups){
      const a=adapters[k], box=el('article','');
      box.append(el('h3',a.label));
      let raw,ok=false;
      try{
        raw=localStorage.getItem(a.key);
        box.append(el('p',summary(k,decode(raw,k))));
        ok=true;
      }catch(_){
        box.append(el('p',raw===undefined?'浏览器不允许读取，请检查存储权限。':'数据格式异常，请先保留原始文本。'));
      }
      boxes.push({k,box,ok,raw});
      $('data-summary').append(box);
    }
    const intact=boxes.every(b=>b.ok);
    $('data-startup').hidden=intact;
    $('data-export').disabled=!intact;
    $('data-import').disabled=false;
    if(intact)return;
    $('data-startup').textContent='有分组无法读取，完整备份已暂停。下方可以分别导出可读记录和原始文本。请保留文件，暂时不要清除浏览器数据。';
    for(const {k,box,ok,raw} of boxes){
      if(typeof raw!=='string') continue;
      const btn=el('button',ok?'单独导出':'保留原始文本');
      btn.type='button';
      btn.setAttribute('aria-label',btn.textContent+' · '+adapters[k].label);
      btn.onclick=()=>{
        try{
          if(localStorage.getItem(adapters[k].key)!==raw){refresh();message('记录已变化，请重新核对后导出。');return;}
          download(ok?decode(raw,k):raw,k,!ok);
          message('已发起下载。文件可能包含私人记录，请妥善保管。');
        }catch(_){message('无法导出，请检查浏览器读取和下载权限。');}
      };
      box.append(btn);
    }
  }
  function parse(input){
    let parts;
    if(input?.schema===schema){
      if(!input.sections||Array.isArray(input.sections)||typeof input.sections!=='object'||Object.keys(input.sections).length!==Object.keys(adapters).length)throw Error('完整备份缺少数据分组');
      parts=input.sections;
    }else{const found=Object.entries(adapters).find(([,a])=>a.schema===input?.schema||a.legacySchemas?.includes(input?.schema));if(!found)throw Error('无法识别备份格式');parts={[found[0]]:input};}
    return Object.fromEntries(Object.entries(parts).map(([k,v])=>{if(!Object.hasOwn(adapters,k))throw Error('未知的数据分组');return [k,adapters[k].validate(clone(v))];}));
  }
  function merge(k,current,incoming){
    if(k==='reading'){
      const plan=PaperFlowNoteMerge.plan(current,incoming);
      return {...plan,value:plan.resolve()};
    }
    if(k==='research'||k==='metrics')return PaperFlowRecordMerge.plan(k,current,incoming);
    const next=clone(current);let added=0,updated=0,kept=0;
    const rows=(a,b,id='id')=>{const m=new Map(a.map(v=>[v[id],v]));for(const v of b){const old=m.get(v[id]);if(!old){m.set(v[id],v);added++;}else if(Date.parse(v.updated_at)>Date.parse(old.updated_at)){m.set(v[id],v);updated++;}else kept++;}return [...m.values()];};
    if(k==='discovery'){next.searches=rows(current.searches,incoming.searches);next.triage=rows(current.triage,incoming.triage);}
    else{const field=k==='citations'?'requests':'entries';next[field]=rows(current[field],incoming[field],'id');}
    return {value:adapters[k].validate(next),added,updated,kept};
  }
  function cancel(){pending=null;$('data-preview').hidden=true;$('data-conflicts').replaceChildren();}
  $('data-export').onclick=()=>{try{const raw=snapshot();download({schema,exported_at:new Date().toISOString(),sections:Object.fromEntries(Object.keys(adapters).map(k=>[k,decode(raw[k],k)]))});message('已发起完整备份下载，请确认文件保存成功。');}catch(_){refresh();message('导出未完成。请检查浏览器权限和各分组状态，原始数据保留。');}};
  $('data-import').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const request=++generation;
    e.target.value='';
    cancel();message('正在核对备份…');
    try{
      if(file.size>25*1024*1024)throw Error('备份超过25 MB');
      const text=await file.text();
      if(request!==generation)return;
      const incoming=parse(JSON.parse(text.replace(/^\uFEFF/,''))),before=snapshot(),after={};
      const decisions={};
      $('data-conflicts').replaceChildren();
      $('data-changes').replaceChildren();
      for(const [k,v] of Object.entries(incoming)){
        const result=merge(k,decode(before[k],k),v),raw=JSON.stringify(result.value);
        if(new TextEncoder().encode(raw).length>5*1024*1024)throw Error('单组数据超过5 MB');
        const count=result.conflicts?.length || 0;
        if(count){
          decisions[k]=result;
          const host=el('div','');
          $('data-conflicts').append(host);
          (k==='reading'?PaperFlowNoteMerge:PaperFlowRecordMerge).show(host,result);
        }
        after[k]=raw;
        const differences=count?'，待核对 '+count+' 条':'';
        $('data-changes').append(el('li',adapters[k].label+' · 新增 '+result.added+'，更新 '+result.updated+
          '，保留本机 '+result.kept+differences+'。按默认选项合并后 '+summary(k,result.value)));
      }
      pending={before,after,decisions};$('data-preview').hidden=false;message('预览已准备，尚未写入。');
    }catch(err){if(request===generation){cancel();message('无法导入。'+err.message+'。原数据未更改。');}}
  };
  $('data-cancel').onclick=()=>{cancel();message('已取消，原数据未更改。');};
  $('data-apply').onclick=()=>{
    if(!pending)return;const plan=pending,touched=[];
    try{
      if(JSON.stringify(snapshot())!==JSON.stringify(plan.before))throw Error('本机记录已变化，请重新选择文件预览');
      for(const [k,part] of Object.entries(plan.decisions))plan.after[k]=JSON.stringify(part.resolve());
      for(const [k,v] of Object.entries(plan.after)){
        if(localStorage.getItem(adapters[k].key)!==plan.before[k])throw Error('本机记录已变化，请重新选择文件预览');
        localStorage.setItem(adapters[k].key,v);touched.push(k);
      }
      cancel();window.dispatchEvent(new StorageEvent('storage',{key:null}));refresh();message('合并完成。阅读笔记、检索与研究记录已可在原页面继续使用。');
    }catch(err){
      let rollback=true;
      for(const k of touched.reverse()){try{const old=plan.before[k];if(localStorage.getItem(adapters[k].key)!==plan.after[k]){rollback=false;continue;}if(old===null)localStorage.removeItem(adapters[k].key);else localStorage.setItem(adapters[k].key,old);}catch(_){rollback=false;}}
      cancel();refresh();message(rollback?'合并未完成，原数据未更改：'+err.message:'合并中断，部分写入未能恢复。请保留备份并检查各项记录，暂勿重复导入。');
    }
  };
  window.addEventListener('storage',()=>{if(pending){cancel();message('本机记录已变化，请重新选择文件预览。');}refresh();});
  refresh();
})();
