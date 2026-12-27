/* §2.8 / §3.6. Shared by both import paths. Nothing persists before confirmation. */
'use strict';
(() => {
  const sizeLimit = 20000;
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function plan(current, incoming) {
    const adapter = window.PaperFlowBackupAdapters.reading;
    const entries = new Map(current.entries.map(e => [e.record_id,e]));
    const conflicts = [];
    let added = 0, updated = 0, kept = 0;
    for (const other of incoming.entries) {
      const mine = entries.get(other.record_id);
      if (!mine) {
        entries.set(other.record_id, other);
        added++;
        continue;
      }
      const newer = Date.parse(other.updated_at) > Date.parse(mine.updated_at);
      if (mine.note !== other.note && (mine.note || !newer)) {
        const separator = '\n\n【备份中的笔记 · 修订 ' + other.revision + ' · ' + other.updated_at.slice(0,10) + '】\n';
        const together = mine.note && other.note && mine.note.length + separator.length + other.note.length <= sizeLimit
          ? mine.note + separator + other.note : '';
        conflicts.push({mine, other, together, choice:'local'});
      } else if (newer) {
        entries.set(other.record_id, other);
        updated++;
      } else kept++;
    }
    function resolve() {
      const final = new Map(entries);
      for (const {mine, other, together, choice} of conflicts) {
        if (choice === 'incoming') final.set(mine.record_id, other);
        if (choice === 'both' && together) final.set(mine.record_id, {
          ...mine, revision:Math.min(mine.revision,other.revision), note:together,
          updated_at:new Date().toISOString()
        });
      }
      const value = adapter.validate({schema:adapter.schema, entries:[...final.values()]});
      if (new TextEncoder().encode(JSON.stringify(value)).length > 5 * 1024 * 1024)
        throw Error('合并后阅读笔记超过 5 MB');
      return value;
    }
    return {added, updated, kept, conflicts, resolve};
  }
  function show(host, plan) {
    host.replaceChildren();
    if (!plan.conflicts.length) return;
    host.append(make('h3',plan.conflicts.length + ' 篇笔记内容不同'),
      make('p','默认保留本机版本。按篇核对文字、进度与修订，确认后再合并。两份都保留时，备份文字会追加到本机笔记，进度沿用本机。'));
    const statuses = {queued:'待读', reading:'在读', done:'已读'};
    plan.conflicts.forEach((item, index) => {
      const details = make('details');
      details.open = index === 0;
      const title = make('summary');
      function updateTitle() {
        const selected = {local:'保留本机',incoming:'采用备份',both:'两份都保留'}[item.choice];
        title.textContent = (index+1) + ' · ' + selected + ' · ' + item.mine.record_id;
      }
      updateTitle();
      details.append(title);
      for (const [label, entry] of [['本机',item.mine],['备份',item.other]]) {
        const stamp = new Date(entry.updated_at).toLocaleString('zh-CN');
        details.append(make('strong',label+' · '+statuses[entry.status]+' · 修订 '+entry.revision+' · '+stamp),
                       make('pre',entry.note || '（空笔记）'));
      }
      const label = make('label','选择保留的内容');
      const select = make('select');
      select.add(new Option('保留本机版本','local'));
      select.add(new Option(item.other.note ? '采用备份版本' : '采用备份，清空这篇的笔记','incoming'));
      if (item.together) select.add(new Option('两份都保留，分段追加','both'));
      else if (item.mine.note && item.other.note)
        details.append(make('p','合并两份将超过 20,000 字符。请先复制要保留的文字，再选一个版本。'));
      select.addEventListener('change', () => { item.choice = select.value; updateTitle(); });
      label.append(select);
      details.append(label);
      host.append(details);
    });
  }
  window.PaperFlowNoteMerge = Object.freeze({plan, show});
})();
