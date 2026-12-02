# ddc 的工作台

一个纯前端的个人工作台，给「学 AI / 研究多 agent 协作」这件事用的。

- 电脑上记录，手机上查看：数据存在浏览器 localStorage，跨设备靠 EdgeOne Pages 的 Blob 同步
- 不用注册、不用后端服务，静态页 + 一个边缘函数
- 深色科技风，进度条颜色随完成度变化

## 功能

| 模块 | 说明 |
| --- | --- |
| 🛰️ 情报雷达 | GitHub 新仓库热榜真实抓取（4 条查询合并 + 噪音过滤），模型更新 / 新玩法 / 国际资讯 23 个跳转入口，附「情报源」抓取漏斗 |
| 💡 点子库 | 7 类分类、高优先级、来源，看到什么先扔进来 |
| 🔁 复现清单 | 每条点子拆 3-5 步，勾选推进，按完成度换色 |
| 📄 精读笔记 | 论文 / 仓库 / 博客，三星评分，待读队列 |
| 🧪 实验本 | 记编排：几个 agent、各自什么角色、成功几轮 |
| 🗓️ 今天三件事 | 每天固定动作，隔天自动重置 |
| 📊 周复盘 | 七日柱状、结构分布、目标进度、一句话复盘 |
| ⚙️ 设置 | 数据台账、目标、备份、同步、清空 |

## 目录结构

```
.
├── index.html                 # 外壳 + 全局样式 + Store/Util/App
├── features/                  # 各页面逻辑，一页一个文件
│   ├── home.js                # 总览（含发光星球、迷你折线）
│   ├── radar.js  ideas.js  repro.js  notes.js
│   └── lab.js    plan.js   recap.js
├── server.py                  # 托管服务：静态 + POST /api/sync（SQLite）
├── edge-functions/
│   └── api/sync.js            # EdgeOne 备选同步函数
├── manifest.json              # 添加到主屏幕用
├── icon.png                   # 512px 图标
├── package.json               # 只声明 @edgeone/pages-blob，平台构建时自动装
└── 工作台配置.md               # 详细设计说明与变更记录
```

## 部署

现在跑在 WorkBuddy 云托管上（Python + SQLite，单端口 HTTP 服务），线上地址：

**https://ddc-dashboard.app.workbuddy.host/?sharecode=MTBXXUED4E**

`server.py` 一个文件包了两件事：静态托管 + `/api/sync` 同步接口（SQLite 落盘，
密码只存 PBKDF2 加盐派生值）。前端用相对路径 `/api/sync`，所以**同源部署后不用配任何地址**，
设置里只填用户名和密码。

改完代码要更新线上，重新发布一次即可（链接不变）。

### 备选：EdgeOne Pages

仓库里仍保留 `edge-functions/api/sync.js`（Blob 版同步函数），如果你想换到 EdgeOne：
导入本仓库 → 框架选「其他」、构建命令留空、输出目录 `./`。见 `部署指南.md`。


## 手机端

1. 手机浏览器打开部署好的域名
2. iOS Safari：分享 → 添加到主屏幕；Android Chrome：菜单 → 添加到主屏幕
3. 在「设置 → 云端同步」里填同一个用户名 / 密码，电脑和手机就会互相同步

同步说明：用户名和密码只在服务端存 salt + SHA-256 哈希，不存明文；
密码丢了没法找回，只能换个用户名重新开始。图片类内容不参与同步（请求体上限 1MB）。

## 本地预览

双击 `index.html` 就能看界面（同步不可用，因为要后端）。
想连同步一起跑：`PORT=8899 python server.py`，然后开 http://127.0.0.1:8899 。雷达抓取 GitHub API 走浏览器直连，
未配置 Token 时每小时 60 次限额，配了 Token 提到 5000 次（在「设置」里填）。
