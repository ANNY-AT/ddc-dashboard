/* ideas.js
   点子库：录入 / 分类 / 高优先 / 复现状态，外加一块分类分布统计。
   HTML 结构仍在 index.html 里，靠分区标记对应。 */
/* ==== 功能：点子库 START ==== */
const Ideas = {
  filter: 'all',
  catFilter: 'all',

  CATS: [
    { id:'agent',  n:'Agent 编排', s:'Agent',  em:'🤖', c:'#aef3d4' },
    { id:'reason', n:'推理能力',   s:'推理',   em:'🧠', c:'#8fc7f0' },
    { id:'tool',   n:'工具链 MCP', s:'工具链', em:'🧩', c:'#c3b0ea' },
    { id:'multi',  n:'多模态',     s:'多模态', em:'🎨', c:'#e9c295' },
    { id:'eval',   n:'评测基准',   s:'评测',   em:'📊', c:'#e7a9b6' },
    { id:'infra',  n:'训练 / 推理', s:'训练',  em:'⚙️', c:'#7fd8c0' },
    { id:'other',  n:'其他',       s:'其他',   em:'✨', c:'#8b9f98' }
  ],

  cat(id){ return this.CATS.find(c => c.id === id) || this.CATS[this.CATS.length - 1]; },

  items(){
    return Store.list('ideas').sort((a, b) => (b._u || 0) - (a._u || 0));
  },

  add(){
    const name = document.getElementById('ideaName').value.trim();
    if (!name) return UI.toast('至少写个名字');
    Store.upsert('ideas', {
      name,
      url: document.getElementById('ideaUrl').value.trim(),
      why: document.getElementById('ideaWhy').value.trim(),
      cat: document.getElementById('ideaCat').value || 'other',
      src: '手记',
      star: false,
      done: false,
      steps: []
    });
    document.getElementById('ideaName').value = '';
    document.getElementById('ideaUrl').value = '';
    document.getElementById('ideaWhy').value = '';
    Util.mark();
    UI.toast('已存进点子库');
    App.refresh();
  },

  /** 从雷达直接记一条 */
  fromRepo(i){
    const r = Radar.items[i];
    if (!r) return;
    const dup = this.items().some(x => x.url === r.url);
    if (dup) return UI.toast('这条已经记过了');
    Store.upsert('ideas', {
      name: r.name, url: r.url, why: r.desc,
      cat: 'agent', src: 'GitHub', star: false, done: false, steps: []
    });
    Util.mark();
    UI.toast('已记进点子库');
    App.refresh();
  },

  toggleStar(id){
    const it = this.items().find(x => x.id === id);
    if (!it) return;
    Store.upsert('ideas', { id, star: !it.star });
    App.refresh();
  },

  toggleDone(id){
    const it = this.items().find(x => x.id === id);
    if (!it) return;
    Store.upsert('ideas', { id, done: !it.done });
    App.refresh();
  },

  del(id){
    if (!confirm('删掉这条点子？它的步骤也会一起删掉。')) return;
    Store.softDelete('ideas', id);
    App.refresh();
  },

  /* ---------- 顶部统计 ---------- */

  renderStats(all){
    const box = document.getElementById('ideaStats');
    if (!box) return;
    const done = all.filter(x => x.done).length;
    const open = all.length - done;
    const star = all.filter(x => x.star).length;
    const week = Util.week();
    const weekNew = all.filter(x => week.includes(Util.dateOf(new Date(x._u || 0)))).length;
    const withSteps = all.filter(x => (x.steps || []).length).length;

    const rows = this.CATS.map(c => {
      const list = all.filter(x => (x.cat || 'other') === c.id);
      const d = list.filter(x => x.done).length;
      return { ...c, n2: list.length, done: d, rate: Util.pct(d, list.length) };
    }).filter(c => c.n2 > 0);

    box.innerHTML = `
      <h2><span class="em">📊</span>点子概览<span class="tag v">IDEAS</span></h2>
      <p class="hd-note">条长 = 这一类占全部点子的比例，右侧数字是「已复现 / 这一类总数」。下面还有一条总体复现率。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">🗂️ 全部点子</div><div class="v">${all.length}<small>条</small></div><div class="s">本周新增 ${weekNew} 条</div></div>
        <div class="kpi a"><div class="t">🌱 待复现</div><div class="v">${open}<small>条</small></div><div class="s">高优先 ${star} 条</div></div>
        <div class="kpi b"><div class="t">✅ 已复现</div><div class="v">${done}<small>条</small></div><div class="s">完成率 ${Util.pct(done, all.length)}%</div></div>
        <div class="kpi v"><div class="t">🧩 已拆步骤</div><div class="v">${withSteps}<small>条</small></div><div class="s">共 ${all.reduce((a, x) => a + (x.steps || []).length, 0)} 步</div></div>
      </div>
      ${rows.length ? rows.map(c => `<div class="drow">
          <span class="nm"><em>${c.em}</em>${c.s}</span>
          <span class="bar"><i style="width:${Math.max(3, Math.round(c.n2 / all.length * 100))}%;background:linear-gradient(90deg,${c.c}55,${c.c})"></i></span>
          <span class="vv"><b>${c.done}</b>/${c.n2}</span>
        </div>`).join('')
        : '<div class="empty" style="padding:12px 0">还没有分类数据，上面记第一条点子就会出现在这里</div>'}
      <div class="flexline" style="margin-top:12px"><span>总体复现率</span><span class="pc ${Util.level(Util.pct(done, all.length))}">${Util.pct(done, all.length)}%</span></div>
      ${Util.bar(Util.pct(done, all.length))}`;
  },

  /* ---------- 分类筛选条 ---------- */

  renderCats(all){
    const box = document.getElementById('ideaCats');
    if (!box) return;
    const counts = {};
    all.forEach(x => { const c = x.cat || 'other'; counts[c] = (counts[c] || 0) + 1; });
    const chips = [{ id:'all', em:'🗂️', s:'全部分类', n: all.length }]
      .concat(this.CATS.filter(c => counts[c.id]).map(c => ({ id:c.id, em:c.em, s:c.s, n:counts[c.id] })));
    box.innerHTML = chips.map(c =>
      `<b data-cat="${c.id}" class="${this.catFilter === c.id ? 'on' : ''}">${c.em} ${c.s} ${c.n}</b>`).join('');
    box.querySelectorAll('b').forEach(b => {
      b.onclick = () => { this.catFilter = b.dataset.cat; this.render(); };
    });
  },

  render(){
    const all = this.items();
    const cnt = document.getElementById('ideasCount');
    if (cnt) cnt.textContent = all.length + ' 条';

    this.renderStats(all);
    this.renderCats(all);

    document.querySelectorAll('#ideaTabs b').forEach(b => {
      b.classList.toggle('on', b.dataset.f === this.filter);
      b.onclick = () => { this.filter = b.dataset.f; this.render(); };
    });

    const list = all.filter(x => {
      if (this.catFilter !== 'all' && (x.cat || 'other') !== this.catFilter) return false;
      return this.filter === 'all' ? true :
        this.filter === 'star' ? x.star :
        this.filter === 'done' ? x.done : !x.done;
    });

    const tag = document.getElementById('ideasTag');
    if (tag) tag.textContent = list.length + ' / ' + all.length;

    const box = document.getElementById('ideaList');
    if (!box) return;
    if (!list.length){
      box.innerHTML = `<div class="empty">${all.length ? '这个筛选下还没有，换个分类看看' : '还没有点子，上面记一条试试'}</div>`;
      return;
    }

    box.innerHTML = list.map(it => {
      const steps = it.steps || [];
      const done = steps.filter(s => s.done).length;
      const pct = Util.pct(done, steps.length);
      const c = this.cat(it.cat);
      const meta = [
        `<span>${c.em} ${c.n}</span>`,
        `<span>📥 ${Util.esc(it.src || '手记')}</span>`,
        `<span>🕒 ${Util.ago(it._u || Date.now())}</span>`,
        steps.length ? `<span>🧩 ${done}/${steps.length} 步</span>` : `<span>🧩 未拆步骤</span>`
      ].join('');
      return `<div class="item">
        <span class="thumb" style="background:linear-gradient(135deg,${c.c},${c.c}55)">${Util.esc((it.name || '?')[0].toUpperCase())}</span>
        <span class="body">
          <span class="t" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
            ${it.url
              ? `<a href="${Util.esc(it.url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${Util.esc(it.name)}</a>`
              : Util.esc(it.name)}
            <span class="badge" style="color:${c.c};border-color:${c.c}66">${c.em} ${c.s}</span>
            ${it.star ? '<span class="badge hi">⭐ 高优先</span>' : ''}
            ${it.done ? '<span class="badge r1">✅ 已复现</span>' : ''}
          </span>
          ${it.why ? `<span class="d">${Util.esc(it.why)}</span>` : ''}
          <span class="m">${meta}</span>
          ${steps.length ? `<div class="flexline" style="margin-top:6px"><span>复现进度 ${pct}%</span><span>${done}/${steps.length}</span></div>${Util.bar(pct)}` : ''}
          <span class="acts">
            <span style="cursor:pointer;color:${it.star ? '#e9c295' : '#697b74'}" onclick="Ideas.toggleStar('${it.id}')">⭐ 高优先</span>
            <span style="cursor:pointer;color:${it.done ? '#7cc4ff' : '#697b74'}" onclick="Ideas.toggleDone('${it.id}')">${it.done ? '↩ 标回待复现' : '✓ 已复现'}</span>
            <span style="cursor:pointer;color:#aef3d4" onclick="App.go('repro')">🔁 去拆步</span>
            <span style="cursor:pointer;color:#ff9fb0" onclick="Ideas.del('${it.id}')">✕ 删除</span>
          </span>
        </span>
      </div>`;
    }).join('');
  }
};
/* ==== 功能：点子库 END ==== */
