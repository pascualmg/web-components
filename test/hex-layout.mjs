// Pruebas de la colocación en hexágonos, sin navegador:  node test/hex-layout.mjs
import assert from 'node:assert/strict';
import { coloca, distancia, TODO } from '../src/core/hex-layout.js';
import { canon } from '../src/core/plan-org.js';

let bien = 0;
const prueba = (nombre, f) => { try { f(); bien++; console.log('ok   ', nombre); } catch (e) { process.exitCode = 1; console.log('MAL  ', nombre, '\n', e.message); } };

// árboles inventados y repetibles
const azar = (semilla) => () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const arbol = (n, forma = 'normal', semilla = 7) => {
    const r = azar(semilla), ns = [{ id: 't0', nombre: 't0' }];
    for (let i = 1; i < n; i++) {
        const p = forma === 'plano' ? 0 : forma === 'hondo' ? i - 1 : forma === 'dos' ? (i < 3 ? 0 : i % 2 ? 1 : 2) : Math.floor(r() ** 2 * i);
        ns.push({ id: 't' + i, nombre: 't' + i, padre: 't' + p });
    }
    return canon(ns);
};
const casos = [];
for (const n of [1, 2, 7, 13, 40, 200]) for (const forma of ['normal', 'plano', 'hondo', 'dos']) for (const [ancho, alto] of [[2.2, 4], [3, 4], [6, 4]]) {
    casos.push([`${n} ${forma} ${ancho}`, arbol(n, forma), { ancho, alto }]);
}
for (let s = 1; s <= 300; s++) casos.push([`azar ${s}`, arbol(3 + (s * 7) % 90, 'normal', s), { ancho: 2.2 + (s % 4), alto: 3 + (s % 3) }]);

const cada = (f) => casos.forEach(([nombre, ns, o]) => { try { f(coloca(ns, o), ns, o); } catch (e) { throw new Error(`${nombre}: ${e.message}`); } });
const familia = (celdas, id) => { const ids = new Set([id]); for (let k = 0; k !== ids.size;) { k = ids.size; celdas.forEach((c) => ids.has(c.madre) && ids.add(c.id)); } return celdas.filter((c) => ids.has(c.id)); };

