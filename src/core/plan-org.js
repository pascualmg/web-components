// El documento de un plan, sin DOM (vale en el navegador, en un servidor o en Node).
//
//   leeOrg(texto)            → { nodos, sucesos, org }
//   escribeOrg({ nodos, sucesos, org }) → texto
//
// Un documento sin tocar vuelve a salir idéntico, byte a byte. Lo que el árbol no entiende (prosa, tablas, bloques,
// cajones, etiquetas) se guarda en «org» y vuelve a su sitio; si su tarea se borra, acaba en un bloque «pm-sobras».
// Son tareas los titulares y las casillas («- [ ]»). Una lista sin casilla es prosa.
// Lo que org no tiene de serie va en el cajón de la tarea (:ID: y :PM_campo:), la nota en un bloque #+begin_nota y
// la historia al final, en un bloque de comentario «pm-historia», un suceso por línea.
// Sin :ID:, el id sale del nombre: si se renombra la tarea desde el editor, para el plan es otra.

export const ESTADOS = ['pendiente', 'en marcha', 'en espera', 'te toca', 'hecho'];
export const CORTO = { R: 'en marcha', S: 'en espera', T: 'te toca', ok: 'hecho' };
const PALABRA = { TODO: 'pendiente', NEXT: 'en marcha', DOING: 'en marcha', STARTED: 'en marcha', WAITING: 'en espera', WAIT: 'en espera', HOLD: 'en espera', TOCA: 'te toca', DONE: 'hecho' };
const DICE = { pendiente: 'TODO', 'en marcha': 'NEXT', 'en espera': 'WAITING', 'te toca': 'TOCA', hecho: 'DONE' };
const CASILLA = { ' ': 'pendiente', '-': 'en marcha', '?': 'te toca', x: 'hecho', X: 'hecho' };
const SIGNO = { 'en marcha': '-', 'te toca': '?', hecho: 'x' };
const PROPIOS = ['id', 'padre', 'orden', 'nombre', 'estado', 'quien', 'nota'];

export const ficha = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'tarea';
// recuerda por dónde iba cada nombre: miles de tareas iguales no cuestan miles al cuadrado
const vistos = new WeakMap();
export const libre = (base, usados) => {
    let m = vistos.get(usados);
    if (!m) vistos.set(usados, m = new Map());
    let k = m.get(base) || 1, id = k > 1 ? `${base}-${k}` : base;
    while (usados.has(id)) id = `${base}-${++k}`;
    m.set(base, k);
    return id;
};
export const estadoLimpio = (e) => { const x = CORTO[e] || e; return ESTADOS.includes(x) ? x : 'pendiente'; };

// Lista en el orden en que se ve (padres antes que hijas, hermanas por «orden»), sin «orden» ni campos vacíos.
export function canon(nodos) {
    const limpios = [], ids = new Set();
    for (const n of nodos || []) {
        if (!n || n.id == null || ids.has(String(n.id))) continue;
        ids.add(String(n.id));
        const c = {};
        for (const [k, v] of Object.entries(n)) if (v !== undefined && v !== null) c[k] = v;
        c.id = String(n.id);
        if (c.padre !== undefined) c.padre = String(c.padre);
        c.nombre = String(c.nombre ?? '');
        c.estado = estadoLimpio(c.estado);
        if (c.nota !== undefined) c.nota = String(c.nota);
        if (c.nota === '') delete c.nota;
        if (c.quien !== undefined) c.quien = String(c.quien);
        if (c.quien === '') delete c.quien;
        limpios.push(c);
    }
    const hijas = new Map();
    limpios.forEach((n, i) => {
        if (!ids.has(n.padre)) delete n.padre;
        const p = n.padre ?? '';
        if (!hijas.has(p)) hijas.set(p, []);
        hijas.get(p).push([n, n.orden ?? i]);
    });
    const sale = [], vistas = new Set();
    const baja = (p) => (hijas.get(p) || []).sort((a, b) => a[1] - b[1]).forEach(([n]) => {
        if (vistas.has(n.id)) return;
        vistas.add(n.id);
        delete n.orden;
        sale.push(n);
        baja(n.id);
    });
    baja('');
    // lo que forme un ciclo no cuelga de la raíz: se suelta, no se pierde
    limpios.forEach((n) => { if (!vistas.has(n.id)) { delete n.padre; delete n.orden; vistas.add(n.id); sale.push(n); baja(n.id); } });
    return sale;
}

