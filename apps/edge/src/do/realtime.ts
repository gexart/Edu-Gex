import { DurableObject } from 'cloudflare:workers';

/**
 * Hibernatable WebSocket room. Sharded by name: `job:<id>`, `section:<id>`, `chat:<threadId>`,
 * `bus:<routeId>`. Uses the WebSocket Hibernation API so idle rooms cost no duration.
 *
 * The Worker authenticates and authorises before forwarding the upgrade; it passes the
 * member's identity in `x-member` so the room can tag sockets.
 */
export class RealtimeRoom extends DurableObject {
  override async fetch(req: Request): Promise<Response> {
    if (req.headers.get('upgrade') !== 'websocket')
      return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    const member = req.headers.get('x-member') ?? 'anon';
    this.ctx.acceptWebSocket(server, [member]);
    const last = await this.ctx.storage.get('last');
    if (last) server.send(JSON.stringify(last));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Broadcast from the Worker / queue consumers. The last message is kept for late joiners. */
  async publish(msg: unknown, opts: { keep?: boolean } = {}): Promise<number> {
    if (opts.keep !== false) await this.ctx.storage.put('last', msg);
    const data = JSON.stringify(msg);
    let n = 0;
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(data);
        n++;
      } catch {
        /* closed socket */
      }
    }
    return n;
  }

  /** Client messages are relayed by subclasses (chat moderation, GPS ingestion) via `onClientMessage`. */
  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message === 'ping') ws.send('pong');
  }

  override async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    ws.close(code, 'closing');
  }
}

/** Progress for one job: chunk completions are coalesced and pushed to watchers. */
export class JobProgress extends RealtimeRoom {}
