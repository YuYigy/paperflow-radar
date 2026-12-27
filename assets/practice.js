/* File API only. No transmission, storage, arbitrary markup, or imported URLs. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const title = $('practice-title'), pick = $('practice-select'), file = $('practice-file');
  const picker = $('practice-pick'), source = $('practice-link'), status = $('practice-result');
  const exercise = {
    title: 'Two transmitters may carry the same data.',
    translation: '两个发射器可能承载相同的数据。',
    label: '先试一道题，两个发射器能传几路数据？',
    question: '先数设备，再看数据。两个发射器重复发送同一组比特时，有几份独立的信息？',
    context: '先找 may 和 the same。试着删掉 may 再读一遍，语气发生了什么变化？',
    sentence: 'Two transmitters may carry the same data.',
    meta: '自编示例 · 以下内容不代表任何论文的结论', array: true
  };
  const trial = $('translation-draft'), nextLesson = $('practice-next');
  const help = $('english-help'), defaultHelp = help.textContent;
  let records = [], generation = 0, bundled = false;
  function lessonNumber() {
    return /^#lesson(?:-(\d{1,3}))?$/.exec(location.hash);
  }
  // An optional bookmark stores just a position in the built-in lesson.
  // Never put titles, identifiers or user-entered text in the URL.
  function bookmark() {
    if (!bundled && !lessonNumber()) return;
    const url = new URL(location.href);
    url.hash = bundled ? ('lesson' + (previous > 0 ? '-' + (previous+1) : '')) : '';
    try { history.replaceState(history.state, '', url.href); } catch { /* local files may block this */ }
  }
  const clean = (x, max) => typeof x === 'string' ? x.trim().slice(0,max) : '';
  function exerciseData(item, sample) {
    // Character spans are derived from word offsets in the exact displayed text.
    // Explanations in a local list are plain text. Ignore malformed extensions.
    const quiz = item.check, choices = quiz?.options;
    const valid = Array.isArray(choices) && choices.length === 3 &&
      choices.every(x => clean(x, 180)) && new Set(choices).size === 3 &&
      Number.isInteger(quiz.correct) && quiz.correct >= 0 && quiz.correct < choices.length &&
      clean(quiz.prompt, 300) && clean(quiz.feedback, 500);
    const check = valid ? {prompt:clean(quiz.prompt,300), options:choices.map(x=>clean(x,180)),
      correct:quiz.correct, feedback:clean(quiz.feedback,500)} : null;
    const groups = [], words = sample.trim().split(/\s+/);
    let at = 0;
    if (Array.isArray(item.chunks) && item.chunks.length <= 8) {
      for (const part of item.chunks) {
        if (!Array.isArray(part) || !Number.isInteger(part[0]) || part[0] <= at ||
            part[0] > words.length || !clean(part[1],200)) { at = 0; break; }
        groups.push([words.slice(at,part[0]).join(' '), clean(part[1],200)]);
        at = part[0];
      }
    }
    return {check, groups:at === words.length ? groups : []};
  }
  function reading(item, custom) {
    if (!item || typeof item !== 'object' || !clean(item.title, 1500)) return null;
    const doi = clean(item.doi, 256).replace(/^https:\/\/doi\.org\//i,'');
    const arxiv = clean(item.arxiv_id, 64);
    const link = /^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i.test(doi) ? 'https://doi.org/' + doi :
      /^\d{4}\.\d{4,5}(?:v\d+)?$/.test(arxiv) ? 'https://arxiv.org/abs/' + arxiv : '';
    const name = clean(item.title, 1500);
    const array = /antenna|array|mimo|beamform|spatial multiplex|multi.channel|阵列|多天线/i.test(name);
    const transport = /\b(?:front[- ]?haul|radio[- ]over[- ]fib(?:er|re)|a?rof)\b|光前传|射频光/i.test(name)
      && !/\b(?:front[- ]?haul[- ]free|without (?:a )?front[- ]?haul)\b|无前传/i.test(name);
    const abstract = item.evidence_status === 'metadata-only' ? '' : clean(custom ? item.excerpt : item.abstract, 6000);
    const sentence = PaperPractice.firstSentence(abstract);
    const label = custom && clean(item.title_zh, 400);
    const exact = custom && (!item.excerpt || (typeof item.excerpt === 'string' && item.excerpt.trim() === sentence)) &&
      item.title.trim() === name;
    const question = custom && clean(item.question, 500);
    const published = clean(item.published, 10);
    return {
      title: name, label: label || name, translation: '', link, sentence,
      reference: exact ? clean(item.translation, 600) : '',
      ...(exact ? exerciseData(item, sentence || name) : {}), array: array || transport,
      meta: [published, custom ? '阅读练习 · 结论请核对原文' : '检索清单 · 尚未经过网页审核',
             sentence ? '可练习一个原文片段' : '先读题名，按需补充摘要'].filter(Boolean).join(' · '),
      context: custom ? clean(item.hint, 550) : '',
      question: question || (transport ? '沿着信号路径找两端设备。中间传的是哪种信号？作者实测或仿真了哪一段？' :
        array ? '阵元、射频链、光通道、独立数据流各有多少？没看到的数据先留空。' :
        '先找研究对象和动作。作者改了什么，用什么对照证明它有用？')
    };
  }
  function hideReadingAids() {
    for (const id of ['practice-groups','excerpt-groups']) {
      const area = $(id);
      area.open = false;
      area.hidden = true;
      area.querySelector('dl').replaceChildren();
    }
    $('paper-check').hidden = true;
    nextLesson.hidden = $('practice-stop').hidden = true;
    nextLesson.textContent = '下一篇';
    $('paper-check-choices').replaceChildren();
    $('paper-check-prompt').textContent = $('paper-check-feedback').textContent = '';
    $('return-to-text').onclick = null;
  }
  function readingAids(item) {
    hideReadingAids();
    $('practice-reset').hidden = true;
    if (item.groups?.length) {
      const area = $(item.sentence ? 'excerpt-groups' : 'practice-groups');
      for (const [phrase, gloss] of item.groups) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.lang = 'en';
        dt.textContent = phrase;
        dd.textContent = gloss;
        area.querySelector('dl').append(dt,dd);
      }
      area.hidden = false;
    }
    const quiz = item.check;
    if (!quiz) return;
    const choices = $('paper-check-choices'), feedback = $('paper-check-feedback');
    $('paper-check-prompt').textContent = quiz.prompt;
    quiz.options.forEach((value,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = value;
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click', () => {
        for (const b of choices.children) b.setAttribute('aria-pressed',String(b === button));
        feedback.dataset.result = i===quiz.correct ? 'correct' : 'retry';
        feedback.textContent = (i === quiz.correct ? '判断准确。' : '再看一眼原文。') + quiz.feedback;
        nextLesson.hidden = i !== quiz.correct || previous + 1 >= records.length;
        nextLesson.textContent = '下一篇 · ' + (previous + 2) + ' / ' + records.length;
        $('practice-stop').hidden = i !== quiz.correct;
      });
      choices.append(button);
    });
    $('return-to-text').onclick = () => {
      const back = item.sentence ? ($('lesson-editor') ? $('english-summary') : $('study-input')) : $('title-practice');
      if (item.sentence) $('english-lab').open = true;
      else back.tabIndex = -1;
      back.focus({preventScroll:true});
      back.scrollIntoView({block:'center'});
    };
    $('paper-check').hidden = false;
  }
  function show(item) {
    const loaded = item !== exercise;
    const number = $('lesson-number');
    if(number) {
      number.textContent=loaded ? '第 ' + (pick.selectedIndex+1) + ' / ' + records.length + ' 篇' : '选择一篇';
      $('lesson').classList.toggle('has-lesson',loaded);
      $('lesson').classList.toggle('has-sentence',Boolean(item.sentence));
      $('title-terms').open = !item.sentence;
    }
    // Keep the same input accessible when only a title is available.
    if (item.sentence) $('practice-translation').before($('try-translation'));
    else $('english-lab').before($('try-translation'));
    trial.value = '';
    $('english-summary').textContent = item.sentence ? '读一句英文，找出结论的条件' : '粘贴一段英文，看看怎么拆句';
    help.textContent = item.sentence ? '先找主语和动作。遇到生词，先猜它会不会改变结论。' : defaultHelp;
    $('try-translation').querySelector('label').textContent = item.sentence ? '试着用自己的话译一句（可选）' : '试着翻译题名（可选）';
    trial.placeholder = item.sentence ? '谁在什么条件下，做到了什么？有一个词拿不准，也可以打个问号。' : '先用中文说说题名中的研究对象。';
    $('practice-begin').hidden = !loaded;
    $('practice-begin').textContent = item.sentence ? '读一句英文' : '读英文题名';
    $('practice-begin').href = item.sentence ? '#english-lab' : '#title-practice';
    $('open-list').classList.toggle('button', !loaded);
    $('open-list').textContent = loaded ? '换一份清单' : '打开本机清单';
    title.textContent = item.label;
    title.classList.toggle('practice-selected',loaded);
    $('practice-meta').textContent = item.meta;
    $('practice-context').textContent = item.context;
    $('practice-context').hidden = !item.context;
    $('study-translation').hidden = !item.translation;
    source.hidden = !item.link;
    if (item.link) source.href = item.link; else source.removeAttribute('href');
    $('study-question').textContent = item.question;
    PaperPractice.open(item.title, item.sentence, item.array);
    if ($('lesson-editor')) $('lesson-editor').open = !item.sentence;
    readingAids(item);
    const translation = $('practice-translation');
    translation.open = false;
    translation.hidden = !(item.reference && item.sentence);
    $('practice-zh').textContent = item.reference || '';
    $('study-hint').textContent = item === exercise ? '自编练习句，不代表论文结论。' :
        (item.sentence ? '从所选清单提取的原文片段，请对照来源核实。' : '只有题名可用。可以自行补充原文。');
  }
  $('practice-begin').addEventListener('click', event => {
    event.preventDefault();
    const sentence = Boolean(records[previous]?.sentence);
    if (sentence) $('english-lab').open = true;
    const focus = sentence ? $('english-summary') : $('title-practice');
    if (!sentence) focus.tabIndex = -1;
    focus.focus({preventScroll:true});
    focus.scrollIntoView({block:'start'});
  });
  function loadList(list, skipped = 0, builtin = false) {
    records = list;
    bundled = builtin;
    const pos = builtin ? Number(lessonNumber()?.[1] || 1) - 1 : 0;
    previous = pos >= 0 && pos < list.length ? pos : 0;
    pick.replaceChildren(...records.map((p,i) => new Option((i+1)+' · '+p.label, String(i))));
    picker.hidden = $('forget-list').hidden = false;
    status.textContent = '已打开 ' + list.length + ' 篇。文件和练习只在本页使用，不会上传。' +
      (skipped ? '已跳过缺少题名的记录。' : '');
    pick.selectedIndex = previous;
    show(list[previous]);
    if (previous > 0) status.textContent = '已打开第 ' + (previous+1) + ' 篇，共 ' + list.length + ' 篇。练习只在本页使用。';
    if (!builtin) bookmark();
  }
  function clear() {
    generation++;
    records = [];
    bundled = false;
    file.value = '';
    picker.hidden = $('forget-list').hidden = true;
    pick.replaceChildren();
    show(exercise);
  }
  function hasDraft() {
    const current = records[previous] || exercise;
    const draft = $('study-input').value.trim();
    return Boolean(trial.value.trim() || (draft && draft !== current.sentence));
  }
  function replaceable() {
    return !hasDraft() || confirm('切换后不会保留本页的试译和你粘贴的英文。确认已复制需要保留的部分？');
  }
  window.addEventListener('beforeunload', event => {
    if (!hasDraft()) return;
    event.preventDefault();
    event.returnValue = true;
  });
  function hideTranslation() {
    hideReadingAids();
    $('practice-reset').hidden = false;
    $('practice-translation').hidden = true;
    $('practice-translation').open = false;
    $('practice-zh').textContent = '';
    $('english-summary').textContent = '读自己的英文片段';
    help.textContent = defaultHelp;
  }
  $('study-input').addEventListener('input',hideTranslation);
  $('study-example').addEventListener('click',hideTranslation);
  $('study-clear').addEventListener('click',hideTranslation);
  $('practice-reset').addEventListener('click', () => {
    if (!replaceable()) return;
    const item = records[pick.selectedIndex] || exercise;
    show(item);
    $('english-lab').open = true;
    if ($('lesson-editor') && item.sentence) $('english-summary').focus();
    else $('study-input').focus();
  });
  let previous = 0;
  pick.addEventListener('change', () => {
    generation++;
    const next = pick.selectedIndex;
    pick.selectedIndex = previous;
    if (!replaceable()) return;
    previous = pick.selectedIndex = next;
    show(records[next]);
    bookmark();
    status.textContent = '正在练习第 ' + (next+1) + ' 篇，共 ' + records.length + ' 篇。';
  });
  nextLesson.addEventListener('click', () => {
    if (nextLesson.hidden || previous + 1 >= records.length || !replaceable()) return;
    generation++;
    pick.selectedIndex = ++previous;
    show(records[previous]);
    bookmark();
    status.textContent = '正在练习第 ' + (previous+1) + ' 篇，共 ' + records.length + ' 篇。';
    $('practice-begin').focus({preventScroll:true});
    $('practice-begin').scrollIntoView({block:'center'});
  });
  $('open-list').addEventListener('click', () => file.click());
  $('forget-list').addEventListener('click', () => {
    if (!replaceable()) return;
    clear();
    bookmark();
    status.textContent = '已清除本页导入的资料。';
    $('open-list').focus();
  });
  file.addEventListener('change', async () => {
    const chosen = file.files[0];
    file.value = '';
    if (!chosen) return;
    const request = ++generation;
    if (chosen.size > 12 * 1024 * 1024) {
      status.textContent = '文件超过 12 MB。请选择精选清单 selected.json。';
      return;
    }
    try {
      const data = JSON.parse((await chosen.text()).replace(/^\uFEFF/, ''));
      if (request !== generation) return;
      // Files can finish out of order. Never let a stale request replace the latest lesson.
      const custom = data?.schema === 'paperflow.practice/v1';
      if ((!custom && data?.schema !== 'paperflow.selected/v2') ||
          !Array.isArray(data.candidates) || data.candidates.length > 200) throw Error();
      const list = data.candidates.map(item => reading(item,custom)).filter(Boolean);
      if (!list.length) {
        status.textContent = '没有可读的标题。请检查清单，或继续练习当前这一篇。';
        return;
      }
      if (!replaceable()) return;
      loadList(list, data.candidates.length - list.length);
      pick.focus({preventScroll:true});
    } catch (_) {
      if (request === generation) status.textContent = '文件无法识别。请选择 selected.json 或 PaperFlow 阅读练习清单，原内容保留。';
    }
  });
  async function start() {
    // Only the standalone, explicitly exported HTML has a bundled exercise.
    const demo = $('bundled-exercises');
    if (demo) {
      const data = JSON.parse(demo.textContent);
      const list = data.candidates.map(item => reading(item,true)).filter(Boolean);
      if (list.length) { loadList(list, 0, true); return; }
    }
    show(exercise);
    if (location.origin !== 'http://127.0.0.1:8776' || !lessonNumber()) return;
    if (records.length) return;
    const request = ++generation;
    status.textContent = '正在读取本机练习…';
    try {
      const response = await fetch('/local-lesson.json',{credentials:'omit',redirect:'error'});
      if (response.status !== 200 || Number(response.headers.get('Content-Length')) > 2_000_000) throw Error();
      const data = await response.json();
      if (request !== generation || !replaceable()) return;
      if (data.schema !== 'paperflow.practice/v1' || !Array.isArray(data.candidates) ||
          data.candidates.length > 200) throw Error();
      const list = data.candidates.map(item => reading(item,true)).filter(Boolean);
      if (!list.length) throw Error();
      loadList(list, 0, true);
      document.querySelector('.practice .intro').textContent =
        '自己试译一句，再对照短语提示，最后用一道题核实理解。';
    } catch (_) {
      if (request === generation) status.textContent = '暂时无法打开本机练习。可选择清单文件，或使用下面的自编例句。';
    }
  }
  start();
  window.addEventListener('hashchange', () => {
    const target = lessonNumber();
    if (!target || (!bundled && records.length)) return;
    if (!records.length) {
      if (location.origin === 'http://127.0.0.1:8776' && replaceable()) start();
      return;
    }
    const position = Number(target[1] || 1) - 1;
    if (position === previous) return;
    if (position < 0 || position >= records.length || !replaceable()) { bookmark(); return; }
    generation++;
    pick.selectedIndex = previous = position;
    show(records[previous]);
    status.textContent = '正在练习第 ' + (previous+1) + ' 篇，共 ' + records.length + ' 篇。';
    $('practice-begin').focus();
  });
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted) start(); });
})();
