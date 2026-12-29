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
    assert.deepEqual(porId(canon(otra.nodos)), porId(canon(nodos)));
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
// --- como org ---
const declara = '#+TODO: TODO MAYBE(m) NEXT(n!) | DONE(d@/!)\n#+TODO: IDEA | CANCELLED\n';
const pon = (d, id, campos) => Object.assign(d.nodos.find((n) => n.id === id), campos) && d;
const lineas = (d) => escribeOrg(d).split('\n');

prueba('#+TODO: en varias líneas, con | y atajos: cada palabra a un estado, y sin tocar vuelve igual', () => {
    const t = declara + '* MAYBE a\n* NEXT b\n* CANCELLED c\n* IDEA d\n* DONE e\n';
    const d = leeOrg(t);
    assert.deepEqual(d.nodos.map((n) => [n.nombre, n.estado]), [['a', 'pendiente'], ['b', 'en marcha'], ['c', 'hecho'], ['d', 'pendiente'], ['e', 'hecho']]);
    assert.equal(escribeOrg(d), t);
});
prueba('#+TODO: una palabra propia se cambia por la del estado nuevo, sin apilarse', () => {
    const d = pon(leeOrg(declara + '* MAYBE x\n'), 'x', { estado: 'hecho' });
    assert.equal(lineas(d)[2], '* DONE x');
    assert.equal(lineas(pon(leeOrg(declara + '* MAYBE x\n'), 'x', { nombre: 'y' }))[2], '* MAYBE y');
});
prueba('#+TODO: un estado sin palabra declarada no se pierde, y deja de mandar si la palabra cambia', () => {
    const texto = escribeOrg(pon(leeOrg('#+TODO: TODO | DONE\n* TODO x\n'), 'x', { estado: 'en espera' }));
    assert.match(texto, /^\* TODO x\n:PROPERTIES:\n:PM_ESTADO: en espera\|TODO\n:END:\n$/m);
    assert.equal(leeOrg(texto).nodos[0].estado, 'en espera');
    assert.equal(leeOrg(texto.replace('* TODO x', '* DONE x')).nodos[0].estado, 'hecho');
});
prueba('casillas: se escribe [X], nunca [?]; las antiguas se siguen leyendo', () => {
    const d = leeOrg('- [ ] a\n- [ ] b\n- [x] c\n- [?] d\n');
    assert.deepEqual(d.nodos.map((n) => n.estado), ['pendiente', 'pendiente', 'hecho', 'te toca']);
    assert.equal(escribeOrg(d), '- [ ] a\n- [ ] b\n- [x] c\n- [?] d\n');
    pon(d, 'a', { estado: 'hecho' }); pon(d, 'b', { estado: 'te toca' }); pon(d, 'd', { nombre: 'dd' });
    assert.equal(escribeOrg(d), '- [X] a\n- [ ] TOCA b\n- [x] c\n- [ ] TOCA dd\n  :PM:\n  :ID: d\n  :END:\n');
    const otra = leeOrg('- [ ] z');
    assert.equal(lineas({ ...otra, nodos: [...otra.nodos, { id: 'done-deal', nombre: 'DONE deal' }] })[1], '- [ ] TODO DONE deal');
});
prueba('titular sin estado: sección si se declara #+TODO:, tarea pendiente si no', () => {
    const d = leeOrg('#+TODO: TODO | DONE\n* Ideas\n* TODO x\n');
    assert.deepEqual(d.nodos.map((n) => !!n.seccion), [true, false]);
    assert.equal(leeOrg('* Ideas\n').nodos[0].seccion, undefined);
    assert.equal(lineas(pon(d, 'ideas', { nombre: 'Más ideas' }))[1], '* Más ideas');
    assert.equal(lineas(pon(d, 'ideas', { estado: 'hecho' }))[1], '* DONE Más ideas');
    const nueva = escribeOrg({ ...d, nodos: [...d.nodos, { id: 'n', nombre: 'n' }] });
    assert.ok(nueva.includes('* TODO n\n'), 'una tarea nueva lleva su TODO');
});
prueba('contadores [1/2] y [50%]: se ponen al día cuando cambian las hijas, y si no, no se tocan', () => {
    const t = '* a [0/9]\n** TODO b\n** TODO c\n* d [%]\n- [ ] e\n- [ ] f\n';
    assert.equal(escribeOrg(leeOrg(t)), t);
    const d = pon(pon(leeOrg(t), 'b', { estado: 'hecho' }), 'e', { estado: 'hecho' });
    assert.deepEqual([lineas(d)[0], lineas(d)[3]], ['* a [1/2]', '* d [50%]']);
});
prueba('casilla madre: sale de sus hijas', () => {
    const d = leeOrg('- [ ] madre [0/2]\n  - [ ] una\n  - [ ] otra\n');
    assert.equal(lineas(pon(d, 'una', { estado: 'hecho' }))[0], '- [-] madre [1/2]');
    assert.equal(lineas(pon(d, 'otra', { estado: 'hecho' }))[0], '- [X] madre [2/2]');
});
prueba('etiquetas alineadas: siguen acabando en la misma columna', () => {
    const t = '* TODO una tarea                                    :casa:\n** WAITING otra :x:\n';
    const d = leeOrg(t);
    pon(d, 'una-tarea', { estado: 'en espera' }); pon(d, 'otra', { nombre: 'otra cosa' });
    const [a, b] = lineas(d);
    assert.equal(a.length, t.split('\n')[0].length);
    assert.match(a, /^\* WAITING una tarea +:casa:$/);
    assert.equal(b, '** WAITING otra cosa :x:');
});
prueba('los espacios del final no se quitan', () => {
    const t = '* TODO a   \ntexto con cola   \n- [ ] b  \n';
    const d = leeOrg(t);
    assert.equal(escribeOrg(d), t);
    pon(d, 'a', { estado: 'hecho' }); pon(d, 'b', { estado: 'hecho' });
    assert.equal(escribeOrg(d), '* DONE a   \ntexto con cola   \n- [X] b  \n');
});
prueba('apuntes de org: solo si el fichero los pide, con la hora del suceso, y CLOSED se quita al reabrir', () => {
    const t = '#+TODO: TODO WAIT(w/!) | DONE\n#+STARTUP: logdone\n* WAIT a\nSCHEDULED: <2027-01-12 Tue>\n:LOGBOOK:\n- antigua\n:END:\n';
    const d = pon(leeOrg(t), 'a', { estado: 'hecho' });
    d.sucesos = [{ tipo: 'estado', id: 'a', a: 'hecho', cuando: new Date(2027, 0, 12, 9, 5).getTime() }];
    const texto = escribeOrg(d);
    assert.ok(texto.includes('* DONE a\nCLOSED: [2027-01-12 Tue 09:05] SCHEDULED: <2027-01-12 Tue>\n:LOGBOOK:\n- State "DONE"       from "WAIT"       [2027-01-12 Tue 09:05]\n- antigua\n'), texto);
    assert.ok(escribeOrg(pon(leeOrg(texto), 'a', { estado: 'pendiente' })).includes('* TODO a\nSCHEDULED: <2027-01-12 Tue>\n:LOGBOOK:'));
    assert.equal(escribeOrg(pon(leeOrg('* TODO a\n'), 'a', { estado: 'hecho' })), '* DONE a\n');
});
prueba('etiquetas: con columnaEtiquetas acaban donde las dejaría ese org', () => {
    const d = pon(leeOrg('* TODO a          :x:\n'), 'a', { estado: 'hecho' });
    assert.equal(escribeOrg(d, { columnaEtiquetas: 30 }).split('\n')[0].length, 30);
});
console.log(`${bien} en verde`);
