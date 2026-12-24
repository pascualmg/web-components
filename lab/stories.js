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

export const stories = [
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
];
