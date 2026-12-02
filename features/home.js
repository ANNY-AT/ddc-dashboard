/* home.js
   总览页：把八个模块里的数字收在一屏。
   布局照着参考图做——左边一颗星球（各模块挂在轨道上），右边今日卡，
   下面八张指标卡，再下面雷达/漏斗/瀑布 + 健康度/分类/队列/节奏四块。
   只读别的模块的数据，不自己存东西。 */
/* ==== 功能：总览 START ==== */
const Home = {

  /* ---------- 分类表（跟点子库共用一份口径） ---------- */
  CATS: [
    { id:'agent',  n:'Agent 编排', em:'🤖', c:'#aef3d4' },
    { id:'reason', n:'推理能力',   em:'🧠', c:'#8fc7f0' },
    { id:'tool',   n:'工具链 MCP', em:'🧩', c:'#c3b0ea' },
    { id:'multi',  n:'多模态',     em:'🎨', c:'#e9c295' },
    { id:'eval',   n:'评测基准',   em:'📊', c:'#e7a9b6' },
    { id:'infra',  n:'训练推理',   em:'⚙️', c:'#7fd8c0' },
    { id:'other',  n:'其他',       em:'✨', c:'#8b9f98' }
  ],

  /* ---------- 小工具 ---------- */

  greet(){
    const h = new Date().getHours();
    if (h < 5)  return '凌晨好';
    if (h < 11) return '早上好';
    if (h < 13) return '中午好';
    if (h < 18) return '下午好';
    if (h < 23) return '晚上好';
    return '夜深了';
  },

  /** 某组记录在本周七天的「累计」曲线：之前的存量当起点，所以线是往上走的 */
  series(arr){
    const days = Util.week();
    const per = days.map(d => arr.filter(x => Util.dateOf(new Date(x._u || Date.now())) === d).length);
    let acc = arr.length - per.reduce((a, b) => a + b, 0);
    return per.map(n => (acc += n));
  },

  /** 迷你折线：平滑曲线 + 渐变填充 + 末端圆点 */
  spark(vals, color, id, W = 120, H = 34){
    const pad = 4;
    const max = Math.max(...vals), min = Math.min(...vals);
    const span = Math.max(1, max - min);
    const step = vals.length > 1 ? W / (vals.length - 1) : W;
    const flat = max === min;
    const pts = vals.map((v, i) => [
      +(i * step).toFixed(1),
      +(flat ? H * 0.66 : H - pad - ((v - min) / span) * (H - pad * 2)).toFixed(2)
    ]);

    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++){
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const cx = ((x0 + x1) / 2).toFixed(1);
      d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
    }
    const area = `${d} L${W},${H} L0,${H} Z`;
    const last = pts[pts.length - 1];
    const gid = 'sg' + id;
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity=".16"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.5"
        stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="2" fill="${color}"/>
    </svg>`;
  },

  /* ---------- 轨道卡 ---------- */

  /**
   * 中间一颗球 + 几圈轨道 + 挂在上面的模块标签。
   * 标签用 HTML 绝对定位（字号不会被 SVG 缩放吃掉），连线画在 SVG 里。
   */
  planet(o){
    const { cx, cy } = o;
    const u = o.id || 'p';
    return `
          <defs>
            <radialGradient id="${u}oHalo" cx="50%" cy="46%" r="52%">
              <stop offset="0%"  stop-color="#39b78e" stop-opacity=".30"/>
              <stop offset="55%" stop-color="#1d7a5f" stop-opacity=".12"/>
              <stop offset="100%" stop-color="#0a2c24" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="${u}oPlanet" cx="35%" cy="27%" r="84%">
              <stop offset="0%"   stop-color="#c6ffe8"/>
              <stop offset="14%"  stop-color="#7ee0b8"/>
              <stop offset="36%"  stop-color="#35a87f"/>
              <stop offset="60%"  stop-color="#146147"/>
              <stop offset="84%"  stop-color="#07301f"/>
              <stop offset="100%" stop-color="#02150f"/>
            </radialGradient>
            <radialGradient id="${u}oShade" cx="30%" cy="26%" r="80%">
              <stop offset="0%"  stop-color="#000" stop-opacity="0"/>
              <stop offset="55%" stop-color="#00120d" stop-opacity=".22"/>
              <stop offset="100%" stop-color="#00100b" stop-opacity=".88"/>
            </radialGradient>
            <linearGradient id="${u}oRing" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%"  stop-color="#d8fff0" stop-opacity=".08"/>
              <stop offset="18%" stop-color="#eafff8" stop-opacity=".85"/>
              <stop offset="50%" stop-color="#baf3dd" stop-opacity=".55"/>
              <stop offset="82%" stop-color="#eafff8" stop-opacity=".9"/>
              <stop offset="100%" stop-color="#d8fff0" stop-opacity=".1"/>
            </linearGradient>
            <clipPath id="${u}oHalfUp"><rect x="-320" y="-140" width="640" height="140"/></clipPath>
            <clipPath id="${u}oHalfDn"><rect x="-320" y="0" width="640" height="140"/></clipPath>
            <clipPath id="${u}oBall"><circle cx="${cx}" cy="${cy}" r="112"/></clipPath>
            <filter id="${u}oBlur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
            <filter id="${u}oBlur2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3"/></filter>
          </defs>


          <!-- 背景光 -->
          <ellipse cx="${cx}" cy="${cy}" rx="370" ry="215" fill="url(#${u}oHalo)"/>

          <!-- 远处的轨道线 -->
          <g transform="translate(${cx} ${cy}) rotate(-11)">
            <ellipse rx="336" ry="146" fill="none" stroke="rgba(174,243,212,.075)" stroke-width="1" stroke-dasharray="1 7"/>
            <ellipse rx="288" ry="122" fill="none" stroke="rgba(174,243,212,.10)" stroke-width="1"/>
            <ellipse rx="240" ry="100" fill="none" stroke="rgba(174,243,212,.07)" stroke-width="1" stroke-dasharray="14 6"/>
          </g>

          <!-- 主环：后半圈 -->
          <g transform="translate(${cx} ${cy}) rotate(-13)" clip-path="url(#${u}oHalfUp)">
            <ellipse rx="222" ry="72" fill="none" stroke="#8ef0c8" stroke-width="9" opacity=".13" filter="url(#${u}oBlur2)"/>
            <ellipse rx="222" ry="72" fill="none" stroke="url(#${u}oRing)" stroke-width="2.6"/>
          </g>

          <!-- 球体 -->
          <circle cx="${cx}" cy="${cy}" r="112" fill="url(#${u}oPlanet)"/>
          <g clip-path="url(#${u}oBall)">
            <ellipse cx="${cx - 34}" cy="${cy - 34}" rx="96" ry="26" fill="#8fecc8" opacity=".30" filter="url(#${u}oBlur)"/>
            <ellipse cx="${cx - 20}" cy="${cy - 6}" rx="104" ry="14" fill="#d8fff0" opacity=".13" filter="url(#${u}oBlur2)"/>
            <ellipse cx="${cx + 42}" cy="${cy + 10}" rx="104" ry="28" fill="#0a3b2c" opacity=".55" filter="url(#${u}oBlur)"/>
            <ellipse cx="${cx - 6}" cy="${cy + 64}" rx="92" ry="22" fill="#eafff8" opacity=".13" filter="url(#${u}oBlur)"/>
            <ellipse cx="${cx - 56}" cy="${cy - 58}" rx="34" ry="24" fill="#ffffff" opacity=".26" filter="url(#${u}oBlur2)"/>
            <circle cx="${cx}" cy="${cy}" r="112" fill="url(#${u}oShade)"/>
          </g>
          <circle cx="${cx}" cy="${cy}" r="111" fill="none" stroke="#d6fff0" stroke-width="1" opacity=".14"/>
          <circle cx="${cx}" cy="${cy}" r="116" fill="none" stroke="#8ef0c8" stroke-width="4" opacity=".16" filter="url(#${u}oBlur2)"/>
          <path d="M${cx - 108} ${cy + 18} A112 112 0 0 1 ${cx - 40} ${cy - 104}"
                fill="none" stroke="#ffffff" stroke-width="2.4" opacity=".45" filter="url(#${u}oBlur2)"/>
          <!-- 大气边缘光 -->
          <path d="M${cx - 104} ${cy + 34} A112 112 0 0 1 ${cx + 10} ${cy - 111}"
                fill="none" stroke="#e9fff8" stroke-width="2" opacity=".6" filter="url(#${u}oBlur2)"/>
          <path d="M${cx + 96} ${cy - 58} A112 112 0 0 1 ${cx + 74} ${cy + 84}"
                fill="none" stroke="#baf3dd" stroke-width="2" opacity=".35" filter="url(#${u}oBlur2)"/>


    `;
  },

  orbital(d){
    const W = 780, H = 372, cx = 390, cy = 184;

    const labels = [
      { n: '🛰️ 情报雷达', s: '已抓 ' + d.radar + ' 条',  x: 15, y: 21, k: 1 },
      { n: '💡 点子库',   s: d.ideasTotal + ' 条 · 待复现 ' + d.ideasOpen, x: 47, y: 8, k: 2 },
      { n: '🔁 复现清单', s: d.stepDone + ' / ' + d.stepAll + ' 步', x: 94, y: 46, k: 3, right: true },
      { n: '📄 精读笔记', s: d.notes + ' 篇 · 待读 ' + d.notesQueue, x: 11, y: 64, k: 4 },
      { n: '🧪 实验本',   s: d.runs + ' 次编排', x: 58, y: 86, k: 5 }
    ];

    const lines = labels.map(l => {
      const lx = l.x / 100 * W, ly = l.y / 100 * H;
      const ax = l.right ? lx - 96 : lx + 96;
      const ay = ly + 13;
      const dx = ax - cx, dy = ay - cy;
      const len = Math.hypot(dx, dy) || 1;
      const sx = cx + dx / len * 118, sy = cy + dy / len * 118;
      return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}"
        stroke="rgba(174,243,212,.22)" stroke-width="1" stroke-dasharray="2 4"/>
        <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2" fill="rgba(174,243,212,.5)"/>`;
    }).join('');

    const labelHtml = labels.map(l => `<div class="olabel ol-${l.k}"
        style="left:${l.x}%;top:${l.y}%${l.right ? ';transform:translateX(-100%)' : ''}">
        <span class="oi"></span>
        <span><span class="ot">${Util.esc(l.n)}</span><span class="os">${Util.esc(l.s)}</span></span>
      </div>`).join('');

    /* 卫星：挂在轨道上的亮点 */
    const sats = [
      [cx - 236, cy - 74, 3.4], [cx + 196, cy - 88, 2.6],
      [cx + 258, cy + 46, 3.8], [cx - 168, cy + 108, 2.4]
    ].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${(r * 3.4).toFixed(1)}" fill="rgba(233,255,248,.10)"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="#effffa"/>`).join('');

    const now = new Date();

    return `
      <div class="orb-head">
        <span class="dot"></span>ORBITAL SYSTEM / 01
        <span class="mid"><b class="on">DAILY</b><b>STABLE</b></span>
        <span class="rt">LIVE ${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}</span>
      </div>

      <div class="orb">
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          ${this.planet({ cx, cy, r: 112, id: 'o' })}
          <!-- 球上的字 -->
          <text x="${cx}" y="${cy + 12}" text-anchor="middle" fill="#ffffff" fill-opacity=".95"
                font-family="Songti SC,Source Han Serif SC,STSong,Georgia,serif" font-size="42"
                letter-spacing="1">ddc</text>
          <text x="${cx}" y="${cy + 38}" text-anchor="middle" fill="#d8fff0" fill-opacity=".5"
                font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="4">WORKSPACE</text>

          ${sats}
          ${lines}

          <!-- 角落的小读数 -->
          <text x="14" y="${H - 42}" fill="#3f5951" font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="1.2">RK 0${d.ideasTotal % 10} · ${d.streak}A</text>
          <text x="14" y="${H - 31}" fill="#3f5951" font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="1.2">DEC -18°</text>
          <text x="14" y="${H - 20}" fill="#3f5951" font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="1.2">SIGNAL ${(88 + d.streak).toFixed(1)}%</text>
          <text x="${W - 14}" y="${H - 42}" text-anchor="end" fill="#3f5951" font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="1.2">FOCUS ${d.focus}%</text>
          <text x="${W - 14}" y="${H - 31}" text-anchor="end" fill="#3f5951" font-family="ui-monospace,monospace" font-size="6.5" letter-spacing="1.2">NODE 0${d.runs}</text>
        </svg>
        ${labelHtml}
      </div>

      <div class="os-row">
        <span class="fi">F</span>
        <span style="min-width:0">
          <span class="ot">从看到 → 到跑通</span>
          <span class="os">抓取 · 过滤 · 入库 · 拆步 · 勾完</span>
        </span>
        <button class="go" type="button" onclick="App.go('repro')">→ 复现清单</button>
      </div>

      <div class="orb-foot">
        <span><i style="background:#aef3d4"></i>已复现 ${d.reproDone}</span>
        <span><i style="background:#8fc7f0"></i>进行中 ${d.reproDoing}</span>
        <span><i style="background:#e7a9b6"></i>未开始 ${d.reproTodo}</span>
        <span><i style="background:#e9c295"></i>步骤 ${d.stepDone}/${d.stepAll}</span>
        <span class="r">${d.ideasTotal} 条点子 · 连续 ${d.streak} 天</span>
      </div>`;
  },

  /* ---------- 今日卡 ---------- */

  todayRing(pct){
    const S = 196, r = 78, c = 2 * Math.PI * r;
    const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    const C = {
      p0: ['#33443f', '#5f7a71', '#9fb6ad'],
      p1: ['#8c4a55', '#ff9fb0', '#ffe1e7'],
      p2: ['#8c6a3c', '#ffc97a', '#fff0d6'],
      p3: ['#3c6fa8', '#7cc4ff', '#e2f2ff'],
      p4: ['#2d7f63', '#8ef0c8', '#f0fffa']
    }[Util.level(pct)] || ['#2d7f63', '#8ef0c8', '#f0fffa'];

    return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" aria-hidden="true">
      <defs>
        <linearGradient id="tRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stop-color="${C[0]}"/>
          <stop offset="55%"  stop-color="${C[1]}"/>
          <stop offset="100%" stop-color="${C[2]}"/>
        </linearGradient>
        <filter id="tGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4"/></filter>
      </defs>
      <circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="none" stroke="rgba(143,214,190,.10)" stroke-width="5"/>
      <circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="none" stroke="${C[1]}" stroke-width="7"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
        stroke-linecap="round" opacity=".22" filter="url(#tGlow)"
        transform="rotate(-90 ${S / 2} ${S / 2})"/>
      <circle cx="${S / 2}" cy="${S / 2}" r="${r}" fill="none" stroke="url(#tRing)" stroke-width="4.5"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
        stroke-linecap="round" transform="rotate(-90 ${S / 2} ${S / 2})"/>
    </svg>`;
  },

  today(d){
    const now = new Date();
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
    const focus = d.nextTask
      ? {
          t: d.nextTask,
          s: d.taskLeft > 0 ? '今天还剩 ' + d.taskLeft + ' 件，先做这一件。' : '三件事都勾完了，做点别的也算数。'
        }
      : {
          t: '给自己留一段不被打扰的时间',
          s: '今天还没有排队中的任务，适合复盘与规划。'
        };
    const per = Util.week().map(x => d.perDay[x] || 0);
    const best = Math.max(1, ...per);

    return `
      <div class="tc-head"><span class="dot"></span>TODAY / GRAVITY</div>

      <div class="tc-day">
        <b>${now.getDate()}</b>
        <span class="m">
          <b>${now.getFullYear()} 年 ${now.getMonth() + 1} 月</b>
          <i>${week} · ${this.greet()}，ddc</i>
        </span>
      </div>

      <div class="tc-ring">
        ${this.todayRing(d.focus)}
        <span class="pct">${d.focus}<small>%</small></span>
      </div>
      <div class="tc-under">
        <b>${d.todayCount} 条记录</b>
        <span>今日新增 · 引力完成度 ${d.focus}%</span>
      </div>

      <div class="tc-div"></div>

      <div class="tc-label"><i></i>今日引力焦点</div>
      <div class="tc-focus">${Util.esc(focus.t)}</div>
      <p class="tc-note">${Util.esc(focus.s)}</p>

      <button class="tc-btn" type="button" onclick="App.go('today')">
        <span class="ar">▶</span>进入专注
      </button>

      <div class="tc-stats">
        <div><i>今日完成</i><b>${d.taskDone}<small>/${d.taskAll}</small></b></div>
        <div><i>本周记录</i><b>${d.weekCount}</b></div>
        <div><i>连续天数</i><b>${d.streak}<small>天</small></b></div>
      </div>

      <div class="tc-mini">
        <span>💡 点子 <b>${d.todayIdeas}</b></span>
        <span>📄 精读 <b>${d.todayNotes}</b></span>
        <span>🧪 实验 <b>${d.todayRuns}</b></span>
        <span>🔥 活跃 <b>${d.weekActive}/7</b></span>
      </div>
      <div class="tc-week">
        ${per.map(n => `<i><b style="width:${n ? Math.max(14, Math.round(n / best * 100)) : 0}%"></b></i>`).join('')}
      </div>`;
  },

  /* ---------- 指标卡 ---------- */

  statCard(o){
    return `<div class="mcard ${o.cls || ''}">
      <div class="top"><span class="em">${o.em}</span>${o.k}${o.badge ? `<span class="bd">${o.badge}</span>` : ''}</div>
      <div class="big">${o.v}${o.unit ? `<small>${o.unit}</small>` : ''}</div>
      <div class="meta">${o.meta}</div>
      ${o.lines ? `<div class="lines">${o.lines}</div>` : ''}
      ${o.bar != null ? Util.bar(o.bar) : ''}
      ${o.spark || ''}
    </div>`;
  },

  /* ---------- 底部三块 ---------- */

  radarCard(d){
    const rows = [
      ['🛰️ 情报', d.radar, '#8fc7f0'],
      ['💡 点子', d.ideasTotal, '#aef3d4'],
      ['🔁 复现', d.reproDone, '#7fd8c0'],
      ['📄 精读', d.notes, '#c3b0ea'],
      ['🧪 实验', d.runs, '#e9c295'],
      ['🗓️ 节奏', d.weekActive, '#e7a9b6']
    ];
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<section class="bcard">
      <div class="bh"><i></i>RESEARCH RADAR / 6 DIMENSIONS<span class="r">6 项</span></div>
      <h3>研究六维</h3>
      ${rows.map(([n, v, c]) => `<div class="drow">
        <span class="nm">${n}</span>
        <span class="bar"><i style="width:${Math.max(3, Math.round(v / max * 100))}%;background:linear-gradient(90deg,${c}55,${c})"></i></span>
        <span class="vv"><b>${v}</b></span>
      </div>`).join('')}
      <p class="hint">按条数横比，最长的一维是当前的重心。</p>
    </section>`;
  },

  funnelCard(d){
    const steps = [
      ['🛰️ 情报入库', d.radar, '#8fc7f0'],
      ['💡 记成点子', d.ideasTotal, '#aef3d4'],
      ['🧩 拆出步骤', d.stepAll, '#c3b0ea'],
      ['✅ 跑通', d.reproDone, '#e9c295']
    ];
    const max = Math.max(1, ...steps.map(s => s[1]));
    const conv = d.radar ? Math.min(100, Math.round(d.reproDone / Math.max(1, d.radar) * 100)) : 0;
    return `<section class="bcard">
      <div class="bh"><i></i>STAGE FUNNEL<span class="r">${d.reproDoing} 个在推</span></div>
      <h3>从看到到跑通</h3>
      ${steps.map(([n, v, c]) => `<div class="fstep">
        <span class="fn">${n}</span>
        <span class="fb"><i style="width:${Math.max(3, Math.round(v / max * 100))}%;background:linear-gradient(90deg,${c}66,${c})"></i></span>
        <span class="fv">${v}</span>
      </div>`).join('')}
      <div class="flexline" style="margin-top:10px"><span>情报 → 跑通转化</span><span class="pc ${Util.level(conv)}">${conv}%</span></div>
      ${Util.bar(conv)}
    </section>`;
  },

  weekCard(d){
    const days = Util.week();
    const per = days.map(x => d.perDay[x] || 0);
    const best = Math.max(1, ...per);
    return `<section class="bcard">
      <div class="bh"><i></i>RECORD WATERFALL<span class="r">7 天 · ${d.weekCount} 条</span></div>
      <h3>最近 7 天记录</h3>
      <div class="wfall">
        ${per.map((n, i) => {
          const isToday = days[i] === Util.today();
          return `<div class="c${isToday ? ' today' : ''}">
            <b>${n || ''}</b>
            <span class="t"><i style="height:${n ? Math.max(10, Math.round(n / best * 100)) : 3}%;opacity:${n ? 1 : .3}"></i></span>
          </div>`;
        }).join('')}
      </div>
      <p class="hint">${d.weekActive} / 7 天有记录，最好的一天 ${Math.max(...per)} 条。</p>
    </section>`;
  },

  /* ---------- 第三排：健康度 / 分类 / 队列 / 节奏 ---------- */

  healthCard(d, extra){
    const rows = [
      { em:'🛰️', n:'情报雷达', tag:'GITHUB', meta:`${d.radar} 条 · ${extra.radarAge}`, v: d.radar ? Math.min(100, 34 + d.radar * 5) : 8 },
      { em:'💡', n:'点子库',   tag:'IDEAS',  meta:`${d.ideasTotal} 条 · 待复现 ${d.ideasOpen}`, v: Math.min(100, d.ideasTotal * 12 + extra.weekIdeas * 8) },
      { em:'🔁', n:'复现清单', tag:'REPRO',  meta:`${d.reproDone}/${d.ideasTotal} 跑通 · 在推 ${d.reproDoing}`, v: Util.pct(d.reproDone, d.ideasTotal) },
      { em:'🧩', n:'步骤推进', tag:'STEPS',  meta:`${d.stepDone}/${d.stepAll} 步已勾`, v: Util.pct(d.stepDone, d.stepAll) },
      { em:'📄', n:'精读笔记', tag:'NOTES',  meta:`${d.notes} 篇 · 待读 ${d.notesQueue}`, v: Util.pct(d.notes - d.notesQueue, d.notes) },
      { em:'🧪', n:'实验本',   tag:'RUNS',   meta:`${d.runs} 次 · 平均 ${extra.runAvg}%`, v: extra.runAvg },
      { em:'🗓️', n:'今天三件事', tag:'PLAN',  meta:`${d.taskDone}/${d.taskAll} 件 · ${d.taskAll - d.taskDone} 件待办`, v: Util.pct(d.taskDone, d.taskAll) },
      { em:'🔄', n:'双端同步', tag:'SYNC',   meta: extra.syncOn ? '已开启 · 自动对齐' : '未开启 · 只在本机', v: extra.syncOn ? 100 : 0 }
    ];
    return `<section class="bcard b">
      <div class="bh"><i></i>MODULE HEALTH / 8 MODULES<span class="r">8 项</span></div>
      <h3>模块健康度</h3>
      ${rows.map(r => `<div class="hrow">
        <span class="n"><em>${r.em}</em><span>${r.n}</span><u>${r.tag}</u></span>
        <span class="m">${r.meta}</span>
        ${Util.bar(r.v)}
      </div>`).join('')}
      <p class="hint">健康度 = 有内容 + 最近动过；0 就是空着，该往里放东西了。</p>
    </section>`;
  },

  distCard(d, cats){
    const total = cats.reduce((a, b) => a + b.n, 0);
    const segs = cats.filter(c => c.n > 0);
    return `<section class="bcard v">
      <div class="bh"><i></i>CATEGORY MIX<span class="r">${segs.length} 类</span></div>
      <h3>点子分类分布</h3>
      <div class="stackbar">
        ${segs.length
          ? segs.map(c => `<i style="width:${c.n / total * 100}%;background:${c.c}"></i>`).join('')
          : '<i style="width:100%;background:#16211e"></i>'}
      </div>
      <div class="stacklg">
        ${cats.map(c => `<span><i style="background:${c.c};opacity:${c.n ? 1 : .3}"></i>${c.em} ${c.n}<b>${total ? Math.round(c.n / total * 100) : 0}%</b></span>`).join('')}
      </div>
      <p class="hint">共 ${total} 条 · 已复现 ${d.reproDone} 条 · 高优先 ${d.starCount} 条。</p>
    </section>`;
  },

  queueCard(d, queue){
    return `<section class="bcard a">
      <div class="bh"><i></i>NEXT QUEUE<span class="r">${queue.length} 项</span></div>
      <h3>下一步做什么</h3>
      ${queue.length
        ? queue.map(q => `<div class="qrow">
            <span class="qi">${q.em}</span>
            <span class="qt"><b>${Util.esc(q.t)}</b>${Util.esc(q.from)}</span>
            <span class="qs">${q.tag}</span>
          </div>`).join('')
        : '<p class="empty" style="padding:14px 0">队列是空的。去点子库记一条，或者去雷达抓一次。</p>'}
      <p class="hint">按最近记的点子往下排，勾完一条自动少一条。</p>
    </section>`;
  },

  heatCard(d){
    const cells = [];
    for (let i = 27; i >= 0; i--){
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      const k = Util.dateOf(dt);
      const n = (d.perDay[k] || 0) || (Store.get('act:' + k, null) ? 1 : 0);
      cells.push({ k, n, today: i === 0 });
    }
    const max = Math.max(1, ...cells.map(c => c.n));
    const active = cells.filter(c => c.n).length;
    const sum = cells.reduce((a, c) => a + c.n, 0);
    const cls = n => !n ? '' : n <= max * .25 ? 'h1' : n <= max * .5 ? 'h2' : n <= max * .8 ? 'h3' : 'h4';
    return `<section class="bcard r">
      <div class="bh"><i></i>28 DAY RHYTHM<span class="r">${active}/28 天</span></div>
      <h3>四周节奏</h3>
      <div class="heat">
        ${cells.map(c => `<i class="${cls(c.n)}${c.today ? ' today' : ''}" title="${c.k} · ${c.n} 条"></i>`).join('')}
      </div>
      <div class="heat-lg">
        <span>少</span>
        <i style="background:#0f1917"></i>
        <i style="background:rgba(63,174,134,.30)"></i>
        <i style="background:rgba(63,174,134,.55)"></i>
        <i style="background:rgba(122,224,190,.78)"></i>
        <i style="background:#c9ffe8"></i>
        <span>多 · 共 ${sum} 条</span>
      </div>
      <p class="hint">颜色越亮说明那天记得越多；今天会多一圈琥珀色描边。</p>
    </section>`;
  },

  /* ---------- 渲染 ---------- */

  render(){
    const ideas = Store.list('ideas');
    const notes = Store.list('notes');
    const runs = Store.list('runs');

    const steps = ideas.flatMap(x => x.steps || []);
    const stepDone = steps.filter(s => s.done).length;
    const stepAll = steps.length;

    const reproDone  = ideas.filter(x => x.done).length;
    const reproDoing = ideas.filter(x => !x.done && (x.steps || []).length).length;
    const reproTodo  = ideas.length - reproDone - reproDoing;

    const all = [...ideas, ...notes, ...runs];
    const perDay = {};
    all.forEach(x => {
      const k = Util.dateOf(new Date(x._u || Date.now()));
      perDay[k] = (perDay[k] || 0) + 1;
    });
    const days = Util.week();
    const todayKey = Util.today();
    const weekCount = days.reduce((a, k) => a + (perDay[k] || 0), 0);
    const weekActive = days.filter(k => perDay[k]).length;

    const items = Plan.items();
    const taskDone = items.filter(x => Plan.isDone(x.id)).length;
    const taskAll = items.length;
    const nextItem = items.find(x => !Plan.isDone(x.id));

    // 今日引力：三件事的完成度打底，加上今天有没有真的记东西
    const focus = Math.min(100, Math.round(
      Util.pct(taskDone, taskAll) * 0.7 + (perDay[todayKey] ? 30 : 0)
    ));

    const radarCache = Store.get('_radarCache');
    const radar = (radarCache && radarCache.items) ? radarCache.items.length : 0;
    const radarAge = radarCache && radarCache.at ? Util.ago(radarCache.at) : '未抓取';
    const entryN = (typeof Radar !== 'undefined' && Radar.groups)
      ? Radar.groups.model.length + Radar.groups.play.length + Radar.groups.news.length
      : 23;

    const notesQueue = notes.filter(x => x.queue).length;
    const runsAvg = runs.length
      ? Math.round(runs.reduce((a, r) => a + Util.pct(r.ok, r.total), 0) / runs.length)
      : 0;

    // 分类计数（老的没分类数据算「其他」）
    const catCount = {};
    ideas.forEach(x => { const c = x.cat || 'other'; catCount[c] = (catCount[c] || 0) + 1; });
    const cats = this.CATS.map(c => Object.assign({}, c, { n: catCount[c.id] || 0 }));

    const goals = Store.get('goals', { ideas:20, repro:10, notes:20, runs:5 });
    const goalPct = [
      ['💡 点子', Util.pct(ideas.length, goals.ideas)],
      ['🔁 复现', Util.pct(reproDone, goals.repro)],
      ['📄 精读', Util.pct(notes.length, goals.notes)],
      ['🧪 实验', Util.pct(runs.length, goals.runs)]
    ];
    const avgGoal = Math.round(goalPct.reduce((a, g) => a + g[1], 0) / goalPct.length);
    const lowGoal = goalPct.slice().sort((a, b) => a[1] - b[1])[0];
    const hiGoal  = goalPct.slice().sort((a, b) => b[1] - a[1])[0];

    // 最长连续记录（最近 120 天）
    let bestStreak = 0, run = 0;
    for (let i = 0; i < 120; i++){
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      if (Store.get('act:' + Util.dateOf(dt), null)) { run++; bestStreak = Math.max(bestStreak, run); }
      else run = 0;
    }

    const syncOn = typeof Sync !== 'undefined' && Sync.on();
    const todayIdeas = ideas.filter(x => Util.dateOf(new Date(x._u || 0)) === todayKey).length;
    const todayNotes = notes.filter(x => Util.dateOf(new Date(x._u || 0)) === todayKey).length;
    const todayRuns  = runs.filter(x => Util.dateOf(new Date(x._u || 0)) === todayKey).length;

    const d = {
      ideasTotal: ideas.length, ideasOpen: ideas.filter(x => !x.done).length,
      starCount: ideas.filter(x => x.star).length,
      notes: notes.length, notesQueue,
      runs: runs.length, stepDone, stepAll,
      reproDone, reproDoing, reproTodo,
      streak: Util.streak(), focus,
      todayCount: perDay[todayKey] || 0, weekCount, weekActive, perDay,
      taskDone, taskAll, taskLeft: taskAll - taskDone,
      nextTask: nextItem ? nextItem.text : '', radar,
      todayIdeas, todayNotes, todayRuns
    };

    document.getElementById('homeHello').textContent = this.greet() + '，ddc';
    const empty = !(d.ideasTotal + d.notes + d.runs);
    document.getElementById('homeSub').textContent = empty
      ? '研究 AI · 多 agent 协作。先抓一次热榜，记下第一条点子——轨道就会开始转。'
      : '研究 AI · 多 agent 协作。收着 ' + d.ideasTotal + ' 条点子、' + d.stepAll +
        ' 步复现、' + d.notes + ' 篇精读、' + d.runs + ' 次实验，连续 ' + d.streak +
        ' 天。今天只推进真正会改变轨道的事。';

    document.getElementById('homeOrbital').innerHTML = this.orbital(d);
    document.getElementById('homeToday').innerHTML = this.today(d);

    const stepPct = Util.pct(stepDone, stepAll);
    const ideasRate = Util.pct(reproDone, d.ideasTotal);
    const noteRead = Util.pct(d.notes - notesQueue, d.notes);

    document.getElementById('homeStats').innerHTML = [
      this.statCard({
        em: '💡', k: '点子库', cls: '', badge: weekCount ? '本周 +' + weekCount : '',
        v: d.ideasTotal, unit: '条',
        meta: '待复现 <b>' + d.ideasOpen + '</b> · 已复现 <b>' + reproDone + '</b>',
        lines: `<span>⭐ 高优先 <b>${d.starCount}</b></span><span>🧩 已拆步 <b>${ideas.filter(x => (x.steps || []).length).length}</b></span><span>🏷️ ${cats.filter(c => c.n).length} 类</span>`,
        bar: ideasRate,
        spark: this.spark(this.series(ideas), '#aef3d4', 1)
      }),
      this.statCard({
        em: '🔁', k: '复现进度', cls: 'blue', badge: stepPct ? stepPct + '%' : '',
        v: reproDone, unit: '条跑通',
        meta: '步骤 <b>' + stepDone + '/' + stepAll + '</b> · 在推 <b>' + reproDoing + '</b>',
        lines: `<span>🧱 未开始 <b>${reproTodo}</b></span><span>✅ 完成率 <b>${ideasRate}%</b></span>`,
        bar: stepPct,
        spark: this.spark(this.series(ideas.filter(x => (x.steps || []).length)), '#8fc7f0', 2)
      }),
      this.statCard({
        em: '🧩', k: '步骤推进', cls: 'violet', badge: stepAll ? '共 ' + stepAll : '',
        v: stepDone, unit: '步',
        meta: '未勾 <b>' + (stepAll - stepDone) + '</b> · 每条平均 <b>' + (d.ideasTotal ? (stepAll / d.ideasTotal).toFixed(1) : '0' ) + '</b> 步',
        lines: `<span>🔁 已拆步点子 <b>${ideas.filter(x => (x.steps || []).length).length}</b></span><span>📈 完成 <b>${stepPct}%</b></span>`,
        bar: stepPct
      }),
      this.statCard({
        em: '📄', k: '精读笔记', cls: 'amber', badge: notesQueue ? '待读 ' + notesQueue : '',
        v: d.notes, unit: '篇',
        meta: '📕 论文 <b>' + notes.filter(x => x.kind === 'paper').length +
              '</b> · 📘 仓库 <b>' + notes.filter(x => x.kind === 'repo').length +
              '</b> · 📗 博客 <b>' + notes.filter(x => x.kind === 'blog').length + '</b>',
        lines: `<span>⭐ 值得复现 <b>${notes.filter(x => (x.rate || 0) >= 3).length}</b></span><span>✅ 已读 <b>${d.notes - notesQueue}</b></span>`,
        bar: noteRead,
        spark: this.spark(this.series(notes), '#e9c295', 3)
      }),
      this.statCard({
        em: '🧪', k: '实验本', cls: 'rose', badge: runs.length ? '平均 ' + runsAvg + '%' : '',
        v: d.runs, unit: '次',
        meta: '🎭 角色 <b>' + runs.reduce((a, r) => a + (r.roles || []).length, 0) +
              '</b> · 🏁 最佳 <b>' + (runs.length ? Math.max(...runs.map(r => Util.pct(r.ok, r.total))) : 0) + '%</b>',
        lines: `<span>🧠 模型 <b>${new Set(runs.flatMap(r => (r.roles || []).map(x => x.m)).filter(Boolean)).size}</b> 种</span><span>🔢 总轮 <b>${runs.reduce((a, r) => a + (r.total || 0), 0)}</b></span>`,
        bar: runsAvg
      }),
      this.statCard({
        em: '🛰️', k: '情报雷达', cls: 'blue', badge: radarAge,
        v: radar, unit: '条',
        meta: '仓库热榜 · 4 个入口区',
        lines: `<span>🗂️ 入口 <b>${entryN}</b></span><span>⏱️ 窗口 <b>${(Store.get('_radarCache', {}) || {}).range || 7} 天</b></span>`,
        bar: Math.min(100, Math.round(radar / 14 * 100))
      }),
      this.statCard({
        em: '🔥', k: '连续记录', cls: 'rose', badge: '本周 ' + weekActive + '/7',
        v: d.streak, unit: '天',
        meta: '今天 <b>' + d.todayCount + '</b> 条 · 本周 <b>' + weekCount + '</b> 条',
        lines: `<span>🏆 最长 <b>${bestStreak}</b> 天</span><span>🎯 今日焦点 <b>${focus}%</b></span>`,
        bar: Math.round(weekActive / 7 * 100),
        spark: this.spark(this.series(all), '#e7a9b6', 4)
      }),
      this.statCard({
        em: '🎯', k: '目标达成', cls: '', badge: '4 项',
        v: avgGoal, unit: '%',
        meta: goalPct.map(g => g[0] + ' <b>' + g[1] + '%</b>').join(' · '),
        lines: `<span>🐢 最低 <b>${lowGoal[0]} ${lowGoal[1]}%</b></span><span>🚀 最高 <b>${hiGoal[0]} ${hiGoal[1]}%</b></span>`,
        bar: avgGoal
      })
    ].join('');

    document.getElementById('homeBottom').innerHTML =
      this.radarCard(d) + this.funnelCard(d) + this.weekCard(d);

    /* 下一步队列：没勾的步骤 → 没拆步的点子 → 今天还没做的事 */
    const queue = [];
    ideas.filter(x => !x.done).forEach(it => {
      (it.steps || []).filter(s => !s.done).forEach(s => {
        queue.push({ em: '⬜', t: s.text, from: '· ' + it.name, tag: 'STEP', at: it._u || 0 });
      });
      if (!(it.steps || []).length) queue.push({ em: '🧩', t: it.name, from: '· 还没拆步骤', tag: 'IDEA', at: it._u || 0 });
    });
    items.filter(x => !Plan.isDone(x.id)).forEach(x => {
      queue.push({ em: '🗓️', t: x.text, from: '· 今天三件事', tag: 'TODAY', at: Date.now() });
    });
    queue.sort((a, b) => b.at - a.at);

    document.getElementById('homeExtra').innerHTML =
      this.healthCard(d, { radarAge, runAvg: runsAvg, weekIdeas: ideas.filter(x => days.includes(Util.dateOf(new Date(x._u || 0)))).length, syncOn }) +
      this.distCard(d, cats) +
      this.queueCard(d, queue.slice(0, 5)) +
      this.heatCard(d);

    App.counts();
  }
};
/* ==== 功能：总览 END ==== */
