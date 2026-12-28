"use strict";
(() => {
  const controls = Object.fromEntries(["search", "author", "keyword", "keyword_source", "metadata", "year", "topic", "venue", "grade", "hust", "exchange", "focus", "kind", "period", "sort", "reading", "relevance", "evidence", "saved"].map(id => [id, document.getElementById(id)]));
  const searchUI=PaperSearchControls.bind(controls,()=>filterCards()),cv=PaperSearchControls.value;
  const {elements, attributes, search:searchText, populate, isSaved} = PaperReadingList;
  const cards = [...elements.values()];
  const container = document.querySelector(".cards");
  const reset = document.getElementById("reset-filters");
  const active = document.getElementById("active-filters");
  const normalize = PaperAttributes.norm;
  const directions = Array.from(document.querySelectorAll('[data-direction]'));
  let direction = '';
  for (const button of directions) {
    const key = button.dataset.direction;
    const total = key ? cards.filter(card=>card.dataset.directions.split('|').includes(key)).length : cards.length;
    button.title = button.textContent + ' · ' + total + ' 条方向线索';
    button.addEventListener('click', () => {
      const standard=controls.sort.value===defaultOrder();
      direction = key;
      if(standard)controls.sort.value=defaultOrder();
      filterCards();
      if(button.getBoundingClientRect().top < document.querySelector('.site-header').offsetHeight)
        document.getElementById('research').scrollIntoView({block:'start'});
    });
  }
  let previousOrder;
  // Default in a subject view: empirical/methods work first, background still available.
  const defaultOrder=()=>direction?'research':'date';
  let sorted = cards;
  const labels = {search: "搜索", author:"作者",keyword:"关键词",keyword_source:"关键词来源",metadata:"资料",year:"年份",topic: "方向", venue: "刊会", grade: "CIE等级", hust: "院规参考级", exchange: "交流目录", focus: "关注级", kind: "类型", period: "时间", sort: "排序", reading: "阅读建议", relevance: "相关性", evidence: "证据", saved: "阅读清单"};
  function isActive(id) { return cv(controls[id]) !== (id === "sort" ? defaultOrder() : ""); }
  function readUrl() {
    const params = new URLSearchParams(location.search);
    const requested = params.get('direction');
    direction = directions.some(b=>b.dataset.direction===requested) ? requested : '';
    for (const [id, control] of Object.entries(controls)) {
      const value = params.get(id === "search" ? "q" : id) || (id === "sort" ? defaultOrder() : "");
      control.value = value;
      if(id==='topic')PaperAttributes.restoreTopic(control,value);
      if (control.tagName === 'SELECT' && control.selectedIndex < 0) control.value = id === "sort" ? defaultOrder() : "";
    }
    searchUI.reset();document.dispatchEvent(new Event('paperflow:filters-restored'));
  }
  function filterCards(updateUrl = true) {
    searchUI.sync();
    PaperAttributes.constrainVenues(controls.venue,controls.kind.value);
    const today = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Shanghai"});
    const todayMs = Date.parse(today + "T00:00:00Z");
    const query = normalize(cv(controls.search));
    const filters = Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,cv(c)]));
    const matches = card => {
      const d = card.dataset;
      const date = /^\d{4}-\d{2}-\d{2}/.test(d.date) ? Date.parse(d.date.slice(0, 10) + "T00:00:00Z") : NaN;
      const attrs=attributes.get(card);
      return (!direction || d.directions.split('|').includes(direction)) &&
        PaperAttributes.searchMatch(searchText.get(card),attrs.authors,query) &&
        PaperAttributes.match(attrs, filters) &&
        (!controls.year.value || String(attrs.bibliography.year||'unknown')===controls.year.value) &&
        (!controls.topic.value || PaperAttributes.topicMatch(d.topics.split("|"),controls.topic.value)) &&
        ["venue", "grade", "hust", "exchange", "focus", "kind", "reading", "relevance", "evidence"].every(id => !controls[id].value || d[id] === controls[id].value) &&
        (!controls.saved.value || isSaved(d.id)) &&
        (!controls.period.value || (date <= todayMs && date >= todayMs - (Number(controls.period.value) - 1) * 86400000));
    };
    for (const card of cards) {
      const hide = !matches(card);
      if (card.hidden !== hide) card.hidden = hide;
    }
    const order = controls.sort.value;
    if (previousOrder !== order) {
      sorted = cards.slice().sort((a, b) => {
      if(order==='research'){
        const background=Number(a.dataset.background==='true')-Number(b.dataset.background==='true');
        if(background)return background;
        const rank={direct:0,enabling:1,exploratory:2,peripheral:3};
        const diff=(rank[a.dataset.relevance]??4)-(rank[b.dataset.relevance]??4);
        if(diff)return diff;
      }
      const rank = order === 'reading' ? ('ABCD'.indexOf(a.dataset.reading || '-') < 0 ? 99 : 'ABCD'.indexOf(a.dataset.reading)) - ('ABCD'.indexOf(b.dataset.reading || '-') < 0 ? 99 : 'ABCD'.indexOf(b.dataset.reading)) : order === "hust" ? Number(a.dataset.hustOrder) - Number(b.dataset.hustOrder) : order === "grade" ? Number(a.dataset.rankOrder) - Number(b.dataset.rankOrder) : order === "focus" ? Number(a.dataset.focusOrder) - Number(b.dataset.focusOrder) : 0;
        return rank || b.dataset.date.localeCompare(a.dataset.date);
      });
      if (order !== 'date' || previousOrder) container.prepend(...sorted);

      previousOrder = order;
    }
    const shown = sorted.filter(card => !card.hidden);
    const visible = shown.length;
    populate(shown);
    document.getElementById("count").textContent = `${visible} / ${cards.length} 条`;
    document.getElementById("empty").hidden = visible !== 0;
    active.replaceChildren();
    for (const [id, control] of Object.entries(controls)) {
      if (!isActive(id)) continue;
      const chip = document.createElement("button"); chip.type = "button";
      const text = control.tagName !== 'SELECT' ? cv(control) : control.options[control.selectedIndex].text;
      chip.textContent = labels[id] + "：" + text + " ×";
      chip.setAttribute("aria-label", "移除" + labels[id] + "筛选：" + text);
      chip.addEventListener("click", () => { PaperSearchControls.set(control,id === "sort" ? defaultOrder() : ""); searchUI.sync();filterCards(); });
      active.append(chip);
    }
    for (const button of directions) {
      const current = button.dataset.direction===direction;
      button.setAttribute('aria-pressed',String(current));
      if(current) document.getElementById('direction-scope').textContent =
        direction ? button.textContent+' · 方向线索' : '精选解读';
    }
    const tip = document.getElementById('direction-note');
    tip.textContent = ({
      engine:'光模块、光收发机和光引擎。先在框图上找到电转光与光转电的位置，再区分单路速率、总速率和净载荷。',
      packaging:'封装与光纤耦合。插入损耗在哪两个位置之间测得？比较对准容差前，先核对损耗阈值和偏移方向。',
      interconnect:'光互连与直接检测。区分 Gbaud（每秒多少个符号）与 Gb/s（每秒多少比特），先看单路，再算合计。',
      integration:'硅光、调制器、光源与探测器。先看器件输入输出，再查数据来自仿真、裸芯片还是封装后的实验。',
      access:'光网络与链路监测。先画出两端和中间节点，区分每一段的长度、速率、损耗和测量方法。',
      array:'阵列线索包括相位相干和阵列校准。先分开记录射频链、阵元、光通道和独立空间流，再判断是否符合 16T16R。',
      mimo:'这里也收录波束赋形和空间复用的线索。要判断是否为 MIMO，需核对收发结构、信道和信号映射。'
    })[direction] || '';
    if (direction && !visible) tip.textContent += (tip.textContent ? ' ' : '') +
      '当前筛选没有匹配的解读，可以清除附加条件，或到「全部题录」查找更多论文。';
    tip.hidden = !tip.textContent;
    reset.hidden = !direction && !Object.keys(controls).some(isActive);
    document.dispatchEvent(new Event('paperflow:library-filtered'));
    for (const button of document.querySelectorAll("[data-filter-topic]")) button.setAttribute("aria-pressed", String(button.dataset.filterTopic === controls.topic.value));
    for (const button of document.querySelectorAll('[data-quick]')) button.setAttribute('aria-pressed', String(controls[button.dataset.quick].value === button.dataset.value));
    if (updateUrl) {
      const url = new URL(location.href);
      if (direction) url.searchParams.set('direction',direction);
      else url.searchParams.delete('direction');
      for (const [id, control] of Object.entries(controls)) {
        const key = id === "search" ? "q" : id;
        if (isActive(id)) url.searchParams.set(key, cv(control)); else url.searchParams.delete(key);
      }
      history.replaceState(null, "", url);
    }
  }
  controls.kind.addEventListener('input',()=>PaperAttributes.constrainVenues(controls.venue,controls.kind.value,true));
  for (const control of Object.values(controls)) if(control.tagName==='SELECT')control.addEventListener("input", () => filterCards());
  reset.addEventListener("click", () => { direction = ''; for (const [id, control] of Object.entries(controls)) PaperSearchControls.set(control,id === "sort" ? defaultOrder() : ""); searchUI.sync();filterCards(); controls.search.focus(); });
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-filter-topic]");
    if (button) { controls.topic.value = button.dataset.filterTopic; filterCards(); }
    const quick = event.target.closest('[data-quick]');
    if (quick) { const control = controls[quick.dataset.quick]; control.value = control.value === quick.dataset.value ? '' : quick.dataset.value; filterCards(); }
  });
  window.addEventListener("popstate", () => { readUrl(); filterCards(false); });
  window.addEventListener('paperflow:reading-changed', () => filterCards(false));
  searchUI.setAuthors([...attributes.values()],PaperReadingList.works);readUrl(); filterCards(false);
  document.getElementById('paper-fallback')?.remove();
})();
