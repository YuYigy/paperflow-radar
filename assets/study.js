/* Local reading practice. No network, persistence, HTML injection or generated claims. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const guide = $('study-guide');
  if (!guide) return;
  const terms = [
    [/\b(?:co[- ]?packaged optics|cpo)\b/i, '共封装光学', '先找到交换芯片、光引擎和光纤接口，查看作者缩短了哪段电连接。'],
    [/\bvcsels?\b/i, '垂直腔面发射激光器', '读框图先找光源，再看波长、单路速率和驱动方式。'],
    [/\bpam[- ]?4\b/i, '四电平脉冲幅度调制', '四个电平可表示四种取值，每个符号承载 2 比特。算净速率还要扣除开销。'],
    [/\b(?:im[ /-]?dd|intensity modulation (?:and |with )?direct detection)\b/i, '强度调制与直接检测', '发端改变光强，接收端用探测器把光信号转为电信号。'],
    [/\b(?:insertion loss|coupling loss)\b/i, '插入损耗或耦合损耗', '先找输入和输出的参考位置。单个端面的损耗与两端加整段波导的损耗要分开。'],
    [/\b(?:gbauds?|gbd)\b/i, '十亿符号每秒', '符号率乘以每个符号的比特数得到毛速率。确认这里是单路还是多路。'],
    [/\b(?:a[- ]?rof|radio[- ]over[- ]fib(?:er|re)|rof)\b/i, '光载无线', '沿光纤传送无线信号。确认作者采用模拟、数字还是其他编码方案。'],
    [/\b(?:pon|passive optical networks?)\b/i, '无源光网络', '找出局端、分光器和用户端，核对是仿真还是搭建了实物链路。'],
    [/\b(?:qam|\d+[- ]?qam|quadrature amplitude modulation)\b/i, '正交幅度调制', '先找星座图。16-QAM 有 16 种理想符号取值，和天线数量无关。'],
    [/\b(?:simulations?|simulated|numerical(?:ly)?)\b/i, '仿真或数值计算', '先查模型假设和参数。读到实验装置或测量说明后，再判断有没有实测。'],
    [/\b(?:optical )?front[- ]?haul\b/i, '前传', '连接无线接入网中基带处理与远端无线单元的一段链路。先找两端设备。'],
    [/\b(?:mimo|multiple[- ]input multiple[- ]output)\b/i, '多输入多输出', '先查发端和收端如何联合处理信号，再找同时传输了几路独立数据。'],
    [/\b(?:wdm|wavelength[- ]division multiplexing)\b/i, '波分复用', '在同一根光纤中用不同的光波长区分通道。'],
    [/\b(?:sdm|space[- ]division multiplexing)\b/i, '空分复用', '借助不同空间路径传输。先确定文中指纤芯、模式还是无线空间路径。'],
    [/\b(?:evm|error vector magnitude)\b/i, '误差矢量幅度', '衡量测量符号与理想符号的偏差。比较前先核对调制方式、归一化参考和测试条件。', 'https://helpfiles.keysight.com/csg/89600B/Webhelp/Subsystems/customIq/content/customiq_symtblerrdata_evm.htm'],
    [/\b(?:ber|bit[- ]error (?:rate|ratio))\b/i, '误码率', '出错比特占测试比特的比例。先检查是在纠错之前还是之后统计。'],
    [/\b(?:sfdr|spurious[- ]free dynamic range)\b/i, '无杂散动态范围', '找噪声底和杂散限制，记录带宽、单位与互调阶数。'],
    [/\b(?:imd3?|intermodulation distortion)\b/i, '互调失真', '非线性会让多个频率产生额外频率分量。找双音间隔和输入功率。'],
    [/\b(?:dpd|(?:digital )?pre[- ]?distortion)\b/i, '预失真', '发射前先调整波形，抵消后续非线性。找未补偿的对照。'],
    [/\b(?:beam[- ]?forming|beam steering)\b/i, '波束赋形或指向控制', '看阵列如何调整幅度和相位、能量指向哪里。'],
    [/\b(?:multi[- ]antenna|antenna array|phased array)s?\b/i, '多天线或阵列', '数清物理阵元，再沿馈线追踪射频链。'],
    [/\b(?:photo[- ]?diodes?|photodetectors?|pd)\b/i, '可能指光电二极管或探测器', '把光信号转为电信号。PD 有多种含义，以作者首次定义为准。'],
    [/\btransceivers?\b/i, '收发机', '同时包含发射和接收功能，读图时先沿一个方向走。'],
    [/\bcoherent\b/i, '相干', '在相干光接收中，找出信号光、本振光和相位恢复步骤。'],
    [/\b(?:dsp|digital signal processing)\b/i, '数字信号处理', '查清哪些步骤离线完成，哪些在硬件中实时运行。'],
    [/\b(?:qpsk|quadrature phase[- ]shift keying)\b/i, '正交相移键控', '可以先把 QPSK 想成星座图中的四个理想点。区分每个符号承载的比特数与符号率。'],
    [/\b(?:the same data|independent data streams?|sub[- ]?streams?)\b/i, '相同数据、独立数据流或子流', 'the same 指重复的内容。independent 才提示相互独立，还要查发端映射与接收方式。'],
    [/\b(?:fso|free[- ]space optical)\b/i, '自由空间光通信', '光在空间中传播。查找遮挡、雾或湍流怎样影响链路。'],
    [/\b(?:diversity|multiplexing)\b/i, '分集或复用', 'diversity 通常借助多条路径提升可靠性。multiplexing 指复用，查清复用了什么资源。'],
    [/\b(?:rru|aau|remote radio units?|active antenna units?)\b/i, '远端射频单元或有源天线单元', 'RRU 和 AAU 的集成功能不同。沿前传接口追到天线，查清设备边界。'],
    [/\b(?:benchmark(?:ing)?|baseline)\b/i, '基准评测或对照方案', '问各方案是否共用相同数据、功率和处理步骤。'],
    [/\b(?:transmitted|received) waveforms?\b/i, '发射或接收波形', '找出发端、收端和采样位置，再问两份数据怎样对齐。'],
    [/\b(?:fec|forward error correction)\b/i, '前向纠错', '低于纠错门限只说明满足设定门限。核对是否实际解码、使用何种编码及开销。'],
    [/\b(?:ofdm|orthogonal frequency[- ]division multiplexing)\b/i, '正交频分复用', '用多条正交子载波传送数据，检查子载波间隔与占用带宽。'],
    [/\b(?:optical )?interconnects?\b/i, '互连', '找出所连接的两端，再看距离、速率和功耗。'],
    [/\b(?:silicon photonics?|silicon[- ]based)\b/i, '硅光或硅基', '注意材料平台与系统功能是两个问题，先核对器件结构。'],
    [/\bmodulat(?:ors?|ion)\b/i, '调制器或调制', '信息写入了光或电信号的哪种属性？找强度、相位或频率。'],
    [/\b(?:amplifiers?|amplification)\b/i, '放大器或放大', '看增益与噪声是否同时报告。'],
    [/(?:^|(?<=\d)|\b)(?:dbm|db)\b/i, '功率或比值单位', 'dBm 以 1 mW 为参考，dB 表示比值。读数前先核对单位。'],
    [/\b(?:gb(?:aud|d)|gbit\/s|gb\/s|gbps)\b/i, '速率单位', 'GBd 表示每秒十亿个符号，Gb/s 表示每秒十亿个比特。还要分清净速率和总速率。'],
    [/\b(?:using|based on|via|enabled by)\b/i, '借助或基于', '后面常接所用方法。先找句子主干，再补上方法。'],
    [/\b(?:for|towards?)\b/i, '用于或面向', '后面常接应用目标。目标是否已经做到，还要看实验。'],
    [/\bwith\b/i, '具有或借助', '看后面跟的是器件、条件还是数值。'],
    [/\bof\b/i, '……的', '先找 of 前的中心词，再读后面的修饰成分。']
  ];
  const cues = [
    [/\b(?:not|no|never|cannot|without|fails? to|neither)\b/i, '否定或排除', '留意这句话说了什么没有发生，或省去了什么。'],
    [/\b(?:may|might|could|potential(?:ly)?|suggests?|expected to|promising)\b/i, '可能性', '保留“可能、预计”的语气，确认是否已有实测。'],
    [/\b(?:however|whereas|although|limited by|bottleneck|challenge|restricted to|but)\b/i, '限制或转折', '找出与前文不同的条件，或仍然存在的问题。'],
    [/\b(?:to address|aims? to|in order to|is required|remains? a challenge)\b/i, '研究目的', '试着用“为了……”开头。'],
    [/\b(?:propos(?:e|es|ed)|present(?:s|ed)?|introduce[sd]?|using|based on|employ(?:s|ed)?)\b/i, '方法', '主语是谁？提出或使用了什么？'],
    [/\b(?:simulat(?:e[sd]?|ion|ions|ed)|numerically)\b/i, '仿真线索', '查清数值来自仿真、理论还是测量。'],
    [/\b(?:measur(?:e[sd]?|ements?)|demonstrat(?:e[sd]?|ion)|achiev(?:e[sd]?|ing)|results? (?:show|indicate)s?|obtain(?:ed|s)?)\b/i, '结果线索', '找出指标、数值和单位，核对是实测还是仿真。'],
    [/\b(?:compared (?:to|with)|relative to|versus|outperform(?:s|ed)?|lower than|higher than|baseline)\b/i, '比较对象', '找出谁跟谁比，基线是否公平。'],
    [/\b(?:all|each|every|only|both)\b/i, '适用对象', '找它修饰的名词。把“全部”“每个”“仅”放回对应的对象前面。'],
    [/\b(?:below|above|less than|more than|at least|at most)\b/i, '数值界限', '圈出参照值或门限，检查是低于、高于，还是允许恰好相等。'],
    [/\b(?:under|at|over|after|when|within|up to|from|between)\b/i, '条件或范围', '把距离、功率、带宽和上限连同单位一起读。']
  ];
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function vocabulary(target, text, count) {
    const dl = node('dl', '', 'word-notes');
    let shown = 0;
    for (const [pattern, translation, help, ref] of terms) {
      const match = pattern.exec(text);
      if (!match) continue;
      const dt = node('dt'), word = node('span', match[0]);
      word.lang = 'en';
      dt.append(word, ' · ' + translation);
      const dd = node('dd', help);
      if (ref) {
        const a = node('a', ' 查定义 ↗');
        a.href = ref; a.target = '_blank'; a.rel = 'noreferrer';
        dd.append(a);
      }
      dl.append(dt, dd);
      if (++shown === count) break;
    }
    target.append(shown ? dl : node('p', '先找研究对象，再找“用什么方法、面向什么场景”。生词只查影响理解的两个。', 'fine'));
  }
  vocabulary($('study-terms'), $('study-english').textContent, 4);
  const input = $('study-input'), output = $('study-sentences'), hint = $('study-hint');
  function split(text) {
    const chunks = text.replace(/\s+/g,' ').split(/(?<=[.!?。！？])\s+(?=[A-Z0-9“"(])/);
    return chunks.reduce((all, chunk) => {
      if (all.length && /\b(?:fig|eq|al|e\.g|i\.e|mr|dr|vs|ref|prof|tab|no)\.$/i.test(all.at(-1))) {
        all[all.length - 1] += ' ' + chunk;
      } else all.push(chunk);
      return all;
    }, []);
  }
  function analyze(text, example) {
    output.replaceChildren();
    if (!text.trim()) { hint.textContent = '请先粘贴一两句英文，或试试练习句。'; input.focus(); return; }
    const parts = split(text.trim());
    hint.textContent = (example ? '自编练习句，未引用本篇论文。' : '以下只分析输入框里的文字。') +
      '共识别 ' + parts.length + ' 句。' + (parts.length > 10 ? '先显示前 10 句，余下内容可分段粘贴。' : '');
    for (const line of parts.slice(0, 10)) {
      const li = node('li'), quote = node('p'), matched = [];
      quote.lang = 'en';
      for (const [pattern, label, tip] of cues) {
        const match = pattern.exec(line);
        if (match) matched.push({start:match.index, end:match.index+match[0].length, word:match[0], label, tip});
      }
      let pos = 0;
      for (const cue of [...matched].sort((a,b) => a.start-b.start || b.end-a.end)) {
        if (cue.start < pos) continue;
        quote.append(line.slice(pos, cue.start), node('mark', cue.word));
        pos = cue.end;
      }
      quote.append(line.slice(pos)); li.append(quote);
      for (const cue of matched) {
        const tip = node('p', '', 'fine');
        tip.append(node('strong', cue.word + ' · ' + cue.label + '　'), cue.tip); li.append(tip);
      }
      if (!matched.length) li.append(node('p', '先圈主语和动词，再找单位。这里没有匹配到明显的连接词。', 'fine'));
      const detail = node('details');
      detail.append(node('summary','看看这句里的词'));
      vocabulary(detail, line, 4);
      li.append(detail);
      if (example) li.append(node('p', '参考译法 · 作者提出一种新方法。仿真表明，相同功率下，误差矢量幅度可能下降。请留意“可能”和“仿真”。', 'practice-answer'));
      output.append(li);
    }
  }
  $('study-analyze').addEventListener('click', () => analyze(input.value, false));
  $('study-example').addEventListener('click', () =>
    analyze('We propose a new method, and simulations suggest that EVM may decrease at the same power.', true));
  function clearAnalysis() { output.replaceChildren(); hint.textContent = ''; }
  input.addEventListener('input', clearAnalysis);
  $('study-clear').addEventListener('click', () => { input.value = ''; clearAnalysis(); input.focus(); });
  // A worked counterexample, immediately after the student makes a choice.
  const checks = [
    {topics:['array','mimo','fronthaul'],
      q:'示意图上有 16 个天线阵元和 16 路光信号。仅凭这些信息能确定什么？',
      options:['这是 16T16R 系统。','有 16 个阵元，收发链数和独立空间流数还要另查。','同时传了 16 路独立数据。'],
      right:1, why:'一条射频链可以馈给多个阵元，多路光信号也可以承载同一份数据。回到框图，分别数发射链、接收链和独立数据流。'},
    {topics:['general','coherent'],
      q:'“Simulations suggest that the method may reduce errors.” 哪种复述保留了原意？',
      options:['仿真提示，这个方法可能减少错误。','实验证明，这个方法能消除错误。','作者已经确认所有系统都能受益。'],
      right:0, why:'Simulations 指仿真，suggest 和 may 都留有不确定性，reduce 只说减少。先保留这三点，再找仿真条件。'},
    {topics:['linear'],
      q:'甲文报告 EVM 为 2%，乙文为 3%。可以据此认定甲的收发机更好吗？',
      options:['可以，2% 一定更好。','可以，只要两篇都用百分数。','还要核对调制格式、功率、带宽、归一化参考等条件。'],
      right:2, why:'两项数值的大小可以比较，但评价方案还要确认测量方法和运行条件可比。先补齐条件表。'},
    {topics:['engine','interconnect'],
      q:'一个模块同时工作四路，每路 28 Gbaud，使用 PAM4。未扣除编码开销的合计速率是多少？',
      options:['112 Gb/s。','224 Gb/s。','224 Gbaud，等于 4 路空间流。'],
      right:1, why:'PAM4 有四个电平，每个符号可承载 2 比特。每路 28 × 2 = 56 Gb/s，四路合计 224 Gb/s。仅凭光通道数无法确定无线空间流。'},
    {topics:['packaging'],
      q:'论文给出了 1 dB 对准容差。能否直接把这个数字当成整个模块的总损耗？',
      options:['能，整个模块只损耗 1 dB。','能，所有接口加起来都是 1 dB。','要先核实偏移方向、相对损耗阈值和实际测量位置。'],
      right:2, why:'对准容差描述在指定损耗变化范围内允许偏移多远。模块的总损耗还可能包括其他接口与传输损耗。'},
    {topics:['integration'],
      q:'器件的 3 dB 带宽是 23 GHz。仅凭这一项能确定链路的净数据速率吗？',
      options:['不能，还要核对调制格式、信号质量、均衡与编码开销。','能，净速率固定为 23 Gb/s。','能，净速率固定为 46 Gb/s。'],
      right:0, why:'带宽描述器件响应，净数据速率还要看整条链路在给定误码率要求下能可靠传输多少数据。'},
    {topics:['access'],
      q:'一条演示网络经过三段光纤，每段接口不同。把三段距离相加能说明什么？',
      options:['任意一个模块都能无中继地传这么远。','说明演示路径的光纤总长度，单个模块的传输范围需另查。','说明三段都使用同一种调制。'],
      right:1, why:'沿图核对每段起止设备以及是否存在中继和光电转换，再判断一个接口能跨过多长的链路。'},
    {topics:[],
      q:'一篇文章附有全文链接。你读过摘要，没看到传输距离。笔记怎样写最准确？',
      options:['文章没有报告距离。','摘要未说明距离，下一步查图注和实验设置。','按同类论文的距离补上。'],
      right:1, why:'用实际读到的范围限定结论。附有链接只说明有入口，不能推断全文内容。'}
  ];
  const quizFor = key => checks.findIndex(c => c.topics.includes(key));
  const selectQuiz = key => quizFor(key) >= 0 ? quizFor(key) : quizFor('general');
  let question = selectQuiz(guide.dataset.topic);
  function showQuestion() {
    const current = checks[question], answers = $('check-choices'), feedback = $('check-feedback');
    $('check-prompt').textContent = current.q;
    $('check-next').hidden = true;
    feedback.textContent = '';
    answers.replaceChildren();
    current.options.forEach((value,i) => {
      const button = node('button', value);
      button.type = 'button';
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click', () => {
        for (const b of answers.children) b.setAttribute('aria-pressed',String(b === button));
        feedback.dataset.result=i===current.right?'correct':'retry';
        feedback.textContent = (i === current.right ? '判断准确。' : '再想一步。' + current.options[current.right]) + current.why;
        $('check-next').hidden = false;
      });
      answers.append(button);
    });
  }
  $('check-next').addEventListener('click', () => {
    question = (question + 1) % checks.length;
    showQuestion();
    $('check-choices').firstElementChild.focus();
  });
  showQuestion();
  $('study-check').hidden = false;
  if (guide.dataset.topic === 'practice') {
    // All imported fields remain in this tab. Changing a paper clears the previous sentence.
    window.PaperPractice = Object.freeze({firstSentence(text) {
      const first = split(text.trim())[0] || '';
      return first.length <= 450 ? first : '';
    }, open(title, sentence, array) {
      $('study-english').textContent = title;
      $('study-terms').replaceChildren();
      vocabulary($('study-terms'), title, 5);
      input.value = sentence || '';
      clearAnalysis();
      $('english-lab').open = Boolean(sentence);
      $('array-check').open = false;
      $('study-check').open = false;
      $('draw-practice').open = false;
      if (sentence) analyze(sentence, false);
      const key = array ? 'array' :
        /\b(?:fiber.to.chip|photonic packaging|alignment tolerance)\b|耦合|光电封装/i.test(title) ? 'packaging' :
        /\b(?:transceivers?|optical modules?|optical interconnects?|pam[- ]?4|co.packaged optics)\b|光模块|光互连|光收发机/i.test(title) ? 'engine' :
        /\b(?:passive optical network|optical networks?|otdr|pon)\b|光网络/i.test(title) ? 'access' :
        /\b(?:silicon photonic\w*|photonic integrated circuits?)\b|硅光/i.test(title) ? 'integration' : 'general';
      question = selectQuiz(key);
      showQuestion();
    }});
    return;
  }
  const note = $('reading-note'), status = $('reading-status');
  const marker = '【第一遍阅读】';
  $('study-draft').addEventListener('click', () => {
    const lines = [marker, '带着问题读　' + $('study-question').textContent.trim(),
      '用我的话说　', '原文位置与关键词　', '方法、条件与对照　', '作者报告的结果和单位　'];
    if (guide.dataset.array === 'yes') {
      lines.push('射频链数（发 / 收）　待核对', '物理阵元数　待核对',
        '光通道数（波长 / 纤芯 / 模式）　待核对', '独立空间流数　待核对');
    }
    lines.push('我的推断与疑问　', '下次先核对　');
    const exists = note.value.includes(marker);
    const value = note.value + (note.value ? '\n\n' : '') + lines.join('\n');
    if (!exists && value.length > note.maxLength) {
      $('draft-help').textContent = '剩余空间不足，未改动原笔记。请先复制备份，再精简内容。';
      return;
    }
    if (!exists) {
      note.value = value;
      note.dispatchEvent(new Event('input',{bubbles:true}));
      if (status.value === 'queued') { status.value = 'reading'; status.dispatchEvent(new Event('change')); }
    }
    $('draft-help').textContent = exists ? '提纲已经在笔记中，没有重复追加。' : '提纲已追加到草稿，尚未保存。';
    $('personal-note').scrollIntoView({block:'start'});
    note.focus({preventScroll:true});
    const line = '用我的话说　', start = note.value.indexOf(line, note.value.indexOf(marker));
    const caret = start < 0 ? note.value.length : start + line.length;
    note.setSelectionRange(caret, caret);
  });
})();
