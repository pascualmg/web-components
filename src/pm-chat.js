// <pm-chat url="wss://ws.pascualmg.dev/" heading="Chat" placeholder="Escribe un mensaje..." floating>
// </pm-chat>
//
// Chat en tiempo real sobre un WebSocket. Es la versión compartible del chat del blog Cohete.
//
// IDEA: el socket es un flujo. Los mensajes llegan como eventos en el tiempo; el componente
// se suscribe al flujo (core/socket-flow.js, sin RxJS ni dependencias) y se da de baja al
// desconectarse del DOM. La reconexión con backoff exponencial y la limpieza (socket y
// timers) viven en el flujo, no en el componente.
//
// Contrato del servidor:
//   cliente -> servidor   JSON { name, msg }  (texto plano también vale: cuenta como "Anónimo")
//   servidor -> cliente   JSON { msg, uuid, at (ISO8601), name?, history?, system?, url? }
//   system:true = aviso del propio servidor (p. ej. un evento de dominio: "se ha publicado un post").
//   Se pinta centrado y, si trae url http(s), como enlace.
//                         (sin name, mensajes viejos: se muestra "Anónimo")
//   Al conectar llegan los últimos mensajes con history:true. Al que envía NO se le
//   devuelve su propio mensaje: se pinta en local como propio.
//
// Atributos:
//   url          WebSocket (por defecto wss://ws.pascualmg.dev/)
//   heading      título de la barra (Chat)
//   placeholder  texto del campo
//   name         nombre con el que escribes (máx. 30). Si está, manda sobre el guardado.
//   floating     flotante abajo a la derecha, minimizable a burbuja y arrastrable.
//                Sin él, se pinta en línea, ocupando su sitio.
//
// Eventos (bubbles + composed):
//   pm-chat-message  detail: { name, msg, uuid, at, history, own }
//   pm-chat-status   detail: { connected }
//
// Nombre: botón en la barra ("👤 Anónimo"); al pulsarlo se edita en línea (Enter guarda,
// Esc cancela). Se recuerda en localStorage['pm-chat-name'].
// Partes: ::part(bar) ::part(name) ::part(author) ::part(messages) ::part(message) ::part(input) ::part(bubble)
// En línea (sin floating) mide como mucho --pm-chat-height (440px) y la historia se recorre dentro.
// Además cada mensaje lleva part="own", "history" o "system" según el caso (p. ej. ::part(message system)).
// Tokens: --pm-bg --pm-surface --pm-text --pm-strong --pm-muted --pm-border --pm-accent
//         --pm-on-accent --pm-radius --pm-font
// Seguridad: todo lo que viene del servidor se pinta con textContent, nunca innerHTML.
import { PmElement, define, sheet, template, stamp } from './core/dom.js';
import { socketFlow } from './core/socket-flow.js';

const DEFAULT_URL = 'wss://ws.pascualmg.dev/';
const MAX_LEN = 1000;
const MAX_NAME = 30;
const ANON = 'Anónimo';
const KEY = 'pm-chat-name';
// Solo enlaces http(s): nada de javascript: ni data: aunque los mande el servidor.
const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const clean = (v) => String(v ?? '').trim().slice(0, MAX_NAME) || ANON;
const MAX_MESSAGES = 300;   // el DOM no crece sin fin

const tpl = template(`
    <section class="chat" part="chat" aria-label="Chat">
        <header class="bar" part="bar">
            <span class="dot" role="img" aria-label="Desconectado"></span>
            <h3 class="title"></h3>
            <button class="who" part="name" type="button" title="Cambiar nombre"></button>
            <input class="whoin" part="name-input" type="text" maxlength="${MAX_NAME}" aria-label="Tu nombre" hidden>
            <button class="min" type="button" aria-label="Minimizar el chat" title="Minimizar">&minus;</button>
        </header>
        <div class="messages" part="messages" role="log" aria-live="polite" aria-label="Mensajes" tabindex="0"></div>
        <form class="send">
            <label class="sr" for="in">Mensaje</label>
            <input id="in" class="input" part="input" type="text" maxlength="${MAX_LEN}" autocomplete="off" disabled>
        </form>
    </section>
    <button class="bubble" part="bubble" type="button" aria-label="Abrir el chat" title="Abrir chat">&#128172;</button>
`);

