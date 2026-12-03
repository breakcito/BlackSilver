/**
 * Calculos del modulo de venta de mineral.
 *
 * El backend los recalcula siempre: estos helpers solo sirven para mostrar
 * los importes en vivo mientras el usuario captura. Deben seguir EXACTAMENTE
 * el mismo criterio que el API (`App\Shared\Helpers\CalculosDespacho`).
 */

/** Porcentaje de IGV por defecto (Peru). */
export const IGV_POR_DEFECTO = 18;

/** Porcentaje de detraccion por defecto del comprobante de flete. */
export const DETRACCION_FLETE_POR_DEFECTO = 4;

/** Porcentaje de detraccion por defecto del resto de comprobantes. */
export const DETRACCION_ESTANDAR_POR_DEFECTO = 12;

/** Porcentaje de merma por defecto en liquidaciones. */
export const MERMA_POR_DEFECTO = 0.5;

/** Kilogramos por saco de mineral. */
export const KILOGRAMOS_POR_SACO = 50;

/** Gramos por onza troy (conversion de ley g/TM a oz/TM). */
export const GRAMOS_POR_ONZA = 31.1035;

/** RUC del molino IOLITE (autodetraible por defecto). */
export const RUC_MOLINO_IOLITE = "20606320648";

/** Datos por defecto para la transportista Rosa Henriquez (RUC 10458976053). */
export const RUC_TRANSPORTISTA_ROSA_HENRIQUEZ = "10458976053";
export const DEFAULTS_ROSA_HENRIQUEZ = {
  placa: "TDS-870",
  licencia_conductor: "D18200678",
  largo: 8.57,
  ancho: 2.55,
  alto: 3.52,
} as const;

/**
 * Redondeo decimal seguro contra deriva IEEE-754 (ej. 5820.885 -> 5820.89).
 */
export const roundDecimals = (valor: number, decimales: number): number => {
  if (!Number.isFinite(valor)) return 0;
  const factor = 10 ** decimales;
  return Math.round(Number((valor * factor).toPrecision(12))) / factor;
};

/** Redondeo monetario a 2 decimales. */
export const round2 = (valor: number): number => roundDecimals(valor, 2);

/** Redondeo de pesos (toneladas) a 3 decimales. */
export const round3 = (valor: number): number => roundDecimals(valor, 3);

/** Redondeo de la detraccion en soles a ENTEROS. */
export const roundDetraccion = (valor: number): number =>
  Math.round(Number(valor.toPrecision(12)));

/** IGV calculado preservando todos los decimales del subtotal y del porcentaje. */
export const calcularIgv = (
  subtotal: number,
  porcentajeIgv: number,
): number => {
  if (porcentajeIgv <= 0 || subtotal <= 0) return 0;
  return round2((subtotal * porcentajeIgv) / 100);
};

/**
 * Monto de la detraccion.
 *
 * En soles se redondea a ENTEROS (regla SUNAT). En dolares conserva 2
 * decimales y su equivalente en soles se redondea a enteros aparte.
 */
export const montoDetraccion = (
  total: number,
  porcentaje: number,
  redondearEntero: boolean = true,
): number => {
  if (porcentaje <= 0 || total <= 0) return 0;
  const exacto = (total * porcentaje) / 100;
  return redondearEntero ? roundDetraccion(exacto) : round2(exacto);
};

/** Neto a pagar: el total menos la detraccion (esAutodetraible solo afecta al momento del pago). */
export const netoAPagar = (
  total: number,
  detraccion: number,
  _esAutodetraible: boolean = false,
): number => round2(total - detraccion);

export interface ImportesComprobante {
  subtotal: number;
  igv: number;
  total: number;
  monto_detraccion: number;
  /** Detraccion en soles: la detraccion SIEMPRE se cobra en soles. */
  monto_detraccion_soles: number;
  neto_a_pagar: number;
}

/**
 * Cascada de importes partiendo del SUBTOTAL (flete, molienda y liquidacion).
 *
 * subtotal -> igv -> total -> detraccion -> neto a pagar.
 */
