# cohete-elements

Web Components sin framework y sin build. Se importan con una línea desde un CDN y
funcionan en cualquier web: un proyecto Cohete, un Symfony, un HTML suelto.

**Pruébalos en el lab:** https://pascualmg.github.io/cohete-elements/lab/

## Usarlos

Solo lo que necesites:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/pascualmg/cohete-elements@main/src/ce-card.js"></script>

<ce-card icon="🧗" heading="El arnés, primero" href="/blog/mi-post">
    Antes de tocar una línea, el sistema entero corriendo en local.
</ce-card>
```

O todo de golpe: `import 'https://cdn.jsdelivr.net/gh/pascualmg/cohete-elements@main/src/index.js';`

Para producción, fija una versión en vez de `@main` (por ejemplo `@v0.1.0`).

## Componentes

| Etiqueta | Qué hace |
|---|---|
| `<ce-card>` | Tarjeta con icono, título, texto libre y enlace "Leer más". |
| `<ce-latest-posts>` | Los últimos posts de un blog Cohete, en vivo desde su API. |
| `<ce-faces>` | Un río de caras flotando, con nombre y frase al pasar por encima. |
| `<ce-modal>` | Botón que abre un `<dialog>` nativo. |
| `<ce-theme-toggle>` | Botón que rota entre temas y recuerda el elegido. |

Cada fichero de `src/` explica en su cabecera sus atributos, propiedades y partes.

## Diseño: tokens y partes

Todo el aspecto cuelga de variables `--ce-*` (colores, radio, fuentes). Se declaran con
especificidad cero, así que se pisan desde fuera sin pelear:

```css
body { --ce-accent: hotpink; --ce-radius: 0; }
ce-card::part(heading) { text-transform: uppercase; }
```

Por defecto los tokens leen las paletas de `src/core/themes.js` (Spacemacs, Solarized...).
Quien diseña no necesita tocar JavaScript: tokens para lo global, `::part()` para lo concreto.

## El lab

`lab/` es un storybook de bolsillo, brutalista y sin dependencias: cada componente solo, con
sus atributos y datos editables, selector de tema, un hueco para pegar tu CSS y verlo en vivo,
y el snippet listo para copiar.

En local, cualquier servidor estático vale:

```sh
python3 -m http.server 8000   # y abre http://localhost:8000/lab/
```

## Añadir un componente

1. `src/ce-loquesea.js`: extiende `CeElement` de `src/core/dom.js`, estilos con `sheet()`,
   solo tokens `--ce-*`, y documenta atributos y partes en la cabecera.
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

Forma parte del ecosistema [Cohete](https://github.com/pascualmg/cohete). Licencia MIT.
