// El lab: un storybook de bolsillo. Sin build, sin dependencias: lee stories.js, monta el
// componente en el escenario y deja tocar atributos, datos y CSS en vivo.
import '../src/index.js';
import { themeNames, applyTheme } from '../src/core/themes.js';
import { ensureTokens } from '../src/core/dom.js';
import { stories } from './stories.js';

ensureTokens();
const $ = (id) => document.getElementById(id);
const CDN = 'https://cdn.jsdelivr.net/gh/pascualmg/cohete-elements@main/src';
const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin storage */ } },
};

// Tema del lab
const sel = $('theme');
sel.innerHTML = themeNames.map(t => `<option>${t}</option>`).join('');
sel.value = themeNames.includes(store.get('ce-lab-theme')) ? store.get('ce-lab-theme') : 'spacemacs-dark';
applyTheme(sel.value);
sel.addEventListener('change', () => { applyTheme(sel.value); store.set('ce-lab-theme', sel.value); });
addEventListener('ce-theme-change', (e) => { sel.value = e.detail.theme; });

// Navegación por hash: #ce-card
$('nav').innerHTML = `<a href="#catalogo">🖼️ Catálogo</a>` + stories.map(s => `<a href="#${s.tag}">&lt;${s.tag}&gt;</a>`).join('');

// Ancho de pantalla simulado (para ver cada pieza en móvil, tablet o pantalla ancha)
const vw = $('viewport');
vw.value = store.get('ce-lab-vw') || '';
const setVw = () => { document.documentElement.style.setProperty('--lab-vw', vw.value || 'none'); store.set('ce-lab-vw', vw.value); };
vw.addEventListener('change', setVw);
setVw();

// Catálogo: todas las piezas a la vez, tal cual, sin paneles de desarrollo.
// Es la vista para quien diseña: ver qué hay y cómo se ve hoy.
function catalog() {
    document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#catalogo'));
    $('title').textContent = 'Catálogo';
    $('about').textContent = 'Todas las piezas, tal y como se ven hoy. Cambia el tema y el ancho de pantalla arriba.';
    $('stage').hidden = true;
    document.querySelector('.panes').hidden = true;
    const cat = $('catalog');
    cat.hidden = false;
    cat.replaceChildren(...stories.map(st => {
        const box = document.createElement('section');
        box.className = 'cat-item';
        box.innerHTML = `<h3>&lt;${st.tag}&gt; <a href="#${st.tag}" style="font-size:13px">probar →</a></h3><p class="about">${st.about.replace(/</g, '&lt;')}</p><div class="cat-stage"></div>`;
        const e = document.createElement(st.tag);
        for (const [k, v] of Object.entries(st.attrs)) {
            if (v === true) e.setAttribute(k, '');
            else if (v !== false && v !== '') e.setAttribute(k, v);
        }
        if (st.slot !== undefined) e.innerHTML = st.slot;
        if (st.data) e.data = structuredClone(st.data);
        box.querySelector('.cat-stage').append(e);
        return box;
    }));
}
let story, el;

function attrHtml(attrs) {
    return Object.entries(attrs).filter(([, v]) => v !== null)
        .map(([k, v]) => v === '' ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, '&quot;')}"`).join('');
}

function snippet() {
    const attrs = attrHtml(story.state);
    const inner = story.slot !== undefined ? `\n    ${$('slot').value}\n` : '';
    let js = `<script type="module" src="${CDN}/${story.file}"><\/script>\n<${story.tag}${attrs}>${inner}</${story.tag}>`;
    if (story.data) js += `\n<script>\n  document.querySelector('${story.tag}').data = ${$('data').value.trim()};\n<\/script>`;
    $('code').textContent = js;
}

function mount() {
    const stage = $('stage');
    stage.replaceChildren();
    el = document.createElement(story.tag);
    for (const [k, v] of Object.entries(story.state)) if (v !== null) el.setAttribute(k, v);
    if (story.slot !== undefined) el.innerHTML = $('slot').value;
    if (story.data) {
        try { el.data = JSON.parse($('data').value); $('data-err').textContent = ''; }
        catch (e) { $('data-err').textContent = 'JSON no válido: ' + e.message; }
    }
    stage.append(el);
    snippet();
}

function show(tag) {
    if (!tag || tag === 'catalogo') return catalog();
    $('catalog').hidden = true;
    $('stage').hidden = false;
    document.querySelector('.panes').hidden = false;
    story = stories.find(s => s.tag === tag) || stories[0];
    story.state = story.state || Object.fromEntries(Object.entries(story.attrs).map(([k, v]) =>
        [k, v === true ? '' : v === false || v === '' ? null : v]));
    document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + story.tag));
    $('title').textContent = `<${story.tag}>`;
    $('about').textContent = story.about;

    // Atributos: texto, o casilla para los booleanos (true/false en la historia)
    $('attrs').innerHTML = Object.entries(story.attrs).map(([k, v]) => typeof v === 'boolean'
        ? `<label class="row"><input type="checkbox" data-k="${k}" ${story.state[k] !== null ? 'checked' : ''}> ${k}</label>`
        : `<label>${k}<input type="text" data-k="${k}" value="${String(story.state[k] ?? '').replace(/"/g, '&quot;')}"></label>`).join('');
    $('attrs').querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        const k = inp.dataset.k;
        story.state[k] = inp.type === 'checkbox' ? (inp.checked ? '' : null) : (inp.value === '' ? null : inp.value);
        if (story.state[k] === null) el.removeAttribute(k); else el.setAttribute(k, story.state[k]);
        snippet();
    }));

    $('slot-wrap').hidden = story.slot === undefined;
    $('slot').value = story.slot ?? '';
    $('data-wrap').hidden = !story.data;
    $('data').value = story.data ? JSON.stringify(story.data, null, 2) : '';
    $('css').value = store.get('ce-lab-css:' + story.tag) || '';
    $('user-css').textContent = $('css').value;
    mount();
}

$('slot').addEventListener('input', () => { el.innerHTML = $('slot').value; snippet(); });
$('data').addEventListener('input', () => {
    try { el.data = JSON.parse($('data').value); $('data-err').textContent = ''; snippet(); }
    catch (e) { $('data-err').textContent = 'JSON no válido: ' + e.message; }
});
$('css').addEventListener('input', () => {
    $('user-css').textContent = $('css').value;
    store.set('ce-lab-css:' + story.tag, $('css').value);
});
$('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('code').textContent); $('copy').textContent = '¡Copiado!'; }
    catch { $('copy').textContent = 'Cópialo a mano'; }
    setTimeout(() => { $('copy').textContent = 'Copiar'; }, 1800);
});

addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
