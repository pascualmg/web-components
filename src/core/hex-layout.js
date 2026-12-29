// Dónde va cada tarea en la vista de hexágonos. Función pura, sin DOM y sin mirar estados: cambiar un estado no mueve nada.
//
//   coloca(nodos, opciones) → { centro, celdas }
//   nodos: en el orden en que se ven (el orden es la prioridad). Rejilla de hexágonos con un pico arriba, en coordenadas
//   axiales { q, r }; el centro es 0,0 y en unidades de ancho de hexágono x = q + r/2.
//
// Reglas: el foco en medio y sus hijas alrededor, en orden y en el sentido del reloj desde arriba a la izquierda; cada
// tarea se pega a la familia de su madre (así toda familia es una mancha continua); lo que no cabe se agrupa.
//
// opciones: foco (id de la rama que se mira; sin él, la raíz, o un centro común si hay varias) · desde (primera hija a la
// vista, cuando no caben todas) · plegados (ids cerrados: salen como grupo) · ancho y alto (semiejes, en celdas) ·
// hondo (niveles bajo el foco) · antes (Map id → { q, r }: donde estaban; se respeta si se puede).

export const TODO = '';
export const VECINAS = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]]; // NO, NE, E, SE, SO, O
// con pocas hijas se reparten para que cada una tenga sitio por donde crecer
const REPARTO = [[], [1], [5, 2], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];

export const distancia = (a, b = { q: 0, r: 0 }) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
const VUELTA = 2 * Math.PI;
// ángulo en el sentido del reloj, con 0 arriba
const angulo = ({ q, r }) => (Math.atan2(q + r / 2, -r * Math.sqrt(3) / 2) + VUELTA) % VUELTA;
const separa = (a, b) => { const d = Math.abs(a - b) % VUELTA; return d > Math.PI ? VUELTA - d : d; };
const llave = (q, r) => q + ',' + r;

