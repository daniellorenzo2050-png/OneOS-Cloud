/**
 * OneOS & OneOS Cloud (ECMA2026) — HTML embutido em src/index.js (sem KV e sem R2)
 * Governança: PythonSL / PythonSL-Cloudflare (PSL-CF) | Servidores: Cloudflare
 */

const GOVERNANCE = {
  systemOwner: "PythonSL",
  cloudCommand: "PythonSL-Cloudflare (PSL-CF)",
  updatesBy: "PythonSL",
  serverRuntime: "Cloudflare (Workers + Durable Objects)"
};

// HTML do sistema OneOS embutido diretamente no src/index.js
const ONEOS_SYSTEM_HTML = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>OneOS System (ECMA2026)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { width: 1280px; height: 720px; overflow: hidden; background: linear-gradient(135deg, #060b19 0%, #0f2544 55%, #091122 100%); color: #f8fafc; position: relative; }
  .desktop { padding: 28px; display: flex; flex-direction: column; gap: 22px; }
  .app-icon { width: 88px; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
  .app-badge { width: 64px; height: 58px; border-radius: 14px; display: grid; place-items: center; font-weight: 800; color: #fff; }
  .taskbar { position: absolute; left: 0; right: 0; bottom: 0; height: 48px; background: rgba(15, 23, 42, 0.94); border-top: 1px solid #334155; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
</style>
</head>
<body>
  <div id="oneos-kernel" data-os="OneOS" data-runtime="ECMA2026">
    <div class="desktop">
      <div class="app-icon" data-app="browser">
        <div class="app-badge" style="background:#2563eb;">WEB</div>
        <span>Navegador</span>
      </div>
      <div class="app-icon" data-app="camera">
        <div class="app-badge" style="background:#dc2626;">CAM</div>
        <span>Câmera</span>
      </div>
    </div>
    <div class="taskbar">
      <strong>OneOS • PythonSL</strong>
      <span id="oneos-clock">720p @ 30FPS</span>
    </div>
  </div>
  <script type="module">
    export const OneOSKernel = {
      name: "OneOS",
      standard: "ECMA2026",
      driverPath: "driver/oneosCamera.js"
    };
  </script>
</body>
</html>`;

// Gerador UUID v7 (RFC 9562)
function generateUUIDv7() {
  const now = BigInt(Date.now());
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  bytes[0] = Number((now >> 40n) & 0xffn);
  bytes[1] = Number((now >> 32n) & 0xffn);
  bytes[2] = Number((now >> 24n) & 0xffn);
  bytes[3] = Number((now >> 16n) & 0xffn);
  bytes[4] = Number((now >> 8n) & 0xffn);
  bytes[5] = Number(now & 0xffn);

  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. API de criação de VM com UUID v7 (sem KV e sem R2)
    if (path === "/api/vm/create" && request.method === "POST") {
      const vmId = generateUUIDv7();
      const id = env.ONEOS_VM.idFromName(vmId);
      const stub = env.ONEOS_VM.get(id);

      // Inicializa o Durable Object da VM em memória
      await stub.fetch(new Request(`${url.origin}/vm/${vmId}/init`, { method: "POST" }));

      const vmHttpsUrl = `${url.origin}/vm/${vmId}`;
      const vmWssUrl = vmHttpsUrl.replace(/^http/, "ws");

      return new Response(
        JSON.stringify({
          ok: true,
          vmId,
          httpsUrl: vmHttpsUrl,
          wssUrl: vmWssUrl,
          governance: GOVERNANCE,
          spec: "1280x720 @ 30FPS (HTML embutido + Durable Object, sem KV/R2)"
        }),
        { headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // 2. Rota /vm/<UUIDv7> (WebSocket ou interface HTML do cliente)
    const vmMatch = path.match(/^\/vm\/([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
    if (vmMatch) {
      const vmId = vmMatch[1].toLowerCase();

      if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
        const id = env.ONEOS_VM.idFromName(vmId);
        const stub = env.ONEOS_VM.get(id);
        return stub.fetch(request);
      }

      return new Response(renderClientViewerHTML(vmId), {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    // 3. Driver ausente propositalmente (OneOS Camera Driver - OCD)
    if (path.endsWith("/driver/oneosCamera.js")) {
      return new Response("// 404: Driver não achado (driver/oneosCamera.js)", {
        status: 404,
        headers: { "Content-Type": "application/javascript; charset=utf-8" }
      });
    }

    // 4. Página inicial do OneOS Cloud
    if (path === "/") {
      return new Response(renderPortalHTML(), {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    return new Response("Rota não encontrada no OneOS Cloud.", { status: 404 });
  }
};

/**
 * Durable Object da VM OneOS:
 * Executa o estado em memória, recebe cliques do touchpad, usa o HTML embutido
 * e transmite frames 1280x720 @ 30 FPS via WebSocket.
 */
export class OneOSVirtualMachine {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Set();
    this.loopRunning = false;
    this.frameCount = 0;
    this.vmHtml = ONEOS_SYSTEM_HTML;
    this.vmState = this.createInitialState("uninitialized");
  }

  createInitialState(vmId) {
    return {
      vmId,
      createdAt: Date.now(),
      cursor: { x: 640, y: 360 },
      startMenuOpen: false,
      browser: {
        open: false,
        url: "https://example.com",
        status: "Pronto",
        renderedText: "Abra o Navegador e envie uma URL para capturar o HTML via iframe oculto."
      },
      camera: {
        open: false,
        driverFound: false,
        errorMessage: ""
      }
    };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const vmId = (parts[1] || "vm").toLowerCase();

    if (this.vmState.vmId === "uninitialized") {
      this.vmState = this.createInitialState(vmId);
    }

    if (url.pathname.endsWith("/init") && request.method === "POST") {
      this.vmState = this.createInitialState(vmId);
      return new Response(JSON.stringify({ ok: true, vmId }), {
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      server.accept();
      this.sessions.add(server);

      server.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleClientMessage(msg, server);
        } catch (err) {
          server.send(JSON.stringify({ type: "LOG", text: `Erro: ${err.message}` }));
        }
      });

      server.addEventListener("close", () => {
        this.sessions.delete(server);
      });

      this.startRenderLoop();
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response(this.vmHtml, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  }

  // Loop de transmissão em 1280x720 (720p) @ 30 FPS (~33ms por frame)
  startRenderLoop() {
    if (this.loopRunning) return;
    this.loopRunning = true;

    const tick = () => {
      if (this.sessions.size === 0) {
        this.loopRunning = false;
        return;
      }

      this.frameCount++;
      const payload = JSON.stringify({
        type: "VIDEO_FRAME",
        fps: 30,
        resolution: "1280x720",
        frame: this.frameCount,
        image: this.render720pFrame()
      });

      for (const ws of this.sessions) {
        try {
          ws.send(payload);
        } catch {
          this.sessions.delete(ws);
        }
      }

      setTimeout(tick, 33);
    };

    tick();
  }

  handleClientMessage(msg, senderWs) {
    if (msg.type === "MOVE") {
      this.vmState.cursor.x = Math.max(0, Math.min(1280, Math.round(msg.x)));
      this.vmState.cursor.y = Math.max(0, Math.min(720, Math.round(msg.y)));
      return;
    }

    if (msg.type === "CLICK") {
      const x = Math.max(0, Math.min(1280, Math.round(msg.x)));
      const y = Math.max(0, Math.min(720, Math.round(msg.y)));
      this.vmState.cursor = { x, y };

      // 1. Ícone Navegador Web (x: 28..128, y: 28..118)
      if (x >= 28 && x <= 128 && y >= 28 && y <= 118) {
        this.vmState.browser.open = true;
        this.vmState.browser.status = "Solicitando site ao iframe oculto do cliente...";
        senderWs.send(JSON.stringify({ type: "FETCH_IFRAME", url: this.vmState.browser.url }));
      }

      // 2. Ícone App Câmera (x: 28..128, y: 138..228) -> Verifica driver/oneosCamera.js
      if (x >= 28 && x <= 128 && y >= 138 && y <= 228) {
        this.vmState.camera.open = true;
        this.vmState.camera.driverFound = false;
        this.vmState.camera.errorMessage = "Erro: Driver não achado (driver/oneosCamera.js)";
      }

      // 3. Fechar janela Navegador (X em x: 766..792, y: 73..95)
      if (this.vmState.browser.open && x >= 766 && x <= 792 && y >= 73 && y <= 95) {
        this.vmState.browser.open = false;
      }

      // 4. Botão "Ir" dentro do Navegador (x: 690..755, y: 112..142)
      if (this.vmState.browser.open && x >= 690 && x <= 755 && y >= 112 && y <= 142) {
        this.vmState.browser.status = "Carregando no iframe oculto...";
        senderWs.send(JSON.stringify({ type: "FETCH_IFRAME", url: this.vmState.browser.url }));
      }

      // 5. Fechar janela Câmera (X em x: 1186..1212, y: 153..175)
      if (this.vmState.camera.open && x >= 1186 && x <= 1212 && y >= 153 && y <= 175) {
        this.vmState.camera.open = false;
      }

      // 6. Botão Iniciar (x: 16..110, y: 680..712)
      if (x >= 16 && x <= 110 && y >= 680 && y <= 712) {
        this.vmState.startMenuOpen = !this.vmState.startMenuOpen;
      }
    }

    if (msg.type === "NAVIGATE_URL" && typeof msg.url === "string") {
      this.vmState.browser.open = true;
      this.vmState.browser.url = msg.url.trim() || "https://example.com";
      this.vmState.browser.status = "Aguardando HTML do iframe oculto...";
      senderWs.send(JSON.stringify({ type: "FETCH_IFRAME", url: this.vmState.browser.url }));
    }

    if (msg.type === "IFRAME_HTML_RESULT") {
      this.vmState.browser.open = true;
      this.vmState.browser.status = "Renderizado via HTML";
      const rawHtml = String(msg.html || "").slice(0, 12000);
      const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : this.vmState.browser.url;
      const cleanText = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      this.vmState.browser.renderedText = `[${title}] ${cleanText || "(HTML recebido via ponte iframe)"}`;
    }
  }

  render720pFrame() {
    const s = this.vmState;
    const nowStr = new Date().toISOString().slice(11, 19) + " UTC";

    const lines = [];
    const txt = s.browser.renderedText || "";
    for (let i = 0; i < txt.length && lines.length < 14; i += 68) {
      lines.push(txt.slice(i, i + 68));
    }

    const browserSvg = s.browser.open
      ? `
      <g>
        <rect x="180" y="65" width="620" height="480" rx="12" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <rect x="180" y="65" width="620" height="38" rx="12" fill="#1e293b"/>
        <text x="196" y="89" fill="#f8fafc" font-size="14" font-family="sans-serif" font-weight="bold">OneOS Navegador Web (HTML)</text>
        <rect x="766" y="73" width="24" height="22" rx="5" fill="#ef4444"/>
        <text x="774" y="89" fill="#ffffff" font-size="13" font-family="sans-serif" font-weight="bold">X</text>

        <rect x="194" y="112" width="486" height="30" rx="6" fill="#020617" stroke="#475569"/>
        <text x="204" y="132" fill="#38bdf8" font-size="13" font-family="monospace">${escapeXml(s.browser.url.slice(0, 56))}</text>
        <rect x="690" y="112" width="65" height="30" rx="6" fill="#2563eb"/>
        <text x="713" y="132" fill="#ffffff" font-size="13" font-family="sans-serif" font-weight="bold">Ir</text>

        <text x="196" y="160" fill="#94a3b8" font-size="12" font-family="monospace">Status: ${escapeXml(s.browser.status)}</text>
        <rect x="194" y="170" width="592" height="360" rx="8" fill="#ffffff"/>
        ${lines
          .map(
            (line, idx) =>
              `<text x="208" y="${200 + idx * 21}" fill="#0f172a" font-size="13" font-family="monospace">${escapeXml(line)}</text>`
          )
          .join("")}
      </g>`
      : "";

    const cameraSvg = s.camera.open
      ? `
      <g>
        <rect x="820" y="145" width="400" height="280" rx="12" fill="#0f172a" stroke="#ef4444" stroke-width="2"/>
        <rect x="820" y="145" width="400" height="38" rx="12" fill="#1e293b"/>
        <text x="836" y="169" fill="#f8fafc" font-size="14" font-family="sans-serif" font-weight="bold">OneOS Câmera (OCD)</text>
        <rect x="1186" y="153" width="24" height="22" rx="5" fill="#ef4444"/>
        <text x="1194" y="169" fill="#ffffff" font-size="13" font-family="sans-serif" font-weight="bold">X</text>

        <rect x="836" y="198" width="368" height="210" rx="8" fill="#020617" stroke="#7f1d1d"/>
        <circle cx="1020" cy="265" r="24" fill="#7f1d1d"/>
        <text x="1014" y="273" fill="#fca5a5" font-size="24" font-family="sans-serif" font-weight="bold">!</text>
        <text x="1020" y="318" text-anchor="middle" fill="#f87171" font-size="16" font-family="sans-serif" font-weight="bold">Erro: Driver não achado</text>
        <text x="1020" y="344" text-anchor="middle" fill="#94a3b8" font-size="13" font-family="monospace">driver/oneosCamera.js</text>
      </g>`
      : "";

    const menuSvg = s.startMenuOpen
      ? `
      <g>
        <rect x="16" y="485" width="260" height="180" rx="12" fill="#0f172a" stroke="#3b82f6" stroke-width="1.5"/>
        <text x="32" y="515" fill="#f8fafc" font-size="15" font-family="sans-serif" font-weight="bold">OneOS • PythonSL</text>
        <text x="32" y="542" fill="#94a3b8" font-size="12" font-family="monospace">Cloud: PSL-CF</text>
        <text x="32" y="568" fill="#38bdf8" font-size="12" font-family="monospace">VM: ${escapeXml(s.vmId.slice(0, 18))}...</text>
        <text x="32" y="596" fill="#64748b" font-size="12" font-family="monospace">720p @ 30FPS • Sem KV/R2</text>
      </g>`
      : "";

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#060b19"/>
          <stop offset="50%" stop-color="#0f2544"/>
          <stop offset="100%" stop-color="#091122"/>
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <text x="1256" y="34" text-anchor="end" fill="#64748b" font-size="13" font-family="monospace">OneOS Cloud (PSL-CF) | 720p 30FPS | Frame #${this.frameCount}</text>
      <text x="1256" y="54" text-anchor="end" fill="#475569" font-size="12" font-family="monospace">UUIDv7: ${escapeXml(s.vmId)}</text>

      <g>
        <rect x="44" y="28" width="68" height="62" rx="14" fill="#2563eb"/>
        <text x="78" y="65" text-anchor="middle" fill="#ffffff" font-size="16" font-family="sans-serif" font-weight="bold">WEB</text>
        <text x="78" y="108" text-anchor="middle" fill="#f8fafc" font-size="13" font-family="sans-serif" font-weight="bold">Navegador</text>
      </g>

      <g>
        <rect x="44" y="138" width="68" height="62" rx="14" fill="#dc2626"/>
        <text x="78" y="175" text-anchor="middle" fill="#ffffff" font-size="16" font-family="sans-serif" font-weight="bold">CAM</text>
        <text x="78" y="218" text-anchor="middle" fill="#f8fafc" font-size="13" font-family="sans-serif" font-weight="bold">Câmera</text>
      </g>

      ${browserSvg}
      ${cameraSvg}
      ${menuSvg}

      <rect x="0" y="672" width="1280" height="48" fill="#0f172a" fill-opacity="0.92"/>
      <line x1="0" y1="672" x2="1280" y2="672" stroke="#334155" stroke-width="1"/>
      <rect x="16" y="680" width="94" height="32" rx="8" fill="#2563eb"/>
      <text x="63" y="701" text-anchor="middle" fill="#ffffff" font-size="14" font-family="sans-serif" font-weight="bold">OneOS</text>
      <text x="130" y="701" fill="#94a3b8" font-size="13" font-family="monospace">Cursor: (${s.cursor.x}, ${s.cursor.y})</text>
      <text x="1260" y="701" text-anchor="end" fill="#e2e8f0" font-size="13" font-family="monospace">${nowStr}</text>

      <polygon points="${s.cursor.x},${s.cursor.y} ${s.cursor.x},${s.cursor.y + 22} ${s.cursor.x + 6},${s.cursor.y + 17} ${s.cursor.x + 11},${s.cursor.y + 26} ${s.cursor.x + 14},${s.cursor.y + 24} ${s.cursor.x + 9},${s.cursor.y + 15} ${s.cursor.x + 16},${s.cursor.y + 15}" fill="#ffffff" stroke="#000000" stroke-width="1.5"/>
    </svg>`;

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
}

function renderPortalHTML() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>OneOS Cloud — PythonSL</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: #050811; color: #f8fafc; min-height: 100vh; display: grid; place-items: center; padding: 20px; }
  .card { width: 100%; max-width: 640px; background: #0f172a; border: 1px solid #1e293b; border-radius: 16px; padding: 32px; }
  h1 { font-size: 26px; color: #38bdf8; margin-bottom: 8px; }
  p { color: #94a3b8; margin-bottom: 22px; line-height: 1.5; }
  .btn-primary { width: 100%; padding: 14px; font-size: 16px; font-weight: 700; color: #fff; background: #2563eb; border: none; border-radius: 10px; cursor: pointer; }
  .result { display: none; margin-top: 22px; padding: 16px; background: #020617; border: 1px solid #334155; border-radius: 12px; }
  .label { font-size: 12px; color: #94a3b8; margin-bottom: 6px; font-family: monospace; }
  .row { display: flex; gap: 8px; margin-bottom: 12px; }
  input { flex: 1; padding: 10px; background: #0f172a; border: 1px solid #334155; color: #38bdf8; border-radius: 8px; font-family: monospace; font-size: 12px; }
  .btn-sec { padding: 10px 14px; background: #1e293b; color: #fff; border: 1px solid #475569; border-radius: 8px; cursor: pointer; font-weight: 600; }
  .btn-open { display: block; text-align: center; padding: 12px; background: #10b981; color: #022c22; font-weight: 700; border-radius: 8px; text-decoration: none; }
</style>
</head>
<body>
  <div class="card">
    <h1>OneOS Cloud (PSL-CF)</h1>
    <p>HTML embutido no <strong>src/index.js</strong> • Sem KV e sem R2 • Stream <strong>720p @ 30 FPS</strong> via WebSocket (UUID v7).</p>
    <button id="createBtn" class="btn-primary">Criar VM</button>
    <div id="resultBox" class="result">
      <div class="label">Link HTTPS da VM:</div>
      <div class="row">
        <input id="vmLinkInput" type="text" readonly>
        <button id="copyBtn" class="btn-sec">Copiar</button>
      </div>
      <div class="label">WebSocket WSS:</div>
      <div class="row">
        <input id="wssLinkInput" type="text" readonly>
      </div>
      <a id="openVmLink" class="btn-open" href="#">Abrir VM (720p 30FPS + Touchpad)</a>
    </div>
  </div>
  <script type="module">
