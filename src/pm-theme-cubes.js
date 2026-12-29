// <pm-theme-cubes></pm-theme-cubes>
// Todos los temas a la vista: un cubo por tema, pintado con tres de sus colores. Se elige con un toque y se recuerda.
// Es un grupo de radios: con el teclado, las flechas.
//
// Atributos:
//   default    tema inicial si el visitante no ha elegido ninguno (el primero de core/themes.js)
//   storage    clave de localStorage ("cohete_theme", la misma que <pm-theme-toggle>; storage="" no guarda nada)
//   temas      cuáles salen y en qué orden, separados por espacios (todos)
//   etiqueta   nombre del grupo para lectores de pantalla ("Tema de color")
//
// Evento: pm-theme-change  (detail: { theme })
import { PmElement, define, sheet } from './core/dom.js';
import { themes, themeNames, applyTheme } from './core/themes.js';

export class PmThemeCubes extends PmElement {
    static styles = sheet(`
        :host { display: inline-block; }
        fieldset { display: flex; flex-wrap: wrap; margin: 0; padding: 0; border: 0; min-width: 0; }
        legend { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
        label { display: grid; place-items: center; width: 32px; height: 38px; border-radius: 6px; cursor: pointer; }
        label::before, input { grid-area: 1 / 1; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
        label::before { content: ""; width: 22px; height: 25px; background: var(--pm-muted); transition: transform .15s; }
        label:hover::before { transform: scale(1.14); }
        label:has(:checked)::before { background: var(--pm-strong, var(--pm-text)); transform: scale(1.3); }
        input { appearance: none; -webkit-appearance: none; margin: 0; padding: 0; border: 0; border-radius: 0; width: 20px; height: 23px; cursor: inherit; }
        input:focus-visible { outline: 0; }
        label:has(:focus-visible) { outline: 2px solid var(--pm-accent); }
        @media (pointer: coarse) { label { width: 40px; height: 44px; } }
        @media (prefers-reduced-motion: reduce) { label::before { transition: none; } }
        @media (forced-colors: active) { label::before, input { forced-color-adjust: none; } }
    `);

    connectedCallback() {
        if (this.grupo) return;
        const pedidos = (this.getAttribute('temas') ?? '').split(/\s+/).filter((n) => Object.hasOwn(themes, n));
        this.names = pedidos.length ? pedidos : themeNames;
        this.grupo = document.createElement('fieldset');
        const titulo = document.createElement('legend');
        titulo.textContent = this.getAttribute('etiqueta') ?? 'Tema de color';
        this.grupo.append(titulo, ...this.names.map((n) => this.cubo(n)));
        this.shadowRoot.append(this.grupo);
        this.grupo.addEventListener('change', (e) => { if (this.set(e.target.value)) this.write(this.theme); });
        const inicial = [this.read(), this.getAttribute('default')].find((n) => this.names.includes(n)) ?? this.names[0];
        this.set(inicial);
    }

    cubo(nombre) {
        const { head1, bg1, head2 } = themes[nombre], label = document.createElement('label'), radio = document.createElement('input');
        const visible = nombre.replaceAll('-', ' ');
        label.title = visible;
        Object.assign(radio, { type: 'radio', name: 'tema', value: nombre });
        radio.setAttribute('aria-label', visible);
        radio.style.background = `conic-gradient(from 60deg, ${head2} 120deg, ${bg1} 0 240deg, ${head1} 0)`;
        label.append(radio);
        return label;
    }

    get key() { return this.getAttribute('storage') ?? 'cohete_theme'; }
    read() { try { return this.key ? localStorage.getItem(this.key) : null; } catch { return null; } }
    write(v) { try { if (this.key) localStorage.setItem(this.key, v); } catch { /* sin storage, sin memoria */ } }

    // Pone un tema sin guardarlo: solo se recuerda lo que elige la persona, y así el tema de fábrica puede cambiar.
    set(theme) {
        if (!this.names.includes(theme) || !applyTheme(theme)) return false;
        this.theme = theme;
        for (const r of this.grupo.querySelectorAll('input')) r.checked = r.value === theme;
        this.dispatchEvent(new CustomEvent('pm-theme-change', { detail: { theme }, bubbles: true, composed: true }));
        return true;
    }
}

define('pm-theme-cubes', PmThemeCubes);
export default PmThemeCubes;
