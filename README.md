# web-components

Mi colección de Web Components: piezas que nacen en proyectos reales y merecen compartirse.
Sin framework y sin build. Se importan con una línea desde un CDN y
funcionan en cualquier web: un proyecto Cohete, un Symfony, un HTML suelto.

**Míralos funcionando:** https://pascualmg.github.io/web-components/lab/

## Usarlos

Solo lo que necesites:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/pascualmg/web-components@main/src/pm-card.js"></script>

<pm-card icon="🧗" heading="El arnés, primero" href="/blog/mi-post">
    Antes de tocar una línea, el sistema entero corriendo en local.
</pm-card>
```

O todo de golpe: `import 'https://cdn.jsdelivr.net/gh/pascualmg/web-components@main/src/index.js';`

Para producción, fija una versión en vez de `@main` (por ejemplo `@v0.17.0`).

## Componentes

| Etiqueta | Qué hace |
|---|---|
| `<pm-card>` | Tarjeta con icono, título, texto libre y enlace "Leer más". |
| `<pm-latest-posts>` | Los últimos posts de un blog Cohete, en vivo desde su API. |
| `<pm-faces>` | Un río de caras flotando, con nombre y frase al pasar por encima. |
| `<pm-modal>` | Botón que abre un `<dialog>` nativo. |
| `<pm-chat>` | Chat en tiempo real por WebSocket, en línea o flotante y arrastrable, con nombre editable. |
| `<pm-reader>` | Herramientas de lectura para un artículo: tiempo de lectura, barra de progreso, índice, anclas y copiar código. Demo: `lab/reader.html`. |
| `<pm-share>` | Botones para compartir (LinkedIn, X, WhatsApp, correo, copiar, hoja nativa). |
| `<pm-repos>` | Repos públicos de GitHub en tarjetas (lenguaje, estrellas, actividad), curados con `only`. |
| `<pm-tree>` | Árbol de tareas: desde un `.org`, una lista markdown o JSON; preguntas que se contestan en el propio árbol, orden, modo móvil y temas. No guarda nada: avisa de cada cambio. |
| `<pm-timeline>` | Lo que va pasando en un árbol (o en un flujo de RxJS), en una línea de tiempo. |
| `<pm-hilo>` | El árbol, su línea de tiempo y su memoria en una pieza, con API por id, eventos, y ida y vuelta a `.org` y JSON. Con `vista="lista"`, una lista para tachar. Demo: `lab/compra.html`. |
| `<pm-list>` | La vista de lista de `pm-hilo`. |
| `<pm-hexmap>` | La vista `vista="hexagonos"` de `pm-hilo`: el árbol como mapa de hexágonos, para ver de un vistazo qué falta. |
| `<pm-tally>` | Cuánto va hecho de un árbol y cuántas tareas hay en cada estado; tocar uno lleva a la siguiente. |
| `<pm-fold>` | «Plegar todo» y «Desplegar todo» para un árbol, una línea de tiempo o un plan. |
| `<pm-hex>` | El hexágono de estado, suelto. |
| `<pm-tree-claude>` | Conecta un `pm-tree` con la base de datos y los comentarios de un artifact de Claude: contestas desde el móvil y la sesión se entera. |
| `<pm-persist>` | Envuelve a otro componente y le da memoria en el navegador. No guarda hasta el primer cambio y avisa si cambia el punto de partida. |
| `<pm-matrix>` | Convierte la página en una lluvia de signos, poco a poco, y la devuelve intacta. Se sale con un toque o con Escape. |
| `<pm-theme-toggle>` | Botón que rota entre temas y recuerda el elegido. |
| `<pm-theme-cubes>` | Un cubo por tema, con sus colores: se elige con un toque y recuerda el elegido. |

Cada fichero de `src/` explica en su cabecera sus atributos, propiedades y partes.

## El árbol, en dos líneas

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/pascualmg/web-components@v0.17.0/src/pm-tree.js"></script>
<pm-tree compacto barra src="plan.org"></pm-tree>
```

