/* plan.js
   今天三件事：固定三件，第二天自动重置。
   新增一块：今天 / 本周的完成度细分。 */
/* ==== 功能：今天三件事 START ==== */
const Plan = {
  DEF: (() => {
    const pre = 'p';
    return ['扫一遍情报雷达', '读一篇精读', '跑一次实验']
      .map((text, i) => ({ id: pre + (i + 1), text }));
  })(),

  EMO: ['🛰️', '📄', '🧪', '💡', '🧩'],

  items(){
    const t = Store.list('plan');
    return t.length ? t : this.DEF;
  },

  isDone(id){
    return Store.listDaily('plan_done').some(x => x.id === id);
  },

  toggle(id){
    if (this.isDone(id)) Store.softDelete('plan_done:' + Util.today(), id);
    else Store.upsertDaily('plan_done', { id });
    Util.mark();
    App.refresh();
  },

  save(){
    const items = this.items().map((it, i) => {
      const el = document.getElementById('planText_' + i);
      return { id: it.id, text: (el?.value || it.text).trim() || it.text };
    });
    items.forEach(it => Store.upsert('plan', it));
    UI.toast('已保存');
    App.refresh();
  },

  /** 某一天的完成条数 */
  dayDone(dateKey){
    return Store.list('plan_done:' + dateKey).length;
  },

  renderStats(items){
    const box = document.getElementById('planStats');
    if (!box) return;
    const n = items.length || 1;
    const done = items.filter(x => this.isDone(x.id)).length;
    const pct = Util.pct(done, items.length);
    const days = Util.week();
    const per = days.map(d => Math.min(items.length, this.dayDone(d)));
    const best = Math.max(n, ...per);
    const activeDays = per.filter(x => x > 0).length;

    // 连续全清（当天三件全勾）
    let clean = 0;
    for (let i = 0; i < 60; i++){
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      if (this.dayDone(Util.dateOf(dt)) >= items.length) clean++;
      else if (i > 0) break;
    }

    const dayName = ['一', '二', '三', '四', '五', '六', '日'];

    box.innerHTML = `
      <h2><span class="em">⏱️</span>今日节奏<span class="tag a">RHYTHM</span></h2>
      <p class="hd-note">记录的是「勾没勾」，不记时间。第二天自动清零，模板不变。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">✅ 今日完成</div><div class="v">${done}<small>/${items.length}</small></div><div class="s">完成度 ${pct}%</div></div>
        <div class="kpi a"><div class="t">🌤️ 今日剩余</div><div class="v">${items.length - done}<small>件</small></div><div class="s">${items.length - done ? '挑一件先做' : '今天清空了'}</div></div>
        <div class="kpi b"><div class="t">📅 本周活跃</div><div class="v">${activeDays}<small>/7</small></div><div class="s">本周共勾 ${per.reduce((a, b) => a + b, 0)} 次</div></div>
        <div class="kpi v"><div class="t">🏅 连续全清</div><div class="v">${clean}<small>天</small></div><div class="s">三件全勾算一天</div></div>
      </div>
      <div class="flexline" style="margin-top:2px"><span>今天 · ${Util.today().slice(5)}</span><span class="pc ${Util.level(pct)}">${pct}%</span></div>
      ${Util.bar(pct)}
      <div style="height:1px;background:var(--line);margin:11px 0 3px"></div>
      ${per.map((v, i) => {
        const isToday = days[i] === Util.today();
        return `<div class="drow">
          <span class="nm"><em>${isToday ? '📍' : '·'}</em>周${dayName[i]}${isToday ? ' 今天' : ''}</span>
          ${Util.bar(Util.pct(v, items.length))}
          <span class="vv"><b>${v}</b>/${items.length}</span>
        </div>`;
      }).join('')}
      <p class="hint">本周最好的一天勾了 ${Math.max(...per)} 件；空白格就是那天没动。</p>`;
  },

  render(){
    const items = this.items();
    const done = items.filter(x => this.isDone(x.id)).length;
    const pct = Util.pct(done, items.length);

    this.renderStats(items);

    const box = document.getElementById('todayBody');
    if (box){
      box.innerHTML = `
        <h2><span class="em">🗓️</span>今天<span class="tag live">${done} / ${items.length}</span></h2>
        <p class="hd-note">点一行就勾上，再点一下取消。别贪多，三件就够。</p>
        ${items.map((it, i) => {
          const ok = this.isDone(it.id);
          return `<div class="item ${ok ? 'done' : ''}" style="cursor:pointer" onclick="Plan.toggle('${it.id}')">
              <span class="box">${ok ? '✓' : ''}</span>
              <span class="grow">${this.EMO[i % this.EMO.length]} ${Util.esc(it.text)}</span>
              <span class="badge ${ok ? 'hi' : ''}">${ok ? '已完成' : '待办'}</span>
            </div>`;
        }).join('')}
        <div class="flexline" style="margin-top:11px"><span>今天完成度</span><span class="pc ${Util.level(pct)}">${pct}%</span></div>
        ${Util.bar(pct)}
        <div class="tc-stats" style="margin-top:12px">
          <div><i>已完成</i><b>${done}<small>/${items.length}</small></b></div>
          <div><i>剩余</i><b>${items.length - done}<small>件</small></b></div>
          <div><i>状态</i><b style="font-size:10.5px">${pct >= 100 ? '全清 🎉' : pct >= 60 ? '在收尾' : pct >= 30 ? '推进中' : '刚起步'}</b></div>
        </div>
        <p class="hint">明天打开自动清空，不用手动删。</p>`;
    }

    const editor = document.getElementById('planEdit');
    if (editor && !editor.dataset.built){
      editor.innerHTML = items.map((it, i) =>
        `<input type="text" id="planText_${i}" value="${Util.esc(it.text)}" placeholder="${this.EMO[i % this.EMO.length]} 第 ${i + 1} 件">`).join('');
      editor.dataset.built = '1';
    }
    App.dock();
  }
};
/* ==== 功能：今天三件事 END ==== */
