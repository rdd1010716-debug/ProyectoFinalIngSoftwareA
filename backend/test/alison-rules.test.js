const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ROLES,
  getAllowedTransitions,
  validarTransicionEstado,
  validarPedidoCobrable,
  validarReferenciaQr,
  validarDatosFactura
} = require('../src/services/businessRules');

const pedido = (estado, extra = {}) => ({
  estado,
  total: 100,
  cerrado: false,
  facturado: false,
  metodo_pago_seleccionado: 'EFECTIVO',
  ...extra
});

test('HU-PED-04: cocina solo avanza preparacion y no puede saltar a entregado', () => {
  assert.deepEqual(getAllowedTransitions(ROLES.COCINA, 'ENVIADO_COCINA'), ['EN_PREPARACION']);
  assert.doesNotThrow(() => validarTransicionEstado(pedido('ENVIADO_COCINA'), 'EN_PREPARACION', ROLES.COCINA));
  assert.throws(
    () => validarTransicionEstado(pedido('ENVIADO_COCINA'), 'ENTREGADO', ROLES.COCINA),
    /Transicion no permitida/
  );
});

test('HU-PED-04: mesero entrega mesas listas y despachador no cambia estado manualmente', () => {
  assert.doesNotThrow(() => validarTransicionEstado(pedido('LISTO'), 'ENTREGADO', ROLES.MESERO));
  assert.throws(
    () => validarTransicionEstado(pedido('LISTO'), 'ENTREGADO', ROLES.DESPACHADOR),
    /Transicion no permitida/
  );
});

test('HU-PED-04: no se permiten retrocesos ni cambios en pedidos no vigentes', () => {
  assert.throws(
    () => validarTransicionEstado(pedido('LISTO'), 'EN_PREPARACION', ROLES.ADMINISTRADOR),
    /Transicion no permitida/
  );
  assert.throws(
    () => validarTransicionEstado(pedido('CANCELADO'), 'EN_PREPARACION', ROLES.ADMINISTRADOR),
    /no esta vigente/
  );
});

test('HU-PAG-01/HU-PAG-02: pago exige estado cobrable y metodo seleccionado', () => {
  assert.doesNotThrow(() => validarPedidoCobrable(pedido('LISTO'), 'EFECTIVO'));
  assert.doesNotThrow(() => validarPedidoCobrable(pedido('CERRADO'), 'EFECTIVO'));
  assert.throws(() => validarPedidoCobrable(pedido('REGISTRADO'), 'EFECTIVO'), /LISTO, ENTREGADO o CERRADO/);
  assert.throws(() => validarPedidoCobrable(pedido('LISTO', { metodo_pago_seleccionado: null }), 'EFECTIVO'), /seleccionar formalmente/);
  assert.throws(() => validarPedidoCobrable(pedido('LISTO', { metodo_pago_seleccionado: 'QR' }), 'EFECTIVO'), /método seleccionado/);
});

test('HU-PAG-05/HU-PAG-06: QR y datos fiscales tienen validacion formal', () => {
  assert.equal(validarReferenciaQr('qr-ped-12345678'), 'QR-PED-12345678');
  assert.throws(() => validarReferenciaQr('abc'), /formato QR/);

  assert.deepEqual(
    validarDatosFactura({ nit_ci: '1234567', razon_social: 'Cliente Final' }),
    { nit_ci: '1234567', razon_social: 'Cliente Final' }
  );
  assert.throws(() => validarDatosFactura({ nit_ci: '12A', razon_social: 'Cliente' }), /NIT\/CI inválido/);
  assert.throws(() => validarDatosFactura({ nit_ci: '1234567', razon_social: 'AB' }), /Razón social inválida/);
});
