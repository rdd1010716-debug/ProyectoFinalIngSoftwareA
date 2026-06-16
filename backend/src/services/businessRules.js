const ROLES = {
  CAJERO: 1,
  MESERO: 2,
  COCINA: 3,
  REPARTIDOR: 4,
  ADMINISTRADOR: 5,
  CLIENTE: 6,
  DESPACHADOR: 7
};

const ESTADOS_FINALIZADOS = ['ENTREGADO', 'CERRADO', 'CANCELADO', 'PAGADO', 'INCIDENCIA'];
const ESTADOS_NO_VIGENTES = ['CERRADO', 'CANCELADO', 'PAGADO', 'INCIDENCIA'];
const ESTADOS_COBRABLES = ['LISTO', 'ENTREGADO', 'CERRADO'];

const TRANSICIONES_POR_ROL = {
  [ROLES.COCINA]: {
    REGISTRADO: ['EN_PREPARACION'],
    ENVIADO_COCINA: ['EN_PREPARACION'],
    EN_PREPARACION: ['LISTO']
  },
  [ROLES.MESERO]: {
    LISTO: ['ENTREGADO']
  },
  [ROLES.ADMINISTRADOR]: {
    REGISTRADO: ['ENVIADO_COCINA', 'EN_PREPARACION', 'CANCELADO'],
    ENVIADO_COCINA: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['LISTO', 'CANCELADO'],
    LISTO: ['ENTREGADO', 'CANCELADO']
  }
};

const getAllowedTransitions = (usuarioActual, estadoActual) => {
  const reglasRol = TRANSICIONES_POR_ROL[Number(usuarioActual)] || {};
  return reglasRol[estadoActual] || [];
};

const validarPedidoVigenteParaCambio = (pedido) => {
  if (ESTADOS_NO_VIGENTES.includes(pedido.estado) || pedido.cerrado || pedido.facturado) {
    throw new Error('El pedido no esta vigente para cambiar de estado.');
  }
};

const validarTransicionEstado = (pedido, nuevoEstado, usuarioActual) => {
  validarPedidoVigenteParaCambio(pedido);

  if (pedido.estado === nuevoEstado) {
    throw new Error(`El pedido ya se encuentra en estado ${nuevoEstado}.`);
  }

  const permitidos = getAllowedTransitions(usuarioActual, pedido.estado);
  if (!permitidos.includes(nuevoEstado)) {
    throw new Error(`Transicion no permitida: ${pedido.estado} -> ${nuevoEstado}. No se permiten retrocesos ni saltos de fase.`);
  }
};

const validarPedidoCobrable = (pedido, metodoPago) => {
  if (!ESTADOS_COBRABLES.includes(pedido.estado)) {
    throw new Error('El pedido debe estar LISTO, ENTREGADO o CERRADO antes de registrar el pago.');
  }

  if (Number(pedido.total) <= 0) {
    throw new Error('El pedido no tiene un monto total válido para cobro.');
  }

  if (!pedido.metodo_pago_seleccionado) {
    throw new Error('Debe seleccionar formalmente el método de pago antes de registrar el cobro.');
  }

  if (pedido.metodo_pago_seleccionado !== metodoPago) {
    throw new Error(`El método seleccionado es ${pedido.metodo_pago_seleccionado}. No corresponde registrar pago ${metodoPago}.`);
  }
};

const validarReferenciaQr = (referencia) => {
  const value = String(referencia || '').trim();
  if (!/^QR-[A-Z0-9-]{8,}$/i.test(value)) {
    throw new Error('La referencia QR debe ser unica y tener formato QR-XXXXXXXX.');
  }
  return value.toUpperCase();
};

const validarDatosFactura = ({ nit_ci, razon_social }) => {
  const nit = String(nit_ci || '').trim();
  const razon = String(razon_social || '').trim();

  if (!/^[0-9]{5,15}$/.test(nit)) {
    throw new Error('NIT/CI inválido. Debe contener entre 5 y 15 dígitos.');
  }

  if (razon.length < 3 || razon.length > 120) {
    throw new Error('Razón social inválida. Debe tener entre 3 y 120 caracteres.');
  }

  return { nit_ci: nit, razon_social: razon };
};

module.exports = {
  ROLES,
  ESTADOS_FINALIZADOS,
  ESTADOS_COBRABLES,
  getAllowedTransitions,
  validarPedidoVigenteParaCambio,
  validarTransicionEstado,
  validarPedidoCobrable,
  validarReferenciaQr,
  validarDatosFactura
};
