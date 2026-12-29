// Pruebas sin navegador del documento de un plan: ida y vuelta .org ↔ JSON, comparar y mezclar.  node test/plan-org.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leeOrg, escribeOrg, canon, compara, mezcla } from '../src/core/plan-org.js';

let bien = 0;
const prueba = (nombre, f) => { try { f(); bien++; console.log('ok   ', nombre); } catch (e) { process.exitCode = 1; console.log('MAL  ', nombre, '\n', e.message); } };
const bitacora = readFileSync(new URL('./bitacora.org', import.meta.url), 'utf8');
const porId = (ns) => [...ns].sort((a, b) => (a.id < b.id ? -1 : 1));
// org pone las casillas antes que los titulares: entre tipos distintos el orden puede cambiar, lo demás no
const vuelve = (doc) => { const texto = escribeOrg(doc), d = leeOrg(texto); assert.equal(escribeOrg(d), texto, 'la segunda vuelta cambia'); return { texto, d }; };

prueba('una bitácora sin tocar sale idéntica, también con CRLF, sin salto final y vacía', () => {
    for (const t of [bitacora, bitacora.replace(/\n/g, '\r\n'), bitacora.replace(/\n$/, ''), '', '\n', 'solo prosa\n', '- [ ] a\n- [x] b', '* a\n#+begin_src sh\n- [ ] no es tarea\n#+end_src\n']) assert.equal(escribeOrg(leeOrg(t)), t);
});
prueba('lee tareas, estados, quién y anidado; las listas sin casilla y lo de dentro de bloques son prosa', () => {
    const { nodos } = leeOrg(bitacora);
    const n = Object.fromEntries(nodos.map((x) => [x.id, x]));
    assert.equal(n['horno-de-lena'].estado, 'te toca');
    assert.equal(n.obra.quien, 'equipo');
    assert.equal(n.tuberias.padre, 'fontaneria');
    assert.equal(n['pedir-presupuesto'].padre, 'obra');
    assert.ok(!nodos.some((x) => /tornillos|no es una tarea/.test(x.nombre)));
});
prueba('org → JSON → org: idéntica', () => {
    const d = leeOrg(bitacora);
    assert.equal(escribeOrg(JSON.parse(JSON.stringify(d))), bitacora);
});
prueba('cambiar una tarea toca solo su línea', () => {
    const d = leeOrg(bitacora);
    d.nodos.find((n) => n.id === 'fontaneria').estado = 'hecho';
    const antes = bitacora.split('\n'), ahora = escribeOrg(d).split('\n');
    assert.equal(ahora.length, antes.length);
    assert.deepEqual(ahora.filter((l, i) => l !== antes[i]), ['** DONE [#A] Fontanería [1/2]']);
});
prueba('mover, borrar y añadir: la prosa y las tablas siguen ahí, también las de lo borrado', () => {
    const d = leeOrg(bitacora);
    const nodos = d.nodos.filter((n) => n.id !== 'fontaneria' && n.padre !== 'fontaneria').reverse();
    nodos.push({ id: 'x9', nombre: 'Pintar', padre: 'obra', estado: 'en marcha' });
    const { texto, d: otra } = vuelve({ ...d, nodos });
    for (const trozo of ['| pieza', 'Prosa antes de todo', 'codo de 90', 'no es una tarea', 'Nota al pie de la lista', 'Las tuberías viejas']) assert.ok(texto.includes(trozo), 'falta ' + trozo);
    assert.deepEqual(porId(otra.nodos), porId(canon(nodos)));
});
prueba('JSON → org → JSON: estado, orden, ids, quién, notas, enlaces, preguntas e historia', () => {
    const nodos = [
        { id: 'raiz', nombre: 'La compra', estado: 'pendiente' },
        { id: 'uuid-1', padre: 'raiz', nombre: 'DONE no es un estado', estado: 'pendiente' },
        { id: 'uuid-2', padre: 'raiz', nombre: 'acaba en :etiqueta:', estado: 'te toca', pregunta: '¿Cuál?', opciones: ['a', 'b'], quien: 'ana' },
        { id: 'repetida', padre: 'raiz', nombre: 'repetida', estado: 'en marcha', nota: 'línea 1\n* con estrella\n#+end_nota\n  sangrada\n,* coma' },
        { id: 'repetida-2', padre: 'raiz', nombre: 'repetida', estado: 'en espera', espera: ' con espacios ', enlace: 'https://example.org/a', enlaceTexto: '=raro', mio: true, n: 3, o: { a: [1] }, 'clave rara': 'x' },
        { id: 'con espacio y :dos puntos:', nombre: '', estado: 'hecho', respuesta: 'sí\nno' },
    ];
    const sucesos = [{ cuando: 1, tipo: 'nueva', id: 'uuid-1', nombre: 'x' }, { cuando: 2, texto: 'con\nsalto y #+end_comment' }];
    const { d } = vuelve({ nodos, sucesos });
    assert.deepEqual(d.nodos, canon(nodos));
    assert.deepEqual(d.sucesos, sucesos);
    assert.deepEqual(vuelve(d).d.nodos, canon(nodos));
});
prueba('entre casillas, el texto suelto se queda en su sitio aunque las casillas se muevan', () => {
    const d = leeOrg('* s\n- [ ] a\n  detalle de a\n- [ ] b\n\n| tabla |\n');
    const [s, a, b] = d.nodos;
    assert.equal(escribeOrg({ ...d, nodos: [s, b, a] }), '* s\n- [ ] b\n- [ ] a\n  detalle de a\n\n| tabla |\n');
});
prueba('compara: dice qué cambia y solo marca como movida la que se ha movido', () => {
    const a = ['a', 'b', 'c', 'd'].map((id) => ({ id, nombre: id }));
    const c = compara(a, [a[3], a[0], a[1], { ...a[2], estado: 'ok' }]);
    assert.deepEqual(c.map((x) => [x.que, x.id]), [['mover', 'd'], ['estado', 'c']]);
    assert.deepEqual([c[0].antes.posicion, c[0].despues.posicion], [3, 0]);
});
prueba('mezcla: lo de cada uno se junta, el choque se apunta y lo cambiado no se borra', () => {
    const base = { nodos: ['a', 'b', 'c'].map((id) => ({ id, nombre: id })), sucesos: [] };
    const mio = { nodos: [{ id: 'a', nombre: 'mía' }, { id: 'b', nombre: 'b' }, { id: 'n', nombre: 'n' }], sucesos: [{ cuando: 2 }] };
    const suyo = { nodos: [{ id: 'a', nombre: 'suya' }, { id: 'b', nombre: 'b', estado: 'hecho' }, { id: 'c', nombre: 'c', nota: 'ojo' }], sucesos: [{ cuando: 1 }] };
    const m = mezcla(base, mio, suyo);
    assert.deepEqual(m.nodos.map((n) => [n.id, n.nombre, n.estado]), [['a', 'mía', 'pendiente'], ['b', 'b', 'hecho'], ['n', 'n', 'pendiente'], ['c', 'c', 'pendiente']]);
    assert.deepEqual(m.conflictos.map((x) => [x.id, x.campo]), [['a', 'nombre']]);
    assert.deepEqual(m.sucesos, [{ cuando: 1 }, { cuando: 2 }]);
});
console.log(`${bien} en verde`);
