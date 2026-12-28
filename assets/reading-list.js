/* §2.1 / §3.6. Shared, read-only projection of reviewed items.
   Keep every title addressable. Mount heavy controls only near the viewport. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const model = JSON.parse($('paper-index').textContent);
  const {rows, venues, ranked, labels, levels, kinds} = model;
  const list = $('today-list') || document.querySelector('.cards');
  const template = $('paper-view');
  const elements = new Map(), index = new Map(), attributes = new Map();
  const search = new Map(), rendered = new WeakSet();
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function anchor(url, text, cls) {
    const a = el('a', text, cls);
    a.href = url;
    return a;
  }
  function briefView(b, status) {
    const box = el('details', '', 'quick-brief'), has = b.sections.length > 0;
    const summary = el('summary', has ? '中文速览 ' : '原文核对清单');
    if (has) summary.append(el('span', '研究重点 · 方法与证据 · 局限'));
    box.append(summary, el('p', '依据已审核解读整理 · ' + status, 'fine'));
    const dl = el('dl');
    for (const section of b.sections) {
      const dd = el('dd', section.text), proof = el('details', '', 'brief-proof');
      proof.append(el('summary', '核对整理依据'), el('p', section.quote),
        el('span', '引自本篇已审核中文解读，核对原文请使用来源链接。', 'fine'));
      dd.append(proof);
      dl.append(el('dt', section.label), dd);
    }
    if (has) box.append(dl);
    const limits = el('ul');
    for (const limit of b.limits.length ? b.limits : ['核对全文中的实验设置、对照基线和适用条件。']) {
      limits.append(el('li', limit));
    }
    box.append(el('h4', '精读需要补齐'), limits);
    if (b.idea) box.append(el('h4', '研究启发 · AI 推断'), el('p', b.idea));
    const a = anchor(b.source_url, '核对原始来源 ↗');
    a.rel = 'noreferrer';
    box.append(a);
    return box;
  }
  function pressed(button, yes, title) {
    button.setAttribute('aria-pressed', String(yes));
    if (yes) button.textContent = title;
  }
  let saved = new Map(), compared = new Set();
  function snapshot() {
    try { saved = new Map(PaperFlow.getReadingEntries().map(e => [e.record_id, e])); }
    catch (_) { saved = new Map(); }
    compared = new Set(PaperFlowResearch.getState().compare);
  }
  snapshot();
  window.addEventListener('paperflow:reading-changed', snapshot);
  window.addEventListener('paperflow:research-changed', snapshot);
  function mount(card) {
    if (!card || card.hidden || rendered.has(card)) return;
    rendered.add(card);
    observer?.unobserve(card);
    const id = card.dataset.id, i = rows[id], v = venues[i.venue];
    const fragment = template.content.cloneNode(true);
    const find = s => fragment.querySelector(s);
    find('.venue-badge').textContent = v.abbr;
    find('.venue-badge').title = v.name;
    find('.paper-kind').textContent = i.document_label || kinds[v.kind];
    find('time').textContent = (i.published_at || '日期待核查').slice(0, 10);
    if (i.is_demo) find('.meta').append(el('span', '虚构演示', 'demo'));
    find('.reading-badge').textContent = levels[i.reading_level] || '资讯';
    // Keep the original, potentially focused title in place during lazy rendering.
    card.prepend(find('.paper-top'));
    const authors = i.attributes.authors;
    find('.paper-authors').textContent = (authors.slice(0, 3).join(' · ') || '作者信息待补充')
      + (authors.length > 3 ? ' 等 ' + authors.length + ' 位作者' : '');
    find('.summary').textContent = i.summary_zh;
    const english = find('.paper-original');
    english.hidden = !i.title_zh || i.title_zh === i.title;
    english.textContent = i.title;
    english.title = i.title;
    const signals = find('.paper-signals');
    if (i.brief) find('.paper-references').prepend(briefView(i.brief, labels[i.evidence_status]));
    signals.append(el('span', labels[i.evidence_status] || '证据待核对', 'signal-evidence'));
    if (labels[i.relevance_class]) signals.append(el('span',labels[i.relevance_class], 'signal-match'));
    if (card.dataset.background==='true') signals.append(el('span', '背景阅读'));
    const rules = find('.paper-venue-rules');
    if (i.title_zh) {
      const title = el('p', i.title, 'original-title');
      title.lang = 'en';
      rules.before(title);
    }
    if (['journal','conference'].includes(v.kind)) {
      const a = anchor('venues.html#hust', v.hust_label, 'institution-badge');
      a.title = v.hust_note;
      rules.append(a);
    }
    if (v.exchange_grade) rules.append(anchor('venues.html#exchange', v.exchange_label, 'exchange-badge'));
    if (v.rank_grade) rules.append(el('span', v.rank_label, 'fine'));
    if (i.attributes.content.direction_basis === 'title-session-rule') rules.after(el('p', '方向来自题名规则，仅作线索。', 'fine'));
    for (const tag of i.topics) {
      const button = el('button', tag);
      button.type = 'button';
      button.dataset.filterTopic = tag;
      button.setAttribute('aria-label', '筛选方向 ' + tag);
      button.setAttribute('aria-pressed', String(tag === ($('topic') || $('today-topic'))?.value));
      find('.tags').append(button);
    }
    const save = find('.save-button'), compare = find('.research-card-actions button');
    Object.assign(save.dataset, {save:id, revision:i.revision});
    compare.dataset.compare = id;
    pressed(save, saved.has(id), '已加入阅读');
    pressed(compare, compared.has(id), '已加入对比');
    card.append(fragment);
    card.classList.remove('card-pending');
    PaperFlowDiscovery.mount(card.querySelector('.card-reference'), 'item', id, i.title_zh || i.title, i.revision);
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(records => {
    for (const entry of records) if (entry.isIntersecting) mount(entry.target);
  }, {rootMargin:'1100px 0px'}) : null;
  const isToday = !!$('today-list'), batch = document.createDocumentFragment();
  for (const row of ranked) index.set(row.record_id, row);
  for (const id of isToday ? [...index.keys()] : Object.keys(rows)) {
    const i = rows[id], v = venues[i.venue], a = i.attributes;
    const article = el('article', '', 'card card-pending');
    article.dataset.id = id;
    article.dataset.revision = i.revision;
    article.dataset.background = i.background || index.get(id)?.background ? 'true' : 'false';
    article.hidden = isToday;
    if (!isToday) {
      Object.assign(article.dataset, {
        attributes:JSON.stringify(a), reading:i.reading_level || '', relevance:i.relevance_class,
        evidence:i.evidence_status, date:i.published_at || '', kind:v.kind, venue:i.venue,
        grade:v.rank_grade || (['journal','unknown'].includes(v.kind) ? 'unmatched' : 'na'),
        hust:v.hust_rule_grade || (['journal','conference'].includes(v.kind) ? 'unverified' : 'na'),
        exchange:v.exchange_grade || 'unlisted', hustOrder:v.hust_order,
        focus:v.focus_tier || 'unrated', rankOrder:v.rank_order, focusOrder:v.focus_order,
        directions:(i.directions || []).join('|'), topics:i.topics.join('|')
      });
      attributes.set(article, a);
      search.set(article, PaperAttributes.norm([i.title, i.title_zh, i.summary_zh, ...i.topics,
        ...a.content.topic_tags, ...a.content.author_keywords, i.doi, ...v.aliases, v.rank_label,
        v.focus_label, v.hust_label, v.exchange_label].join(' ')));
    }
    const h = el('h3');
    h.append(anchor('items/' + encodeURIComponent(id) + '.html', i.title_zh || i.title));
    article.append(h);
    elements.set(id, article);
    batch.append(article);
    observer?.observe(article);
  }
  list.prepend(batch);
  function populate(visible) {
    for (const card of visible.slice(0, observer ? 8 : visible.length)) mount(card);
  }
  function select(topic = '') {
    const triage = new Map(PaperFlowDiscovery.getState().triage.map(t => [t.id, t.decision]));
    const all = ranked.filter(r => !topic || rows[r.record_id].topics.includes(topic)).map(r => {
      const i = rows[r.record_id], entry = saved.get(r.record_id), choice = triage.get('item_' + r.record_id);
      const pref = PaperFlowResearch.preference(i);
      return {...r, i, entry, choice, pref, weight:({deep:2, skim:1})[choice] || 0};
    });
    const allowed = r => !r.pref.excluded && !['later', 'irrelevant'].includes(r.choice);
    const pending = all.filter(r => r.entry && r.entry.status !== 'done')
      .sort((a,b) => Date.parse(b.entry.updated_at) - Date.parse(a.entry.updated_at));
    const pool = all.filter(r => allowed(r) && !r.background &&
      (r.entry?.status !== 'done' || r.entry.revision !== r.revision))
      .sort((a,b) => b.weight - a.weight || b.pref.score - a.pref.score);
    const recommended = pool.slice(0, 6);
    const conference = pool.find(r => r.kind === 'conference');
    if (conference && recommended.length === 6 && !recommended.some(r => r.kind === 'conference')) {
      const last = recommended[5];
      if (conference.weight === last.weight && conference.pref.score === last.pref.score)
        recommended[5] = conference;
    }
    const active = pending.filter(r => r.entry.status === 'reading' && !r.background && allowed(r));
    const first = [...new Set([...active, ...pool])].filter(r => !r.i.is_demo &&
      ['abstract-only','abstract+pdf-link','fulltext-reviewed'].includes(r.i.evidence_status));
    return {all, pending, recommended, first};
  }
  function explain(r) {
    return [r.weight ? (r.choice === 'deep' ? '已选为精读' : '已选为略读') : '',
      r.pref.reason, r.reason, r.entry && r.entry.revision !== r.revision ? '解读已修订，需重新核对' : '']
      .filter(Boolean).join(' · ');
  }
  if ($('study-start')) {
    const practice = $('open-practice');
    const original = $('pick-en');
    if (practice && location.origin === 'http://127.0.0.1:8776') {
      // §2.8 Keep the private direction guide next to the library filters.
      // Only a loopback server with a verified local copy offers this entry.
      fetch('/research-map/', {method:'HEAD',credentials:'omit',redirect:'error'}).then(response => {
        const title = $('library-title');
        if (response.status !== 200 || response.headers.get('X-PaperFlow-Map') !== '1' ||
            !title || $('local-research-map')) return;
        const link = document.createElement('a');
        link.id = 'local-research-map';
        link.className = 'desk-all';
        link.href = '/research-map/';
        link.textContent = '研究方向地图';
        title.after(link);
      }).catch(() => {});
      fetch('/local-lesson.json', {method:'HEAD',credentials:'omit',redirect:'error'}).then(response => {
        const count = Number(response.headers.get('X-Exercise-Count'));
        const date = response.headers.get('X-Exercise-Date');
        if (response.status !== 200 || !Number.isInteger(count) || count < 1 || count > 200) return;
        const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(5).replace('-', ' 月 ') + ' 日 · ' : '';
        $('lesson-description').textContent = count + ' 篇可练习';
        practice.title = day + count + ' 篇中英练习';
        practice.href = '/practice/#lesson';
      }).catch(() => {});
    }
    let pick = 0;
    function suggest(reset = true) {
      const {first} = select();
      pick = !first.length || reset ? 0 : (pick + 1) % first.length;
      const chosen = first[pick];
      $('study-next').hidden = first.length < 2;
      if (!chosen) {
        $('study-title').textContent = '本轮没有合适的新推荐';
        original.hidden = true;
        $('study-reason').removeAttribute('title');
        $('study-mode').textContent = '我的阅读';
        $('study-reason').textContent = '可以翻看已读笔记，或在全部候选里调整阅读安排。';
        $('study-start').href = 'workspace.html';
        $('study-start').textContent = '回顾我的笔记';
        return;
      }
      const {i, record_id:id, entry} = chosen, reading = entry?.status === 'reading';
      $('study-mode').textContent = reading ? '继续阅读' : '推荐阅读';
      original.hidden = !i.title_zh || i.title_zh === i.title;
      original.textContent = i.title;
      original.title = i.title;
      $('study-title').textContent = i.title_zh || i.title;
      $('study-reason').textContent = [venues[i.venue].abbr, (i.published_at||'').slice(0,10), labels[i.evidence_status]].filter(Boolean).join(' · ');
      $('study-reason').title = explain(chosen);
      $('study-start').href = 'items/' + encodeURIComponent(id) + '.html' + (reading ? '#personal-note' : '');
      $('study-start').textContent = reading ? '继续这篇笔记' : '开始阅读';
    }
    $('study-next').addEventListener('click', () => suggest(false));
    for (const key of ['reading','research','discovery']) window.addEventListener('paperflow:' + key + '-changed', suggest);
    suggest();
  }
  window.PaperReadingList = Object.freeze({select, explain, populate, elements, attributes, search, works:Object.values(rows),
    isSaved:id => saved.has(id)});
})();