export class PmChat extends PmElement {
    static observedAttributes = ['url', 'heading', 'placeholder', 'floating'];

    static styles = sheet(`
        :host { display: block; }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        /* en línea, con tope: la historia se recorre dentro, no estira la página */
        :host(:not([floating])) .chat { max-height: var(--pm-chat-height, 440px); }
        .chat {
            position: relative; display: flex; flex-direction: column; height: 100%; min-height: 280px;
            background: var(--pm-bg); color: var(--pm-text);
            border: 1px solid var(--pm-border); border-radius: var(--pm-radius); overflow: hidden;
        }
        .bar { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: var(--pm-surface); border-bottom: 1px solid var(--pm-border); }
        .title { flex: 1; font-size: 14px; color: var(--pm-accent); user-select: none; }
        .dot { width: 10px; height: 10px; border-radius: 50%; background: #e74c3c; flex: none; transition: background .3s; }
        .dot.on { background: var(--pm-accent-2); }
        .who { max-width: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--pm-border); background: transparent; color: var(--pm-text); font: 12px var(--pm-font); cursor: pointer; }
        .who:hover { color: var(--pm-strong); border-color: var(--pm-accent); }
        .whoin { width: 40%; padding: 4px 8px; border-radius: 8px; border: 1px solid var(--pm-accent); background: var(--pm-bg); color: var(--pm-strong); font: 12px var(--pm-font); }
        .whoin[hidden], .who[hidden] { display: none; }
        .author { display: block; font-size: 11px; font-weight: 600; color: var(--pm-accent-2); margin-bottom: 1px; }
        .min { display: none; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--pm-border); background: transparent; color: var(--pm-muted); font-size: 16px; cursor: pointer; }
        .min:hover { color: var(--pm-strong); border-color: var(--pm-accent); }
        .messages { flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
        .msg { max-width: 85%; padding: 7px 11px; border-radius: 10px; background: var(--pm-surface); font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; white-space: pre-wrap; }
        .msg.history { opacity: .6; }
        .msg.system { align-self: center; max-width: 92%; text-align: center; font-size: 13px; background: transparent; border: 1px dashed var(--pm-border); color: var(--pm-text); }
        .msg.system a { color: var(--pm-accent); font-weight: 600; }
        .msg.own { align-self: flex-end; background: color-mix(in srgb, var(--pm-accent) 22%, var(--pm-surface)); color: var(--pm-strong); }
        .time { display: block; font-size: 10px; color: var(--pm-muted); margin-top: 2px; text-align: right; }
        .send { padding: 10px; border-top: 1px solid var(--pm-border); background: var(--pm-surface); }
        .input { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--pm-border); background: var(--pm-bg); color: var(--pm-strong); font: 14px var(--pm-font); }
        .input:disabled { opacity: .5; cursor: not-allowed; }
        .input::placeholder { color: var(--pm-muted); }
        :focus-visible { outline: 2px solid var(--pm-accent); outline-offset: 2px; }
        .bubble { display: none; }

        /* flotante */
        :host([floating]) { position: fixed; right: 16px; bottom: 16px; z-index: 9999; width: min(380px, calc(100vw - 32px)); height: 480px; }
        :host([floating]) .chat { box-shadow: 0 8px 32px rgba(0,0,0,.4); }
        :host([floating]) .bar { cursor: grab; touch-action: none; }
        :host([floating]) .min { display: block; }
        :host([floating][minimized]) { width: 56px; height: 56px; }
        :host([floating][minimized]) .chat { display: none; }
        :host([floating][minimized]) .bubble {
            display: flex; align-items: center; justify-content: center; width: 56px; height: 56px;
            border-radius: 50%; border: none; background: var(--pm-accent); color: var(--pm-on-accent);
            font-size: 24px; cursor: pointer; box-shadow: 0 4px 16px rgba(0,0,0,.35); touch-action: none;
            transition: transform .2s;
        }
        :host([floating][minimized]) .bubble:hover { transform: scale(1.08); }
        @media (prefers-reduced-motion: reduce) {
            .dot, :host([floating][minimized]) .bubble { transition: none; }
            :host([floating][minimized]) .bubble:hover { transform: none; }
        }
    `);

