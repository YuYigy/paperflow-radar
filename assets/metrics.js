"use strict";
(() => {
  const $=id=>document.getElementById(id),base=new URL(document.body.dataset.prefix||'./',document.baseURI),key='paperflow:metrics:v1:'+base.pathname,schema='paperflow.metric-notebook/v2';
  const definitions={net_rate:{label:'净速率',units:{'Gb/s':1,'Tb/s':1000,'Mb/s':0.001},standard:'Gb/s'},gross_rate:{label:'总速率',units:{'Gb/s':1,'Tb/s':1000,'Mb/s':0.001},standard:'Gb/s'},baud:{label:'符号率',units:{GBd:1,MBd:0.001},standard:'GBd'},distance:{label:'传输距离',units:{km:1,m:0.001},standard:'km'},bandwidth:{label:'带宽',units:{GHz:1,MHz:0.001,THz:1000},standard:'GHz'},ber:{label:'误码率 BER',units:{'无量纲':1},standard:'无量纲'},ngmi:{label:'NGMI',units:{'无量纲':1},standard:'无量纲'},osnr:{label:'OSNR',units:{dB:1},standard:'dB'},energy:{label:'每比特能耗',units:{'pJ/bit':1,'fJ/bit':0.001,'nJ/bit':1000},standard:'pJ/bit'},power:{label:'功耗',units:{W:1,mW:0.001},standard:'W'}};
  // Distinct categories prevent invalid conversions between log, linear and
  // bandwidth-normalized quantities. Do not rank unlike test conditions.
  Object.assign(definitions, {
    evm_percent: {label:'误差矢量幅度 EVM（百分比）',units:{'%':1},standard:'%'},
    evm_db: {label:'误差矢量幅度 EVM（dB）',units:{dB:1},standard:'dB',signed:true},
    imd_dbc: {label:'相对互调失真 IMD（相对载波）',units:{dBc:1},standard:'dBc',signed:true},
    imd_dbm: {label:'互调产物功率（绝对功率）',units:{dBm:1},standard:'dBm',signed:true},
    sfdr: {label:'无杂散动态范围 SFDR（给定带宽）',units:{dB:1},standard:'dB'},
    sfdr3: {label:'三阶 SFDR（归一化）',units:{'dB·Hz^(2/3)':1},standard:'dB·Hz^(2/3)'},
    phase_rms: {label:'均方根相位误差',units:{'°':1,rad:180/Math.PI},standard:'°'},
    rf_power: {label:'射频功率',units:{dBm:1},standard:'dBm',signed:true},
    optical_power: {label:'光功率',units:{dBm:1},standard:'dBm',signed:true}
  });
  if(!window.PaperFlowMetricContext){
    const status=$('metric-startup');
    if(status)status.textContent='指标工具未完整加载，请先复制草稿，再刷新页面。已有记录保留。';
    return;
  }
  const context=PaperFlowMetricContext,legacySchema='paperflow.metric-notebook/v1';
  const basis={simulation:'仿真',offline:'离线实验',realtime:'实时实验',field:'现场试验',theory:'理论分析',unknown:'原文未明确'};
  let state={schema,entries:[]},blocked=false,items=[],loadFailed=false,editingRevision=null;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function message(t){$('metrics-status').textContent=t;}
  const text=(s,n)=>typeof s==='string'&&s.length<=n,id=s=>text(s,128)&&/^[-\w]+$/.test(s);
  function numeric(value){return typeof value==='string' && /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(value.trim())&&Number.isFinite(Number(value))&&
      (Number(value)!==0 || !/[1-9]/.test(value.trim().split(/e/i)[0]));}
  function normalize(category,value,unit){
    if(typeof category!=='string'||typeof unit!=='string'||!Object.hasOwn(definitions,category)||!numeric(value))return null;
    const d=definitions[category];
    if(!Object.hasOwn(d.units,unit))return null;
    const number=Number(value)*d.units[unit]; // Reject underflow before storing or comparing a rounded display.
    if(!Number.isFinite(number)||(number===0&&Number(value)!==0))return null;
    return {value:Number(number.toPrecision(10)),unit:d.standard};
  }
  function valid(v){
    if(![schema,legacySchema].includes(v?.schema)||!Array.isArray(v.entries)||v.entries.length>2000)throw Error('备份格式或数量不正确');
    const entries=v.entries.map(m=>{
      if(!id(m.id)||!id(m.record_id)||!Number.isInteger(m.revision)||m.revision<1||!text(m.title,2000)||!Object.hasOwn(definitions,m.category)||!text(m.value,60)||!normalize(m.category,m.value,m.unit)||!Object.hasOwn(basis,m.basis)||!text(m.conditions,2000)||!m.conditions.trim()||!text(m.baseline,1000)||!m.baseline.trim()||!text(m.locator,300)||!m.locator.trim()||!text(m.quote,1000)||!m.quote.trim()||!text(m.source_url,2000)||!text(m.updated_at,40)||!/^\d{4}-\d\d-\d\dT/.test(m.updated_at)||!Number.isFinite(Date.parse(m.updated_at)))throw Error('指标字段不完整');
      const u=new URL(m.source_url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('来源网址不正确');
      if(['ber','ngmi'].includes(m.category)&&(Number(m.value)<0||Number(m.value)>1)||m.category!=='osnr'&&!definitions[m.category].signed&&Number(m.value)<0)throw Error('数值超出该指标范围');
      const record=Object.fromEntries(['id','record_id','revision','title','category','value','unit','basis','conditions','baseline','locator','quote','source_url','updated_at'].map(k=>[k,m[k]]));
      record.context=context.validate(v.schema===legacySchema?(m.context||{}):m.context);return record;
    });if(new Set(entries.map(m=>m.id)).size!==entries.length)throw Error('指标编号重复');return {schema,entries};
  }
  (window.PaperFlowBackupAdapters ||= {}).metrics={key,schema,legacySchemas:[legacySchema],categoryLabels:Object.fromEntries(Object.entries(definitions).map(([k,v])=>[k,v.label])),basisLabels:basis,label:'个人指标与条件',validate:valid,empty:()=>({schema,entries:[]})};
  if(['my-data','snapshots'].includes(document.body.dataset.page))return;
  const picker=PaperPicker.attach('metric',$('metric-paper'));
  const draft=PaperDraftGuard.watch($('metric-form'),message);
  let stored;
  function read(){try{const raw=localStorage.getItem(key);stored=raw;state=raw===null?{schema,entries:[]}:valid(JSON.parse(raw));blocked=false;}catch(_){blocked=true;state={schema,entries:[]};message('指标存储不可用，已停止写入并保留原数据。请导出原始备份检查。');}}
  function save(next){
    if(blocked){message('存储不可用，未覆盖原数据。');return false;}
    try{
      next=valid(next);
      if(localStorage.getItem(key)!==stored){
        read();render();message('另一页刚更新了记录。已保留草稿，请核对后再保存。');return false;
      }
      const raw=JSON.stringify(next);
      localStorage.setItem(key,raw);stored=raw;
      state=next;render();return true;
    }catch(e){message('保存失败。'+e.message);return false;}
  }
  function unitOptions(value){$('metric-unit').replaceChildren(...Object.keys(definitions[$('metric-category').value].units).map(u=>new Option(u,u)));if(value)$('metric-unit').value=value;}
  function clear(){ $('metric-form').reset();$('metric-paper').dataset.previous='';$('metric-id').value='';editingRevision=null;unitOptions();$('metric-submit').textContent='保存个人指标';fillContext(context.empty());picker.reset();draft.bind(); }
  const selected=()=>window.PaperFlowResearch?.getState().compare||[];
  function formatted(m){const n=normalize(m.category,m.value,m.unit);return `${m.value} ${m.unit}`+(n&&m.unit!==n.unit?`（${n.value} ${n.unit}）`:'');}
  function fillContext(value){for(const k of Object.keys(context.fields))$('metric-context-'+k).value=value?.[k]||'';}
  function readContext(){return Object.fromEntries(Object.keys(context.fields).map(k=>[k,$('metric-context-'+k).value.trim()]));}
  function contextDisclosure(m){const details=el('details',undefined,'metric-context-record');details.append(el('summary','逐项实验条件'));const dl=el('dl');for(const [k,label] of Object.entries(context.fields)){dl.append(el('dt',label),el('dd',context.display(m.context?.[k])));}details.append(dl);return details;}
  const comparisonPicks=new Map();
  function renderConditionAudit(){
    const picks=$('metric-condition-picks'),host=$('metric-condition-table'),status=$('metric-condition-status');picks.replaceChildren();host.replaceChildren();
    const category=$('metrics-filter').value,ids=selected();
    if(ids.length<2){status.textContent='先在研究空间选择2—4篇论文。';return;}
    if(!category){status.textContent='先选择上方的指标维度，避免把不同指标混在一起比较。';return;}
    const chosen=[];
    for(const rid of ids){
      const records=state.entries.filter(m=>m.record_id===rid&&m.category===category),p=items.find(i=>i.record_id===rid),label=el('label',p?(p.title_zh||p.title):'当前不可用论文：'+rid),select=el('select');
      select.setAttribute('aria-label','选择比较记录：'+rid);select.dataset.paper=rid;select.add(new Option(records.length?'选择一个实验工作点':'此维度暂无个人记录',''));
      for(const m of records)select.add(new Option(formatted(m)+' · '+basis[m.basis]+' · '+m.locator,m.id));
      const pickKey=category+':'+rid,old=comparisonPicks.get(pickKey),resolved=records.some(m=>m.id===old)?old:records.length===1?records[0].id:'';
      select.value=resolved;select.onchange=()=>{comparisonPicks.set(pickKey,select.value);renderConditionAudit();const next=[...picks.querySelectorAll('select')].find(n=>n.dataset.paper===rid);next?.focus();};label.append(select);picks.append(label);chosen.push(records.find(m=>m.id===resolved));
    }
    if(chosen.some(m=>!m)){status.textContent='每篇论文选择一条记录后显示条件对照；没有记录时请先摘录，不能用缺失值代替。';return;}
    const table=el('table'),caption=el('caption',definitions[category].label+' · 个人摘录条件对照'),head=el('thead'),tr=el('tr');tr.append(el('th','条件'),...chosen.map((m,i)=>el('th','论文 '+(i+1)+' · '+formatted(m))),el('th','核对提示'));head.append(tr);table.append(caption,head);const body=el('tbody');
    const rows=[['验证方式',chosen.map(m=>m.basis==='unknown'?'未知':basis[m.basis])],...Object.entries(context.fields)
      .filter(([k])=>!context.isOptional(k)||chosen.some(m=>m.context[k].trim())||
        (['evm_percent','evm_db','imd_dbm','imd_dbc','sfdr','sfdr3'].includes(category)&&['rfBand','reference'].includes(k))||
        (category==='phase_rms'&&['rfTx','rfRx','elements','calibration'].includes(k)))
      .map(([k,label])=>[label,chosen.map(m=>m.context[k])])];
    let missing=0,different=0;
    for(const [label,values] of rows){const state=context.status(values);if(state==='待补条件')missing++;if(state==='填写有差异')different++;const row=el('tr'),heading=el('th',label);heading.scope='row';row.append(heading,...values.map(v=>el('td',context.display(v))),el('td',state));body.append(row);}
    table.append(body);host.append(table);
    const stale=chosen.some(m=>items.find(i=>i.record_id===m.record_id)?.revision!==m.revision);
    status.textContent=`${missing} 项待补条件，${different} 项填写有差异。仅逐项核对文本，不自动判定实验可比或性能优劣。`+(stale?' 含旧修订或不可用论文的记录，需先复核来源。':'');
  }
  for(const [k,label] of Object.entries(context.fields)){const node=el('label',label),input=el('input');input.id='metric-context-'+k;input.maxLength=300;input.placeholder='未填写 / 原文未明确';node.append(input);$(context.isOptional(k)?'metric-radio-fields':'metric-context-fields').append(node);}
  function render(){
    const list=$('metrics-list');list.replaceChildren();$('metrics-count').textContent=state.entries.length+' 条';
    renderConditionAudit();
    if(!state.entries.length)list.append(el('p','还没有记录。先从原文确认一个指标，再把实验条件一起记下来。','empty-hint'));
    for(const m of [...state.entries].sort((a,b)=>b.updated_at.localeCompare(a.updated_at))){const p=items.find(i=>i.record_id===m.record_id),box=el('article',undefined,'metric-record');box.append(el('p',m.title,'fine'),el('h3',definitions[m.category].label+' · '+formatted(m)),el('p',basis[m.basis]+' · '+m.conditions));box.append(contextDisclosure(m));if(!p||p.revision!==m.revision)box.append(el('p','公开条目已变更或不可用；此记录仍基于修订 '+m.revision,'notice subtle'));
      const actions=el('div',undefined,'actions'),edit=el('button','编辑'),remove=el('button','删除');edit.addEventListener('click',()=>{if(!p){message('论文当前不可用，请保留备份后核对来源。');return;}if(!draft.discard())return;for(const [f,k] of [['id','id'],['paper','record_id'],['category','category'],['value','value'],['basis','basis'],['conditions','conditions'],['baseline','baseline'],['locator','locator'],['source','source_url'],['quote','quote']])$('metric-'+f).value=m[k];unitOptions(m.unit);fillContext(m.context);editingRevision=m.revision;$('metric-paper').dataset.previous=m.record_id;$('metric-submit').textContent='保存修改';picker.reset();draft.bind(m);message('正在编辑已保存的指标。');$('metric-editor').scrollIntoView({block:'start'});$('metric-value').focus({preventScroll:true});});
      remove.addEventListener('click',()=>{
        if(($('metric-id').value===m.id&&!draft.discard())||!confirm('删除这条个人指标和它的条件记录吗？'))return;
        const next=state.entries.filter(x=>x.id!==m.id);if(save({schema,entries:next})){if($('metric-id').value===m.id)clear();message('已删除个人指标；其他笔记保留。');}});actions.append(edit,remove);box.append(actions);list.append(box);
    }
    const ids=selected(),papers=ids.map(id=>items.find(i=>i.record_id===id)).filter(Boolean),host=$('metrics-comparison');host.replaceChildren();$('metrics-selection').textContent=papers.length?papers.map(p=>p.venue_info.abbr+' · '+(p.title_zh||p.title)).join(' / '):'先从论文卡片“加入对比”，再回到这里。';
    if(papers.length<2){host.append(el('p','至少选择2篇论文后展示横向对比。','empty-hint'));return;}
    for(const p of papers){const box=el('article',undefined,'metric-column'),h=el('h3'),a=el('a',p.title_zh||p.title);a.href='items/'+p.record_id+'.html#metrics';h.append(a);box.append(h,el('p',p.venue_info.abbr+' · '+p.evidence_status,'fine'));
      box.append(el('h4','公开结构化指标'));
      for(const m of p.metrics||[])box.append(el('p',`${m.name}：${m.value} ${m.unit}`),el('p',`${m.conditions||'条件待补充'} · ${m.basis||'验证方式待补充'} · ${m.locator||'定位待补充'}`,'fine'));
      if(!p.metrics?.length)box.append(el('p','尚无经审核的结构化指标。','fine'));
      box.append(el('h4','个人摘录 · 未独立核查'));const records=state.entries.filter(m=>m.record_id===p.record_id&&(!$('metrics-filter').value||m.category===$('metrics-filter').value));
      for(const m of records){const block=el('section',undefined,'metric-proof');block.append(el('strong',definitions[m.category].label+' '+formatted(m)),el('p',basis[m.basis]+' · '+m.conditions),el('p','对照：'+m.baseline),el('blockquote',m.quote));const link=el('a',m.locator);link.href=m.source_url;link.rel='noreferrer';block.append(link,contextDisclosure(m));if(m.revision!==p.revision)block.append(el('p','基于旧修订 '+m.revision+'，需复核','fine'));box.append(block);}
      if(!records.length)box.append(el('p','此维度暂无个人记录，不补造数值。','fine'));host.append(box);
    }
    host.append(el('p','只换算同一维度的明确单位。净/总速率、仿真/实时实验、单通道/总吞吐以及不同FEC、BER口径仍需逐项核对，不自动判定谁更优。','comparison-caution'));
  }
  for(const [key,d] of Object.entries(definitions)){ $('metric-category').add(new Option(d.label,key));$('metrics-filter').add(new Option(d.label,key));}
  unitOptions();read();render();draft.bind();
  $('metric-category').addEventListener('change',()=>unitOptions());$('metrics-filter').addEventListener('change',render);$('metric-reset').addEventListener('click',()=>{if(draft.discard()){clear();message('可以填写新的个人指标。');}});
  $('metric-paper').addEventListener('change',()=>{
    const select=$('metric-paper'), previous=select.dataset.previous||'';
    const p=items.find(i=>i.record_id===select.value);
    const hasData=['value','conditions','baseline','locator','quote'].some(k=>$('metric-'+k).value.trim()) ||
      Object.values(readContext()).some(Boolean);
    if(previous && previous!==select.value && (hasData || editingRevision!==null || $('metric-source').value)) {
      if(!confirm('更换论文将清空本次表单中的指标和引文，已保存的记录会保留。继续吗？')) {
        select.value=previous; picker.update(); return;
      }
      const next=select.value; clear(); select.value=next;
    }
    $('metric-source').value=p?.source_url||'';
    select.dataset.previous=select.value;
    picker.update();
  });
  $('metric-form').addEventListener('submit',e=>{e.preventDefault();const p=items.find(i=>i.record_id===$('metric-paper').value);if(!p){message('请先选择论文。');return;}const id=$('metric-id').value,prior=state.entries.find(x=>x.id===id);
    const action=id?draft.copyOnConflict(prior):'same';
    if(action==='keep')return;
    const m={id:(!id||action==='copy')?crypto.randomUUID():id,record_id:p.record_id,revision:editingRevision||p.revision,title:p.title_zh||p.title,category:$('metric-category').value,value:$('metric-value').value.trim(),unit:$('metric-unit').value,basis:$('metric-basis').value,conditions:$('metric-conditions').value.trim(),baseline:$('metric-baseline').value.trim(),locator:$('metric-locator').value.trim(),source_url:$('metric-source').value.trim(),quote:$('metric-quote').value.trim(),context:readContext(),updated_at:new Date().toISOString()};if(save({schema,entries:[...state.entries.filter(x=>x.id!==m.id),m]})){clear();message(action==='copy'?'已另存为新指标，另一份记录保持原样。':'已保存个人指标，尚未经独立核查。');}});
  function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  $('metrics-export').addEventListener('click',()=>{try{read();download(blocked?'paperflow-metrics-recovery.txt':'paperflow-metrics.json',blocked?localStorage.getItem(key)||'':JSON.stringify(state,null,2),'application/json');}catch(_){message('浏览器禁止读取存储，暂无法导出。');}});
  let mergeGeneration=0, mergePending=null;
  function cancelMerge(){
    mergePending=null;
    $('metrics-merge').hidden=true;
    $('metrics-conflicts').replaceChildren();
  }
  function applyMerge(){
    if(!mergePending)return;
    const {plan,before}=mergePending;
    try{
      if(localStorage.getItem(key)!==before){
        cancelMerge();read();render();message('本机指标已变化，请重新选择文件核对。');return;
      }
      const result=plan.resolve();
      if(save(result)){
        cancelMerge();
        const active=$('metric-id').value;
        message(active&&draft.moved(state.entries.find(m=>m.id===active))?
          '指标备份已合并。正在编辑的记录有变化，保存草稿时可另存一份。':'指标备份已合并。');
      }
    }catch(err){message('导入失败。'+err.message+'。原数据未更改。');}
  }
  $('metrics-apply').addEventListener('click',applyMerge);
  $('metrics-cancel').addEventListener('click',()=>{cancelMerge();message('已取消，原数据未更改。');});
  $('metrics-import').addEventListener('change',async e=>{
    const f=e.target.files[0];if(!f)return;
    const request=++mergeGeneration;
    e.target.value='';cancelMerge();
    try{
      if(f.size>5*1024*1024)throw Error('文件超过 5 MB');
      const raw=await f.text();
      if(request!==mergeGeneration)return;
      if(!window.PaperFlowRecordMerge)throw Error('核对工具未加载，请刷新后再试');
      const incoming=valid(JSON.parse(raw.replace(/^\uFEFF/,'')));
      read();
      if(blocked)return;
      const plan=PaperFlowRecordMerge.plan('metrics',state,incoming);
      mergePending={plan,before:stored};
      if(!plan.conflicts.length){applyMerge();return;}
      PaperFlowRecordMerge.show($('metrics-conflicts'),plan);
      $('metrics-merge').hidden=false;
      message('有内容不同的指标。确认合并后才会保存。');
    }catch(err){
      if(request===mergeGeneration){cancelMerge();message('导入失败。'+err.message+'。原数据未更改。');}
    }
  });
  const md=s=>String(s).replace(/[\\`*_{}\[\]<>#|]/g,'\\$&');
  $('metrics-export-md').addEventListener('click',()=>{if(selected().length<2){message('请先选择至少2篇论文。');return;}const records=state.entries.filter(m=>selected().includes(m.record_id)&&(!$('metrics-filter').value||m.category===$('metrics-filter').value));download('paperflow-metric-comparison.md','# 个人指标对比\n\n以下仅导出个人摘录，未经独立核查。单位换算不表示实验可比，不作性能排名。\n\n'+records.map(m=>'## '+md(m.title)+'\n\n'+md(definitions[m.category].label+'：'+formatted(m))+'\n\n'+md(basis[m.basis]+'；条件：'+m.conditions+'；对照：'+m.baseline)+'\n\n结构化条件：\n'+md(context.describe(m.context))+'\n\n原文：'+md(m.quote)+'\n\n定位：'+md(m.locator)+'；修订 '+m.revision+'\n\n来源：'+m.source_url).join('\n\n'),'text/markdown');});
  window.addEventListener('paperflow:research-changed',render);window.addEventListener('storage',e=>{
    if(e.key!==key && e.key!==null)return;
    read();render();
    const id=$('metric-id').value;
    if(id&&draft.moved(state.entries.find(m=>m.id===id)))message('其他页面修改或移除了这条指标。草稿保留在本页，保存时可另存一份。');
  });
  window.PaperFlowMetrics=Object.freeze({normalize,getState:()=>JSON.parse(JSON.stringify(state))});
  PaperFlow.getItems().then(data=>{
    items=data.filter(i=>['paper','preprint'].includes(i.kind) && !i.is_demo);
    for(const p of items)$('metric-paper').add(new Option(p.title_zh||p.title,p.record_id));
    picker.ready(items,draft,p=>{
      $('metric-paper').dataset.previous=p.record_id;
      $('metric-source').value=p.source_url||'';
    });
    render();
    $('metric-submit').disabled=false;
    $('metric-startup')?.remove();}).catch(()=>{loadFailed=true;$('metric-startup')?.remove();message('论文目录暂不可用，请先复制草稿，再刷新重试。已有个人指标保留。');});
})();