// --- leer ---
const sangria = (l) => l.match(/^[ \t]*/)[0].length;
const TITULAR = /^(\*+)([ \t]+)([^\n]*)$/;
const ITEM = /^([ \t]*)([-+*]|\d+[.)])([ \t]+)\[([ xX?-])\](?:[ \t]+([^\n]*))?\r?$/;
const esItem = (l) => { const m = ITEM.exec(l); return m && !(m[2] === '*' && !m[1]) ? m : null; };
const escapa = (l) => (/^[ \t]*,*(\*|#\+)/.test(l) ? l.replace(/^([ \t]*)/, '$1,') : l);
const desescapa = (l) => l.replace(/^([ \t]*),(?=,*(\*|#\+))/, '$1');

function titulo(resto, item) {
    let t = resto.trim(), kw = null, prio = '', tags = [], quien, c;
    if ((c = /^([A-Z]+)(?:[ \t]+|$)/.exec(t)) && Object.hasOwn(PALABRA, c[1])) { kw = c[1]; t = t.slice(c[0].length); }
    if ((c = /^\[#[A-Z0-9]\][ \t]*/.exec(t))) { prio = c[0].trim(); t = t.slice(c[0].length); }
    if ((c = /[ \t]+:([\p{L}\d_@#%:-]+):[ \t]*$/u.exec(t)) && (!item || c[1].includes('@'))) {
        tags = c[1].split(':').filter(Boolean);
        quien = tags.find((x) => x.startsWith('@'))?.slice(1);
        tags = tags.filter((x) => x !== '@' + quien);
        t = t.slice(0, c.index);
    }
    const cuentas = t.match(/\[(\d*\/\d*|\d*%)\]/g) || [];
    t = t.replace(/[ \t]*\[(\d*\/\d*|\d*%)\]/g, '').trim();
    return { nombre: t, kw, prio, tags, quien, cuentas };
}

function cabecera(T) {
    if (T.t === 'h') {
        const m = TITULAR.exec(T.cab), x = titulo(m[3], false);
        return { ...x, estado: x.kw ? PALABRA[x.kw] : 'pendiente' };
    }
    const m = esItem(T.cab), x = titulo(m[5] || '', true);
    return { ...x, casilla: m[4], vin: m[2], estado: x.kw ? PALABRA[x.kw] : CASILLA[m[4]] };
}

const PROP = /^[ \t]*:([^:\s]+):(?:[ \t](.*))?$/;
const descifra = (v) => { if (v.startsWith('=')) try { return JSON.parse(v.slice(1)); } catch { /* texto que empieza por = */ } return v; };
const cifra = (v) => (typeof v === 'string' && v !== '' && v === v.trim() && !/[\r\n]/.test(v) && !v.startsWith('=') ? v : '=' + JSON.stringify(v));
const gestionada = (k) => /^(ID|CUSTOM_ID)$/i.test(k) || /^PM_/.test(k);

// lo que dice el cajón: { id, nombre, campos }
function cajon(lineas) {
    const sale = { id: undefined, nombre: undefined, campos: {} };
    for (const l of lineas.slice(1, -1)) {
        const m = PROP.exec(l);
        if (!m) continue;
        const [, k, v = ''] = m;
        if (/^(ID|CUSTOM_ID)$/i.test(k)) sale.id ??= v.trim() ? String(descifra(v.trim())) : undefined;
        else if (k === 'PM_NOMBRE') sale.nombre = String(descifra(v));
        else if (k === 'PM__RESTO') Object.assign(sale.campos, descifra(v));
        else if (/^PM_/.test(k)) sale.campos[k.slice(3)] = descifra(v);
    }
    return sale;
}

function bloqueNota(resto) {
    const a = resto.findIndex((l) => /^[ \t]*#\+begin_nota[ \t]*$/i.test(l));
    if (a < 0) return null;
    const b = resto.findIndex((l, i) => i > a && /^[ \t]*#\+end_nota[ \t]*$/i.test(l));
    if (b < 0) return null;
    const n = sangria(resto[a]);
    return { a, b, texto: resto.slice(a + 1, b).map((l) => desescapa(l.slice(Math.min(n, sangria(l))))).join('\n') };
}

export function leeOrg(texto) {
    let t = String(texto ?? '');
    // solo si todo el fichero va así; si viene mezclado, cada línea se queda como está
    const crlf = t.includes('\r\n') && !/(^|[^\r])\n/.test(t);
    if (crlf) t = t.replace(/\r\n/g, '\n');
    const fin = t.endsWith('\n');
    if (fin) t = t.slice(0, -1);
    const lineas = t === '' && !fin ? [] : t.split('\n');
    const org = { crlf, fin, trozos: {}, sueltos: {}, sobras: [] };
    const sucesos = [], tareas = [], pilaH = [];
    let pilaC = [], seccion = '', items = 0, actual = null, bloque = false, dentro = false;
    const suelta = (l) => ((org.sueltos[seccion] ||= {})[items] ||= []).push(l);
    const texto_ = (l, i) => {
        if (!actual) return suelta(l);
        // un bloque no se parte: lo que hay dentro va donde su principio
        if (actual.T.t === 'h' || dentro) return actual.T.resto.push(l);
        // de una casilla solo es lo que va más adentro que ella
        let j = i;
        while (j < lineas.length && !lineas[j].trim()) j++;
        if (j < lineas.length && sangria(lineas[j]) > actual.T.ind) return actual.T.resto.push(l);
        actual = null;
        return suelta(l);
    };
    for (let i = 0; i < lineas.length; i++) {
        const l = lineas[i];
        const propio = !bloque && /^#\+begin_comment (pm-historia|pm-sobras)[ \t]*$/.exec(l);
        if (propio) {
            const b = lineas.findIndex((x, j) => j > i && /^#\+end_comment[ \t]*$/i.test(x));
            if (b > 0) {
                for (const x of lineas.slice(i + 1, b)) {
                    if (propio[1] === 'pm-sobras') { org.sobras.push(desescapa(x)); continue; }
                    try { sucesos.push(JSON.parse(desescapa(x))); } catch { org.sobras.push(desescapa(x)); }
                }
                i = b;
                actual = null;
                continue;
            }
        }
        // como en org: un titular no puede estar dentro de un bloque, y si hay uno sin cerrar, acaba ahí
        if (TITULAR.test(l)) bloque = false;
        dentro = bloque;
        const m = /^[ \t]*(```|#\+begin_|#\+end_)/i.exec(l);
        if (m) { bloque = m[1] === '```' ? !bloque : m[1].toLowerCase() === '#+begin_'; texto_(l, i); continue; }
        const h = !bloque && TITULAR.exec(l), c = !bloque && !h && esItem(l);
        let T = null;
        if (h && titulo(h[3], false).nombre) T = { t: 'h', cab: l, nivel: h[1].length, plan: [], cajon: [], resto: [] };
        else if (c && titulo(c[5] || '', true).nombre) T = { t: 'c', cab: l, ind: c[1].length, plan: [], cajon: [], resto: [] };
        if (!T) { texto_(l, i); continue; }
        let padre;
        if (T.t === 'h') {
            while (pilaH.length && pilaH.at(-1).T.nivel >= T.nivel) pilaH.pop();
            padre = pilaH.at(-1);
        } else {
            while (pilaC.length && pilaC.at(-1).T.ind >= T.ind) pilaC.pop();
            padre = pilaC.at(-1) || pilaH.at(-1);
        }
        actual = { T, padre };
        tareas.push(actual);
        if (T.t === 'h') { pilaH.push(actual); pilaC = []; items = 0; }
        else { pilaC.push(actual); items++; }
        if (T.t === 'h') while (i + 1 < lineas.length && /^[ \t]*(SCHEDULED|DEADLINE|CLOSED):/.test(lineas[i + 1])) T.plan.push(lineas[++i]);
        const abre = T.t === 'h' ? /^[ \t]*:PROPERTIES:[ \t]*$/i : /^[ \t]+:PM:[ \t]*$/;
        if (abre.test(lineas[i + 1] ?? '')) {
            const b = lineas.findIndex((x, j) => j > i + 1 && (/^[ \t]*:END:[ \t]*$/i.test(x) || TITULAR.test(x)));
            if (b > 0 && /^[ \t]*:END:/i.test(lineas[b])) { T.cajon = lineas.slice(i + 1, b + 1); i = b; }
        }
        // la sección lleva una clave provisional hasta que haya ids
        if (T.t === 'h') seccion = actual.clave = '\0' + tareas.length;
    }
    // ids: primero se reservan los escritos
    const escritos = new Set(), usados = new Set();
    tareas.forEach((x) => { x.c = cajon(x.T.cajon); if (x.c.id !== undefined && !escritos.has(x.c.id)) escritos.add(x.c.id); else x.c.id = undefined; });
    escritos.forEach((id) => usados.add(id));
    const nodos = tareas.map((x) => {
        const cab = cabecera(x.T), nombre = x.c.nombre ?? cab.nombre;
        const id = x.c.id ?? libre(ficha(nombre), usados);
        usados.add(id);
        x.id = id;
        org.trozos[id] = x.T;
        const nota = bloqueNota(x.T.resto)?.texto;
        return { ...x.c.campos, id, ...(x.padre && { padre: x.padre.id }), nombre, estado: cab.estado, ...(cab.quien && { quien: cab.quien }), ...(nota && { nota }) };
    });
    for (const x of tareas) if (x.clave && org.sueltos[x.clave]) { org.sueltos[x.id] = org.sueltos[x.clave]; delete org.sueltos[x.clave]; }
    return { nodos: canon(nodos), sucesos, org };
}

// --- escribir ---
function cabeceraNueva(n, T, t, medida) {
    const antes = T ? cabecera(T) : { tags: [], cuentas: [], prio: '', kw: null };
    const igual = T && T.t === t && antes.estado === n.estado;
    const cola = [...antes.cuentas, ...(n.quien || antes.tags.length ? [':' + [...(n.quien ? ['@' + n.quien] : []), ...antes.tags].join(':') + ':'] : [])];
    let kw, inicio;
    if (t === 'h') {
        kw = igual ? antes.kw : n.estado !== 'pendiente' || antes.kw || n.hoja ? DICE[n.estado] : null;
        inicio = '*'.repeat(medida);
    } else {
        kw = igual ? antes.kw : n.estado === 'en espera' ? 'WAITING' : null;
        const casilla = igual ? antes.casilla : SIGNO[n.estado] || ' ';
        inicio = `${' '.repeat(medida)}${antes.vin || '-'} [${casilla}]`;
    }
    return [inicio, kw, antes.prio, n.nombre.replace(/[\r\n]+/g, ' ').trim() || 'Sin nombre', ...cola].filter(Boolean).join(' ');
}

const reindenta = (lineas, delta) => lineas.map((l) => (!l.trim() || !delta ? l : delta > 0 ? ' '.repeat(delta) + l : l.slice(Math.min(-delta, sangria(l)))));

function trozo(n, T, t, medida, conId) {
    const margen = t === 'h' ? '' : ' '.repeat(medida + 2);
    const mismo = T && T.t === t;
    const viejaMedida = T ? (T.t === 'h' ? T.nivel : T.ind) : 0;
    // cabecera
    let cab = null;
    if (mismo && viejaMedida === medida) {
        const c = cabecera(T), j = cajon(T.cajon);
        if ((j.nombre ?? c.nombre) === n.nombre && c.estado === n.estado && c.quien === n.quien) cab = T.cab;
    }
    cab ??= cabeceraNueva(n, T, t, medida);
    const dice = cabecera({ t, cab: esValida(cab, t) ? cab : t === 'h' ? '* x' : '- [ ] x' });
    // cajón
    const campos = Object.fromEntries(Object.entries(n).filter(([k]) => !PROPIOS.includes(k) && k !== 'hoja'));
    const antes = cajon(T?.cajon || []);
    const nombre = dice.nombre !== n.nombre ? n.nombre : undefined;
    const quiere = JSON.stringify([conId ? n.id : undefined, nombre, ordena(campos)]);
    const tiene = JSON.stringify([antes.id, antes.nombre, ordena(antes.campos)]);
    let caj = T?.cajon || [];
    if (!mismo || quiere !== tiene) {
        const ajenas = caj.slice(1, -1).filter((l) => { const m = PROP.exec(l); return !m || !gestionada(m[1]); }).map((l) => margen + l.trimStart());
        const raros = Object.fromEntries(Object.entries(campos).filter(([k]) => !/^[\w-]+$/.test(k) || k.startsWith('_')));
        const mias = [
            ...(conId ? [`:ID: ${cifra(n.id)}`] : []),
            ...(nombre !== undefined ? [`:PM_NOMBRE: ${cifra(nombre)}`] : []),
            ...Object.entries(campos).filter(([k]) => !Object.hasOwn(raros, k)).map(([k, v]) => `:PM_${k}: ${cifra(v)}`),
            ...(Object.keys(raros).length ? [`:PM__RESTO: =${JSON.stringify(raros)}`] : []),
        ].map((l) => margen + l);
        caj = mias.length || ajenas.length ? [margen + (t === 'h' ? ':PROPERTIES:' : ':PM:'), ...mias, ...ajenas, margen + ':END:'] : [];
    }
    // cuerpo y nota
    let resto = T?.resto || [];
    if (T && t === 'c') resto = reindenta(resto, T.t === 'c' ? medida - viejaMedida : medida + 2 - Math.min(medida + 2, ...resto.filter((l) => l.trim()).map(sangria)));
    const nota = bloqueNota(resto);
    if ((nota?.texto || undefined) !== n.nota) {
        const m = nota ? ' '.repeat(sangria(resto[nota.a])) : margen;
        const nuevo = n.nota === undefined ? [] : [m + '#+begin_nota', ...n.nota.split('\n').map((l) => (l ? m + escapa(l) : l)), m + '#+end_nota'];
        resto = nota ? [...resto.slice(0, nota.a), ...nuevo, ...resto.slice(nota.b + 1)] : [...nuevo, ...resto];
    }
    return [cab, ...reindenta(T?.plan || [], t === 'c' && T && !mismo ? medida + 2 : 0), ...caj, ...resto];
}
const esValida = (cab, t) => (t === 'h' ? TITULAR.test(cab) : !!esItem(cab));
const ordena = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
// lo que queda de una tarea que ya no está: su cuerpo
const restos = (T) => (T.resto.some((l) => l.trim()) ? T.resto : []);

export function escribeOrg({ nodos = [], sucesos = [], org } = {}) {
    const lista = canon(nodos), por = new Map(lista.map((n) => [n.id, n])), hijas = new Map();
    lista.forEach((n) => { const p = n.padre ?? ''; if (!hijas.has(p)) hijas.set(p, []); hijas.get(p).push(n); n.hoja = true; });
    lista.forEach((n) => { if (n.padre !== undefined) por.get(n.padre).hoja = false; });
    const trozos = org?.trozos || {}, sueltos = org?.sueltos || {};
    // primero la forma: titular o casilla, y a qué profundidad
    const forma = new Map(), orden = [];
    const reparte = (p) => {
        const hs = hijas.get(p) || [];
        if (!hs.length) return;
        const madre = forma.get(p);
        const casillas = hs.some((n) => trozos[n.id]?.t === 'c') && hs.every((n) => trozos[n.id]?.t !== 'h');
        let titulares = false, previo;
        for (const n of hs) {
            const T = trozos[n.id];
            const t = madre?.t === 'c' ? 'c' : titulares ? 'h' : T?.t || (casillas ? 'c' : 'h');
            const suya = T ? (T.t === 'h' ? T.nivel : T.ind) : undefined;
            let medida;
            if (t === 'h') {
                const tope = madre?.medida || 0;
                if (!titulares) previo = undefined;
                titulares = true;
                medida = T?.t === 'h' && suya > tope && (previo === undefined || suya <= previo) ? suya : previo ?? tope + 1;
            } else {
                const tope = madre?.t === 'c' ? madre.medida : -1;
                medida = T?.t === 'c' && suya > tope && (previo === undefined || suya <= previo) ? suya : previo ?? (tope < 0 ? 0 : tope + 2);
            }
            previo = medida;
            forma.set(n.id, { t, medida });
        }
        // en org las casillas de un titular van antes que sus titulares
        for (const n of hs) { orden.push(n); reparte(n.id); }
    };
    reparte('');
    // ids: solo se escriben los que no saldrían solos del nombre
    const conId = new Set(orden.filter((n) => cajon(trozos[n.id]?.cajon || []).id === n.id).map((n) => n.id));
    for (let cambia = true; cambia;) {
        cambia = false;
        const usados = new Set(conId);
        for (const n of orden) {
            if (conId.has(n.id)) continue;
            const id = libre(ficha(n.nombre), usados);
            if (id !== n.id) { conId.add(n.id); cambia = true; } else usados.add(id);
        }
    }
    const sale = [], sobras = [...(org?.sobras || [])], escritas = new Set();
    const pon = (ls) => { for (const l of ls) sale.push(l); };
    const seccion = (p) => {
        const s = sueltos[p] || {};
        let k = 0;
        const hasta = (tope) => Object.keys(s).map(Number).filter((i) => i <= tope && !escritas.has(p + '\0' + i)).sort((a, b) => a - b).forEach((i) => { escritas.add(p + '\0' + i); pon(s[i]); });
        const emite = (n) => { const f = forma.get(n.id); pon(trozo(n, trozos[n.id], f.t, f.medida, conId.has(n.id))); };
        const casillas = (q) => {
            for (const n of hijas.get(q) || []) {
                if (forma.get(n.id).t !== 'c') continue;
                emite(n);
                hasta(++k);
                casillas(n.id);
            }
        };
        hasta(0);
        casillas(p);
        hasta(Infinity);
        for (const n of hijas.get(p) || []) if (forma.get(n.id).t === 'h') { emite(n); seccion(n.id); }
    };
    seccion('');
    for (const [p, s] of Object.entries(sueltos)) for (const [i, ls] of Object.entries(s)) if (!escritas.has(p + '\0' + i) && ls.some((l) => l.trim())) pon2(sobras, ls);
    for (const [id, T] of Object.entries(trozos)) if (!por.has(id)) pon2(sobras, restos(T));
    if (sobras.length) pon(['#+begin_comment pm-sobras', ...sobras.map(escapa), '#+end_comment']);
    if (sucesos.length) pon(['#+begin_comment pm-historia', ...sucesos.map((e) => JSON.stringify(e)), '#+end_comment']);
    const fin = org ? org.fin : true;
    const texto = sale.join('\n') + (fin && sale.length ? '\n' : '');
    return org?.crlf ? texto.replace(/\n/g, '\r\n') : texto;
}
const pon2 = (a, ls) => { for (const l of ls) a.push(l); };

// --- comparar y mezclar ---
const firma = (x) => JSON.stringify(x && typeof x === 'object' && !Array.isArray(x) ? ordena(x) : x) ?? '';
const posiciones = (h) => new Map([...h.values()].flatMap((ids) => ids.map((id, i) => [id, i])));
const porPadre = (lista) => { const m = new Map(); lista.forEach((n) => { const p = n.padre ?? ''; if (!m.has(p)) m.set(p, []); m.get(p).push(n.id); }); return m; };
// de una secuencia, las posiciones de su subsecuencia creciente más larga (las que no se han movido)
function quietas(xs) {
    const fin = [], atras = [];
    xs.forEach((x, i) => { let k = 0, z = fin.length; while (k < z) { const c = (k + z) >> 1; if (xs[fin[c]] >= x) z = c; else k = c + 1; } atras[i] = fin[k - 1]; fin[k] = i; });
    const s = new Set();
    for (let i = fin.at(-1); i !== undefined; i = atras[i]) s.add(i);
    return s;
}

// Qué ha cambiado entre dos listas: [{ que, id, campos, antes, despues }]
export function compara(viejos, nuevos) {
    const a = canon(viejos), b = canon(nuevos), va = new Map(a.map((n) => [n.id, n])), vb = new Map(b.map((n) => [n.id, n]));
    const ha = porPadre(a), hb = porPadre(b), ia = posiciones(ha), ib = posiciones(hb), movidas = new Set(), sale = [];
    for (const [p, ids] of hb) {
        const comunes = ids.filter((id) => va.get(id) && (va.get(id).padre ?? '') === p);
        const q = quietas(comunes.map((id) => ia.get(id)));
        comunes.forEach((id, i) => { if (!q.has(i)) movidas.add(id); });
    }
    const lugar = (n, i) => ({ ...n, posicion: i.get(n.id) });
    for (const n of b) {
        const v = va.get(n.id);
        if (!v) { sale.push({ que: 'crear', id: n.id, campos: [], antes: null, despues: lugar(n, ib) }); continue; }
        const campos = [...new Set([...Object.keys(v), ...Object.keys(n)])].filter((k) => firma(v[k]) !== firma(n[k]));
        if (movidas.has(n.id) && !campos.includes('padre')) campos.push('posicion');
        if (!campos.length) continue;
        const que = campos.includes('padre') || campos.includes('posicion') ? 'mover' : campos.includes('respuesta') ? 'responder' : campos.includes('estado') ? 'estado' : campos.includes('nombre') ? 'nombre' : campos.includes('nota') ? 'nota' : 'editar';
        sale.push({ que, id: n.id, campos, antes: lugar(v, ia), despues: lugar(n, ib) });
    }
    for (const v of a) if (!vb.has(v.id)) sale.push({ que: 'quitar', id: v.id, campos: [], antes: lugar(v, ia), despues: null });
    return sale;
}

// Mezcla a tres bandas: de dónde salieron las dos (base), lo mío y lo del otro. Gana quien haya tocado cada campo;
// si los dos, gana lo mío y se apunta en «conflictos». Lo que uno borra y el otro ha cambiado, se queda.
export function mezcla(base, mio, suyo) {
    const b = new Map(canon(base.nodos).map((n) => [n.id, n])), m = canon(mio.nodos), s = canon(suyo.nodos);
    const vm = new Map(m.map((n) => [n.id, n])), vs = new Map(s.map((n) => [n.id, n])), conflictos = [], final = new Map();
    for (const id of new Set([...vm.keys(), ...vs.keys()])) {
        const o = b.get(id), x = vm.get(id), y = vs.get(id);
        if (!x || !y) {
            const queda = x || y;
            if (!o || firma(o) !== firma(queda)) final.set(id, { ...queda });
            continue;
        }
        const n = {};
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
            const tocoYo = firma(x[k]) !== firma(o?.[k]), tocoEl = firma(y[k]) !== firma(o?.[k]);
            if (tocoYo && tocoEl && firma(x[k]) !== firma(y[k])) conflictos.push({ id, campo: k, mio: x[k], suyo: y[k] });
            const v = tocoYo ? x[k] : y[k];
            if (v !== undefined) n[k] = v;
        }
        final.set(id, n);
    }
    // el orden: el mío si he reordenado; si no, el del otro
    const movi = compara([...b.values()], m).some((c) => c.que === 'mover');
    const [guia, otra] = movi ? [m, s] : [s, m];
    const ids = guia.map((n) => n.id).filter((id) => final.has(id));
    otra.forEach((n, i) => {
        if (!final.has(n.id) || ids.includes(n.id)) return;
        const previa = otra.slice(0, i).reverse().find((p) => ids.includes(p.id));
        ids.splice(previa ? ids.indexOf(previa.id) + 1 : 0, 0, n.id);
    });
    const sucesos = new Map([...(suyo.sucesos || []), ...(mio.sucesos || [])].map((e) => [JSON.stringify(e), e]));
    const org = firma(mio.org) !== firma(base.org) ? mio.org : suyo.org;
    return {
        nodos: canon(ids.map((id) => final.get(id))),
        sucesos: [...sucesos.values()].sort((x, y) => new Date(x.cuando) - new Date(y.cuando)),
        ...(org && { org }),
        conflictos,
    };
}
