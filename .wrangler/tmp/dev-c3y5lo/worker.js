var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// cloudflare/worker.js
import { DurableObject } from "cloudflare:workers";
var ROOM = "iopsy-mini";
var CODE_TTL = 12 * 36e5;
var STALE = 15e4;
var SWEEP = 6e4;
var PING = '{"t":"ping"}';
var PONG = '{"t":"pong"}';
var enc = new TextEncoder();
var b64u = /* @__PURE__ */ __name((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64u");
var mediaOn = /* @__PURE__ */ __name((env) => !!(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET), "mediaOn");
var maxPlayers = /* @__PURE__ */ __name((env) => Number(env.MAX_PLAYERS || 8), "maxPlayers");
var clean = /* @__PURE__ */ __name((s) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 16) || "Guest", "clean");
var normCode = /* @__PURE__ */ __name((c) => String(c || "").toUpperCase().trim(), "normCode");
var newCode = /* @__PURE__ */ __name(() => {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let c = "";
  for (const b of crypto.getRandomValues(new Uint8Array(6))) c += A[b % A.length];
  return c;
}, "newCode");
async function sameStr(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(String(s)))));
  return crypto.subtle.timingSafeEqual(x, y);
}
__name(sameStr, "sameStr");
async function makeToken(env, id, name) {
  const now = Math.floor(Date.now() / 1e3);
  const part = /* @__PURE__ */ __name((o) => b64u(enc.encode(JSON.stringify(o))), "part");
  const body = part({ alg: "HS256", typ: "JWT" }) + "." + part({
    iss: env.LIVEKIT_API_KEY.trim(),
    sub: id,
    name,
    nbf: now - 10,
    exp: now + 6 * 3600,
    video: { roomJoin: true, room: ROOM, canSubscribe: true, canPublish: true, canPublishData: false }
  });
  const key = await crypto.subtle.importKey("raw", enc.encode(env.LIVEKIT_API_SECRET.trim()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return body + "." + b64u(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
}
__name(makeToken, "makeToken");
var Room = class extends DurableObject {
  static {
    __name(this, "Room");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, exp INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS hits (ip TEXT PRIMARY KEY, c INTEGER NOT NULL, r INTEGER NOT NULL)");
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }
  /** everyone inside: [socket, player] */
  inside() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a?.p && ws.readyState === 1) out.push([ws, a.p]);
    }
    return out;
  }
  send(ws, m) {
    try {
      ws.send(JSON.stringify(m));
    } catch {
    }
  }
  all(m, except) {
    const s = JSON.stringify(m);
    for (const [ws] of this.inside()) if (ws !== except) try {
      ws.send(s);
    } catch {
    }
  }
  rate(ip, limit, ms) {
    const n = Date.now();
    this.sql.exec("DELETE FROM hits WHERE r < ?", n);
    this.sql.exec("INSERT INTO hits (ip, c, r) VALUES (?, 1, ?) ON CONFLICT(ip) DO UPDATE SET c = c + 1", ip, n + ms);
    return this.sql.exec("SELECT c FROM hits WHERE ip = ?", ip).one().c <= limit;
  }
  putCode(c) {
    this.sql.exec("INSERT OR REPLACE INTO invites (code, exp) VALUES (?, ?)", c, Date.now() + CODE_TTL);
  }
  takeCode(c) {
    const r = this.sql.exec("DELETE FROM invites WHERE code = ? RETURNING exp", normCode(c)).toArray();
    return !!r.length && r[0].exp > Date.now();
  }
  /** Drops people whose phone or tab vanished without closing, so they don't hold a place. */
  sweep() {
    const n = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (!a) continue;
      const seen = Math.max(a.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0);
      if (n - seen < STALE) continue;
      this.gone(ws);
      try {
        ws.close(4e3, "timeout");
      } catch {
      }
    }
  }
  async alarm() {
    this.sweep();
    if (this.ctx.getWebSockets().some((w) => w.readyState === 1)) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
  }
  /** Announces a leave once per player. */
  gone(ws) {
    const a = ws.deserializeAttachment();
    if (!a?.p) return;
    ws.serializeAttachment({ ...a, p: null });
    this.all({ t: "leave", id: a.p.id }, ws);
  }
  async fetch(req) {
    if (new URL(req.url).pathname === "/api/info") return Response.json({ name: "IOPsy mini", online: this.inside().length, max: maxPlayers(this.env), media: mediaOn(this.env) }, { headers: { "cache-control": "no-store" } });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ip: req.headers.get("cf-connecting-ip") || "?", at: Date.now(), p: null });
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4096) return ws.close(1009, "too big");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment();
    if (!a || !m) return;
    const me = a.p;
    if (m.t === "join" && !me) return this.join(ws, a, m);
    if (m.t === "move" && me) {
      const f = /* @__PURE__ */ __name((v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0, "f");
      me.x = f(m.x, -3.4, 3.4);
      me.z = f(m.z, -2.9, 2.9);
      me.ry = f(m.ry, -10, 10);
      me.mv = m.mv ? 1 : 0;
      me.s = Number.isInteger(m.s) ? Math.max(-1, Math.min(31, m.s)) : -1;
      ws.serializeAttachment({ ...a, at: Date.now(), p: me });
      this.all({ t: "move", id: me.id, x: me.x, z: me.z, ry: me.ry, mv: me.mv, s: me.s }, ws);
    } else if (m.t === "invite" && me?.admin) {
      this.sql.exec("DELETE FROM invites WHERE exp < ?", Date.now());
      const code = newCode();
      this.putCode(code);
      this.send(ws, { t: "invite", code });
    }
  }
  async join(ws, a, m) {
    if (!this.rate(a.ip, 30, 6e4)) return this.send(ws, { t: "error", code: "rate" });
    const id = "p" + crypto.randomUUID().slice(0, 8), name = clean(m.name), admin = !!m.pw;
    if (admin && !(this.env.ADMIN_PASSWORD && await sameStr(m.pw, this.env.ADMIN_PASSWORD))) return this.send(ws, { t: "error", code: "pw" });
    let token = null;
    if (mediaOn(this.env)) try {
      token = await makeToken(this.env, id, name);
    } catch (e) {
      console.log("token", e.message);
    }
    if (ws.readyState !== 1 || ws.deserializeAttachment()?.p) return;
    if (!admin && !this.takeCode(m.code)) return this.send(ws, { t: "error", code: "code" });
    this.sweep();
    const max = maxPlayers(this.env);
    if (this.inside().length >= max) {
      if (!admin) this.putCode(normCode(m.code));
      return this.send(ws, { t: "error", code: "full" });
    }
    const p = {
      id,
      name,
      g: m.g === "f" ? "f" : "m",
      x: 0.6 + Math.random() * 0.8,
      z: 3.4 + Math.random() * 0.8,
      /* just inside the door */
      ry: Math.PI,
      mv: 0,
      s: -1,
      admin
    };
    ws.serializeAttachment({ ...a, at: Date.now(), p });
    this.send(ws, { t: "welcome", id, token, lkUrl: this.env.LIVEKIT_URL?.trim() || null, players: this.inside().map(([, q]) => q), max, admin });
    this.all({ t: "join", p }, ws);
  }
  webSocketClose(ws) {
    this.gone(ws);
  }
  webSocketError(ws) {
    this.gone(ws);
  }
};
var worker_default = {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    const room = /* @__PURE__ */ __name(() => env.ROOM.get(env.ROOM.idFromName(ROOM)).fetch(req), "room");
    if (pathname === "/api/info") return room();
    if (pathname === "/ws") return req.headers.get("upgrade")?.toLowerCase() === "websocket" ? room() : new Response("Expected a WebSocket", { status: 426 });
    return new Response("Not found", { status: 404 });
  }
};

// ../tools/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../tools/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-ym7It3/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../tools/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-ym7It3/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Room,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default,
  makeToken
};
//# sourceMappingURL=worker.js.map
