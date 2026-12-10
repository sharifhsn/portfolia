// Hub: one Durable Object that pushes "a note was filed" to watchers over hibernating WebSockets.
// GET /watch (Upgrade: websocket) -> the socket gets {repo, number, site, created} per new note,
// plus, on connect, the notes after ?after=<created ms> from a short backlog (the last 50).
// Only public facts travel here: the issue already exists on GitHub. Idle sockets hibernate, so
// a quiet hour bills no duration. Per-IP and total connection caps keep it small.
export const MAX_PER_IP = 2;
export const MAX_TOTAL = 20;
const BACKLOG = 50;

export class Hub {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    // Answered by the runtime without waking the object.
    if (globalThis.WebSocketRequestResponsePair) ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/notify" && request.method === "POST") {
      const note = await request.json();
      const log = (await this.ctx.storage.get("log")) || [];
      log.push(note);
      await this.ctx.storage.put("log", log.slice(-BACKLOG));
      const msg = JSON.stringify([note]);
      for (const ws of this.ctx.getWebSockets()) {
        try { ws.send(msg); } catch {}
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname !== "/watch" || request.headers.get("upgrade") !== "websocket") return new Response("not found", { status: 404 });
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (this.ctx.getWebSockets(ip).length >= MAX_PER_IP || this.ctx.getWebSockets().length >= MAX_TOTAL) return new Response("too many watchers", { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [ip]);
    const after = Number(url.searchParams.get("after")) || 0;
    const missed = ((await this.ctx.storage.get("log")) || []).filter((n) => n.created > after);
    if (missed.length) server.send(JSON.stringify(missed));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage() {} // watchers only listen; "ping" is auto-answered
  webSocketClose(ws, code) {
    try { ws.close(code, "bye"); } catch {}
  }
}
