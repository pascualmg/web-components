// Memoria de un documento { nodos, sucesos, plegados, org }: guarda, recupera y no deja que dos se pisen sin decirlo.
//
// El almacén es el enganche para guardar fuera. Cualquier objeto con:
//   lee(clave)            → el texto guardado o null (vale una promesa)
//   escribe(clave, texto, { anterior })  → guarda; si entretanto ha escrito otro, lanza { conflicto: true } y se reintenta
//   aparta?(clave, texto) → pone a salvo algo que no se entiende, antes de escribir encima
//   borra?(clave) · escucha?(clave, f) → f() cuando otro ha escrito; devuelve cómo dejar de escuchar
import { canon, mezcla } from './plan-org.js';

export const almacenLocal = {
    lee: (k) => localStorage.getItem(k),
    // el navegador solo avisa a las otras pestañas: a otra pieza de esta página hay que decírselo
    escribe: (k, texto) => { localStorage.setItem(k, texto); dispatchEvent(new CustomEvent('pm-memoria', { detail: k })); },
    aparta: (k, texto) => localStorage.setItem(`${k}:roto:${Date.now()}`, texto),
    borra: (k) => localStorage.removeItem(k),
    escucha(k, f) {
        const oye = (e) => { if (e.key === k || e.key === null) f(); };
        const aqui = (e) => { if (e.detail === k) f(); };
        addEventListener('storage', oye);
        addEventListener('pm-memoria', aqui);
        return () => { removeEventListener('storage', oye); removeEventListener('pm-memoria', aqui); };
    },
};

const limpio = (d) => ({ nodos: canon(d.nodos), sucesos: d.sucesos || [], plegados: d.plegados || [], ...(d.org && { org: d.org }) });
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const vale = (d) => d && Array.isArray(d.nodos) && d.nodos.every((n) => n && n.id != null) && (d.sucesos === undefined || Array.isArray(d.sucesos));

export class Memoria {
    // dame(): el documento que hay ahora · pon(doc): enseñar este · dice(que, extra): contar lo que pasa
    constructor({ clave, almacen, dame, pon, dice }) {
        Object.assign(this, { clave, almacen, dame: () => limpio(dame()), pon, dice });
        this.texto = null;
        this.viva = false;
        this.cola = Promise.resolve();
    }

    en(f) { this.cola = this.cola.then(f).catch((e) => { console.error('pm-hilo: la memoria falla', e); this.dice('error'); }); return this.cola; }

    // lo de la página es el punto de partida; lo guardado gana
    abre() {
        this.partida = this.base = this.dame();
        this.corta?.();
        this.corta = this.almacen.escucha?.(this.clave, () => this.en(() => this.mira()));
        return this.en(async () => {
            const hay = await this.lee();
            if (this.vetada) return;
            this.viva = true;
            if (hay) { this.funde(hay.doc); this.dice('recuperado'); }
            await this.escribe();
        });
    }

    cierra() { this.corta?.(); this.corta = null; this.viva = false; }

    guarda() {
        if (this.vetada || !this.partida) return this.cola;
        // si al abrir no se pudo leer, se reintenta: nunca se escribe encima de lo que no se ha visto
        return this.en(async () => {
            if (!this.viva) {
                const hay = await this.lee();
                if (this.vetada) return;
                this.viva = true;
                if (hay) this.funde(hay.doc);
            }
            await this.escribe();
        });
    }

    async olvida() {
        await this.cola;
        await this.almacen.borra?.(this.clave);
        this.texto = null;
        this.base = this.partida;
        this.pon(this.partida);
    }

    async lee() {
        const texto = await this.almacen.lee(this.clave);
        if (texto == null) { this.texto = null; return null; }
        let d;
        try { d = typeof texto === 'string' ? JSON.parse(texto) : texto; } catch { d = null; }
        if (d?.v > 1) { this.vetada = true; this.dice('nueva'); return null; }
        if (!vale(d)) {
            if (this.apartado !== texto) {
                try { await this.almacen.aparta(this.clave, texto); } catch { this.vetada = true; this.dice('error'); return null; }
                this.apartado = texto;
                this.dice('roto');
            }
            this.texto = texto;
            return null;
        }
        return { texto, doc: limpio(d) };
    }

    // ha escrito otro: se junta lo suyo con lo mío
    funde(suyo) {
        const mio = this.dame();
        const sin = igual(mio, this.base);
        const { conflictos, ...junto } = sin ? { ...suyo, conflictos: [] } : mezcla(this.base, mio, suyo);
        const nuevo = sin ? suyo : limpio({ ...junto, plegados: mio.plegados });
        this.base = suyo;
        if (!igual(mio, nuevo)) this.pon(nuevo);
        return conflictos;
    }

    async mira() {
        if (!this.viva) return;
        const antes = this.texto;
        const hay = await this.lee();
        if (!hay) {
            // lo han borrado: vuelta al principio
            if (antes !== null && (await this.almacen.lee(this.clave)) == null) { this.texto = null; this.base = this.partida; this.pon(this.partida); this.dice('fuera'); }
            return;
        }
        if (hay.texto === this.texto) return;
        const conflictos = this.funde(hay.doc);
        this.texto = hay.texto;
        this.dice(conflictos.length ? 'conflicto' : 'fuera', { conflictos });
        await this.escribe();
    }

    async escribe() {
        for (let intento = 0; intento < 3; intento++) {
            const hay = await this.lee();
            if (this.vetada) return;
            let conflictos = [];
            if (hay && hay.texto !== this.texto) { conflictos = this.funde(hay.doc); this.texto = hay.texto; this.dice(conflictos.length ? 'conflicto' : 'fuera', { conflictos }); }
            const mio = this.dame();
            if (igual(mio, this.base)) return;
            const texto = JSON.stringify({ formato: 'pm-hilo', v: 1, ...mio });
            // con un almacén que contesta al momento, se comprueba y se escribe sin soltar el turno: nadie cabe en medio.
            // Uno que tarda tiene que detectarlo él, con «anterior»
            const ahora = this.almacen.lee(this.clave);
            if (typeof ahora?.then !== 'function' && ahora !== (hay ? hay.texto : this.texto)) continue;
            try {
                await this.almacen.escribe(this.clave, texto, { anterior: hay?.texto ?? null });
            } catch (e) {
                if (e?.conflicto) continue;
                throw e;
            }
            this.texto = texto;
            this.base = mio;
            this.dice(conflictos.length ? 'conflicto' : 'guardado', conflictos.length ? { conflictos } : {});
            return;
        }
        this.dice('error');
    }
}