    #stop = null;
    #flow = null;
    #connected = false;
    #drag = null;

    connectedCallback() {
        if (!this.ready) {
            this.shadowRoot.append(stamp(tpl));
            this.ready = true;
            const $ = (s) => this.shadowRoot.querySelector(s);
            this.els = { dot: $('.dot'), title: $('.title'), list: $('.messages'), input: $('.input'), min: $('.min'), who: $('.who'), whoin: $('.whoin'), bubble: $('.bubble'), bar: $('.bar') };
            $('.send').addEventListener('submit', (e) => { e.preventDefault(); this.#submit(); });
            this.#name = this.#loadName();
            this.els.who.addEventListener('click', () => this.#editName(true));
            this.els.whoin.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); this.#saveName(this.els.whoin.value); }
                else if (e.key === 'Escape') { e.preventDefault(); this.#editName(false); }
            });
            this.els.whoin.addEventListener('blur', () => { if (!this.els.whoin.hidden) this.#editName(false); });
            this.els.min.addEventListener('click', () => this.#setMinimized(true));
            this.els.bubble.addEventListener('click', () => { if (!this.#moved) this.#setMinimized(false); });
            for (const handle of [this.els.bar, this.els.bubble]) handle.addEventListener('pointerdown', (e) => this.#dragStart(e));
        }
        this.#paint();
        if (this.hasAttribute('floating') && !this.hasAttribute('minimized') && !this.#touched) this.setAttribute('minimized', '');
        this.#connect();
    }

    disconnectedCallback() { this.#disconnect(); }

    attributeChangedCallback(name) {
        if (!this.ready) return;
        if (name === 'url') { this.#disconnect(); this.#connect(); }
        else this.#paint();
    }

    #name = ANON;
    #touched = false;

    #loadName() {
        if (this.getAttribute('name')?.trim()) return clean(this.getAttribute('name'));
        try { return clean(localStorage.getItem(KEY)); } catch { return ANON; }
    }

    #editName(on) {
        const { who, whoin } = this.els;
        whoin.hidden = !on;
        who.hidden = on;
        if (on) { whoin.value = this.#name === ANON ? '' : this.#name; whoin.focus(); whoin.select(); }
        else who.focus();
    }

    #saveName(v) {
        this.#name = clean(v);
        try { localStorage.setItem(KEY, this.#name); } catch { /* sin storage */ }
        this.#paint();
        this.#editName(false);
    }
    #moved = false;

    #paint() {
        this.els.title.textContent = this.getAttribute('heading') || 'Chat';
        this.els.input.placeholder = this.getAttribute('placeholder') || 'Escribe un mensaje...';
        if (this.getAttribute('name')?.trim()) this.#name = clean(this.getAttribute('name'));
        this.els.who.textContent = '👤 ' + this.#name;
        this.#showStatus(this.#connected);
    }

    #connect() {
        if (this.#stop) return;
        this.#flow = socketFlow(this.getAttribute('url') || DEFAULT_URL);
        this.#stop = this.#flow.subscribe({
            status: (ok) => this.#setConnected(ok),
            message: (raw) => this.#receive(raw),
            giveUp: () => this.#note('Sin conexión. Recarga para reintentar.'),
        });
    }

    #disconnect() {
        this.#stop?.();
        this.#stop = this.#flow = null;
        this.#setConnected(false);
    }

    #setConnected(ok) {
        const changed = ok !== this.#connected;
        this.#connected = ok;
        this.#showStatus(ok);
        if (changed) this.dispatchEvent(new CustomEvent('pm-chat-status', { detail: { connected: ok }, bubbles: true, composed: true }));
    }

    #showStatus(ok) {
        this.els.dot.classList.toggle('on', ok);
        this.els.dot.setAttribute('aria-label', ok ? 'Conectado' : 'Desconectado');
        this.els.input.disabled = !ok;
    }

    #receive(raw) {
        let data;
        try { data = JSON.parse(raw); } catch { return; }
        if (!data || typeof data.msg !== 'string') return;
        this.#add({ name: clean(data.name), msg: data.msg, uuid: data.uuid ?? '', at: data.at ?? '', history: data.history === true, own: false, system: data.system === true, url: safeUrl(data.url) });
    }

    #submit() {
        const text = this.els.input.value.trim().slice(0, MAX_LEN);
        if (!text || !this.#flow?.send(JSON.stringify({ name: this.#name, msg: text }))) return;
        this.els.input.value = '';
        this.#add({ name: this.#name, msg: text, uuid: '', at: new Date().toISOString(), history: false, own: true });
    }

    #add(m) {
        const list = this.els.list;
        const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 60 || m.own;
        const div = document.createElement('div');
        const kind = (m.own ? ' own' : '') + (m.history ? ' history' : '') + (m.system ? ' system' : '');
        div.className = 'msg' + kind;
        div.setAttribute('part', 'message' + kind);
        if (!m.own && !m.system) {
            const who = document.createElement('span');
            who.className = 'author';
            who.setAttribute('part', 'author');
            who.textContent = m.name;
            div.append(who);
        }
        if (m.system && m.url) {
            const a = document.createElement('a');
            a.href = m.url;            // ya filtrada por safeUrl: solo http(s)
            a.textContent = m.msg;
            div.append(a);
        } else {
            div.append(document.createTextNode(m.msg));
        }
        const t = this.#time(m.at);
        if (t) {
            const time = document.createElement('time');
            time.className = 'time';
            time.dateTime = m.at;
            time.textContent = t;
            div.append(time);
        }
        list.append(div);
        while (list.childElementCount > MAX_MESSAGES) list.firstElementChild.remove();
        if (stick) list.scrollTop = list.scrollHeight;
        this.dispatchEvent(new CustomEvent('pm-chat-message', { detail: m, bubbles: true, composed: true }));
    }

    #note(text) {
        const div = document.createElement('div');
        div.className = 'msg';
        div.setAttribute('part', 'message');
        div.textContent = text;
        this.els.list.append(div);
    }

    #time(iso) {
        const d = new Date(iso);
        return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    // --- flotante ---
    #setMinimized(min) {
        this.#touched = true;
        this.toggleAttribute('minimized', min);
        if (!min) { this.els.input.focus(); this.els.list.scrollTop = this.els.list.scrollHeight; }
        else this.els.bubble.focus();
    }

    #dragStart(e) {
        if (!this.hasAttribute('floating') || e.target.closest('button, input')) return;
        const r = this.getBoundingClientRect();
        this.#drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
        this.#moved = false;
        const move = (ev) => {
            if (!this.#moved && Math.hypot(ev.clientX - this.#drag.x, ev.clientY - this.#drag.y) < 4) return;
            this.#moved = true;
            const w = this.offsetWidth, h = this.offsetHeight;
            this.style.right = 'auto'; this.style.bottom = 'auto';
            this.style.left = Math.max(0, Math.min(ev.clientX - this.#drag.dx, innerWidth - w)) + 'px';
            this.style.top = Math.max(0, Math.min(ev.clientY - this.#drag.dy, innerHeight - h)) + 'px';
        };
        const up = () => {
            removeEventListener('pointermove', move);
            removeEventListener('pointerup', up);
            removeEventListener('pointercancel', up);
            setTimeout(() => { this.#moved = false; }, 0);   // para que el click de la burbuja sepa si fue arrastre
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
    }
}

define('pm-chat', PmChat);
export default PmChat;
