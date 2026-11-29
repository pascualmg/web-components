// Las "historias" del laboratorio: cada componente con sus atributos de ejemplo.
// Añadir un componente al lab = añadir un objeto aquí. Nada más.
//
//   tag      etiqueta del componente
//   file     fichero en src/ (para el snippet de import)
//   about    una frase
//   attrs    atributos editables y su valor de ejemplo (true/false = atributo booleano)
//   slot     HTML de dentro (editable)
//   data     datos por propiedad (editable como JSON)
export const stories = [
    {
        tag: 'pm-card',
        file: 'pm-card.js',
        about: 'Tarjeta con icono, título, texto libre y enlace "Leer más".',
        attrs: { icon: '🧗', heading: 'El arnés, primero', href: 'https://pascualmg.dev/blog/pascual/autonix-un-comando-todo-el-legacy-cero-demonios', more: 'Leer más', featured: true },
        slot: 'Antes de tocar una línea, el sistema entero corriendo en local con un comando.',
    },
    {
        tag: 'pm-latest-posts',
        file: 'pm-latest-posts.js',
        about: 'Los últimos posts de un blog Cohete, en vivo desde su API.',
        attrs: { limit: '3', author: '', heading: 'Lo último del blog' },
    },
    {
        tag: 'pm-faces',
        file: 'pm-faces.js',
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
        tag: 'pm-modal',
        file: 'pm-modal.js',
        about: 'Botón que abre un <dialog> nativo. Esc y clic fuera cierran.',
        attrs: { 'button-text': 'Abrir el modal' },
        slot: '<div style="padding:32px"><h2>Hola 👋</h2><p>Contenido libre dentro del modal.</p></div>',
    },
    {
        tag: 'pm-theme-toggle',
        file: 'pm-theme-toggle.js',
        about: 'Botón que rota entre los temas y recuerda el elegido. Aquí, en línea.',
        attrs: { inline: true },
    },
    {
        tag: 'pm-chat',
        file: 'pm-chat.js',
        about: 'Chat en tiempo real por WebSocket. Aquí, en línea y contra el servidor público de demo.',
        attrs: { url: 'wss://ws.pascualmg.dev/', heading: 'Chat', placeholder: 'Escribe un mensaje...', name: '', floating: false },
    },
    {
        tag: 'pm-share',
        file: 'pm-share.js',
        about: 'Botones para compartir (LinkedIn, X, WhatsApp, correo, copiar y la hoja nativa del móvil).',
        attrs: { url: 'https://pascualmg.dev/blog/pascual/cqrs-sin-humo-con-un-ejemplo-real-en-cohete', text: 'CQRS sin humo', heading: 'Comparte este post' },
    },
    {
        tag: 'pm-repos',
        file: 'pm-repos.js',
        about: 'Repos públicos de GitHub en tarjetas. Con only= los eliges y ordenas a mano.',
        attrs: { user: 'pascualmg', limit: '6', only: 'cohete,cohete-framework,symfony-command-ui,web-components,claude-doom,zellij-pro', heading: 'En GitHub' },
    },
];