export const calcularImportes = (
  subtotal: number,
  porcentajeIgv: number,
  porcentajeDetraccion: number,
  tipoCambio: number = 1,
  esAutodetraible: boolean = false,
  esDolar: boolean = false,
): ImportesComprobante => {
  const subtotalExacto = Math.max(0, Number(subtotal) || 0);
  const igvExacto =
    porcentajeIgv > 0 ? (subtotalExacto * porcentajeIgv) / 100 : 0;
  const totalExacto = subtotalExacto + igvExacto;
  const detraccionExacta =
    porcentajeDetraccion > 0 ? (totalExacto * porcentajeDetraccion) / 100 : 0;

  const sub = round2(subtotalExacto);
  const igv = round2(igvExacto);
  const total = round2(totalExacto);
  const detraccion = esDolar
    ? round2(detraccionExacta)
    : roundDetraccion(detraccionExacta);

  return {
    subtotal: sub,
    igv,
    total,
    monto_detraccion: detraccion,
    monto_detraccion_soles:
      detraccionExacta > 0
        ? roundDetraccion(detraccionExacta * (tipoCambio || 1))
        : 0,
    neto_a_pagar: netoAPagar(total, detraccion, esAutodetraible),
  };
};

/**
 * Cascada de importes partiendo del TOTAL con IGV incluido (analisis).
 *
 * Conserva todos los decimales intermedios y redondea solo al final.
 */
export const calcularImportesDesdeTotal = (
  totalBruto: number,
  porcentajeIgv: number,
  porcentajeDetraccion: number,
  esAutodetraible: boolean = false,
): ImportesComprobante => {
  const totalExacto = Math.max(0, Number(totalBruto) || 0);
  const factor = 1 + (porcentajeIgv > 0 ? porcentajeIgv / 100 : 0);
  const subtotalExacto = factor > 0 ? totalExacto / factor : totalExacto;
  const igvExacto = totalExacto - subtotalExacto;
  const detraccionExacta =
    porcentajeDetraccion > 0 ? (totalExacto * porcentajeDetraccion) / 100 : 0;

  const subtotal = round2(subtotalExacto);
  const igv = round2(igvExacto);
  const total = round2(totalExacto);
  const detraccion = roundDetraccion(detraccionExacta);

  return {
    subtotal,
    igv,
    total,
    monto_detraccion: detraccion,
    monto_detraccion_soles: detraccion,
    neto_a_pagar: netoAPagar(total, detraccion, esAutodetraible),
  };
};

/**
 * Simbolo de la moneda de un comprobante.
 */
export const simboloMoneda = (moneda?: string | null): string =>
  moneda === "Dólares" ? "$" : "S/";

/**
 * Producto exacto de toneladas x precio por tonelada sin redondear
 * prematuramente, para que la cascada de impuestos use todos los decimales.
 */
export const subtotalFlete = (
  toneladas: number,
  precioPorTonelada: number,
): number => (Number(toneladas) || 0) * (Number(precioPorTonelada) || 0);

/**
 * Peso de la guia remitente en TONELADAS, a partir de los sacos.
 */
export const pesoGuiaToneladas = (cantidadSacos: number): number =>
  round2((cantidadSacos * KILOGRAMOS_POR_SACO) / 1000);

/**
 * Codigo del cliente de un analisis PROPIO.
 */
export const codigoClienteAnalisisPropio = (
  nombreLabor: string | null | undefined,
  cantidadSacos: number,
): string => {
  const labor = (nombreLabor ?? "").trim().toUpperCase();

  if (labor === "") return "";

  return `${labor}-${cantidadSacos}`;
};

/**
 * Deduce el valor pagable (US$/TM) de un elemento a partir de su ley,
 * unidad de medida, precio internacional y unidad de precio.
 */
