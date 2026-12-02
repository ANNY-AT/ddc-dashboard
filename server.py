#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ddc 的工作台 · 托管服务
───────────────────────────────────────────────
一个文件搞定两件事：

1. 静态托管：把同目录的 index.html / features / icon.png 之类的发出去
2. 云端同步：POST /api/sync，接口契约与 EdgeOne 边缘函数版完全一致
   （register / pull / push / chpass），前端一行代码都不用改

存储用 SQLite（标准库自带，不用装任何依赖），文件落在 data/sync.db。
密码只存 PBKDF2 加盐派生值，不存明文。

启动：PORT 由平台注入，python3 server.py
"""

import base64
import hashlib
import hmac
import json
import os
import sqlite3
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_DIR = os.path.join(ROOT, "data")
DB_PATH = os.path.join(DB_DIR, "sync.db")

MAX_FAIL = 5
LOCK_SEC = 5 * 60
MAX_BYTES = 700 * 1024
PBKDF2_ROUNDS = 120_000

_db_lock = threading.Lock()


# ── 存储 ────────────────────────────────────────────────
def db():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute(
        "CREATE TABLE IF NOT EXISTS users ("
        " uid TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL,"
        " created_at INTEGER, changed_at INTEGER)"
    )
    conn.execute("CREATE TABLE IF NOT EXISTS data (uid TEXT PRIMARY KEY, payload TEXT NOT NULL)")
    conn.execute("CREATE TABLE IF NOT EXISTS rate (uid TEXT PRIMARY KEY, n INTEGER, until INTEGER)")
    return conn


def uid_of(user):
    return hashlib.sha256(("u|" + user).encode("utf-8")).hexdigest()


def hash_pass(password, salt):
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ROUNDS)
    return base64.b64encode(dk).decode("ascii")


def new_salt():
    return base64.b64encode(os.urandom(16)).decode("ascii")


def get_user(conn, uid):
    row = conn.execute("SELECT salt, hash, created_at FROM users WHERE uid=?", (uid,)).fetchone()
    return row


def get_json(conn, uid):
    row = conn.execute("SELECT payload FROM data WHERE uid=?", (uid,)).fetchone()
    return json.loads(row[0]) if row else None


def set_json(conn, uid, obj):
    conn.execute(
        "INSERT INTO data (uid, payload) VALUES (?,?)"
        " ON CONFLICT(uid) DO UPDATE SET payload=excluded.payload",
        (uid, json.dumps(obj, ensure_ascii=False, separators=(",", ":"))),
    )


def get_rate(conn, uid):
    row = conn.execute("SELECT n, until FROM rate WHERE uid=?", (uid,)).fetchone()
    return {"n": row[0] or 0, "until": row[1] or 0} if row else {"n": 0, "until": 0}


def set_rate(conn, uid, n, until):
    conn.execute(
        "INSERT INTO rate (uid, n, until) VALUES (?,?,?)"
        " ON CONFLICT(uid) DO UPDATE SET n=excluded.n, until=excluded.until",
        (uid, n, until),
    )


# ── 合并规则：与前端 Store.mergeList 完全一致 ─────────────
def merge_list(a, b):
    merged = {}
    for it in list(a or []) + list(b or []):
        if not isinstance(it, dict) or not it.get("id"):
            continue
        prev = merged.get(it["id"])
        if prev is None or (it.get("_u") or 0) > (prev.get("_u") or 0):
            merged[it["id"]] = it
    return list(merged.values())


def merge_all(server, client):
    out = dict(server or {})
    for k, cv in (client or {}).items():
        if k.startswith("_"):
            continue
        sv = out.get(k)
        if isinstance(cv, list):
            out[k] = merge_list(sv if isinstance(sv, list) else [], cv)
        elif sv is None:
            out[k] = cv
    return out


# ── 业务 ────────────────────────────────────────────────
def handle_sync(body):
    user = str(body.get("user") or "").strip().lower()
    password = str(body.get("pass") or "")
    action = str(body.get("action") or "pull")
    payload = body.get("data") or {}

    if len(user) < 3 or len(user) > 32:
        return 400, {"error": "用户名需要 3-32 个字符"}
    if len(password) < 8:
        return 400, {"error": "密码至少 8 位"}

    uid = uid_of(user)
    now = int(time.time())

    with _db_lock:
        conn = db()
        try:
            rate = get_rate(conn, uid)
            if rate.get("until") and now < rate["until"]:
                mins = max(1, (rate["until"] - now + 59) // 60)
                return 429, {"error": "密码错误次数过多，请 %d 分钟后再试" % mins}

            row = get_user(conn, uid)

            # 首次使用：注册这个用户名
            if row is None:
                if action not in ("register", "push"):
                    return 404, {"error": "NO_ACCOUNT"}
                salt = new_salt()
                conn.execute(
                    "INSERT INTO users (uid, salt, hash, created_at) VALUES (?,?,?,?)",
                    (uid, salt, hash_pass(password, salt), now),
                )
                set_json(conn, uid, payload if isinstance(payload, dict) else {})
                conn.commit()
                return 200, {"ok": True, "created": True, "data": payload if isinstance(payload, dict) else {}}

            salt, stored, _created = row
            if not hmac.compare_digest(hash_pass(password, salt), stored):
                n = (rate.get("n") or 0) + 1
                until = now + LOCK_SEC if n >= MAX_FAIL else 0
                set_rate(conn, uid, n, until)
                conn.commit()
                left = MAX_FAIL - n
                if left > 0:
                    return 401, {"error": "密码不对，还能试 %d 次" % left}
                return 401, {"error": "密码错误次数过多，已锁定 5 分钟"}

            if rate.get("n"):
                set_rate(conn, uid, 0, 0)

            if action == "chpass":
                new_pass = str(body.get("newPass") or "")
                if len(new_pass) < 8:
                    return 400, {"error": "新密码至少 8 位"}
                salt = new_salt()
                conn.execute(
                    "UPDATE users SET salt=?, hash=?, changed_at=? WHERE uid=?",
                    (salt, hash_pass(new_pass, salt), now, uid),
                )
                conn.commit()
                return 200, {"ok": True, "changed": True}

            if action == "pull":
                return 200, {"ok": True, "data": get_json(conn, uid) or {}}

            if action == "push":
                raw = json.dumps(payload, ensure_ascii=False)
                if len(raw.encode("utf-8")) > MAX_BYTES:
                    return 413, {"error": "数据太大了（超过 700KB）。图片类内容不要参与同步"}
                merged = merge_all(get_json(conn, uid) or {}, payload if isinstance(payload, dict) else {})
                set_json(conn, uid, merged)
                conn.commit()
                return 200, {"ok": True, "data": merged}

            return 400, {"error": "未知操作"}
        finally:
            conn.close()


# ── HTTP ────────────────────────────────────────────────
class Handler(SimpleHTTPRequestHandler):
    server_version = "ddc-dashboard"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, fmt, *args):  # 少打点日志，平台日志别被静态请求刷爆
        path = args[0] if args else ""
        if "/api/" in str(path):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def end_headers(self):
        # 页面和脚本都不缓存，改完立刻能看到
        if self.path.split("?")[0].endswith((".html", ".js", ".json")) or self.path == "/":
            self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("access-control-allow-methods", "POST, GET, OPTIONS")
        self.send_header("access-control-allow-headers", "content-type")
        self.send_header("access-control-allow-origin", "*")
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/health":
            return self._json(200, {"ok": True, "service": "ddc-dashboard", "ts": int(time.time())})
        if path == "/api/sync":
            return self._json(405, {"error": "请用 POST"})
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/api/sync":
            return self._json(404, {"error": "没有这个接口"})
        try:
            length = int(self.headers.get("content-length") or 0)
            if length > MAX_BYTES * 2:
                return self._json(413, {"error": "请求体太大"})
            body = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body, dict):
                raise ValueError
        except Exception:
            return self._json(400, {"error": "请求格式不对"})
        try:
            status, obj = handle_sync(body)
        except Exception as exc:  # 别把异常直接吐给前端
            sys.stderr.write("sync error: %r\n" % (exc,))
            status, obj = 500, {"error": "云端处理失败，稍后再试"}
        return self._json(status, obj)

    def _json(self, status, obj):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(raw)))
        self.send_header("access-control-allow-origin", "*")
        self.end_headers()
        self.wfile.write(raw)


def main():
    port = int(os.environ.get("PORT") or 8080)
    httpd = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    sys.stderr.write("ddc dashboard on :%d  (root=%s)\n" % (port, ROOT))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
