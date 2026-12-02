/* lab.js
   实验本：一次编排 = 角色 + 轮数 + 成功率。
   新增统计：平均成功率、模型分布、成功率分档。 */
/* ==== 功能：实验本 START ==== */
const Lab = {
  items(){
    return Store.list('runs').sort((a, b) => (b._u || 0) - (a._u || 0));
  },

  add(){
    const name = document.getElementById('runName').value.trim();
    if (!name) return UI.toast('写一下这次在试什么');
    const roles = document.getElementById('runRoles').value.split(/[,，]/)
      .map(s => s.trim()).filter(Boolean)
      .map(s => { const [n, m] = s.split(/[:：]/); return { n: (n || '').trim(), m: (m || '').trim() }; });
    const ok = parseInt(document.getElementById('runOk').value, 10) || 0;
    const total = Math.max(1, parseInt(document.getElementById('runTotal').value, 10) || 1);

    Store.upsert('runs', {
      name, roles,
      ok: Math.min(ok, total), total,
      note: document.getElementById('runNote').value.trim(),
      date: Util.today()
    });
    ['runName','runRoles','runOk','runTotal','runNote'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    Util.mark();
    UI.toast('实验已记录');
    App.refresh();
  },

  del(id){
    if (!confirm('删掉这次实验记录？')) return;
    Store.softDelete('runs', id);
    App.refresh();
  },

  renderStats(all){
    const box = document.getElementById('labStats');
    if (!box) return;
    const avg = all.length ? Math.round(all.reduce((a, r) => a + Util.pct(r.ok, r.total), 0) / all.length) : 0;
    const best = all.length ? Math.max(...all.map(r => Util.pct(r.ok, r.total))) : 0;
    const roles = all.reduce((a, r) => a + (r.roles || []).length, 0);
    const rounds = all.reduce((a, r) => a + (r.total || 0), 0);

    // 模型使用次数
    const modelMap = {};
    all.forEach(r => (r.roles || []).forEach(x => {
      if (x.m) modelMap[x.m] = (modelMap[x.m] || 0) + 1;
    }));
    const models = Object.entries(modelMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const modelMax = Math.max(1, ...models.map(m => m[1]));

    // 成功率分档
    const buckets = [
      { n:'85-100 稳', em:'🟢', min:85, max:101 },
      { n:'60-84 可用', em:'🔵', min:60, max:85 },
      { n:'30-59 半稳', em:'🟠', min:30, max:60 },
      { n:'0-29 不稳', em:'🔴', min:0,  max:30 }
    ].map(b => Object.assign({}, b, {
      c: all.filter(r => { const p = Util.pct(r.ok, r.total); return p >= b.min && p < b.max; }).length
    }));

    box.innerHTML = `
      <h2><span class="em">🧪</span>实验台账<span class="tag a">RUNS</span></h2>
      <p class="hd-note">成功率按「成功轮数 / 总轮数」算。模型分布只统计你在角色里写过的名字。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">🧪 实验次数</div><div class="v">${all.length}<small>次</small></div><div class="s">总轮数 ${rounds}</div></div>
        <div class="kpi b"><div class="t">🎯 平均成功率</div><div class="v">${avg}<small>%</small></div><div class="s">最佳一次 ${best}%</div></div>
        <div class="kpi v"><div class="t">🎭 角色总数</div><div class="v">${roles}<small>个</small></div><div class="s">平均每次 ${all.length ? (roles / all.length).toFixed(1) : '0'} 个</div></div>
        <div class="kpi a"><div class="t">🧠 用过模型</div><div class="v">${Object.keys(modelMap).length}<small>种</small></div><div class="s">${models[0] ? '最常用 ' + models[0][0] : '还没填模型'}</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr;gap:0 18px">
        ${models.length ? models.map(([m, n]) => `<div class="drow">
          <span class="nm"><em>🧠</em>${Util.esc(m)}</span>
          ${Util.bar(Math.round(n / modelMax * 100))}
          <span class="vv"><b>${n}</b> 次</span>
        </div>`).join('') : '<div class="hint" style="margin:0">角色写法是「名字:模型」，写了模型这里就有分布。</div>'}
        <div style="height:1px;background:var(--line);margin:9px 0 2px"></div>
        ${buckets.map(b => `<div class="drow">
          <span class="nm">${b.em} ${b.n}</span>
          ${Util.bar(Util.pct(b.c, all.length))}
          <span class="vv"><b>${b.c}</b> 次</span>
        </div>`).join('')}
      </div>
      <div class="flexline" style="margin-top:12px"><span>整体稳定度</span><span class="pc ${Util.level(avg)}">${avg}%</span></div>
      ${Util.bar(avg)}`;
  },

  render(){
    const list = this.items();
    const cnt = document.getElementById('labCount');
    if (cnt) cnt.textContent = list.length + ' 次';
    this.renderStats(list);

    const box = document.getElementById('labList');
    if (!box) return;
    if (!list.length){
      box.innerHTML = '<div class="empty">还没有实验记录，上面记一次试试</div>';
      return;
    }

    box.innerHTML = list.map(it => {
      const pct = Util.pct(it.ok, it.total);
      const roles = (it.roles || []).map((r, i) =>
        `<span class="chip" style="margin:2px 4px 2px 0"><i style="background:${['#7cc4ff','#c3b0ea','#e9c295','#e7a9b6','#aef3d4'][i % 5]}"></i>${Util.esc(r.n)}${r.m ? ' · ' + Util.esc(r.m) : ''}</span>`).join('');
      return `<div class="item" style="align-items:stretch">
        <span class="thumb" style="background:linear-gradient(135deg,${pct >= 85 ? '#9ff0cd,#2f8f6d' : pct >= 60 ? '#7cc4ff,#2b5c8c' : pct >= 30 ? '#ffc97a,#8c6a3c' : '#ff9fb0,#8c4a55'})">${pct >= 85 ? '🟢' : pct >= 60 ? '🔵' : pct >= 30 ? '🟠' : '🔴'}</span>
        <span class="body">
          <span class="t">${Util.esc(it.name)}<span class="badge ${pct >= 85 ? 'hi' : pct >= 60 ? 'r1' : pct >= 30 ? 'r3' : 'r4'}">${it.ok}/${it.total} · ${pct}%</span></span>
          ${roles ? `<span style="display:block;margin-top:6px">${roles}</span>` : ''}
          ${it.note ? `<span class="d">${Util.esc(it.note)}</span>` : ''}
          <span class="m acts"><span>🗓️ ${it.date || ''}</span><span>🎭 ${(it.roles || []).length} 个角色</span><span style="cursor:pointer;color:#ff9fb0" onclick="Lab.del('${it.id}')">✕ 删除</span></span>
          <div class="flexline" style="margin-top:7px"><span>成功率</span><span class="pc ${Util.level(pct)}">${pct}%</span></div>
          ${Util.bar(pct)}
        </span>
      </div>`;
    }).join('');
  }
};
/* ==== 功能：实验本 END ==== */
