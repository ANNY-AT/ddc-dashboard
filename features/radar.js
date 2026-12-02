/* radar.js
   情报雷达：GitHub 热榜抓取 + 模型/玩法/资讯跳转入口。
   新增「情报源」面板：每个来源抓了多少、过滤掉多少、覆盖率多少。
   HTML 结构仍在 index.html 里，靠分区标记对应。 */
/* ==== 功能：情报雷达 START ==== */
const Radar = {
  tab: 'repo',
  range: 7,
  items: [],
  loading: false,
  err: '',
  dropped: 0,
  rawTotal: 0,
  uniqTotal: 0,

  /** 过滤噪音：破解版 / 搬运包 / 成人内容 */
  SPAM: /(crack|portable|torrent|keygen|serial|激活|破解|无审查|nsfw|18\+|pre-activat|full version|patch)/i,
  /** 只留跟 AI 有关的 */
  AIISH: /(ai\b|llm|agent|gpt|claude|gemini|llama|rag\b|prompt|model|mcp|diffusion|transformer|embedding|inference|fine-?tun)/i,

  /** 模型 / 玩法 / 资讯：一键跳转入口 */
  groups: {
    model: [
      { name:'OpenAI News',      url:'https://openai.com/news/',                 d:'新模型、新能力、官方博客', em:'🟢' },
      { name:'Anthropic News',   url:'https://www.anthropic.com/news',           d:'Claude 系更新与安全研究', em:'🟣' },
      { name:'Google DeepMind',  url:'https://deepmind.google/discover/blog/',   d:'Gemini 与前沿研究', em:'🔷' },
      { name:'Meta AI Blog',     url:'https://ai.meta.com/blog/',                d:'Llama 系列与开源模型', em:'🔵' },
      { name:'Hugging Face',     url:'https://huggingface.co/models?sort=trending', d:'按热度看新放出来的模型', em:'🤗' },
      { name:'Qwen / 阿里',      url:'https://qwenlm.github.io/zh/blog/',        d:'国产开源模型动态', em:'🟠' },
      { name:'Mistral AI',       url:'https://mistral.ai/news/',                 d:'欧洲开源模型路线', em:'🟡' },
      { name:'xAI News',         url:'https://x.ai/news',                        d:'Grok 系列进展', em:'⚫' }
    ],
    play: [
      { name:'Hacker News',      url:'https://news.ycombinator.com/',            d:'看今天大家在玩什么', em:'🧡' },
      { name:'r/LocalLLaMA',     url:'https://www.reddit.com/r/LocalLLaMA/',     d:'本地跑模型的一线实战', em:'🦙' },
      { name:'r/MachineLearning', url:'https://www.reddit.com/r/MachineLearning/', d:'论文与工程的讨论区', em:'📐' },
      { name:'Anthropic Cookbook', url:'https://github.com/anthropics/anthropic-cookbook', d:'可直接抄的用法示例', em:'📓' },
      { name:'OpenAI Cookbook',  url:'https://github.com/openai/openai-cookbook', d:'工具调用与编排范式', em:'🧑‍🍳' },
      { name:'LangGraph 示例',   url:'https://github.com/langchain-ai/langgraph/tree/main/examples', d:'多 agent 编排的现成图', em:'🕸️' },
      { name:'Awesome MCP',      url:'https://github.com/punkpeye/awesome-mcp-servers', d:'MCP 生态里能直接接的东西', em:'🔌' },
      { name:'AutoGen 示例',     url:'https://github.com/microsoft/autogen/tree/main/notebooks', d:'多角色对话编排', em:'🤝' }
    ],
    news: [
      { name:'TechCrunch AI',    url:'https://techcrunch.com/category/artificial-intelligence/', d:'产业与融资', em:'💼' },
      { name:'The Verge AI',     url:'https://www.theverge.com/ai-artificial-intelligence',      d:'产品与争议', em:'📰' },
      { name:'VentureBeat AI',   url:'https://venturebeat.com/category/ai/',      d:'企业落地案例', em:'🏢' },
      { name:'MIT Tech Review',  url:'https://www.technologyreview.com/topic/artificial-intelligence/', d:'深度报道', em:'🧪' },
      { name:'arXiv cs.AI',      url:'https://arxiv.org/list/cs.AI/recent',       d:'当天新论文', em:'📑' },
      { name:'Papers with Code', url:'https://paperswithcode.com/',               d:'论文配实现', em:'⌨️' },
      { name:'The Batch',        url:'https://www.deeplearning.ai/the-batch/',    d:'吴恩达团队的周报', em:'🗞️' }
    ]
  },

  render(){
    this.renderHero();
    this.renderTabs();
    this.renderSources();
    const repoBox = document.getElementById('radarRepo');
    const linkBox = document.getElementById('radarLinks');
    if (!repoBox || !linkBox) return;

    if (this.tab === 'repo'){
      repoBox.style.display = 'block';
      linkBox.style.display = 'none';
      this.renderList();
    } else {
      repoBox.style.display = 'none';
      linkBox.style.display = 'block';
      this.renderLinks();
    }
    App.dock();
  },

  renderHero(){
    const box = document.getElementById('radarHero');
    if (!box) return;
    const nRepo = this.items.length;
    const nModel = this.groups.model.length;
    const nPlay = this.groups.play.length;
    const nNews = this.groups.news.length;

    box.innerHTML = `
      <div class="orb-head">
        <span class="dot"></span>ORBITAL / 4 SECTORS
        <span class="mid"><b class="on">${this.loading ? 'SYNC' : 'LIVE'}</b><b>4 区</b></span>
        <span class="rt">${this.loading ? 'LOADING' : 'LIVE'}</span>
      </div>
      <div class="orb slim">
        <svg viewBox="0 0 780 372" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          ${Home.planet({ cx: 390, cy: 184, r: 104, id: 'r' })}
        </svg>
        <div class="olabel rl-1">
          <span class="oi"></span><span><span class="ot">🐙 仓库热榜</span><span class="os">${nRepo} 个 · GitHub</span></span>
        </div>
        <div class="olabel rl-2">
          <span class="oi"></span><span><span class="ot">🤖 模型更新</span><span class="os">${nModel} 个入口</span></span>
        </div>
        <div class="olabel rl-3">
          <span class="oi"></span><span><span class="ot">🎯 新玩法</span><span class="os">${nPlay} 个入口</span></span>
        </div>
        <div class="olabel rl-4">
          <span class="oi"></span><span><span class="ot">🌍 国际资讯</span><span class="os">${nNews} 个入口</span></span>
        </div>
      </div>
      <div class="orb-foot">
        <span><i style="background:#8fc7f0"></i>仓库 ${nRepo}</span>
        <span><i style="background:#c3b0ea"></i>模型 ${nModel}</span>
        <span><i style="background:#e9c295"></i>玩法 ${nPlay}</span>
        <span><i style="background:#e7a9b6"></i>资讯 ${nNews}</span>
        <span class="r">${nRepo} 仓库 · ${nModel + nPlay + nNews} 入口</span>
      </div>`;
  },

  /** 情报源：每个来源抓了多少、入库多少、覆盖多少 */
  renderSources(){
    const box = document.getElementById('radarSources');
    if (!box) return;
    const cache = Store.get('_radarCache', null);
    const nRepo = this.items.length;
    const nModel = this.groups.model.length;
    const nPlay = this.groups.play.length;
    const nNews = this.groups.news.length;
    const totalEntries = nModel + nPlay + nNews;
    const age = cache && cache.at ? Util.ago(cache.at) : '未抓取';
    const repoCover = Math.min(100, Math.round(nRepo / 14 * 100));

    const rows = [
      { cls:'b', em:'🐙', n:'GitHub 仓库热榜', d:`原始 ${this.rawTotal || nRepo} → 去重 ${this.uniqTotal || nRepo} → 入库 ${nRepo} · 过滤 ${this.dropped}`, v:nRepo, pct:repoCover, tag:'条' },
      { cls:'v', em:'🤖', n:'模型更新', d:'官方博客 + 模型广场，8 个入口', v:nModel, pct:100, tag:'入口' },
      { cls:'a', em:'🎯', n:'新玩法', d:'社区实战 + 官方 cookbook，8 个入口', v:nPlay, pct:100, tag:'入口' },
      { cls:'r', em:'🌍', n:'国际资讯', d:'产业 / 深度 / 论文，7 个入口', v:nNews, pct:100, tag:'入口' }
    ];

    box.innerHTML = `
      <h2><span class="em">📡</span>情报源<span class="tag b">SOURCES</span></h2>
      <p class="hd-note">仓库热榜是真抓的；另外三区是挑好的入口，点开就是原文，不用等抓取。</p>
      <div class="kpis">
        <div class="kpi b"><div class="t">🐙 仓库条目</div><div class="v">${nRepo}<small>条</small></div><div class="s">覆盖率 ${repoCover}%</div></div>
        <div class="kpi v"><div class="t">🔗 精选入口</div><div class="v">${totalEntries}<small>个</small></div><div class="s">模型 ${nModel} · 玩法 ${nPlay} · 资讯 ${nNews}</div></div>
        <div class="kpi a"><div class="t">🧹 过滤噪音</div><div class="v">${this.dropped}<small>条</small></div><div class="s">破解 / 搬运 / 非 AI</div></div>
        <div class="kpi g"><div class="t">🕒 上次抓取</div><div class="v" style="font-size:14px">${age}</div><div class="s">每天首次打开自动更新</div></div>
      </div>
      <div class="src-grid">
        ${rows.map(r => `<div class="src ${r.cls}">
          <span class="si">${r.em}</span>
          <span class="sn">${r.n}</span>
          <span class="sv">${r.v} ${r.tag}</span>
          <span class="sd">${r.d}</span>
          ${Util.bar(r.pct)}
        </div>`).join('')}
      </div>
      <div class="flexline" style="margin-top:11px"><span>本次抓取窗口：近 ${cache && cache.range ? cache.range : this.range} 天</span><span>${this.loading ? '抓取中…' : '每天首次打开自动更新 · 也可手动刷新'}</span></div>`;
  },

  renderTabs(){
    document.querySelectorAll('#radarTabs b').forEach(b => {
      b.classList.toggle('on', b.dataset.tab === this.tab);
      b.onclick = () => { this.tab = b.dataset.tab; this.render(); };
    });
  },

  renderList(){
    const box = document.getElementById('radarList');
    const tag = document.getElementById('radarTag');
    const cnt = document.getElementById('radarCount');
    if (!box) return;
    if (tag) tag.textContent = this.loading ? '● 抓取中' : '● 已更新';
    if (cnt) cnt.textContent = this.items.length ? this.items.length + ' 个' : '';

    if (this.loading){
      box.innerHTML = '<div class="empty">正在从 GitHub 抓今天的热榜…</div>';
      return;
    }
    if (this.err){
      box.innerHTML = `<div class="empty">${Util.esc(this.err)}</div>`;
      return;
    }
    if (!this.items.length){
      // 先把占位放上去；有缓存时 load 会同步渲染列表，别让空态盖掉它
      box.innerHTML = '<div class="empty">正在载入今天的热榜…</div>';
      if (!this.loading) this.load(false);
      return;
    }

    box.innerHTML = this.items.map((r, i) => `
      <div class="item">
        <span class="thumb" style="background:linear-gradient(135deg,#9ff0cd,#2f8f6d)">${Util.esc((r.owner || 'G')[0].toUpperCase())}</span>
        <span class="body">
          <a class="t" href="${Util.esc(r.url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">
            <b>${Util.esc(r.name)}</b><span class="badge r1">★ ${Radar.stars(r.stars)}</span>
          </a>
          <span class="d">${Util.esc(r.desc || '（没有简介）')}</span>
          <span class="m">
            <span>🧬 ${Util.esc(r.lang || '—')}</span>
            <span>🕒 ${Util.ago(r.pushed)} 更新</span>
            <span style="color:#9ff0cd;cursor:pointer" onclick="Ideas.fromRepo(${i})">＋ 记成点子</span>
          </span>
        </span>
      </div>`).join('');
  },

  renderLinks(){
    const box = document.getElementById('radarLinks');
    const list = this.groups[this.tab] || [];
    const tag = document.getElementById('radarTag');
    if (tag) tag.textContent = list.length + ' 个入口';
    const grad = this.tab === 'model' ? '#d9c2ff,#7a4fa8' : this.tab === 'play' ? '#ffd9a8,#a8703c' : '#ffc2cc,#a84f60';
    box.innerHTML = list.map(l => `
      <a class="item" href="${Util.esc(l.url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
        <span class="thumb" style="background:linear-gradient(135deg,${grad});color:#0b1512;font-size:13px">${l.em || '↗'}</span>
        <span class="body">
          <span class="t">${Util.esc(l.name)}<span class="badge">${this.tab === 'model' ? '模型' : this.tab === 'play' ? '玩法' : '资讯'}</span></span>
          <span class="d">${Util.esc(l.d)}</span>
        </span>
      </a>`).join('') +
      '<p class="hint">点开会在新标签页打开原文。看到好的，回来记进点子库。</p>';
  },

  stars(n){
    return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
  },

  setRange(days){
    this.range = days;
    this.load(true);
  },

  async load(force){
    if (this.loading) return;
    const cache = Store.get('_radarCache', null);
    // 每天第一次打开必抓一次：缓存不是今天的就作废；当天之内复用，不重复烧接口额度
    const sameDay = !!(cache && cache.at && Util.dateOf(new Date(cache.at)) === Util.today());
    if (!force && sameDay && cache.range === this.range){
      this.items = cache.items;
      this.rawTotal = cache.rawTotal || cache.items.length;
      this.uniqTotal = cache.uniqTotal || cache.items.length;
      this.dropped = cache.dropped || 0;
      this.render();
      return;
    }

    this.loading = true; this.err = '';
    this.render();
    const since = new Date(Date.now() - this.range * 864e5).toISOString().slice(0, 10);
    const queries = [
      'topic:llm',
      'topic:ai-agents',
      'ai in:name,description stars:>20',
      'agent in:name,description stars:>20'
    ];
    const token = Store.getSecret('github');
    const headers = { 'Accept': 'application/vnd.github+json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;

    try {
      const results = await Promise.all(queries.map(q =>
        fetch('https://api.github.com/search/repositories?q=' + encodeURIComponent(q + ' created:>' + since) +
              '&sort=stars&order=desc&per_page=10', { headers })
          .then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))
          .catch(() => ({ items: [] }))
      ));

      const raw = new Map();
      let rawCount = 0;
      results.forEach(j => (j.items || []).forEach(it => {
        rawCount++;
        if (!raw.has(it.full_name)) raw.set(it.full_name, it);
      }));
      const total = raw.size;

      const list = [...raw.values()]
        .filter(it => {
          const desc = it.description || '';
          const blob = it.full_name + ' ' + desc + ' ' + ((it.topics || []).join(' '));
          if (Radar.SPAM.test(blob)) return false;          // 破解 / 搬运 / 成人内容这类噪音
          if (!Radar.AIISH.test(blob)) return false;        // 跟 AI 无关的
          return (it.stargazers_count || 0) >= 20;
        })
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 14)
        .map(it => ({
          name: it.full_name,
          owner: it.owner?.login || 'G',
          url: it.html_url,
          desc: it.description || '',
          stars: it.stargazers_count || 0,
          lang: it.language || '',
          pushed: new Date(it.pushed_at || it.updated_at || Date.now()).getTime()
        }));

      this.rawTotal = rawCount;
      this.uniqTotal = total;
      this.dropped = total - list.length;
      if (!list.length) throw new Error('这次没抓到，可能被限流了，过一会儿再试');
      this.items = list;
      Store.set('_radarCache', {
        at: Date.now(), range: this.range, items: list,
        rawTotal: rawCount, uniqTotal: total, dropped: this.dropped
      });
    } catch (e){
      this.err = e.message.includes('限流') ? e.message
        : '抓取失败：' + e.message + '。过一会儿再试，或者去设置里填个 GitHub Token。';
    } finally {
      this.loading = false;
      this.render();
    }
  }
};
/* ==== 功能：情报雷达 END ==== */
