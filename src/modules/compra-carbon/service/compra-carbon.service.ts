import { api } from "../../../service/_api";
import type { IRespuesta } from "../../../shared/interfaces/_response";
import type {
  ActualizarCargaRequest,
  ActualizarCompraCarbonRequest,
  ActualizarComprobanteCompraPayload,
  ActualizarPagoProveedorPayload,
  ActualizarPagoTransportePayload,
  CrearCompraCarbonRequest,
  CargaFormItem,
  RegistrarComprobanteProveedorPayload,
  RegistrarPagoProveedorPayload,
  RegistrarComprobanteTransportePayload,
  RegistrarPagoTransportePayload,
} from "./compra-carbon.requests";
import type {
  CompraCarbonResumen,
  CompraCarbonDetalleResponse,
  RespuestaRegistrarComprobanteProveedor,
  RespuestaRegistrarPagoProveedor,
  RespuestaRegistrarComprobanteTransporte,
  RespuestaRegistrarPagoTransporte,
  RES_ReporteControlCompras,
} from "./compra-carbon.responses";

const PATH = "/compras-carbon";

export const CompraCarbonService = {
  getCompras: async (filters?: {
    filtros?: string;
    id_empresa?: number;
    id_proveedor?: number;
    mes?: number;
    anio?: number;
  }): Promise<IRespuesta<CompraCarbonResumen[]>> => {
    const { data } = await api.get<IRespuesta<CompraCarbonResumen[]>>(PATH, {
      params: filters,
    });
    return data;
  },

  /**
   * Reporte "Registro de Compras" (Control de Compras) de un año: todas las
   * cargas que ingresaron al almacén en ese año, con comprobantes y pagos.
   */
  getReporteControlCompras: async (
    anio: number,
  ): Promise<IRespuesta<RES_ReporteControlCompras>> => {
    const { data } = await api.get<IRespuesta<RES_ReporteControlCompras>>(
      `${PATH}/reporte`,
      { params: { anio } },
    );
    return data;
  },

  getCompraConDetalles: async (
    idCompraCarbon: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.get<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}`,
    );
    return data;
  },

  crearCompra: async (
    payload: CrearCompraCarbonRequest,
  ): Promise<IRespuesta<CompraCarbonResumen>> => {
    const { data } = await api.post<IRespuesta<CompraCarbonResumen>>(
      PATH,
      payload,
    );
    return data;
  },

  /**
   * Edita la cabecera de una compra existente. El backend rechaza si la
   * compra esta Pagado, Cerrado o Anulado.
   */
  actualizarCompra: async (
    idCompraCarbon: number,
    payload: ActualizarCompraCarbonRequest,
  ): Promise<IRespuesta<CompraCarbonResumen>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonResumen>>(
      `${PATH}/${idCompraCarbon}`,
      payload,
    );
    return data;
  },

  /**
   * Edita una carga individual. El backend rechaza si la carga esta Anulada,
   * tiene comprobante/pago asignado, o la cabecera esta Pagado/Cerrado/Anulado.
   * Si cambian campos stock-affecting (id_almacen_empresa_llegada,
   * id_tipo_carbon, cantidad), el backend revierte y reaplica el movimiento
   * de stock + kardex en una sola transaccion.
   */
  actualizarCarga: async (
    idCompraCarbon: number,
    idCarga: number,
    payload: ActualizarCargaRequest,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/cargas/${idCarga}`,
      payload,
    );
    return data;
  },

  registrarCargas: async (
    idCompraCarbon: number,
    cargas: CargaFormItem[],
  ): Promise<IRespuesta<{ ids_cargas: number[] }>> => {
    const formData = new FormData();

    const cargasLimpias = cargas.map((c, i) => {
      if (c.archivos && c.archivos.length > 0) {
        c.archivos.forEach((file) => {
          formData.append(`evidencias_${i}[]`, file);
        });
      }
      // Excluimos `archivos` del payload porque viaja aparte como FormData.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { archivos, ...resto } = c;
      return resto;
    });

    formData.append("cargas", JSON.stringify(cargasLimpias));

    const { data } = await api.post<IRespuesta<{ ids_cargas: number[] }>>(
      `${PATH}/${idCompraCarbon}/cargas`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return data;
  },

  cerrarCompra: async (idCompraCarbon: number): Promise<IRespuesta<null>> => {
    const { data } = await api.post<IRespuesta<null>>(
      `${PATH}/${idCompraCarbon}/cerrar`,
    );
    return data;
  },

  anularCompra: async (idCompraCarbon: number): Promise<IRespuesta<null>> => {
    const { data } = await api.post<IRespuesta<null>>(
      `${PATH}/${idCompraCarbon}/anular`,
    );
    return data;
  },

  eliminarCompra: async (idCompraCarbon: number): Promise<IRespuesta<null>> => {
    const { data } = await api.delete<IRespuesta<null>>(
      `${PATH}/${idCompraCarbon}`,
    );
    return data;
  },

  eliminarCarga: async (
    idCompraCarbon: number,
    idCarga: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.delete<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/cargas/${idCarga}`,
    );
    return data;
  },

  actualizarComprobanteProveedor: async (
    idCompraCarbon: number,
    idComprobante: number,
    payload: ActualizarComprobanteCompraPayload,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/comprobantes-proveedor/${idComprobante}`,
      payload,
    );
    return data;
  },

  eliminarComprobanteProveedor: async (
    idCompraCarbon: number,
    idComprobante: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.delete<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/comprobantes-proveedor/${idComprobante}`,
    );
    return data;
  },

  actualizarComprobanteTransporte: async (
    idCompraCarbon: number,
    idComprobante: number,
    payload: ActualizarComprobanteCompraPayload,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/comprobantes-transporte/${idComprobante}`,
      payload,
    );
    return data;
  },

  eliminarComprobanteTransporte: async (
    idCompraCarbon: number,
    idComprobante: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.delete<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/comprobantes-transporte/${idComprobante}`,
    );
    return data;
  },

  actualizarPagoProveedor: async (
    idCompraCarbon: number,
    idPago: number,
    payload: ActualizarPagoProveedorPayload,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/pagos-proveedor/${idPago}`,
      payload,
    );
    return data;
  },

  eliminarPagoProveedor: async (
    idCompraCarbon: number,
    idPago: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.delete<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/pagos-proveedor/${idPago}`,
    );
    return data;
  },

  actualizarPagoTransporte: async (
    idCompraCarbon: number,
    idPago: number,
    payload: ActualizarPagoTransportePayload,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.put<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/pagos-transporte/${idPago}`,
      payload,
    );
    return data;
  },

  eliminarPagoTransporte: async (
    idCompraCarbon: number,
    idPago: number,
  ): Promise<IRespuesta<CompraCarbonDetalleResponse>> => {
    const { data } = await api.delete<IRespuesta<CompraCarbonDetalleResponse>>(
      `${PATH}/${idCompraCarbon}/pagos-transporte/${idPago}`,
    );
    return data;
  },

  registrarComprobanteProveedor: async (
    idCompraCarbon: number,
    payload: RegistrarComprobanteProveedorPayload,
  ): Promise<IRespuesta<RespuestaRegistrarComprobanteProveedor>> => {
    const formData = new FormData();
    formData.append("codigo_comprobante", payload.codigo_comprobante);
    formData.append("fecha_emision", payload.fecha_emision);
    if (payload.observacion) formData.append("observacion", payload.observacion);
    formData.append("ids_cargas", JSON.stringify(payload.ids_cargas));
    if (payload.anticipos && payload.anticipos.length > 0) {
      formData.append("anticipos", JSON.stringify(payload.anticipos));
    }
    if (payload.evidencias && payload.evidencias.length > 0) {
      payload.evidencias.forEach((f) => formData.append("evidencias[]", f));
    }

    const { data } = await api.post<IRespuesta<RespuestaRegistrarComprobanteProveedor>>(
      `${PATH}/${idCompraCarbon}/comprobantes-proveedor`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  },

  registrarPagoProveedor: async (
    idCompraCarbon: number,
    payload: RegistrarPagoProveedorPayload,
  ): Promise<IRespuesta<RespuestaRegistrarPagoProveedor>> => {
    const formData = new FormData();
    if (payload.id_comprobante_compra_carbon) {
      formData.append("id_comprobante_compra_carbon", String(payload.id_comprobante_compra_carbon));
    }
    if (payload.id_cuenta_bancaria_empresa) {
      formData.append("id_cuenta_bancaria_empresa", String(payload.id_cuenta_bancaria_empresa));
    }
    if (payload.id_cuenta_bancaria_proveedor) {
      formData.append("id_cuenta_bancaria_proveedor", String(payload.id_cuenta_bancaria_proveedor));
    }
    formData.append("medio_pago", payload.medio_pago);
    if (payload.numero_operacion) formData.append("numero_operacion", payload.numero_operacion);
    formData.append("fecha_hora_pago", payload.fecha_hora_pago);
    formData.append("es_para_detraccion", payload.es_para_detraccion ? "1" : "0");
    formData.append("monto_pagado", String(payload.monto_pagado));
    if (payload.observacion) formData.append("observacion", payload.observacion);
    if (payload.ids_cargas && payload.ids_cargas.length > 0) {
      formData.append("ids_cargas", JSON.stringify(payload.ids_cargas));
    }
    if (payload.anticipos && payload.anticipos.length > 0) {
      formData.append("anticipos", JSON.stringify(payload.anticipos));
    }
    if (payload.evidencias && payload.evidencias.length > 0) {
      payload.evidencias.forEach((f) => formData.append("evidencias[]", f));
    }

    const { data } = await api.post<IRespuesta<RespuestaRegistrarPagoProveedor>>(
      `${PATH}/${idCompraCarbon}/pagos-proveedor`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  },

  registrarComprobanteTransporte: async (
    idCompraCarbon: number,
    payload: RegistrarComprobanteTransportePayload,
  ): Promise<IRespuesta<RespuestaRegistrarComprobanteTransporte>> => {
    const formData = new FormData();
    formData.append("id_transportista", String(payload.id_transportista));
    formData.append("codigo_comprobante", payload.codigo_comprobante);
    formData.append("fecha_emision", payload.fecha_emision);
    if (payload.observacion) formData.append("observacion", payload.observacion);
    formData.append("ids_cargas", JSON.stringify(payload.ids_cargas));
    if (payload.evidencias && payload.evidencias.length > 0) {
      payload.evidencias.forEach((f) => formData.append("evidencias[]", f));
    }

    const { data } = await api.post<IRespuesta<RespuestaRegistrarComprobanteTransporte>>(
      `${PATH}/${idCompraCarbon}/comprobantes-transporte`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  },

  registrarPagoTransporte: async (
    idCompraCarbon: number,
    payload: RegistrarPagoTransportePayload,
  ): Promise<IRespuesta<RespuestaRegistrarPagoTransporte>> => {
    const formData = new FormData();
    formData.append("id_comprobante_transporte_carbon", String(payload.id_comprobante_transporte_carbon));
    if (payload.id_cuenta_bancaria_empresa) {
      formData.append("id_cuenta_bancaria_empresa", String(payload.id_cuenta_bancaria_empresa));
    }
    if (payload.id_cuenta_bancaria_transportista) {
      formData.append("id_cuenta_bancaria_transportista", String(payload.id_cuenta_bancaria_transportista));
    }
    formData.append("medio_pago", payload.medio_pago);
    if (payload.numero_operacion) formData.append("numero_operacion", payload.numero_operacion);
    formData.append("fecha_hora_pago", payload.fecha_hora_pago);
    formData.append("es_para_detraccion", payload.es_para_detraccion ? "1" : "0");
    formData.append("monto_pagado", String(payload.monto_pagado));
    if (payload.observacion) formData.append("observacion", payload.observacion);
    if (payload.evidencias && payload.evidencias.length > 0) {
      payload.evidencias.forEach((f) => formData.append("evidencias[]", f));
    }

    const { data } = await api.post<IRespuesta<RespuestaRegistrarPagoTransporte>>(
      `${PATH}/${idCompraCarbon}/pagos-transporte`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  },
};
