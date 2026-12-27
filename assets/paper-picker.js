/* Keep search ephemeral. Only an explicit form submission can write associations.
   A query string can choose an existing paper, never inject a title or a source URL. */
'use strict';
(() => {
  function attach(prefix, select) {
    const field = name => document.getElementById(prefix + '-' + name);
    const search = field('find'), picked = field('picked'), unlink = field('unlink');
    const chooser = field('chooser');
    const words = new Map();
    const fold = value => value.normalize('NFKC').toLowerCase();
    let pending = new URLSearchParams(location.search).get('paper');
    let missing = false;
    function update() {
      const current = [...select.selectedOptions].filter(option => option.value);
      picked.hidden = !missing && !current.length;
      picked.textContent = current.length ? '已选 ' + current.length + ' 篇 · ' +
        current.map(option => option.text).join(' / ') :
        missing ? '原论文已不在当前目录，请核对后重新选择。' : '';
      if (unlink) unlink.hidden = !current.length;
      const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
      let count = 0;
      for (const option of select.options) {
        if (!option.value) continue;
        const text = words.get(option.value) || fold(option.text);
        const matches = terms.every(term => text.includes(term));
        const hidden = !option.selected && !matches;
        if (option.hidden !== hidden) option.hidden = hidden;
        if (matches) count++;
      }
      field('matches').textContent = terms.length ? '匹配 ' + count + ' 篇' +
        (current.length ? '，保留已选论文' : '') : '';
    }
    function reset() {
      pending = null;
      missing = false;
      search.value = '';
      chooser.open = true;
      update();
    }
    function ready(papers, draft, prefill) {
      for (const p of papers) words.set(p.record_id,
        fold([p.title_zh, p.title, ...(p.authors || []), p.doi].join(' ')));
      if (pending && !draft.dirty() && !select.value) {
        const match = papers.find(p => p.record_id === pending);
        if (match) {
          select.value = pending;
          if (prefill) prefill(match);
          if (!search.value && !chooser.contains(document.activeElement)) chooser.open = false;
          draft.bind();
        } else missing = true;
      }
      pending = null;
      update();
    }
    search.addEventListener('input', update);
    search.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        select.focus();
      }
    });
    select.addEventListener('invalid', () => {chooser.open = true;});
    select.addEventListener('change', () => {missing = false; update();});
    unlink?.addEventListener('click', () => {
      chooser.open = true;
      select.selectedIndex = -1;
      select.dispatchEvent(new Event('change', {bubbles:true}));
      search.focus();
    });
    return Object.freeze({ready, reset, update});
  }
  window.PaperPicker = Object.freeze({attach});
})();
