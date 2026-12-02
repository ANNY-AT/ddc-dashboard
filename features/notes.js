/* notes.js
   精读笔记：论文 / 仓库 / 博客三类，待读队列 + 星级。
   新增一块按类型、按星级的细分统计。 */
/* ==== 功能：精读笔记 START ==== */
const Notes = {
  filter: 'all',

  KINDS: [
    { id:'paper', n:'论文', em:'📕', c:'#e7a9b6' },
    { id:'repo',  n:'仓库', em:'📘', c:'#8fc7f0' },
    { id:'blog',  n:'博客', em:'📗', c:'#e9c295' }
  ],

  items(){
    return Store.list('notes').sort((a, b) => (b._u || 0) - (a._u || 0));
  },

  add(){
    const title = document.getElementById('noteTitle').value.trim();
    if (!title) return UI.toast('至少写个标题');
    Store.upsert('notes', {
      title,
      kind: document.getElementById('noteKind').value,
      rate: parseInt(document.getElementById('noteRate').value, 10) || 1,
      point: document.getElementById('notePoint').value.trim(),
      queue: false
    });
    document.getElementById('noteTitle').value = '';
    document.getElementById('notePoint').value = '';
    Util.mark();
    UI.toast('已记下');
    App.refresh();
  },

  toggleRead(id){
    const it = this.items().find(x => x.id === id);
    if (!it) return;
    Store.upsert('notes', { id, queue: !it.queue });
    App.refresh();
  },

  del(id){
    if (!confirm('删掉这篇笔记？')) return;
    Store.softDelete('notes', id);
    App.refresh();
  },

  renderStats(all){
    const box = document.getElementById('noteStats');
    if (!box) return;
    const queue = all.filter(x => x.queue).length;
    const read = all.length - queue;
    const rate3 = all.filter(x => (x.rate || 1) >= 3).length;
    const avgRate = all.length ? (all.reduce((a, x) => a + (x.rate || 1), 0) / all.length) : 0;

    const kindRows = this.KINDS.map(k => {
      const list = all.filter(x => x.kind === k.id);
      const r = list.filter(x => !x.queue).length;
      return `<div class="drow">
        <span class="nm"><em>${k.em}</em>${k.n}</span>
        ${Util.bar(Util.pct(r, list.length))}
        <span class="vv"><b>${r}</b>/${list.length}</span>
      </div>`;
    }).join('');

    const starRows = [3, 2, 1].map(s => {
      const n = all.filter(x => (x.rate || 1) === s).length;
      return `<div class="drow">
        <span class="nm">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span>
        ${Util.bar(Util.pct(n, all.length))}
        <span class="vv"><b>${n}</b> 篇</span>
      </div>`;
    }).join('');

    box.innerHTML = `
      <h2><span class="em">📚</span>阅读台账<span class="tag b">NOTES</span></h2>
      <p class="hd-note">上排按类型看已读率，下排按星级看占比。条越满，说明这一类消化得越好。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">📄 全部笔记</div><div class="v">${all.length}<small>篇</small></div><div class="s">论文 ${all.filter(x => x.kind === 'paper').length} · 仓库 ${all.filter(x => x.kind === 'repo').length} · 博客 ${all.filter(x => x.kind === 'blog').length}</div></div>
        <div class="kpi a"><div class="t">🕯️ 待读队列</div><div class="v">${queue}<small>篇</small></div><div class="s">占 ${Util.pct(queue, all.length)}%</div></div>
        <div class="kpi b"><div class="t">✅ 已读完</div><div class="v">${read}<small>篇</small></div><div class="s">读完率 ${Util.pct(read, all.length)}%</div></div>
        <div class="kpi v"><div class="t">⭐ 平均星级</div><div class="v">${avgRate.toFixed(1)}<small>/3</small></div><div class="s">值得复现 ${rate3} 篇</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr;gap:0 18px">
        ${kindRows}
        <div style="height:1px;background:var(--line);margin:9px 0 2px"></div>
        ${starRows}
      </div>
      <div class="flexline" style="margin-top:12px"><span>总体读完率</span><span class="pc ${Util.level(Util.pct(read, all.length))}">${Util.pct(read, all.length)}%</span></div>
      ${Util.bar(Util.pct(read, all.length))}`;
  },

  render(){
    const all = this.items();
    const cnt = document.getElementById('notesCount');
    if (cnt) cnt.textContent = all.length + ' 篇';

    this.renderStats(all);

    document.querySelectorAll('#noteTabs b').forEach(b => {
      b.classList.toggle('on', b.dataset.f === this.filter);
      b.onclick = () => { this.filter = b.dataset.f; this.render(); };
    });

    const list = all.filter(x =>
      this.filter === 'all' ? true : this.filter === 'queue' ? x.queue : !x.queue);

    const box = document.getElementById('noteList');
    const q = document.getElementById('notesQueue');
    if (q) q.textContent = all.filter(x => x.queue).length + ' 篇待读';
    if (!box) return;
    if (!list.length){
      box.innerHTML = `<div class="empty">${all.length ? '这个分类下还没有' : '还没有笔记，上面记一篇试试'}</div>`;
      return;
    }

    const cov = { paper:'#ff9fb0', repo:'#7cc4ff', blog:'#ffc97a' };
    const emo = { paper:'📕', repo:'📘', blog:'📗' };
    const nm  = { paper:'论文', repo:'仓库', blog:'博客' };
    box.innerHTML = list.map(it => `
      <div class="item">
        <span class="thumb" style="background:linear-gradient(150deg,#1e3348,#0c1419);color:${cov[it.kind] || '#9ff0cd'};font-size:13px">${emo[it.kind] || '📄'}</span>
        <span class="body">
          <span class="t">${Util.esc(it.title)}<span class="badge" style="color:${cov[it.kind] || '#9ff0cd'};border-color:${(cov[it.kind] || '#9ff0cd')}55">${nm[it.kind] || '笔记'}</span>${it.queue ? '<span class="badge r3">待读</span>' : ''}</span>
          ${it.point ? `<span class="d">${Util.esc(it.point)}</span>` : ''}
          <span class="m acts">
            <span style="color:${cov[it.kind] || '#9ff0cd'}">${'★'.repeat(it.rate || 1)}${'☆'.repeat(3 - (it.rate || 1))}</span>
            <span>🕒 ${Util.ago(it._u || Date.now())}</span>
            <span style="cursor:pointer;color:${it.queue ? '#ffc97a' : '#7cc4ff'}" onclick="Notes.toggleRead('${it.id}')">${it.queue ? '✓ 读完了' : '↩ 放回待读'}</span>
            <span style="cursor:pointer;color:#ff9fb0" onclick="Notes.del('${it.id}')">✕</span>
          </span>
        </span>
      </div>`).join('');
  }
};
/* ==== 功能：精读笔记 END ==== */
