// El viaje de una vista a otra: cada tarea va desde donde estaba hasta donde queda, por olas desde la raíz.
// Se mueven los elementos de verdad de la vista nueva (así los toques no se pierden) y solo con transform y opacity.
// Al salir del panal, lo que encoge hasta ser el icono es una copia de la celda; debajo ya está el árbol, que se deja tocar.
//
//   const antes = foto(vista);  …cambiar de vista…  const anims = viaja(antes, foto(vistaNueva), { madre, capa })
//
// foto(vista) → Map id → { hex, caja, nombre?, cajaNombre? }. «vista» es { raiz (shadow root), tipo }.
const SUAVE = 'cubic-bezier(.3,.75,.2,1)';
const DURA = 470;

const texto = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
const centro = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const aLaVista = (r) => r.width > 0 && r.bottom > -80 && r.top < innerHeight + 80;

export function foto({ raiz, tipo }) {
    const m = new Map();
    const pon = (id, el, marca, nombre, mas) => {
        const caja = marca.getBoundingClientRect(), ve = aLaVista(caja);
        m.set(id, { el, caja, ve, nombre, cajaNombre: nombre && ve ? texto(nombre) : null, ...(ve && mas?.()) });
    };
    if (tipo === 'panal') {
        for (const d of raiz.querySelectorAll('.celda')) {
            const hex = d.firstElementChild, dentro = hex.querySelector('.dentro'), nombre = hex.querySelector('.nombre');
            const borde = getComputedStyle(hex.firstElementChild).backgroundColor, e = getComputedStyle(dentro);
            pon(d.dataset.id, d, hex, null, () => ({ color: borde, celda: { fondo: e.backgroundColor, tinta: e.color, letra: getComputedStyle(nombre || dentro).font, nombre: nombre?.textContent || '' } }));
        }
    } else if (tipo === 'lista') {
        for (const b of raiz.querySelectorAll('.cosa')) {
            const i = b.querySelector('i'), n = b.querySelector('span');
            pon(b.dataset.id, i, i, n, () => ({ color: getComputedStyle(i).backgroundColor }));
        }
    } else {
        for (const li of raiz.querySelectorAll('li[data-id]')) {
            const i = li.querySelector(':scope > .fila .e i'), n = li.querySelector(':scope > .fila .n');
            if (i) pon(li.dataset.id, i, i, n, () => ({ color: getComputedStyle(i).backgroundColor }));
        }
    }
    return m;
}

// madre: id → id de su madre. capa: donde poner los fantasmas (las que se van a meter en un grupo)
export function viaja(antes, despues, { madre, capa }) {
    const anims = [];
    const hondo = (id) => { let n = 0; for (let p = madre(id); p != null && n < 3; p = madre(p)) n++; return n; };
    const turnos = [0, 0, 0, 0];
    let perdidos = 0;
    const cuando = (id) => { const d = hondo(id); return d * 70 + Math.min(turnos[d]++, 8) * 5; };
    const desdeArriba = (mapa, id) => { for (let p = madre(id); p != null; p = madre(p)) if (mapa.has(p)) return mapa.get(p); return null; };
    const anima = (el, pasos, delay, mas) => anims.push(el.animate(pasos, { duration: DURA, delay, easing: SUAVE, fill: 'backwards', ...mas }));
    const mueve = (de, a, escala) => {
        const [x0, y0] = centro(de), [x1, y1] = centro(a);
        return `translate(${x0 - x1}px, ${y0 - y1}px)` + (escala ? ` scale(${de.width / a.width})` : '');
    };
    const marco = capa.parentNode.host.getBoundingClientRect();
    // una copia suelta, centrada donde estaba, que viaja y se deshace
    const fantasma = (caja, estilo, ...hijos) => {
        const f = document.createElement('i');
        const [x, y] = centro(caja);
        f.style.cssText = `left:${x - marco.left - caja.width / 2}px;top:${y - marco.top - caja.width * .577}px;width:${caja.width}px;height:${caja.width * 1.1547}px;${estilo}`;
        f.append(...hijos);
        capa.append(f);
        return f;
    };
    const suelta = (f, pasos, delay) => {
        anima(f, pasos, delay, { fill: 'both' });
        anims.at(-1).finished.then(() => f.remove(), () => f.remove());
    };
    for (const [id, a] of despues) {
        // las «+N» y lo que no estaba salen de su madre
        const propio = antes.get(id);
        const de = propio || antes.get(id.replace(/^\+/, '')) || desdeArriba(antes, id);
        const delay = cuando(id.replace(/^\+/, ''));
        // lo que queda fuera de la pantalla no se anima; si venía de una celda a la vista, se apaga hacia allí
        if (!a.ve) {
            if (propio?.celda && perdidos++ < 16) suelta(fantasma(propio.caja, `background:${propio.color}`), [{ opacity: 1 }, { opacity: 0, transform: 'scale(.5)' }], delay);
            continue;
        }
        if (!de) { anima(a.el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], delay); continue; }
        if (propio?.celda && de.ve) {
            const c = propio.celda, dentro = document.createElement('b'), texto = document.createElement('span');
            dentro.style.background = c.fondo;
            texto.textContent = c.nombre;
            texto.style.cssText = `color:${c.tinta};font:${c.letra}`;
            const [x0, y0] = centro(de.caja), [x1, y1] = centro(a.caja);
            suelta(fantasma(de.caja, `background:${de.color}`, dentro, texto), [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 }, { transform: `translate(${x1 - x0}px, ${y1 - y0}px) scale(${a.caja.width / de.caja.width})`, opacity: 0 }], delay);
            anims.push(texto.animate([{ opacity: 1 }, { opacity: 0, offset: .5 }, { opacity: 0 }], { duration: DURA, delay, fill: 'both' }));
            anima(a.el, [{ opacity: 0 }, { opacity: 0, offset: .65 }, { opacity: 1 }], delay);
            if (a.nombre && a.cajaNombre?.width) anima(a.nombre, [{ transform: mueve(de.caja, a.cajaNombre), opacity: 0 }, { opacity: 0, offset: .3 }, { transform: 'none', opacity: 1 }], delay);
            continue;
        }
        anima(a.el, [{ transform: mueve(de.caja, a.caja, true), opacity: propio ? 1 : 0 }, { transform: 'none', opacity: 1 }], delay);
        if (a.nombre && a.cajaNombre?.width) anima(a.nombre, [{ transform: mueve(de.cajaNombre || de.caja, a.cajaNombre), opacity: propio ? .5 : 0 }, { transform: 'none', opacity: 1 }], delay);
    }
    let fantasmas = 0;
    for (const [id, de] of antes) {
        if (despues.has(id) || id.startsWith('+') || id === '' || !de.ve || fantasmas >= 30) continue;
        const a = desdeArriba(despues, id);
        if (!a) continue;
        fantasmas++;
        const lado = Math.min(de.caja.width, 34);
        const [x, y] = centro(de.caja), [x1, y1] = centro(a.caja);
        const chico = { left: x - lado / 2, top: y - lado / 2, width: lado, height: lado };
        suelta(fantasma(chico, `background:${de.color}`), [{ transform: 'none', opacity: .95 }, { transform: `translate(${x1 - x}px, ${y1 - y}px) scale(.5)`, opacity: 0 }], cuando(id));
    }
    return anims;
}
