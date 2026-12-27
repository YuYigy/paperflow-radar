/* Local unsaved work. Nothing is persisted here. Each form binds to one record.
   A changed record can be saved as a separate copy or kept open for comparison. */
'use strict';
(() => {
  function watch(form, message) {
    if (!form) return null;
    const values = () => JSON.stringify([...form.elements].filter(e =>
      e.matches('input,textarea,select') && !e.hasAttribute('data-draft-ignore')).map(e => [e.id, e.multiple ?
        [...e.selectedOptions].map(option => option.value).sort() :
        e.type === 'checkbox' ? e.checked : e.value]));
    const source = value => JSON.stringify(value ?? null);
    let initial, original, changed = false;
    function bind(record) {
      initial = values();
      original = source(record);
      changed = false;
    }
    function dirty() { return changed && values() !== initial; }
    function moved(record) { return original !== source(record); }
    function discard() {
      return !dirty() || confirm('这份草稿还没有保存。要放弃当前修改吗？');
    }
    function copyOnConflict(record) {
      if (!moved(record)) return 'same';
      if (confirm('这条记录在其他操作中已修改或删除。要把当前草稿另存为新记录吗？取消可继续编辑。'))
        return 'copy';
      message('当前草稿已保留。其他操作中保存的版本未被覆盖。');
      return 'keep';
    }
    function edited(event) {
      if (event.target.hasAttribute('data-draft-ignore')) return;
      changed = true;
      if (dirty()) message('有未保存的修改。按 Ctrl+S 或点击保存。');
      else message('尚无新的修改。');
    }
    for (const event of ['input', 'change']) form.addEventListener(event, edited);
    form.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.isComposing &&
           event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!event.repeat) form.requestSubmit();
      }
    });
    window.addEventListener('beforeunload', event => {
      if (dirty()) {
        event.preventDefault();
        event.returnValue = true;
      }
    });
    bind();
    return Object.freeze({dirty, discard, bind, moved, copyOnConflict});
  }
  window.PaperDraftGuard = Object.freeze({watch});
})();
