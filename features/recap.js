/* recap.js
   周复盘：一周的记录量、目标进度、一句话总结。
   新增一块「本周结构」：各模块本周新增 + 完成率细分。 */
/* ==== 功能：周复盘 START ==== */
const Recap = {
  collect(){
    const days = Util.week();
    const ideas = Ideas.items();
    const notes = Notes.items();
    const runs = Lab.items();
    const all = [...ideas, ...notes, ...runs];
    const inWeek = all.filter(x => days.includes(Util.dateOf(new Date(x._u || Date.now()))));
    const per = days.map(d => all.filter(x => Util.dateOf(new Date(x._u || Date.now())) === d).length);
    return {
      days,
      added: inWeek.length,
      ideas: ideas.length,
      ideasDone: ideas.filter(x => x.done).length,
      notes: notes.length,
      runs: runs.length,
      per,
      best: Math.max(1, ...per),
      streak: Util.streak(),
      dayActive: per.filter(n => n).length,
      weekIdeas: inWeek.filter(x => x.title === undefined && x.steps !== undefined).length,
      weekNotes: inWeek.filter(x => x.title !== undefined).length,
      weekRuns: inWeek.filter(x => x.total !== undefined).length,
      weekDone: ideas.filter(x => x.done && days.includes(Util.dateOf(new Date(x._u || 0)))).length
    };
  },

  renderStats(r){
    const box = document.getElementById('recapStats');
    if (!box) return;
    const max = Math.max(1, r.weekIdeas, r.weekNotes, r.weekRuns, r.weekDone);
    const rows = [
      ['💡 点子', r.weekIdeas, '#aef3d4'],
      ['📄 精读', r.weekNotes, '#8fc7f0'],
      ['🧪 实验', r.weekRuns, '#e9c295'],
      ['🔁 复现', r.weekDone, '#c3b0ea']
    ];
    const radar = Store.get('_radarCache');
    const radarN = radar && radar.items ? radar.items.length : 0;
    const entryN = (typeof Radar !== 'undefined' && Radar.groups)
      ? Radar.groups.model.length + Radar.groups.play.length + Radar.groups.news.length
      : 23;

    box.innerHTML = `
      <h2><span class="em">🧭</span>本周结构<span class="tag v">STRUCTURE</span></h2>
      <p class="hd-note">看这一周的东西是怎么分布的：只记不跑，还是跑得多记得少。</p>
      <div class="kpis">
        <div class="kpi g"><div class="t">📥 本周新增</div><div class="v">${r.added}<small>条</small></div><div class="s">7 天里 ${r.dayActive} 天有记录</div></div>
        <div class="kpi b"><div class="t">✅ 复现完成</div><div class="v">${r.ideasDone}<small>条</small></div><div class="s">本周完成 ${r.weekDone} 条</div></div>
        <div class="kpi a"><div class="t">📊 单日峰值</div><div class="v">${Math.max(...r.per)}<small>条</small></div><div class="s">平均 ${(r.added / 7).toFixed(1)} 条/天</div></div>
        <div class="kpi v"><div class="t">🛰️ 情报存量</div><div class="v">${radarN}<small>条</small></div><div class="s">精选入口 ${entryN} 个</div></div>
      </div>
      ${rows.map(([n, v, c]) => `<div class="drow">
        <span class="nm">${n}</span>
        <span class="bar"><i style="width:${Math.max(3, Math.round(v / max * 100))}%;background:linear-gradient(90deg,${c}55,${c})"></i></span>
        <span class="vv"><b>${v}</b> 条</span>
      </div>`).join('')}
      <div style="height:1px;background:var(--line);margin:10px 0 2px"></div>
      <div class="flexline" style="font-size:11px"><span>点子完成率</span><span class="pc ${Util.level(Util.pct(r.ideasDone, r.ideas))}">${Util.pct(r.ideasDone, r.ideas)}%</span></div>
      ${Util.bar(Util.pct(r.ideasDone, r.ideas))}
      <div class="flexline" style="font-size:11px"><span>本周活跃度</span><span class="pc ${Util.level(Math.round(r.dayActive / 7 * 100))}">${Math.round(r.dayActive / 7 * 100)}%</span></div>
      ${Util.bar(Math.round(r.dayActive / 7 * 100))}
      <p class="hint">活跃度 = 有记录的天数 / 7。掉到 30% 以下，下周把目标调小一点。</p>`;
  },

  render(){
    const r = this.collect();
    const body = document.getElementById('recapBody');
    if (body){
      body.innerHTML = `
        <h2><span class="em">📊</span>这一周<span class="tag">${r.days[0].slice(5)} → ${r.days[6].slice(5)}</span></h2>
        <div class="stat" style="background:transparent;padding:0">
          <div class="hero">${r.added}<small style="font-size:12px;color:var(--text-dim);font-weight:400">条记录了</small></div>
        </div>
        <div class="flexline" style="margin-top:4px"><span>连续 ${r.streak} 天 · 最佳一天 ${Math.max(...r.per)} 条</span><span>7 天</span></div>
        <div style="display:flex;align-items:flex-end;gap:5px;height:70px;margin-top:14px;border-bottom:1px solid var(--line);padding-bottom:4px">
          ${r.per.map((n, i) => {
            const h = Math.round(n / r.best * 100);
            const c = ['#7cc4ff','#9ff0cd','#63d9c4','#ffc97a','#c9a6ff','#9ff0cd','#697b74'][i];
            const isToday = r.days[i] === Util.today();
            return `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:3px;height:100%">
              <span style="font-size:9px;color:${n ? '#9aa8a2' : '#3d4b46'};text-align:center;font-family:var(--mono)">${n || '·'}</span>
              <i style="display:block;height:${Math.max(n ? 8 : 3, h)}%;background:${n ? c : '#182220'};border-radius:3px;opacity:${n ? .85 : 1};${isToday ? 'box-shadow:0 0 8px ' + c + '55' : ''}"></i>
              <span style="font-size:9px;color:${isToday ? 'var(--accent)' : 'var(--text-mute)'};text-align:center;font-family:var(--mono)">${'一二三四五六日'[(new Date(r.days[i]).getDay() + 6) % 7]}</span>
            </div>`;
          }).join('')}
        </div>
        <p class="hint">点子 ${r.ideas} · 复现 ${r.ideasDone} · 精读 ${r.notes} · 实验 ${r.runs}</p>`;
    }

    this.renderStats(r);

    const g = Store.get('goals', { ideas:20, repro:10, notes:20, runs:5 });
    const box = document.getElementById('recapGoals');
    if (box){
      const rows = [
        { k:'ideas', label:'🎯 点子', v:r.ideas,   goal:g.ideas },
        { k:'repro', label:'🔁 复现', v:r.ideasDone, goal:g.repro },
        { k:'notes', label:'📄 精读', v:r.notes,   goal:g.notes },
        { k:'runs',  label:'🧪 实验', v:r.runs,    goal:g.runs }
      ];
      box.innerHTML = `<h2><span class="em">📈</span>目标进度<span class="tag a">GOALS</span></h2>` +
        rows.map(row => {
          const pct = Util.pct(row.v, row.goal);
          return `<div class="flexline" style="font-size:12px;margin-top:9px">
              <span>${row.label} ${row.v} / ${row.goal}</span>
              <span class="pc ${Util.level(pct)}">${pct}%</span>
            </div>${Util.bar(pct)}`;
        }).join('') +
        `<p class="hint">目标在设置页改。进度条按完成度自动换色：红 → 橙 → 蓝 → 薄荷绿。</p>`;
    }

    const ta = document.getElementById('weekNote');
    if (ta){
      const n = Store.get('weekNote', null);
      ta.value = (n && n.w === r.days[0]) ? n.text : '';
    }
  },

  saveNote(){
    const ta = document.getElementById('weekNote');
    const w = Util.week()[0];
    Store.set('weekNote', { w, text: ta.value.trim() });
    Util.mark();
    UI.toast('已保存');
  }
};
/* ==== 功能：周复盘 END ==== */
