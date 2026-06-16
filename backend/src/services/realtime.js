const clients = new Set();
let heartbeat = null;

const writeEvent = (res, event) => {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
};

const realtimeHandler = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client = {
    id: Date.now() + Math.random(),
    res
  };

  clients.add(client);
  writeEvent(res, {
    tipo: 'CONEXION_TIEMPO_REAL',
    fecha: new Date().toISOString(),
    payload: { message: 'Canal de tiempo real conectado.' }
  });

  req.on('close', () => {
    clients.delete(client);
  });
};

const emitirEvento = (tipo, payload = {}) => {
  const event = {
    tipo,
    fecha: new Date().toISOString(),
    payload
  };

  for (const client of clients) {
    writeEvent(client.res, event);
  }
};

const iniciarHeartbeatTiempoReal = () => {
  if (heartbeat) return;
  heartbeat = setInterval(() => {
    emitirEvento('PING_TIEMPO_REAL');
  }, 30000);
};

module.exports = {
  realtimeHandler,
  emitirEvento,
  iniciarHeartbeatTiempoReal
};
