// El escaparate y el banco de pruebas. Sin build, sin dependencias: lee stories.js, monta las piezas
// y en el banco deja tocar atributos, datos y CSS en vivo.
import '../src/index.js';
import { themes, themeNames, applyTheme } from '../src/core/themes.js';
import { ensureTokens } from '../src/core/dom.js';
import { stories, dia } from './stories.js';

ensureTokens();
const $ = (id) => document.getElementById(id);
const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin storage */ } },
};
const nodo = (tag, atributos = {}, ...hijos) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
    n.append(...hijos);
    return n;
};

// Los snippets apuntan a la versión publicada, no a lo último que haya en main.
let CDN = 'https://cdn.jsdelivr.net/gh/pascualmg/web-components@main/src';
const pega = () => `<script type="module"\n  src="${CDN}/pm-tree.js"></scr` + `ipt>\n\n<pm-tree compacto barra src="plan.org"></pm-tree>`;
$('pega').textContent = pega();
fetch('../package.json').then((r) => r.json()).then(({ version }) => {
    CDN = CDN.replace('@main', '@v' + version);
    $('pega').textContent = pega();
    if (story) snippet();
}).catch(() => {});

// Temas: un hexágono por cada uno
const temas = $('temas');
const marcaTema = (n) => temas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.title === n)));
const ponTema = (n) => { applyTheme(n); store.set('pm-lab-theme', n); marcaTema(n); };
temas.append(...themeNames.map((n) => {
    const b = nodo('button', { type: 'button', class: 'piel', title: n, 'aria-label': 'Tema ' + n });
    b.style.setProperty('--piel', `linear-gradient(135deg, ${themes[n].bg1} 50%, ${themes[n].head1} 50%)`);
    b.onclick = () => ponTema(n);
    return b;
}));
ponTema(themeNames.includes(store.get('pm-lab-theme')) ? store.get('pm-lab-theme') : 'spacemacs-dark');
addEventListener('pm-theme-change', (e) => marcaTema(e.detail.theme));

// --- montar una pieza con su historia ---
const inicial = (st) => Object.fromEntries(Object.entries(st.attrs).map(([k, v]) =>
    [k, v === true ? '' : v === false || v === '' ? null : v]));
function monta(st, atributos, dentro, datos) {
    const e = document.createElement(st.tag);
    for (const [k, v] of Object.entries(atributos)) if (v !== null) e.setAttribute(k, v);
    // el botón de tema comparte memoria con la página, para que no se pisen
    if (st.tag === 'pm-theme-toggle') e.setAttribute('storage', 'pm-lab-theme');
    if (dentro !== undefined) e.innerHTML = dentro;
    if (datos) e[st.prop || 'data'] = datos;
    return e;
}
function codigo(st, atributos, dentro, datos) {
    const a = Object.entries(atributos).filter(([, v]) => v !== null)
        .map(([k, v]) => v === '' ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, '&quot;')}"`).join('');
    const interior = dentro !== undefined ? `\n    ${dentro}\n` : '';
    let t = `<script type="module" src="${CDN}/${st.file}"></scr` + `ipt>\n<${st.tag}${a}>${interior}</${st.tag}>`;
    // esperar a que la pieza exista: puesto antes, el dato tapa a la propiedad y no se pinta
    if (datos) t += `\n<script type="module">\n  await customElements.whenDefined('${st.tag}');\n  document.querySelector('${st.tag}').${st.prop || 'data'} = ${datos};\n</scr` + `ipt>`;
    return t;
}

async function copia(boton, texto) {
    const antes = boton.textContent;
    try { await navigator.clipboard.writeText(texto); boton.textContent = '¡Copiado!'; }
    catch { boton.textContent = 'Cópialo a mano'; }
    setTimeout(() => { boton.textContent = antes; }, 1800);
}
document.querySelectorAll('[data-copia]').forEach((b) => b.addEventListener('click', () => copia(b, $(b.dataset.copia).textContent)));

// --- portada ---
const demo = $('demo');
demo.nodos = structuredClone(dia);
const hace = (min) => Date.now() - min * 60000;
[
    { cuando: hace(190), texto: 'El portfolio nuevo es la portada', id: 'web', a: 'hecho', tipo: 'nota' },
    { cuando: hace(35), tipo: 'estado', nombre: 'línea de tiempo', id: 'linea', a: 'hecho' },
].forEach((e) => demo.anota(e));

const HUERTA = `* la huerta
** DONE preparar la tierra
** NEXT semilleros :@ana:
** WAITING que pasen las heladas
** TOCA elegir los tomates
- [ ] cherry
- [ ] raf
* el riego
** TODO mirar el goteo`;
const org = $('org');
const deTexto = () => { $('escrito').nodos = customElements.get('pm-tree').desdeTexto(org.value); };
org.value = HUERTA;
org.addEventListener('input', deTexto);
deTexto();