prueba('sin solapes y sin salirse', () => cada(({ celdas }, ns, o) => {
    assert.equal(new Set(celdas.map((c) => c.q + ',' + c.r)).size, celdas.length, 'solapan');
    assert.ok(celdas.every((c) => Math.abs(c.q + c.r / 2) <= o.ancho && Math.abs(c.r) <= o.alto), 'se sale');
}));
prueba('no se pierde ninguna tarea: o se ve, o está dentro de un grupo', () => cada(({ celdas }, ns) => {
    const salen = celdas.flatMap((c) => [...(c.id.startsWith('+') || c.id === TODO ? [] : [c.id]), ...c.dentro]);
    assert.deepEqual(salen.sort(), ns.map((n) => n.id).sort());
}));
prueba('cada familia es una mancha continua', () => cada(({ celdas }) => {
    for (const c of celdas) {
        const f = familia(celdas, c.id), vistas = new Set([f[0]]);
        for (const v of vistas) f.forEach((x) => distancia(v, x) === 1 && vistas.add(x));
        assert.equal(vistas.size, f.length, 'familia rota: ' + c.id);
    }
}));
prueba('el foco en el centro; sus hijas, por orden: nunca una posterior más cerca que una anterior', () => cada(({ celdas }) => {
    assert.deepEqual([celdas[0].q, celdas[0].r], [0, 0]);
    const anillos = celdas.filter((c) => c.nivel === 1).map((c) => distancia(c));
    assert.ok(anillos.every((a, i) => !i || a >= anillos[i - 1]), anillos.join());
}));
prueba('hasta seis hijas tocan el centro y van en el sentido del reloj desde arriba a la izquierda', () => {
    for (let k = 1; k <= 6; k++) {
        const hs = coloca(arbol(k + 1, 'plano')).celdas.slice(1);
        assert.ok(hs.every((c) => distancia(c) === 1));
        const giro = hs.map((c) => (Math.atan2(c.q + c.r / 2, -c.r * Math.sqrt(3) / 2) * 180 / Math.PI + 360 + 40) % 360);
        if (k > 2) assert.ok(giro.every((g, i) => !i || g > giro[i - 1]), k + ': ' + giro.map(Math.round));
    }
});
prueba('lo que se pide a la vista: 1, 7 y 40 caben enteras; 200 se agrupan', () => {
    for (const n of [1, 7, 40]) assert.equal(coloca(arbol(n), { ancho: 6, alto: 4, hondo: 9 }).celdas.length, n);
    const c = coloca(arbol(200), { ancho: 2.2, alto: 4 }).celdas;
    assert.ok(c.length <= 45 && c.some((x) => x.dentro.length), 'sin agrupar: ' + c.length);
});
prueba('cada celda toca a la de su familia junto a la que se puso (por ahí van las venas)', () => cada(({ celdas }) => {
    const por = new Map(celdas.map((c) => [c.id, c]));
    celdas.slice(1).forEach((c) => assert.equal(distancia(c, por.get(c.junto)), 1, c.id));
}));
prueba('si no cabe todo, cada familia enseña las primeras y un «+N» con las demás', () => {
    const ns = canon([{ id: 'r', nombre: 'r' }, ...['a', 'b', 'c'].flatMap((m) => [{ id: m, nombre: m, padre: 'r' }, ...Array.from({ length: 40 }, (_, i) => ({ id: m + i, nombre: m + i, padre: m }))])]);
    const { celdas } = coloca(ns, { ancho: 6, alto: 4 });
    for (const m of ['a', 'b', 'c']) {
        const hs = celdas.filter((c) => c.madre === m);
        assert.ok(hs.length >= 3 && hs.at(-1).mas, m);
        assert.deepEqual([...hs.slice(0, -1).map((c) => c.id), ...hs.at(-1).mas], Array.from({ length: 40 }, (_, i) => m + i));
    }
});
prueba('ramas muy hondas: se cortan en un grupo, y entrando en él se llega al fondo', () => {
    const ns = arbol(40, 'hondo');
    let foco = null, pasos = 0, c;
    do { c = coloca(ns, { foco }).celdas; const g = c.find((x) => x.dentro.length); if (!g) break; foco = g.id; } while (++pasos < 40);
    assert.ok(c.some((x) => x.id === 't39') && pasos > 5);
});
prueba('muchas hermanas: un grupo «+N», y entrando se ven las demás', () => {
    const ns = arbol(200, 'plano'), vistas = new Set();
    for (let desde = 0; ;) {
        const c = coloca(ns, { desde }).celdas;
        c.forEach((x) => !x.mas && vistas.add(x.id));
        const mas = c.find((x) => x.mas);
        if (!mas) break;
        assert.ok(mas.desde > desde);
        desde = mas.desde;
    }
    assert.equal(vistas.size, 200);
});
prueba('lo plegado sale como grupo; con varias raíces, un centro común', () => {
    const ns = arbol(13, 'dos');
    assert.equal(coloca(ns, { plegados: new Set(['t1']) }).celdas.find((c) => c.id === 't1').dentro.length, 5);
    const { centro, celdas } = coloca(canon([{ id: 'a', nombre: 'a' }, { id: 'b', nombre: 'b' }]));
    assert.deepEqual([centro, celdas.length], [TODO, 3]);
});
prueba('estable: el estado no mueve nada, y añadir al final casi nada', () => {
    const ns = arbol(30), donde = (c) => new Map(c.map((x) => [x.id, { q: x.q, r: x.r }]));
    const a = coloca(ns, { ancho: 5 }).celdas;
    assert.deepEqual(coloca(ns.map((n) => ({ ...n, estado: 'hecho' })), { ancho: 5 }).celdas, a);
    let movidas = 0, total = 0;
    for (let s = 1; s <= 100; s++) {
        const base = arbol(5 + s % 40, 'normal', s), antes = donde(coloca(base, { ancho: 5 }).celdas);
        const luego = coloca(canon([...base, { id: 'z', nombre: 'z', padre: base[s % base.length].id }]), { ancho: 5, antes }).celdas;
        for (const x of luego) if (antes.has(x.id)) { total++; if (antes.get(x.id).q !== x.q || antes.get(x.id).r !== x.r) movidas++; }
    }
    console.log(`      al añadir una tarea se mueve el ${(100 * movidas / total).toFixed(1)} % de las demás`);
    assert.ok(movidas / total < 0.15);
});
console.log(`${bien} en verde`);
