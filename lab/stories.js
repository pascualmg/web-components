// Las "historias" del laboratorio: cada componente con sus atributos de ejemplo.
// Añadir un componente al lab = añadir un objeto aquí. Nada más.
//
//   tag      etiqueta del componente
//   file     fichero en src/ (para el snippet de import)
//   nombre   el nombre en cristiano (portada)
//   about    una frase
//   attrs    atributos editables y su valor de ejemplo (true/false = atributo booleano)
//   slot     HTML de dentro (editable)
//   data     datos por propiedad (editable como JSON)
//   prop     en qué propiedad entran los datos (por defecto «data»)

// un día de trabajo, contado como árbol: es el ejemplo del árbol y de la línea de tiempo
export const dia = [
    { id: 'dia', nombre: 'un día en el enjambre', estado: 'en marcha' },
    { id: 'web', padre: 'dia', nombre: 'portfolio nuevo', estado: 'hecho', quien: 'portfolio', plegado: true },
    { id: 'logo', padre: 'web', nombre: 'diseño y logotipo', estado: 'hecho' },
    { id: 'pildoras', padre: 'web', nombre: 'las píldoras salen de un JSON', estado: 'hecho' },
    { id: 'arbol', padre: 'dia', nombre: 'el árbol de tareas', estado: 'en marcha', quien: 'ambrosio' },
    { id: 'linea', padre: 'arbol', nombre: 'línea de tiempo', estado: 'hecho', que: 'Cuenta lo que ya había pasado y sigue en vivo.' },
    { id: 'movil', padre: 'arbol', nombre: 'pensado para el móvil', estado: 'hecho' },
    { id: 'emacs', padre: 'arbol', nombre: 'lo mismo en Emacs, sobre el .org', estado: 'en espera', espera: 'más adelante' },
    { id: 'video', padre: 'dia', nombre: 'el siguiente vídeo', estado: 'te toca', pregunta: '¿Qué enseñamos?', opciones: ['El árbol', 'Las caras'], haz: 'Elegir qué se enseña en el vídeo' },
];

const hace = (min) => Date.now() - min * 60000;

// un viaje inventado: es el ejemplo del plan y de sus piezas
export const viaje = [
    { id: 'viaje', nombre: 'un viaje a la montaña', estado: 'en marcha' },
    { id: 'llegar', padre: 'viaje', nombre: 'cómo llegar', estado: 'hecho' },
    { id: 'billetes', padre: 'llegar', nombre: 'billetes de tren', estado: 'hecho' },
    { id: 'bus', padre: 'llegar', nombre: 'mirar el autobús del valle', estado: 'hecho' },
    { id: 'dormir', padre: 'viaje', nombre: 'dónde dormir', estado: 'te toca', pregunta: '¿Refugio o casa rural?', opciones: ['Refugio', 'Casa rural'] },
    { id: 'mochila', padre: 'viaje', nombre: 'la mochila', estado: 'en marcha' },
    { id: 'botas', padre: 'mochila', nombre: 'domar las botas', estado: 'en marcha' },
    { id: 'saco', padre: 'mochila', nombre: 'pedir prestado un saco', estado: 'en espera', espera: 'a que lo devuelvan' },
    { id: 'mapa', padre: 'mochila', nombre: 'imprimir el mapa' },
];
const pasado = [
    { cuando: hace(60 * 26), tipo: 'nueva', id: 'mochila', nombre: 'la mochila' },
    { cuando: hace(60 * 25), tipo: 'estado', id: 'billetes', nombre: 'billetes de tren', a: 'hecho' },
    { cuando: hace(190), tipo: 'estado', id: 'bus', nombre: 'mirar el autobús del valle', a: 'hecho' },
    { cuando: hace(80), tipo: 'estado', id: 'saco', nombre: 'pedir prestado un saco', a: 'en espera' },
    { cuando: hace(35), tipo: 'estado', id: 'botas', nombre: 'domar las botas', a: 'en marcha' },
];


export const cabana = `* La cabaña
** Cimientos
*** DONE medir el terreno
*** DONE encargar la piedra
*** DONE nivelar
** Muros
*** DONE levantar el del norte
*** NEXT levantar el del sur
*** TODO huecos de ventana
** Tejado
*** TOCA teja o chapa
*** WAITING las vigas
*** TODO aislante
** Agua
*** NEXT buscar el pozo
*** TODO la fosa
** Luz
*** DONE pedir el alta
*** WAITING el electricista
** Huerta
*** TODO vallar
*** TODO bancales
`;

