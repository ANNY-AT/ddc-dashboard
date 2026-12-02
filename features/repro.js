/* repro.js
   复现清单：点子拆成 3-5 步，勾一步算一步。
   顶部一块总体账，下面每条点子带分类、剩余步数与进度条。 */
/* ==== 功能：复现清单 START ==== */
const Repro = {
  active(){ return Ideas.items().filter(x => !x.done); },

  renderSummary(list){
    const sum = document.getElementById('reproSummary');
    if (!sum) return;
    const total = list.reduce((s, x) => s + (x.steps || []).length, 0);
    const done = list.reduce((s, x) => s + (x.steps || []).filter(y => y.done).length, 0);
    const pct = Util.pct(done, total);
    const nSteps = list.filter(x => (x.steps || []).length).length;

    sum.innerHTML = `
      <h2><span class="em">🔁</span>正在推进<span class="tag a">${list.length} 条</span></h2>
      <p class="hd-note">只统计还没整条完成的点子。勾完所有步骤后点「整条完成」，它会从这页移走。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">🔁 在推点子</div><div class="v">${list.length}<small>条</small></div><div class="s">已拆步 ${nSteps} 条</div></div>
        <div class="kpi b"><div class="t">🧩 步骤总数</div><div class="v">${total}<small>步</small></div><div class="s">平均每条 ${list.length ? (total / list.length).toFixed(1) : '0'} 步</div></div>
        <div class="kpi v"><div class="t">✅ 已勾</div><div class="v">${done}<small>步</small></div><div class="s">还剩 ${total - done} 步</div></div>
        <div class="kpi a"><div class="t">📈 总体完成</div><div class="v">${pct}<small>%</small></div><div class="s">${pct >= 85 ? '快收尾了' : pct >= 60 ? '过半了' : pct >= 30 ? '在往前推' : '刚起步'}</div></div>
      </div>
      ${total ? `
        <div class="flexline" style="margin-bottom:2px"><span>所有步骤合计 ${done} / ${total}</span><span class="pc ${Util.level(pct)}">${pct}%</span></div>
        ${Util.bar(pct)}
      ` : '<div class="empty">还没有在推进的点子，去点子库挑一条拆步骤</div>'}
      <div class="legend">
        <span><i style="background:#3c4c46"></i>0%</span>
        <span><i style="background:#ff9fb0"></i>1-29%</span>
        <span><i style="background:#ffc97a"></i>30-59%</span>
        <span><i style="background:#7cc4ff"></i>60-84%</span>
        <span><i style="background:#9ff0cd"></i>85-100%</span>
      </div>`;
  },

  renderStats(list){
    const box = document.getElementById('reproStats');
    if (!box) return;
    const all = Ideas.items();

    // 分类维度：把每条点子的步骤加总，看哪一类推得最靠前
    const rows = Ideas.CATS.map(c => {
      const list2 = all.filter(x => (x.cat || 'other') === c.id);
      const st = list2.flatMap(x => x.steps || []);
      return { ...c, n: list2.filter(x => (x.steps || []).length).length, done: st.filter(s => s.done).length, all: st.length };
    }).filter(c => c.all > 0);

    // 单条排行：按完成度倒序，取前 5
    const rank = list
      .filter(x => (x.steps || []).length)
      .map(x => {
        const s = x.steps || [];
        const d = s.filter(y => y.done).length;
        return { x, d, all: s.length, pct: Util.pct(d, s.length), left: s.length - d };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 5);

    box.innerHTML = `
      <h2><span class="em">📊</span>推进明细<span class="tag b">DETAIL</span></h2>
      <p class="hd-note">上半是按分类看步骤完成度，下半是完成度最高的几条，差一两步的可以先收尾。</p>
      ${rows.length ? rows.map(c => `<div class="drow">
        <span class="nm"><em>${c.em}</em>${c.s}</span>
        ${Util.bar(Util.pct(c.done, c.all))}
        <span class="vv"><b>${c.done}</b>/${c.all}</span>
      </div>`).join('') : '<div class="hint" style="margin:0">还没有拆过步骤的点子。</div>'}
      <div style="height:1px;background:var(--line);margin:10px 0 2px"></div>
      ${rank.length ? rank.map(r => `<div class="drow">
        <span class="nm"><em>🎯</em>${Util.esc(r.x.name)}</span>
        ${Util.bar(r.pct)}
        <span class="vv">${r.left ? '剩 ' + r.left : '待收尾'}</span>
      </div>`).join('') : '<div class="hint" style="margin:0">还没有可排行的点子。</div>'}
      <div class="flexline" style="margin-top:11px"><span>临门一脚（≤1 步）</span><span>${rank.filter(r => r.left <= 1).length} 条</span></div>`;
  },

  render(){
    const list = this.active();
    this.renderSummary(list);
    this.renderStats(list);

    const box = document.getElementById('reproList');
    if (!box) return;
    if (!list.length){
      box.innerHTML = '<div class="card"><div class="empty">没有在推进的点子。去点子库挑一条，回来拆步骤。</div></div>';
      return;
    }

    box.innerHTML = list.map(it => {
      const steps = it.steps || [];
      const done = steps.filter(s => s.done).length;
      const pct = Util.pct(done, steps.length);
      const c = Ideas.cat(it.cat);
      const pcHtml = !steps.length ? '<span class="pc">未拆步骤</span>'
        : pct ? `<span class="pc ${Util.level(pct)}">${pct}%</span>`
        : '<span class="pc p0">0%</span>';
      const stepHtml = steps.length
        ? steps.map((s, i) => `<div class="item ${s.done ? 'done' : ''}" style="cursor:pointer" onclick="Repro.toggle('${it.id}','${s.id}')">
             <span class="stepno">${s.done ? '✓' : i + 1}</span>
             <span class="grow">${Util.esc(s.text)}</span>
             <button class="del" onclick="event.stopPropagation();Repro.delStep('${it.id}','${s.id}')">✕</button>
           </div>`).join('')
        : '<div class="empty" style="padding:12px 0">还没拆步骤，在下面写第一步</div>';

      return `<div class="card">
        <h2><span class="em">${c.em}</span>${Util.esc(it.name)}<span class="tag">${done}/${steps.length}</span></h2>
        <p class="hd-note" style="margin-top:-6px">${c.n} · 还剩 ${steps.length - done} 步 · 更新于 ${Util.ago(it._u || Date.now())}${it.url ? ' · <a href="' + Util.esc(it.url) + '" target="_blank" rel="noopener" style="color:var(--accent)">看原文 ↗</a>' : ''}</p>
        ${stepHtml}
        <div class="flexline" style="margin-top:10px"><span>进度</span>${pcHtml}</div>
        ${steps.length ? Util.bar(pct) : ''}
        <div class="row" style="margin-top:10px">
          <input type="text" id="step_${it.id}" placeholder="加一步：具体做什么">
          <button class="btn sm" onclick="Repro.addStep('${it.id}')">加</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn ghost sm" onclick="Repro.finish('${it.id}')">整条完成 ✓</button>
          <span class="hint" style="margin:0">勾完 ${steps.length} 步自动 100%</span>
        </div>
      </div>`;
    }).join('');
  },

  toggle(ideaId, stepId){
    const it = Store.list('ideas').find(x => x.id === ideaId);
    if (!it) return;
    const steps = (it.steps || []).map(s => s.id === stepId ? Object.assign({}, s, { done: !s.done }) : s);
    Store.upsert('ideas', { id: ideaId, steps });
    Util.mark();
    App.refresh();
  },

  addStep(ideaId){
    const el = document.getElementById('step_' + ideaId);
    const text = el.value.trim();
    if (!text) return;
    const it = Store.list('ideas').find(x => x.id === ideaId);
    if (!it) return;
    const steps = (it.steps || []).concat([{ id: Util.uid(), text, done: false }]);
    Store.upsert('ideas', { id: ideaId, steps });
    el.value = '';
    Util.mark();
    App.refresh();
  },

  delStep(ideaId, stepId){
    const it = Store.list('ideas').find(x => x.id === ideaId);
    if (!it) return;
    const steps = (it.steps || []).filter(s => s.id !== stepId);
    Store.upsert('ideas', { id: ideaId, steps });
    App.refresh();
  },

  finish(ideaId){
    const it = Store.list('ideas').find(x => x.id === ideaId);
    if (!it) return;
    const steps = (it.steps || []).map(s => Object.assign({}, s, { done: true }));
    Store.upsert('ideas', { id: ideaId, done: true, steps });
    Util.mark();
    UI.toast('复现记录 +1');
    App.refresh();
  }
};
/* ==== 功能：复现清单 END ==== */