export function coloca(nodos, { foco = null, desde = 0, plegados = new Set(), ancho = 3, alto = 4, hondo = 3, antes = new Map() } = {}) {
    const hijas = new Map(), por = new Map();
    for (const n of nodos) por.set(n.id, n);
    for (const n of nodos) {
        const p = n.padre != null && por.has(n.padre) ? n.padre : TODO;
        if (!hijas.has(p)) hijas.set(p, []);
        hijas.get(p).push(n.id);
    }
    const de = (id) => hijas.get(id) || [];
    const raices = de(TODO);
    const centro = foco !== null && por.has(foco) ? foco : raices.length === 1 ? raices[0] : TODO;
    const todas = (id) => de(id).flatMap((h) => [h, ...todas(h)]);

    const sitios = new Set();
    for (let r = -alto; r <= alto; r++) for (let q = -20; q <= 20; q++) if (Math.abs(q + r / 2) <= ancho) sitios.add(llave(q, r));
    // no se llena del todo: hace falta aire para que se vean las formas
    const cupo = Math.min(sitios.size, Math.max(7, Math.floor(sitios.size * 0.8)));

    // a cuántas hijas se ha tenido que recortar una familia que no encontraba sitio
    const topes = new Map();
    for (;;) {
        // qué se ve: las hijas del foco, y después cada generación mientras quepa entera
        const celda = (id, madre, nivel, extra) => ({ id, madre, nivel, visibles: [], ...extra });
        const c = celda(centro, null, 0);
        const lista = [c];
        let hs = de(centro).slice(desde);
        const pon = (m, ids) => ids.forEach((id) => { const x = celda(id, m, m.nivel + 1); m.visibles.push(x); lista.push(x); });
        if (hs.length > cupo - 1) {
            const caben = hs.slice(0, cupo - 2), resto = hs.slice(cupo - 2);
            pon(c, caben);
            const mas = celda('+' + centro, c, 1, { mas: resto, desde: desde + caben.length });
            c.visibles.push(mas);
            lista.push(mas);
        } else pon(c, hs);
        // generación a generación; si no caben todas, el hueco se reparte y cada familia enseña las primeras y un «+N»
        for (let nivel = 1; nivel < hondo; nivel++) {
            const madres = lista.filter((x) => x.nivel === nivel && !x.mas && de(x.id).length && !plegados.has(x.id))
                .sort((a, b) => de(a.id).length - de(b.id).length);
            madres.forEach((x, i) => {
                const suyas = de(x.id), parte = Math.min(topes.get(x.id) ?? Infinity, Math.floor((cupo - lista.length) / (madres.length - i)));
                if (suyas.length <= parte) pon(x, suyas);
                else if (parte >= 3) {
                    pon(x, suyas.slice(0, parte - 1));
                    const mas = celda('+' + x.id, x, x.nivel + 1, { mas: suyas.slice(parte - 1), desde: parte - 1 });
                    x.visibles.push(mas);
                    lista.push(mas);
                }
            });
            // la lista va por generaciones: la madre antes que las hijas, y las hermanas en orden
            lista.sort((a, b) => a.nivel - b.nivel || lista.indexOf(a.madre) - lista.indexOf(b.madre));
        }

        // hacia dónde crece cada una: la madre reparte su abanico entre las hijas según lo que pesan
        const peso = (x) => 1 + x.visibles.reduce((s, h) => s + peso(h), 0) * 0.6;
        const abre = (x, a, b) => {
            const total = x.visibles.reduce((s, h) => s + peso(h), 0);
            let ya = a;
            for (const h of x.visibles) {
                const trozo = (b - a) * (peso(h) / total);
                h.rumbo = (ya + trozo / 2 + VUELTA) % VUELTA;
                h.abanico = [ya, ya + trozo];
                ya += trozo;
            }
        };
        const k = c.visibles.length;
        const dirs = REPARTO[k];
        if (dirs) c.visibles.forEach((h, i) => { h.fija = VECINAS[dirs[i]]; h.rumbo = angulo({ q: h.fija[0], r: h.fija[1] }); h.abanico = [h.rumbo - Math.PI / k, h.rumbo + Math.PI / k]; });
        else {
            const inicio = angulo({ q: 0, r: -1 }) - VUELTA / k / 2;
            c.visibles.forEach((h, i) => { h.rumbo = (inicio + (i + 0.5) * VUELTA / k) % VUELTA; h.abanico = [inicio + i * VUELTA / k, inicio + (i + 1) * VUELTA / k]; });
        }

        // si alguien se queda sin sitio, se prueba otra vez guardando más las distancias con las familias que aún han de crecer
        let atasco = null;
        // primero con las familias grandes por delante; si no, por orden
        for (const [aire, grandes] of [[0, false], [1, false], [3, false], [0, true], [1, true], [3, true], [8, false]]) {
        const ocupadas = new Map([['0,0', c]]);
        lista.forEach((x) => { delete x.q; delete x.r; });
        Object.assign(c, { q: 0, r: 0 });
        const familia = (x) => [x, ...x.visibles.filter((h) => h.q !== undefined).flatMap(familia)];
        const estorba = (s, m) => VECINAS.filter(([dq, dr]) => { const v = ocupadas.get(llave(s.q + dq, s.r + dr)); return v && v !== m && v !== c && v.visibles.some((h) => h.q === undefined); }).length;
        atasco = null;
        // por turnos, la primera de cada familia, luego la segunda...: así ninguna se come el sitio de las demás
        const turno = lista.slice(1).sort((a, b) => a.nivel - b.nivel || (grandes && a.nivel > 1 ? b.madre.visibles.length - a.madre.visibles.length : 0) || a.madre.visibles.indexOf(a) - b.madre.visibles.indexOf(b));
        for (const x of turno) {
            const m = x.madre;
            abre(x, ...x.abanico);
            let mejor = null;
            if (x.fija) { mejor = { q: x.fija[0], r: x.fija[1] }; x.junto = c; }
            else {
                const era = antes.get(x.id);
                let menos = Infinity;
                for (const f of familia(m)) for (const [dq, dr] of VECINAS) {
                    const q = f.q + dq, r = f.r + dr, k2 = llave(q, r);
                    if (ocupadas.has(k2) || !sitios.has(k2)) continue;
                    const s = { q, r }, lejos = distancia(s);
                    // si la madre es el foco manda el orden alrededor: primero el anillo más cercano
                    let coste = m === c ? lejos * 10 + ((angulo(s) - angulo({ q: 0, r: -1 }) + 0.01 + VUELTA) % VUELTA)
                        : separa(angulo(s), x.rumbo) * 1.6 + Math.abs(lejos - x.nivel) * 0.9 + (distancia(s, m) > 1 ? 1.4 : 0) + lejos * 0.15;
                    if (m !== c) coste += aire * estorba(s, m);
                    if (era && era.q === q && era.r === r) coste -= m === c ? 0 : 1.2;
                    if (coste < menos - 1e-9) { menos = coste; mejor = s; x.junto = distancia(s, m) === 1 ? m : f; }
                }
            }
            if (!mejor) { atasco = m; break; }
            Object.assign(x, mejor);
            ocupadas.set(llave(x.q, x.r), x);
        }
        if (!atasco) break;
        }
        // una familia sin sitio junto a los suyos enseña menos (o nada) y se vuelve a colocar todo
        if (atasco && atasco !== c) { topes.set(atasco.id, Math.floor(atasco.visibles.length * 0.7)); continue; }

        const celdas = lista.filter((x) => x.q !== undefined).map((x) => {
            const dentro = x.mas ? x.mas.flatMap((id) => [id, ...todas(id)]) : x.visibles.length ? [] : todas(x.id);
            return {
                id: x.id, madre: x.madre?.id ?? null, junto: x.junto?.id ?? null, q: x.q, r: x.r, nivel: x.nivel,
                hijas: x.mas ? 0 : de(x.id).length, dentro: x.mas || !x.visibles.some((h) => h.mas) ? dentro : [],
                ...(x.mas && { mas: x.mas, desde: x.desde }),
            };
        });
        return { centro, celdas };
    }
}
