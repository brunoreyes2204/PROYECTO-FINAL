// Server-Sent Events: mandamos datos al navegador en tiempo real
const clientes = new Set();

// Registra un navegador que se conecta a /api/stream
export function agregarCliente(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write('retry: 3000\n\n');
  clientes.add(res);

  // Cuando el navegador se va lo quitamos de la lista
  req.on('close', () => clientes.delete(res));
}

// Manda un evento a todos los navegadores conectados
export function enviar(evento, datos) {
  const mensaje = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
  clientes.forEach((res) => res.write(mensaje));
}

// Un comentario cada 25 s para que la conexion no se cierre sola
setInterval(() => {
  clientes.forEach((res) => res.write(': ping\n\n'));
}, 25000).unref();
