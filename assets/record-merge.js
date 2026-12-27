/* §3.6 / §8.4  Compare user-authored text before replacement. Raw files stay local.
   Research questions and metrics have stable ids. They may also be kept as separate records. */
'use strict';
(() => {
  const make = (tag,text) => {const e=document.createElement(tag);e.textContent=text;return e;};
  const labels = {
    title:'题名或问题',hypothesis:'个人假设',evidence:'证据',gaps:'证据缺口',next:'下一步',
    status:'进展',records:'关联论文',record_id:'论文编号',revision:'解读修订',category:'指标',
    value:'数值',unit:'单位',basis:'验证方式',conditions:'条件',baseline:'对照',
    locator:'原文定位',quote:'引文',source_url:'来源网址',context:'结构化条件'
  };
  const display = (k,value) => {
    const metrics=window.PaperFlowBackupAdapters.metrics;
    if(k==='category')return metrics.categoryLabels[value];
    if(k==='basis')return metrics.basisLabels[value];
    if(k==='status')return ({idea:'初步问题',reading:'查阅证据',testing:'准备验证',closed:'暂告一段落'})[value];
    if(k==='records')return value.map(r=>r.record_id+' @'+r.revision).join(' / ');
    if(k==='context')return Object.entries(value).filter(([,v])=>v).map(([field,v])=>
      window.PaperFlowMetricContext.fields[field]+' · '+v).join('\n');
    return value;
  };
  function different(a,b) {
    return Object.keys(labels).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])); // Timestamps do not change the meaning of the record.
  }
  function plan(group,current,incoming) {
    const adapter=window.PaperFlowBackupAdapters[group]; // Inputs are validated by the owning adapter.
    const research=group==='research', field=research?'questions':'entries';
    const base={...current}, records=new Map(current[field].map(row=>[row.id,row]));
    const conflicts=[];
    let added=0,updated=0,kept=0;
    if(research){
      if(Date.parse(incoming.profile.updated_at)>Date.parse(current.profile.updated_at)){
        base.profile=incoming.profile;
        updated++;
      }
      base.compare=[...new Set([...current.compare,...incoming.compare])];
      if(base.compare.length>4)throw Error('合并后的对比清单超过4篇，请先整理');
      const authors=new Map();
      for(const author of [...current.authors,...incoming.authors]){
        const key=author.trim().toLowerCase();
        if(!authors.has(key))authors.set(key,author);
      }
      base.authors=[...authors.values()];
      added+=base.compare.length-current.compare.length+base.authors.length-current.authors.length;
    }
    for(const other of incoming[field]){
      const mine=records.get(other.id);
      if(!mine){records.set(other.id,other);added++;continue;}
      const changed=different(mine,other);
      if(changed.length){
        conflicts.push({mine,other,changed,choice:'local'});
      }else if(Date.parse(other.updated_at)>Date.parse(mine.updated_at)){
        records.set(other.id,other);updated++;
      }else kept++;
    }
    function resolve(){
      const final=new Map(records);
      const signature=row=>JSON.stringify(Object.keys(labels).map(k=>row[k]));
      const seen=new Set();
      for(const item of conflicts){
        if(item.choice==='incoming')final.set(item.mine.id,item.other);
      }
      if(conflicts.some(item=>item.choice==='both')){
        for(const row of final.values())seen.add(signature(row));
        for(const item of conflicts){
          if(item.choice!=='both'||seen.has(signature(item.other)))continue;
          item.id??=crypto.randomUUID();
          if(final.has(item.id))throw Error('副本编号冲突，请重新预览');
          final.set(item.id,{...item.other,id:item.id});
          seen.add(signature(item.other));
        }
      }
      const result=adapter.validate({...base,[field]:[...final.values()]});
      if(new TextEncoder().encode(JSON.stringify(result)).length>5*1024*1024)throw Error('合并后单组记录超过 5 MB');
      return result;
    }
    return {added,updated,kept,conflicts,resolve,value:resolve(),noun:research?'研究问题':'实验指标'};
  }
  function show(host,plan){
    host.replaceChildren();
    if(!plan.conflicts.length)return;
    host.append(make('h3',plan.conflicts.length+' 条'+plan.noun+'内容不同'),
      make('p','默认保留本机。下面只列出有差异的字段，选择“保留两份”会另存一条记录，已有相同内容时会跳过副本。'));
    plan.conflicts.forEach((item,index)=>{
      const box=document.createElement('details'),head=document.createElement('summary');
      function title(){
        head.textContent=(index+1)+' · '+({local:'保留本机',incoming:'采用备份',both:'保留两份'})[item.choice]+' · '+item.mine.title;
      }
      title();
      box.append(head);
      function fill(){
        if(!box.open||box.children.length>1)return;
        for(const [caption,row] of [['本机',item.mine],['备份',item.other]]){
          const stamp=new Date(row.updated_at).toLocaleString('zh-CN');
          const fields=item.changed.map(k=>labels[k]+'　'+(display(k,row[k])||'（空）')).join('\n');
          box.append(make('strong',caption+' · '+stamp),make('pre',fields));
        }
        const label=make('label','选择保留的内容'),select=document.createElement('select');
        select.add(new Option('保留本机版本','local'));
        select.add(new Option('采用备份版本','incoming'));
        select.add(new Option('保留两份，分开保存','both'));
        select.addEventListener('change',()=>{item.choice=select.value;title();});
        label.append(select);box.append(label);
      }
      box.open=index===0;
      box.addEventListener('toggle',fill);
      fill();host.append(box);
    });
  }
  window.PaperFlowRecordMerge=Object.freeze({plan,show});
})();