export const stories = [
    {
        id: 'compra',
        tag: 'pm-hilo',
        file: 'pm-hilo.js',
        nombre: 'La lista de la compra',
        about: 'Se apunta en un segundo, se tacha con el pulgar y la semana que viene se vuelve a empezar. Se guarda sola. A pantalla completa en compra.html.',
        attrs: { vista: 'lista', memoria: 'lab-compra' },
        slot: '<ul><li>Papel del culo</li><li>Fruta y verdura<ul><li>Tomates</li><li>Plátanos</li><li>Cebollas</li></ul></li><li>Nevera<ul><li>Leche</li><li>Huevos</li><li>Yogures</li></ul></li><li>Despensa<ul><li>Café</li><li>Arroz</li></ul></li><li>Casa<ul><li>Lavavajillas</li></ul></li></ul>',
    },
    {
        tag: 'pm-tree',
        file: 'pm-tree.js',
        nombre: 'Árbol de tareas',
        about: 'De la lista de la compra al plan de un proyecto. Se contesta, se ordena y se añade desde el móvil, y avisa de todo.',
        attrs: { compacto: true, barra: true, anadir: true, comentable: true, editable: false, tema: '' },
        data: dia,
    },
    {
        tag: 'pm-timeline',
        file: 'pm-timeline.js',
        nombre: 'Línea de tiempo',
        about: 'Lo que va pasando en un árbol (o en cualquier flujo de RxJS), de lo más nuevo a lo más viejo.',
        attrs: { max: '8', tema: '', de: '' },
        prop: 'eventos',
        data: [
            { cuando: hace(4), tipo: 'respuesta', nombre: 'el siguiente vídeo', texto: 'El árbol', yo: true },
            { cuando: hace(35), tipo: 'estado', nombre: 'la línea de tiempo', a: 'hecho' },
            { cuando: hace(80), tipo: 'nueva', nombre: 'lo mismo en Emacs' },
            { cuando: hace(190), texto: 'El portfolio nuevo es la portada' },
        ],
    },
    {
        tag: 'pm-hilo',
        file: 'pm-hilo.js',
        nombre: 'Hilo: árbol, tiempo y memoria',
        about: 'El árbol, su línea de tiempo y su memoria en una pieza. Toca una tarea y se señala su historia; toca un suceso y se abre su tarea. Sale y entra en .org y JSON.',
        attrs: { compacto: true, barra: true, anadir: true, comentable: true, editable: false, max: '8', memoria: '', tema: '' },
        data: { nodos: viaje, sucesos: pasado },
    },
    {
        id: 'hexagonos',
        tag: 'pm-hilo',
        file: 'pm-hilo.js',
        nombre: 'El árbol en panal',
        about: 'Lo más importante en el centro y cada rama junto a su madre: de un vistazo, qué falta. Toca uno; arriba se cambia entre Árbol y Panal.',
        attrs: { vista: 'hexagonos', editable: true, compacto: true, tema: '' },
        slot: '<pre>' + cabana + '</pre>',
    },
    {
        id: 'compra-hexagonos',
        tag: 'pm-hilo',
        file: 'pm-hilo.js',
        nombre: 'La compra en panal',
        about: 'La misma lista de la compra, vista como mapa: cada sección es una isla que se llena.',
        attrs: { vista: 'hexagonos', editable: true, memoria: 'lab-compra' },
        slot: '<ul><li>Papel del culo</li><li>Fruta y verdura<ul><li>Tomates</li><li>Plátanos</li><li>Cebollas</li></ul></li><li>Nevera<ul><li>Leche</li><li>Huevos</li><li>Yogures</li></ul></li><li>Despensa<ul><li>Café</li><li>Arroz</li></ul></li><li>Casa<ul><li>Lavavajillas</li></ul></li></ul>',
    },
    {
        tag: 'pm-tally',
        file: 'pm-tally.js',
        nombre: 'Recuento',
        about: 'Cuánto va hecho y cuántas tareas hay en cada estado. Toca un estado y va a la siguiente.',
        attrs: { de: '' },
        slot: '<pm-tree compacto><script type="text/org">\n* montar la estantería\n** DONE desembalar\n** DONE contar tornillos\n** NEXT atornillar los lados\n** TOCA elegir la pared\n** TODO colgarla\n</script></pm-tree>',
    },
    {
        tag: 'pm-fold',
        file: 'pm-fold.js',
        nombre: 'Plegar y desplegar',
        about: 'Dos botones que pliegan o despliegan todo un árbol, una línea de tiempo o un plan.',
        attrs: { de: '', rama: '' },
        slot: '<pm-tree compacto><script type="text/org">\n* la compra\n** fruta\n*** manzanas\n*** DONE peras\n** despensa\n*** arroz\n*** DONE aceite\n</script></pm-tree>',
    },
    {
        tag: 'pm-hex',
        file: 'pm-hex.js',
        nombre: 'Estado',
        about: 'El hexágono del árbol, suelto: pendiente, en marcha, en espera, te toca o hecho.',
        attrs: { estado: 'te toca', mudo: false },
        slot: 'elegir la pared',
    },
    {
        tag: 'pm-card',
        file: 'pm-card.js',
        nombre: 'Tarjeta',
        about: 'Tarjeta con icono, título, texto libre y enlace "Leer más".',
        attrs: { icon: '🧗', heading: 'El arnés, primero', href: 'https://pascualmg.dev/blog/pascual/autonix-un-comando-todo-el-legacy-cero-demonios', more: 'Leer más', featured: true },
        slot: 'Antes de tocar una línea, el sistema entero corriendo en local con un comando.',
    },
    {
        tag: 'pm-faces',
        file: 'pm-faces.js',
        nombre: 'Río de caras',
        about: 'Un río de caras flotando. Al pasar por una, su nombre y su frase.',
        attrs: { heading: 'Hall of the fame', height: '220', speed: '48', direction: 'rtl' },
        data: [
            { github: 'torvalds', voto: 8 },
            { github: 'gvanrossum', voto: 7 },
            { nombre: 'Ada Lovelace', frase: 'El primer programa de la historia', voto: 6 },
            { nombre: 'Grace Hopper', frase: 'Es más fácil pedir perdón que permiso', voto: 5 },
        ],
    },
    {
        tag: 'pm-latest-posts',
        file: 'pm-latest-posts.js',
        nombre: 'Últimos posts',
        about: 'Los últimos posts de un blog Cohete, en vivo desde su API.',
        attrs: { limit: '3', author: '', heading: 'Lo último del blog' },
    },
    {
        tag: 'pm-repos',
        file: 'pm-repos.js',
        nombre: 'Repos de GitHub',
        about: 'Repos públicos de GitHub en tarjetas. Con only= los eliges y ordenas a mano.',
        attrs: { user: 'pascualmg', limit: '4', only: 'cohete,cohete-framework,web-components,symfony-command-ui', heading: 'En GitHub' },
    },
    {
        tag: 'pm-chat',
        file: 'pm-chat.js',
        nombre: 'Chat en vivo',
        about: 'Chat en tiempo real por WebSocket. Aquí, en línea y contra el servidor público de demo.',
        attrs: { url: 'wss://ws.pascualmg.dev/', heading: 'Chat', placeholder: 'Escribe un mensaje...', name: '', floating: false },
    },
    {
        tag: 'pm-share',
        file: 'pm-share.js',
        nombre: 'Compartir',
        about: 'Botones para compartir (LinkedIn, X, WhatsApp, correo, copiar y la hoja nativa del móvil).',
        attrs: { url: 'https://pascualmg.dev/blog/pascual/cqrs-sin-humo-con-un-ejemplo-real-en-cohete', text: 'CQRS sin humo', heading: 'Comparte este post' },
    },
    {
        tag: 'pm-persist',
        file: 'pm-persist.js',
        nombre: 'Memoria',
        about: 'Le da memoria a otro componente. Marca una tarea y recarga: se acuerda. Aquí envuelve a un pm-tree.',
        attrs: { clave: 'laboratorio', mudo: false },
        slot: '<pm-tree editable><script type="application/json">[{"id":"1","nombre":"Mudanza"},{"id":"2","padre":"1","nombre":"Cajas","estado":"hecho"},{"id":"3","padre":"1","nombre":"Furgoneta"}]</script></pm-tree>',
    },
    {
        tag: 'pm-matrix',
        file: 'pm-matrix.js',
        nombre: 'Matrix',
        about: 'La página se vuelve lluvia de signos y luego vuelve intacta. Animación a pantalla completa; se sale con un toque o con Escape. Con «konami», también con el código Konami.',
        attrs: { konami: false },
        slot: '<button>Entrar en la Matrix</button>',
    },
    {
        tag: 'pm-modal',
        file: 'pm-modal.js',
        nombre: 'Modal',
        about: 'Botón que abre un <dialog> nativo. Esc y clic fuera cierran.',
        attrs: { 'button-text': 'Abrir el modal' },
        slot: '<div style="padding:32px"><h2>Hola 👋</h2><p>Contenido libre dentro del modal.</p></div>',
    },
    {
        tag: 'pm-theme-toggle',
        file: 'pm-theme-toggle.js',
        nombre: 'Cambiar de tema',
        about: 'Botón que rota entre los temas y recuerda el elegido. Aquí, en línea.',
        attrs: { inline: true },
    },
    {
        tag: 'pm-theme-cubes',
        file: 'pm-theme-cubes.js',
        nombre: 'Temas en cubos',
        about: 'Todos los temas a la vista, un cubo por tema. Se elige con un toque y se recuerda.',
        attrs: {},
    },
];
