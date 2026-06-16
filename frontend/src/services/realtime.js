import { useEffect, useRef, useState } from 'react';
import api from './api';

const PEDIDO_EVENT_PREFIXES = [
  'PEDIDO',
  'DETALLE_COCINA',
  'CONSUMO',
  'QR_DELIVERY',
  'DELIVERY',
  'PAGO',
  'FACTURA',
  'INCIDENCIA',
  'CIERRE',
  'COCINA',
  'METODO_PAGO'
];

const buildRealtimeUrl = () => {
  const apiBase = api.defaults.baseURL || `${window.location.protocol}//${window.location.hostname}:3000/api`;
  return `${apiBase.replace(/\/$/, '')}/eventos`;
};

export const isPedidoRealtimeEvent = (tipo = '') => (
  PEDIDO_EVENT_PREFIXES.some(prefix => tipo.startsWith(prefix))
);

export const isProductoRealtimeEvent = (tipo = '') => tipo.startsWith('PRODUCTO');

export const useRealtimeUpdates = (onEvent, enabled = true) => {
  const handlerRef = useRef(onEvent);
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled || !window.EventSource) return undefined;

    const source = new EventSource(buildRealtimeUrl());

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data);
        if (event.tipo !== 'PING_TIEMPO_REAL' && event.tipo !== 'CONEXION_TIEMPO_REAL') {
          setLastEvent(event);
        }
        handlerRef.current?.(event);
      } catch {
        setConnected(false);
      }
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [enabled]);

  return { connected, lastEvent };
};
