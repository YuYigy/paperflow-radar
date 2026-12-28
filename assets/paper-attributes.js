/* Shared field-specific search. Author keywords never fall back to title words. */
'use strict';
(() => {
  const norm=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim();
  // Match name spellings, never infer identity or translate Chinese names to pinyin.
  const nameTokens=value=>norm(value).normalize('NFKD').replace(/\p{M}/gu,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const names=new Map();
  function nameForms(value){
    if(names.has(value))return names.get(value);
    const tokens=nameTokens(value),joined=tokens.join('');
    const forms=new Set([joined]);
    for(let i=1;i<tokens.length;i++)forms.add([...tokens.slice(i),...tokens.slice(0,i)].join(''));
    const result={tokens,forms};names.set(value,result);return result;
  }
  function authorMatch(name,query){
    const q=nameForms(query).tokens;if(!q.length)return !norm(query);
    const n=nameForms(name);
    if(n.forms.has(q.join('')))return true;
    // Partial names match token prefixes, not arbitrary cross-author substrings.
    const remaining=[...n.tokens];
    return q.every(token=>{const i=remaining.findIndex(t=>t===token || ((q.length===1 || token.length===1) && t.startsWith(token)));if(i<0)return false;remaining.splice(i,1);return true;});
  }
  function searchMatch(text,authors,query){
    if(!norm(query))return true;
    if(authors.some(name=>authorMatch(name,query)))return true;
    if(!query.includes('"')&&keywordMatch([text],query))return true;
    let contentMatched=false;
    const all=(norm(query).match(/"[^"]+"|\S+/g)||[]).every(term=>{
      const quoted=term.startsWith('"');term=term.replace(/^"|"$/g,'');
      const inContent=quoted?norm(text).includes(term):keywordMatch([text],term);
      contentMatched ||= inContent;
      return inContent||authors.some(name=>authorMatch(name,term));
    });
    // Two separate coauthors must not jointly impersonate a single queried name.
    return all&&contentMatched;
  }
  const groups=[['硅光','silicon photonics','silicon photonic'],['相干通信','相干','coherent'],['光互连','interconnect'],['共封装','共封装光学','cpo','co-packaged','co packaged'],['均衡','equaliz','equalization','equalisation','equalizer'],['光子集成','integrated photonics'],['微波光子','microwave photonics','microwave photonic'],['光纤','fiber','fibre'],['光频梳','microcomb','frequency comb'],['空芯','空芯光纤','hollow-core','hollow core'],['自由空间','自由空间光通信','fso','free-space','free space'],['调制器','modulator'],['光收发机','transceiver'],['光网络','optical network'],['量子','quantum'],['波束','beamform','beam steer'],['光计算','photonic computing','optical computing','photonic neural','optical neural'],['光传感','optical sensing','fiber sensing','fibre sensing'],['可见光通信','vlc','visible light communication','visible-light communication'],['数字信号处理','dsp','digital signal processing'],['无源光网络','pon','passive optical network'],['薄膜铌酸锂','tfln','thin-film lithium niobate','thin film lithium niobate'],['共振微环','microring','micro-ring'],['空分复用','sdm','space-division multiplex','space division multiplex']];
  groups.push(
    ['光前传','前传','移动前传','fronthaul','front-haul','front haul'],
    ['光载无线','射频光传输','光纤无线','rof','a-rof','arof','radio-over-fiber','radio over fiber','radio-over-fibre','radio over fibre','rf over fiber','rf-over-fiber'],
    ['模拟光载无线','模拟射频光传输','analog radio-over-fiber','analogue radio-over-fibre','a-rof','arof'],
    ['天线阵列','阵列天线','antenna array'], ['阵列校准','array calibration'],
    ['相位相干','phase coherence','phase-coherent','phase coherent'], ['相位校准','phase calibration'],
    ['有源天线单元','aau','active antenna unit'], ['远端射频单元','rru','remote radio unit'],
    ['远端射频头','rrh','remote radio head'], ['16t16r','16t 16r','16t-16r'],
    ['多输入多输出','多入多出','mimo','multiple-input multiple-output','multiple input multiple output'],
    ['多天线','multi-antenna','multiple antennas','multiantenna'],
    ['波束赋形','波束成形','beamforming','beam forming','beam-forming'],
    ['空间复用','spatial multiplexing'], ['光电二极管','pd','photodiode','photo-diode'],
    ['光引擎','optical engine','photonic engine'], ['光模块','光收发模块','optical module','optical transceiver','pluggable optics'],
    ['光电封装','光子封装','photonic packaging','optoelectronic packaging','optical packaging'],
    ['光纤耦合','fiber coupling','fibre coupling','fiber-to-chip coupling','fiber to chip coupling'],
    ['插入损耗','插损','insertion loss'], ['对准容差','alignment tolerance'],
    ['垂直腔面发射激光器','vcsel'], ['强度调制直接检测','im/dd','im-dd','imdd'],
    ['四电平脉冲幅度调制','pam4','pam-4'], ['光时域反射仪','otdr','optical time domain reflectometry'],
    ['线性化','linearization','linearisation'], ['预失真','predistortion','pre-distortion','dpd'],
    ['互调失真','交调失真','imd','intermodulation distortion'], ['三阶互调','imd3','im3','third-order intermodulation'],
    ['无杂散动态范围','sfdr','spurious-free dynamic range'],
    ['误差矢量幅度','误差向量幅度','evm','error vector magnitude'],
    ['误码率','ber','bit error rate','bit-error rate'], ['波分复用','wdm','wavelength division multiplex','wavelength-division multiplex'],
    ['iq不平衡','iq失衡','iq imbalance','i/q imbalance'], ['预印本','preprint'], ['布里渊','brillouin','sbs'],
    ['光通信','optical communication'], ['集成光子','integrated photonic']);
  const terms = new Map(groups.flatMap(g => g.map(t => [t, g])));
  terms.set('arof', ['arof','a-rof','analog radio-over-fiber','analogue radio-over-fibre','模拟光载无线','模拟射频光传输']);
  terms.set('a-rof', terms.get('arof'));
  const whole = new Set(['cpo','dsp','pon','fso','vlc','sdm','rof','a-rof','arof','mimo','aau','rru','rrh',
    'pd','dpd','imd','im3','imd3','evm','sfdr','ber','sbs','wdm','coherent','16t16r','otdr','imdd','pam4','vcsel']);
  const boundaries = new Map([...whole].map(t=>[t, new RegExp('(^|[^a-z0-9])'+t+'(?=$|[^a-z0-9])')]));
  const legacyTopics={'相干传输与光互连':['光通信与光互连'],'硅光与集成器件':['通信光子器件与集成'],'DSP与编码':['DSP、编码与智能算法'],'光网络与交换':['光网络与控制'],'光纤与传感':['光纤与传输介质','光学传感与测量'],'微波与太赫兹光子':['微波与太赫兹光子学'],'自由空间光通信':['自由空间、可见光与空间光通信'],'量子与新型光计算':['量子通信与网络','光计算与交叉光子学'],'其他光子学 / 待归类':['待分类'],'系统与传输':['光通信与光互连'],'收发机、光模块与光互连':['光通信与光互连']};
  const topicMatch=(values,topic)=>(legacyTopics[topic]||[topic]).some(t=>values.includes(t));
  function restoreTopic(select,value){if(legacyTopics[value]&&![...select.options].some(o=>o.value===value))select.add(new Option(value+' · 旧分类兼容',value));select.value=value;}
  function constrainVenues(venue,kind,clear=false){for(const option of venue.options){const mismatch=Boolean(kind&&option.value&&option.dataset.kind!==kind);option.hidden=mismatch;option.disabled=mismatch;if(clear&&mismatch&&option.selected)venue.value='';}}
  function containsTerm(text,term){
    if (boundaries.has(term)) return boundaries.get(term).test(text);
    // A surname plus the middle of an unrelated word must not form a person.
    // "Lei" in "nucleic" previously let any author named Deng match Lei Deng.
    if (/^[a-z]{1,4}$/.test(term)) return new RegExp('(^|[^a-z0-9])'+term+'(?=$|[^a-z0-9])').test(text);
    if (term === '前传') return /(?<![波向目当之提])前传(?!感|播|导|输)/.test(text);
    if (term === '相干' || term === '相干通信') return new RegExp('(^|[^非不])' + term).test(text);
    return text.includes(term);
  }
  function keywordMatch(values,query){
    const text=norm(values.join(' '));
    const phrase=terms.get(norm(query));if(phrase)return phrase.some(v=>containsTerm(text,v));
    return norm(query).split(' ').filter(Boolean).every(t=>(terms.get(t)||[t]).some(v=>containsTerm(text,v)));
  }
  function match(a,f){
    if(!a)return ![f.author,f.keyword,f.keyword_source,f.metadata].some(Boolean);
    if(f.author&&!a.authors.some(name=>authorMatch(name,f.author))&&!(a.contributors||[]).some(p=>p.orcid&&norm(p.orcid).includes(norm(f.author))))return false;
    const c=a.content;
    if(f.keyword){
      const keywords=f.keyword_source==='author'?c.author_keywords:f.keyword_source==='derived'?c.topic_tags:[...c.author_keywords,...c.topic_tags];
      if(!keywordMatch(keywords,f.keyword))return false;
    }
    if(f.keyword_source==='author'&&!c.author_keywords.length||f.keyword_source==='derived'&&!c.topic_tags.length)return false;
    const missing=a.provenance.missing;
    if(f.metadata==='missing-author'&&!missing.includes('authors')||f.metadata==='missing-keywords'&&!missing.includes('author_keywords')||f.metadata==='missing-doi'&&!missing.includes('doi')||f.metadata==='unclassified'&&c.direction_basis!=='unclassified')return false;
    return true;
  }
  window.PaperAttributes={match,keywordMatch,norm,authorMatch,searchMatch,topicMatch,restoreTopic,constrainVenues};
})();