`plan.org` son titulares y casillas: `DONE`, `NEXT`, `WAITING`, `TOCA` pintan el estado y la etiqueta `:@nombre:` dice
quién lo lleva. Desde código: `arbol.addEventListener('cambio', …)` o, con RxJS, `from(arbol.eventos$)` (lo pasado y lo
que venga).

## Hilo: para no perder el hilo

Un árbol de tareas multiuso con línea de tiempo, memoria y eventos, todo en una etiqueta. Lo maneja igual una persona que una IA.

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/pascualmg/web-components@v0.17.0/src/pm-hilo.js"></script>
<pm-hilo compacto barra src="plan.org"></pm-hilo>
<script type="module">
  const hilo = document.querySelector('pm-hilo');
  hilo.addEventListener('elige', e => console.log(e.detail.id, e.detail.desde));
  // o con RxJS: from(hilo.elige$), from(hilo.pliega$), from(hilo.cambios$), from(hilo.eventos$)
</script>
```

Una lista escrita en la página se convierte en una que se tacha y se guarda (sin JavaScript se sigue leyendo):

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/pascualmg/web-components@v0.17.0/src/pm-hilo.js"></script>
<pm-hilo memoria="compra" vista="lista"><ul><li>Pan</li><li>Fruta<ul><li>Peras</li></ul></li></ul></pm-hilo>
```

Desde código (o desde una IA): `await hilo.listo` y `crea`, `cambia`, `mueve`, `anota`, `borra`, `toca`,
`exporta`, `importa`. Cada cambio sale como evento `muta` con el antes, el después y quién lo hizo. Para guardarlo
fuera del navegador, `hilo.almacen = { lee, escribe }`.

## Diseño: tokens y partes

Todo el aspecto cuelga de variables `--pm-*` (colores, radio, fuentes). Se declaran con
especificidad cero, así que se pisan desde fuera sin pelear:

```css
body { --pm-accent: hotpink; --pm-radius: 0; }
pm-card::part(heading) { text-transform: uppercase; }
```

Por defecto los tokens leen las paletas de `src/core/themes.js` (Spacemacs, Solarized...).
Quien diseña no necesita tocar JavaScript: tokens para lo global, `::part()` para lo concreto.

## El lab

`lab/` es el escaparate y el banco de pruebas, sin dependencias: todas las piezas funcionando y,
de cada una, sus atributos y datos editables, los temas, un hueco para pegar tu CSS y verlo en
vivo y el snippet listo para copiar.

En local, cualquier servidor estático vale:

```sh
python3 -m http.server 8000   # y abre http://localhost:8000/lab/
```

## Pruebas

`node test/plan-org.mjs` y `node test/hex-layout.mjs` prueban el `.org` y la colocación sin navegador. `test/pm-tree.html` y `test/pm-hilo.html` se abren en el navegador (con el servidor local de arriba) y pintan el resultado; con `?lento` se ven
pasar una a una.

## Añadir un componente

1. `src/pm-loquesea.js`: extiende `PmElement` de `src/core/dom.js`, estilos con `sheet()`,
   solo tokens `--pm-*`, y documenta atributos y partes en la cabecera.
2. Expórtalo en `src/index.js`.
3. Una entrada en `lab/stories.js`. Ya sale en el lab.

El camino también va al revés: un componente que nace dentro de un proyecto se trae aquí cuando
merece compartirse.

## Por qué así

- **Sin build:** módulos ES nativos. Lo que escribes es lo que se ejecuta.
- **Sin framework:** `customElements`, Shadow DOM, `<template>` y hojas de estilo construibles.
  Son estándar del navegador y no caducan.
- **Pequeño a propósito:** al estilo del Brutalist Manifesto, lo simple que funciona antes que
  lo que impresiona.

Nació dentro de [Cohete](https://github.com/pascualmg/cohete), mi framework PHP asíncrono, y la web que los usa de verdad es [pascualmg.dev](https://pascualmg.dev). Licencia MIT.