// la galería: cada pieza funcionando, con su atajo al banco y su snippet
const recorte = new ResizeObserver((es) => es.forEach(({ target }) => {
    const m = target.parentElement;
    m.classList.toggle('largo', m.scrollHeight > m.clientHeight + 4);
}));
function tarjeta(st) {
    const pieza = monta(st, inicial(st), st.slot, st.data && structuredClone(st.data));
    const muestra = nodo('div', { class: 'muestra' }, pieza);
    recorte.observe(pieza);
    const boton = nodo('button', { type: 'button', class: 'btn' }, 'Copiar');
    boton.onclick = () => copia(boton, codigo(st, inicial(st), st.slot, st.data && JSON.stringify(st.data, null, 2)));
    return nodo('article', { class: 'pieza' },
        nodo('header', {}, nodo('h3', {}, st.nombre), nodo('code', {}, `<${st.tag}>`)),
        nodo('p', {}, st.about),
        muestra,
        nodo('footer', {}, nodo('a', { class: 'btn', href: '#' + (st.id || st.tag) }, 'Probar'), boton));
}
const lectura = nodo('article', { class: 'pieza' },
    nodo('header', {}, nodo('h3', {}, 'Modo lectura'), nodo('code', {}, '<pm-reader>')),
    nodo('p', {}, 'Para un artículo largo: tiempo de lectura, barra de progreso, índice, anclas y copiar código.'),
    nodo('div', { class: 'muestra' }, 'Necesita un artículo de verdad alrededor, así que tiene su propia página.'),
    nodo('footer', {}, nodo('a', { class: 'btn', href: 'reader.html' }, 'Ver la demo')));
$('rejilla').append(...stories.map(tarjeta), lectura);

// --- banco de pruebas: #pm-loquesea ---
let story = null, el = null;
$('nav').append(nodo('a', { href: '#piezas' }, '← todas'), ...stories.map((s) => nodo('a', { href: '#' + (s.id || s.tag) }, s.id ? s.nombre : `<${s.tag}>`)));

const vw = $('viewport');
vw.value = store.get('pm-lab-vw') || '';
const setVw = () => { document.documentElement.style.setProperty('--lab-vw', vw.value || 'none'); store.set('pm-lab-vw', vw.value); };
vw.addEventListener('change', setVw);
setVw();

function snippet() {
    $('code').textContent = codigo(story, story.state, story.slot !== undefined ? $('slot').value : undefined, story.data && $('data').value.trim());
}
function datos() {
    if (!story.data) return undefined;
    try { const d = JSON.parse($('data').value); $('data-err').textContent = ''; return d; }
    catch (e) { $('data-err').textContent = 'JSON no válido: ' + e.message; return undefined; }
}
function escena() {
    el = monta(story, story.state, story.slot !== undefined ? $('slot').value : undefined, datos());
    $('stage').replaceChildren(el);
    snippet();
}
function banco(tag) {
    story = stories.find((s) => (s.id || s.tag) === tag);
    story.state ||= inicial(story);
    $('nav').querySelectorAll('a').forEach((a) => a.toggleAttribute('aria-current', a.hash === '#' + tag));
    $('title').textContent = story.id ? story.nombre : `<${tag}>`;
    $('about').textContent = story.about;

    // Atributos: texto, o casilla para los booleanos (true/false en la historia)
    $('attrs').replaceChildren(...Object.entries(story.attrs).map(([k, v]) => {
        const casilla = typeof v === 'boolean';
        const inp = nodo('input', { type: casilla ? 'checkbox' : 'text' });
        if (casilla) inp.checked = story.state[k] !== null; else inp.value = story.state[k] ?? '';
        inp.addEventListener('input', () => {
            story.state[k] = casilla ? (inp.checked ? '' : null) : (inp.value === '' ? null : inp.value);
            if (story.state[k] === null) el.removeAttribute(k); else el.setAttribute(k, story.state[k]);
            snippet();
        });
        return casilla ? nodo('label', { class: 'fila' }, inp, k) : nodo('label', {}, k, inp);
    }));

    $('slot-wrap').hidden = story.slot === undefined;
    $('slot').value = story.slot ?? '';
    $('data-wrap').hidden = !story.data;
    $('data').value = story.data ? JSON.stringify(story.data, null, 2) : '';
    $('css').value = store.get('pm-lab-css:' + story.tag) || '';
    $('user-css').textContent = $('css').value;
    escena();
}
$('slot').addEventListener('input', () => { el.innerHTML = $('slot').value; snippet(); });
$('data').addEventListener('input', () => { const d = datos(); if (d) { el[story.prop || 'data'] = d; snippet(); } });
$('css').addEventListener('input', () => { $('user-css').textContent = $('css').value; store.set('pm-lab-css:' + story.tag, $('css').value); });

// --- por dónde vamos: #pm-loquesea es el banco; lo demás, la portada ---
function ruta() {
    const h = location.hash.slice(1);
    const pieza = stories.some((s) => (s.id || s.tag) === h);
    $('portada').hidden = pieza;
    $('banco').hidden = !pieza;
    if (pieza) { banco(h); scrollTo({ top: 0, behavior: 'instant' }); return; }
    $('user-css').textContent = '';
    const destino = $(h === 'catalogo' ? 'piezas' : h);
    if (destino) destino.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', ruta);
ruta();