export const calcularPagableElemento = (
  ley: number,
  unidadMedida: string,
  precio: number,
  unidadMedidaPrecio: string,
): number => {
  if (ley <= 0 || precio <= 0) return 0;

  if (unidadMedidaPrecio === "Onzas") {
    let onzasPorTm = 0;
    if (unidadMedida === "Gramos") onzasPorTm = ley / GRAMOS_POR_ONZA;
    else if (unidadMedida === "Onzas") onzasPorTm = ley;
    else if (unidadMedida === "Porcentaje")
      onzasPorTm = ((ley / 100) * 1_000_000) / GRAMOS_POR_ONZA;

    return round2(onzasPorTm * precio);
  }

  let toneladasPorTm = 0;
  if (unidadMedida === "Porcentaje") toneladasPorTm = ley / 100;
  else if (unidadMedida === "Gramos") toneladasPorTm = ley / 1_000_000;
  else if (unidadMedida === "Onzas")
    toneladasPorTm = (ley * GRAMOS_POR_ONZA) / 1_000_000;

  return round2(toneladasPorTm * precio);
};

export interface ImportesLiquidacion {
  peso_seco: number;
  peso_seco_neto: number;
  total_pagables: number;
  total_deducciones: number;
  valor_por_tonelada: number;
  subtotal: number;
  igv: number;
  total: number;
  detraccion: number;
  neto: number;
}

/**
 * Importes de una liquidacion de mineral (en DOLARES).
 *
 * peso_seco (TMS)      = peso_humedo * (1 - %humedad/100) [editable]
 * peso_seco_neto (TMSN)= peso_seco * (1 - %merma/100) [editable]
 * total_pagables       = suma(detalles.pagable)
 * valor_por_tonelada   = total_pagables - total_deducciones
 * subtotal             = valor_por_tonelada * peso_seco_neto
 * igv                  = subtotal * %igv / 100
 * total                = subtotal + igv
 * detraccion           = total * %detraccion / 100 (2 decimales en USD)
 * neto                 = total - detraccion
 */
export const calcularImportesLiquidacion = (params: {
  peso_humedo: number;
  porcentaje_humedad: number;
  peso_seco_manual?: number | null;
  merma: number;
  peso_seco_neto_manual?: number | null;
  total_pagables: number;
  total_deducciones: number;
  porcentaje_igv: number;
  porcentaje_detraccion: number;
}): ImportesLiquidacion => {
  const pesoHumedo = Number(params.peso_humedo) || 0;
  const humedad = Number(params.porcentaje_humedad) || 0;
  const merma = Number(params.merma) || 0;

  const pesoSecoCalculado = round3(
    Math.max(0, pesoHumedo * (1 - humedad / 100)),
  );
  const pesoSeco =
    params.peso_seco_manual !== undefined && params.peso_seco_manual !== null
      ? round3(Math.max(0, Number(params.peso_seco_manual) || 0))
      : pesoSecoCalculado;

  const pesoSecoNetoCalculado = round3(
    Math.max(0, pesoSeco * (1 - merma / 100)),
  );
  const pesoSecoNeto =
    params.peso_seco_neto_manual !== undefined &&
    params.peso_seco_neto_manual !== null
      ? round3(Math.max(0, Number(params.peso_seco_neto_manual) || 0))
      : pesoSecoNetoCalculado;

  const totalPagablesExacto = Math.max(0, Number(params.total_pagables) || 0);
  const totalDeduccionesExacto = Math.max(
    0,
    Number(params.total_deducciones) || 0,
  );
  const valorPorToneladaExacto = Math.max(
    0,
    totalPagablesExacto - totalDeduccionesExacto,
  );

  const subtotalExacto = valorPorToneladaExacto * pesoSecoNeto;
  const importes = calcularImportes(
    subtotalExacto,
    Number(params.porcentaje_igv) || 0,
    Number(params.porcentaje_detraccion) || 0,
    1,
    false,
    true,
  );

  return {
    peso_seco: pesoSeco,
    peso_seco_neto: pesoSecoNeto,
    total_pagables: round2(totalPagablesExacto),
    total_deducciones: round2(totalDeduccionesExacto),
    valor_por_tonelada: round2(valorPorToneladaExacto),
    subtotal: importes.subtotal,
    igv: importes.igv,
    total: importes.total,
    detraccion: importes.monto_detraccion,
    neto: importes.neto_a_pagar,
  };
};
