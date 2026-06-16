const STORAGE_KEY = 'usuarioActual';
const SESSION_KEY = 'losChunosSession';

export const ROLES = {
  cajero: {
    id: 1,
    label: 'Cajero',
    description: 'Gestiona caja, cobros, método de pago, cierre de mesa y anulaciones.',
    home: '/pagos'
  },
  mesero: {
    id: 2,
    label: 'Mesero',
    description: 'Crea pedidos de mesa y envia consumos adicionales al cajero.',
    home: '/pedidos/nuevo'
  },
  cocina: {
    id: 3,
    label: 'Cocina',
    description: 'Consulta pedidos y actualiza su avance de preparación.',
    home: '/pedidos'
  },
  repartidor: {
    id: 4,
    label: 'Repartidor',
    description: 'Registra pagos contra entrega e incidencias de delivery.',
    home: '/delivery'
  },
  despachador: {
    id: 7,
    label: 'Despachador',
    description: 'Despacha pedidos delivery listos hacia el panel del repartidor.',
    home: '/pedidos'
  },
  cliente: {
    id: 6,
    label: 'Usuario general',
    description: 'Simula al cliente que arma un pedido delivery con dirección, GPS y método de pago.',
    home: '/cliente/pedido'
  },
  administrador: {
    id: 5,
    label: 'Administrador',
    description: 'Supervisa ventas, catálogo, historial y todos los módulos.',
    home: '/pedidos'
  }
};

const ROLE_ACCESS = {
  cajero: [
    '/pedidos',
    '/pedidos/nuevo',
    '/pedidos/editar',
    '/pedidos/:id/consumo-caja',
    '/pedidos/:id/historial',
    '/pagos',
    '/pagos/seleccionar',
    '/pagos/comprobante',
    '/pagos/cerrar-mesa',
    '/pagos/historial'
  ],
  mesero: [
    '/pedidos',
    '/pedidos/nuevo',
    '/pedidos/:id/consumo-caja',
    '/pedidos/:id/historial'
  ],
  cocina: [
    '/pedidos',
    '/pedidos/:id/historial'
  ],
  repartidor: [
    '/delivery'
  ],
  despachador: [
    '/pedidos',
    '/pedidos/:id/historial'
  ],
  cliente: [
    '/cliente/pedido'
  ],
  administrador: [
    '*'
  ]
};

const normalizePath = (path) => path.replace(/\/+$/, '') || '/';
const EXACT_ONLY_ROUTES = ['/pedidos', '/pagos', '/productos', '/delivery'];

export const getSession = () => {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw);
    if (!session?.role || !ROLES[session.role]) return null;
    return session;
  } catch {
    return null;
  }
};

export const setSession = (role) => {
  const roleConfig = ROLES[role];
  if (!roleConfig) throw new Error('Rol no válido.');

  const session = {
    role,
    roleLabel: roleConfig.label,
    userId: roleConfig.id,
    createdAt: new Date().toISOString()
  };

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.setItem(STORAGE_KEY, String(roleConfig.id));
  return session;
};

export const clearSession = () => {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(STORAGE_KEY);
};

export const getHomeForRole = (role) => ROLES[role]?.home || '/login';

export const isPathAllowedForRole = (role, path) => {
  const access = ROLE_ACCESS[role] || [];
  if (access.includes('*')) return true;

  const normalized = normalizePath(path);
  return access.some(route => {
    if (route.includes(':id')) {
      const prefix = route.split('/:id')[0];
      const suffix = route.split(':id')[1];
      return normalized.startsWith(prefix + '/') && normalized.endsWith(suffix);
    }

    if (normalized === route) return true;
    if (EXACT_ONLY_ROUTES.includes(route)) return false;
    return normalized.startsWith(`${route}/`);
  });
};

export const getUsuarioActual = () => {
  const session = getSession();
  if (session?.userId) return Number(session.userId);

  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && Number(stored) > 0) return Number(stored);

  const entered = window.prompt('Ingrese el ID del usuario operador para registrar la acción:');
  if (!entered || Number(entered) <= 0) {
    throw new Error('Debe configurar un usuario operador válido.');
  }

  localStorage.setItem(STORAGE_KEY, String(Number(entered)));
  return Number(entered);
};

export const getStoredUsuarioActual = () => localStorage.getItem(STORAGE_KEY) || '';

export const setUsuarioActual = (value) => {
  if (!value) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, String(Number(value)));
};
