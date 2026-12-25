// TCP-over-WebSocket relay for the DragonBoy/nano_j2me web page.
//
// Browser games cannot open raw TCP, so the page's lazy socket bridge
// (src/nano/socketbridge.js) sends this relay JSON frames over a WebSocket
// and the relay dials the real TCP endpoint (e.g. the NRO server):
//
//   browser -> {"type":"connect","host":"210.211.109.199","port":"14445","token":"...?"}
//   browser -> {"type":"write","data":"<base64>"}
//   browser -> {"type":"destroy"}
//   relay   -> {"type":"ready","v":"javaqq-ws-tcp"}
//   relay   -> {"type":"data","data":"<base64>"}
//   relay   -> {"type":"event","event":"error","message":"..."}
//   relay   -> {"type":"event","event":"close"}
//
// Binary WebSocket frames from the client are written to TCP as-is.
//
// Deploy: any Node >= 18 host (a small VPS, Render, Railway, Fly.io, Deno
// Deploy with npm deps, ...). Set RELAY_TOKEN to require a shared secret -
// otherwise anyone who finds the URL can use it as an open TCP proxy.
//
//   npm install
//   PORT=8080 RELAY_TOKEN=your-secret node relay.mjs
//
// Then open the generator with:
//   ?socketWs=wss://your-relay.example.com&socketToken=your-secret

import { WebSocketServer } from 'ws';
import net from 'node:net';
import http from 'node:http';

const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN = process.env.RELAY_TOKEN || '';
const CONNECT_TIMEOUT_MS = 15000;

// Plain HTTP answers on the same port (hosting platforms health-check it);
// the WebSocket upgrade lives on the same server.
const httpServer = http.createServer((req, res) => {
  if (req.url === '/healthz' || req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
  } else {
    res.writeHead(404);
    res.end();
  }
});

const wss = new WebSocketServer({ server: httpServer });
httpServer.listen(PORT, HOST, () => {
  console.log(`[relay] listening on ws://${HOST}:${PORT} token=${TOKEN ? 'required' : 'none'}`);
});

function sendJson(ws, obj) {
  try {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  } catch (e) { /* peer went away */ }
}

wss.on('connection', (ws) => {
  sendJson(ws, { type: 'ready', v: 'javaqq-ws-tcp' });

  let tcp = null;
  let destroyed = false;

  function fail(message) {
    sendJson(ws, { type: 'event', event: 'error', message: String(message || 'error') });
    cleanup();
    try { ws.close(); } catch (e) { /* ignore */ }
  }

  function cleanup() {
    if (tcp) {
      tcp.removeAllListeners();
      try { tcp.destroy(); } catch (e) { /* ignore */ }
      tcp = null;
    }
  }

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      if (tcp && !destroyed) tcp.write(data);
      return;
    }
    let msg;
    try {
      msg = JSON.parse(data.toString('utf8'));
    } catch (e) {
      fail('invalid JSON');
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'connect') {
      if (TOKEN && msg.token !== TOKEN) {
        fail('bad token');
        return;
      }
      const host = typeof msg.host === 'string' ? msg.host.trim() : '';
      const port = Number.parseInt(String(msg.port), 10);
      if (!host || host.length > 253 || /[\s/?#@\\]/.test(host) ||
          !Number.isFinite(port) || port <= 0 || port > 65535) {
        fail('invalid host/port');
        return;
      }
      if (tcp) {
        fail('already connected');
        return;
      }
      destroyed = false;
      tcp = net.connect({ host, port });
      tcp.setNoDelay(true);
      tcp.setTimeout(CONNECT_TIMEOUT_MS, () => {
        fail('connect timeout to ' + host + ':' + port);
      });
      tcp.once('connect', () => {
        tcp.setTimeout(0);
      });
      tcp.on('data', (chunk) => {
        sendJson(ws, { type: 'data', data: chunk.toString('base64') });
      });
      tcp.on('error', (err) => {
        if (!destroyed) fail('TCP connect: ' + err.message);
      });
      tcp.on('close', () => {
        tcp = null;
        if (!destroyed) {
          sendJson(ws, { type: 'event', event: 'close' });
          try { ws.close(); } catch (e) { /* ignore */ }
        }
      });
      return;
    }

    if (msg.type === 'write') {
      if (!tcp || destroyed) return;
      if (typeof msg.data !== 'string') {
        fail('write: data must be base64 string');
        return;
      }
      try {
        tcp.write(Buffer.from(msg.data, 'base64'));
      } catch (e) {
        fail('write: ' + e.message);
      }
      return;
    }

    if (msg.type === 'destroy') {
      destroyed = true;
      cleanup();
      try { ws.close(); } catch (e) { /* ignore */ }
    }
  });

  ws.on('close', () => {
    destroyed = true;
    cleanup();
  });
  ws.on('error', () => {
    destroyed = true;
    cleanup();
  });
});
