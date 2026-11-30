import { EstadoComprobanteDespacho } from "../../../../shared/enums/venta-mineral/estado-comprobante-despacho";
import type { ComprobanteDespachoItem } from "../../service/venta-mineral.responses";
import { round2 } from "../forms/calculos-despacho";

/**
 * Saldo pendiente de un comprobante: lo que falta por pagar.
 *
 * Cuando el comprobante es autodetraible se paga el total completo sin
 * separar detraccion; de lo contrario, el neto y la detraccion se miden por
 * separado.
 */
export const pendientesComprobante = (
  comprobante: ComprobanteDespachoItem,
): { neto: number; detraccion: number } => {
  if (comprobante.es_autodetraible) {
    return {
      neto: Math.max(
        0,
        round2(Number(comprobante.total) - Number(comprobante.avance_neto)),
      ),
      detraccion: 0,
    };
  }

  return {
    neto: Math.max(
      0,
      round2(
        Number(comprobante.neto_a_pagar) - Number(comprobante.avance_neto),
      ),
    ),
    detraccion: Math.max(
      0,
      round2(
        Number(comprobante.monto_detraccion_soles) -
          Number(comprobante.avance_detraccion),
      ),
    ),
  };
};

/**
 * El comprobante tiene saldo pendiente: admite un pago.
 * Si el estado ya es Pagado, nunca permite registrar mas pagos.
 */
export const tieneSaldoPendiente = (comprobante: ComprobanteDespachoItem) => {
  if (comprobante.estado === EstadoComprobanteDespacho.Pagado) return false;
  const { neto, detraccion } = pendientesComprobante(comprobante);
  return neto > 0.01 || detraccion > 0.01;
};

/** Color del estado del comprobante. */
export const colorEstadoComprobante = (estado: EstadoComprobanteDespacho) => {
  if (estado === EstadoComprobanteDespacho.Pagado) return "green";
  if (estado === EstadoComprobanteDespacho.EnProcesoPago) return "yellow";
  return "gray";
};
