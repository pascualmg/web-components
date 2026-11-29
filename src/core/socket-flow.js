// El socket es un FLUJO: una fuente que emite eventos en el tiempo y que alguien escucha
// hasta que se da de baja. Sin RxJS: un flujo es solo una función que recibe un observador
// y devuelve su "unsubscribe". Todo lo demás (reconexión, limpieza) vive aquí dentro.
//
//   const flow = socketFlow(url, { maxRetries: 10, baseDelay: 1000, maxDelay: 15000 });
//   const stop = flow.subscribe({
//       status(connected) {},      // true al abrir, false al caer
//       message(data) {},          // cada mensaje recibido (string)
//       giveUp() {},               // agotados los reintentos
//   });
//   flow.send('hola');             // false si no hay conexión
//   stop();                        // cierra el socket y cancela timers; no reconecta
//
// Reconexión con backoff exponencial: baseDelay * 2^intento (tope maxDelay). Al conectar
// bien, el contador de intentos vuelve a cero.
export function socketFlow(url, { maxRetries = 10, baseDelay = 1000, maxDelay = 15000 } = {}) {
    let ws = null;
    let timer = null;
    let attempts = 0;
    let observer = null;

    const open = () => {
        let socket;
        try { socket = new WebSocket(url); } catch { observer?.giveUp?.(); return; }
        ws = socket;
        socket.onopen = () => { attempts = 0; observer?.status?.(true); };
        socket.onmessage = (e) => observer?.message?.(e.data);
        socket.onerror = () => { /* el detalle llega en onclose */ };
        socket.onclose = () => {
            if (ws !== socket) return;          // un socket viejo, ya descartado
            ws = null;
            observer?.status?.(false);
            if (!observer) return;
            if (attempts >= maxRetries) { observer.giveUp?.(); return; }
            const wait = Math.min(maxDelay, baseDelay * 2 ** attempts++);
            timer = setTimeout(open, wait);
        };
    };

    return {
        subscribe(obs) {
            observer = obs;
            open();
            return () => {
                observer = null;
                clearTimeout(timer);
                const s = ws; ws = null;
                if (s) { s.onclose = s.onmessage = s.onopen = null; s.close(1000); }
            };
        },
        send(text) {
            if (ws?.readyState !== WebSocket.OPEN) return false;
            ws.send(text);
            return true;
        },
    };
}
