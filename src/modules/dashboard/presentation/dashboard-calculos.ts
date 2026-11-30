import { MESES } from "../../../shared/variables/meses";
import type { RES_Dashboard } from "../service/dashboard.responses";

/**
 * Formatea un monto con el simbolo de su moneda.
 *
 * Soles y dolares NUNCA se suman: cada cifra lleva el simbolo de la moneda
 * en la que esta, y el signo va delante del simbolo ("-S/ 1,234.56").
 */
export const formatearMonto = (moneda: string, valor: number): string => {
  const simbolo = moneda === "Dólares" ? "$" : "S/";
  const numero = Number.isFinite(valor) ? valor : 0;
  const texto = Math.abs(numero).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${simbolo} ${texto}`;
};

/**
 * Formatea una cantidad de unidades base sin simbolo de moneda.
 */
export const formatearCantidad = (valor: number, decimales = 2): string => {
  const numero = Number.isFinite(valor) ? valor : 0;
  return numero.toLocaleString("es-PE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  });
};

/**
 * Variacion porcentual entre el periodo actual y el comparativo.
 *
 * Devuelve null cuando no hay base de comparacion (periodo anterior en
 * ceros): mostrar "+inf%" seria mentir.
 */
export const variacion = (
  actual: number,
  anterior: number,
): number | null => {
  if (!Number.isFinite(actual) || !Number.isFinite(anterior)) return null;
  if (anterior === 0) return null;
  return ((actual - anterior) / Math.abs(anterior)) * 100;
};

/**
 * Etapas del embudo logistico, en orden de avance.
 *
 * El orden es el real del proceso: un item pasa por aprobacion, consulta
 * a logistica, aprobacion de logistica, prestamo y despacho. Los estados
 * que no esten en esta lista se muestran igual, al final, para no esconder
 * informacion.
 */
export const ETAPAS_EMBUDO = [
  "Esperando Aprobación",
  "Aprobado",
  "Consultando a Logística",
  "Aprobado por Logística",
  "Solicitando Préstamo",
  "En Despacho",
];

/**
 * Cuenta los items por etapa y por tipo de documento.
 *
 * El conteo es de ITEMS (lo que realmente traba el flujo), no de cabeceras.
 * La separacion por tipo importa: un almacen puede tener solo requerimientos
 * o solo solicitudes, y la columna vacia ya dice que no hay de ese tipo.
 *
 * TODAS las etapas del embudo se devuelven, aunque no tengan items: un
 * grafico con una sola barra no dice nada. Con la cadena completa a la vista
 * se ve DONDE se traba el flujo, que es lo que el bloque tiene que responder.
 */
export const conteoPorEtapaYTipo = (
  etapas: { tipo: string; etapa: string; cantidad: number }[],
): {
  etapa: string;
  Requerimientos: number;
  Solicitudes: number;
  total: number;
  extras: boolean;
}[] => {
  const porEtapa = new Map<
    string,
    { Requerimientos: number; Solicitudes: number }
  >();

  etapas.forEach(({ tipo, etapa, cantidad }) => {
    const actual = porEtapa.get(etapa) ?? {
      Requerimientos: 0,
      Solicitudes: 0,
    };

    if (tipo === "REQUERIMIENTO") actual.Requerimientos += cantidad;
    else actual.Solicitudes += cantidad;

    porEtapa.set(etapa, actual);
  });

  const conocidas = ETAPAS_EMBUDO.map((etapa) => {
    const valores = porEtapa.get(etapa) ?? {
      Requerimientos: 0,
      Solicitudes: 0,
    };

    return {
      etapa,
      ...valores,
      total: valores.Requerimientos + valores.Solicitudes,
      extras: false,
    };
  });

  const extras = Array.from(porEtapa.entries())
    .filter(([etapa]) => !ETAPAS_EMBUDO.includes(etapa))
    .map(([etapa, valores]) => ({
      etapa,
      ...valores,
      total: valores.Requerimientos + valores.Solicitudes,
      extras: true,
    }));

  return [...conocidas, ...extras];
};

/**
 * Aplica el Modo Auditoria.
 *
 * El Modo Auditoria es 100% del cliente: el backend no conoce el flag y lo
 * resuelve el front, igual que hace el modulo de Productos. Los productos
 * auditables desaparecen de los bloques que exponen producto (stock critico,
 * items de compra y pendientes vencidos).
 */
export const aplicarModoAuditoria = (
  data: RES_Dashboard,
  enModoAuditable: boolean,
): RES_Dashboard => {
  if (!enModoAuditable) return data;

  const stockItems = data.stock_critico.items.filter(
    (item) => !item.es_auditable,
  );
  const sinStock = stockItems.filter((item) => item.estado === "Sin stock").length;

  const porAlmacen = new Map<
    number,
    {
      id_almacen: number;
      almacen: string;
      items: number;
      criticos: number;
      sin_stock: number;
    }
  >();

  stockItems.forEach((item) => {
    const actual = porAlmacen.get(item.id_almacen) ?? {
      id_almacen: item.id_almacen,
      almacen: item.almacen,
      items: 0,
      criticos: 0,
      sin_stock: 0,
    };

    actual.items += 1;
    if (item.estado === "Sin stock") actual.sin_stock += 1;
    else actual.criticos += 1;

    porAlmacen.set(item.id_almacen, actual);
  });

  const ocs = data.compras_pendientes.ocs
    .map((oc) => {
      const items = oc.items.filter((item) => !item.es_auditable);
      return {
        ...oc,
        items,
        items_pendientes: items.filter(
          (item) => item.estado !== "Recepción Completa",
        ).length,
      };
    })
    .filter((oc) => oc.items.length > 0);

  const vencidos = data.pendientes_atencion.vencidos.filter(
    (vencido) => !vencido.es_auditable,
  );

  return {
    ...data,
    stock_critico: {
      ...data.stock_critico,
      items: stockItems,
      resumen: {
        ...data.stock_critico.resumen,
        total_items: stockItems.length,
        criticos: stockItems.length - sinStock,
        sin_stock: sinStock,
        almacenes: Array.from(porAlmacen.values()),
      },
    },
    compras_pendientes: {
      ...data.compras_pendientes,
      ocs,
    },
    pendientes_atencion: {
      ...data.pendientes_atencion,
      vencidos,
    },
  };
};

/* ── Agregaciones para los graficos ──────────────────────────────────── */

/**
 * Etiqueta corta de un mes "YYYY-MM": "Ene 26".
 */
export const etiquetaMesCorto = (mes: string): string => {
  const numero = Number(mes.slice(5, 7));
  const nombre = MESES[numero - 1]?.label ?? mes;
  const abreviatura = nombre.slice(0, 3);
  return `${abreviatura} ${mes.slice(2, 4)}`;
};

/**
 * Nombre legible de un origen del balance.
 *
 * El backend devuelve codigos: "CONSUMO_MINERAL". Un grafico con codigos
 * no lo entiende ni el que lo mira.
 */
export const humanizarOrigen = (valor: string): string =>
  valor
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (letra) => letra.toUpperCase());

/**
 * Porcentaje seguro: nunca divide por cero.
 */
export const porcentaje = (parte: number, total: number): number =>
  total > 0 ? (parte / total) * 100 : 0;

/**
 * Formato compacto para ejes de graficos: 1.2K, 3.4M.
 *
 * Un eje con los numeros completos no cabe en un grafico angosto, y leer
 * "1.234.567,00" en cada marca cansa. El detalle exacto esta en el
 * tooltip.
 */
export const formatoCompacto = (valor: number): string => {
  const absoluto = Math.abs(valor);

  const recortar = (numero: number, divisor: number, sufijo: string) => {
    const texto = (numero / divisor).toFixed(1).replace(/\.0$/, "");
    return `${texto}${sufijo}`;
  };

  if (absoluto >= 1_000_000_000) return recortar(valor, 1_000_000_000, "B");
  if (absoluto >= 1_000_000) return recortar(valor, 1_000_000, "M");
  if (absoluto >= 1_000) return recortar(valor, 1_000, "K");

  return valor.toLocaleString("es-PE", { maximumFractionDigits: 0 });
};

/**
 * Recorta un texto largo para que quepa en el eje de un grafico.
 */
export const recortar = (texto: string, largo: number): string =>
  texto.length > largo ? `${texto.slice(0, largo - 1)}…` : texto;

/**
 * Eje de conteos: numeros enteros, sin decimales, ajustado al dato.
 *
 * Un eje de conteos con "0.25" o "0.5" hace dudar de si el dato es real,
 * y un eje que llega a 4 cuando el maximo es 1 deja la barra corta sin
 * motivo. El dominio arranca en cero (una barra siempre se lee desde el
 * cero) y termina en el dato mas alto.
 */
export const EJE_CONTEO = {
  allowDecimals: false,
  domain: [0, "dataMax"] as [number, string],
  tickFormatter: (valor: number) => `${valor}`,
};

/**
 * Serie del balance de una moneda, lista para el grafico.
 *
 * Devuelve un punto por mes de la ventana: los meses sin movimiento valen
 * cero, no desaparecen (si desaparecieran, la linea saltaria y la
 * tendencia seria una mentira).
 */
export const serieBalance = (
  serie: {
    mes: string;
    moneda: string;
    ingresos: number;
    egresos: number;
    resultado: number;
    origenes: { origen: string; ambito: string; tipo: string; monto: number }[];
  }[],
  moneda: string,
) =>
  serie
    .filter((punto) => punto.moneda === moneda)
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map((punto) => ({
      mes: punto.mes,
      etiqueta: etiquetaMesCorto(punto.mes),
      ingresos: punto.ingresos,
      egresos: punto.egresos,
      resultado: punto.resultado,
      origenes: punto.origenes,
    }));

/**
 * Un punto de la serie del balance en el formato que espera el grafico.
 */
export const puntosSerieBalance = (
  puntos: ReturnType<typeof serieBalance>,
) =>
  puntos.map((punto) => ({
    etiqueta: punto.etiqueta,
    mes: punto.mes,
    Ingresos: punto.ingresos,
    Egresos: punto.egresos,
    Resultado: punto.resultado,
    origenes: punto.origenes,
  }));

/**
 * Stock critico por almacen, ordenado por criticidad.
 */
export const stockPorAlmacen = (
  resumen: RES_Dashboard["stock_critico"]["resumen"],
) =>
  [...resumen.almacenes]
    .map((almacen) => ({
      id_almacen: almacen.id_almacen,
      almacen: almacen.almacen,
      total: almacen.items,
      criticos: almacen.criticos,
      sin_stock: almacen.sin_stock,
    }))
    .sort((a, b) => b.criticos + b.sin_stock - (a.criticos + a.sin_stock));

/**
 * Compras pendientes agrupadas por estado de recepcion.
 */
export const comprasPorEstado = (compras: RES_Dashboard["compras_pendientes"]) => {
  const porEstado = new Map<string, { estado: string; items: number; monto: number }>();

  compras.items.forEach((item) => {
    const actual = porEstado.get(item.estado) ?? {
      estado: item.estado,
      items: 0,
      monto: 0,
    };
    actual.items += 1;
    actual.monto += item.cantidad_pendiente_base * item.precio_unitario_base;
    porEstado.set(item.estado, actual);
  });

  return Array.from(porEstado.values()).sort((a, b) => b.items - a.items);
};

/* ── Filtro por almacen ──────────────────────────────────────────────── */

/**
 * Recorta el dashboard a un almacen.
 *
 * SOLO afecta a los indicadores que de verdad tienen dimension de almacen:
 * stock critico, mantenimiento, pendientes de atencion y compras
 * pendientes. El balance y los cobros no la tienen: son magnitudes de toda
 * la empresa, no de un deposito. Filtrarlos seria mostrar un dato falso.
 *
 * Los resumenes se recalculan con los items filtrados para que el
 * contador de cada bloque y su grafico siempre hablen del mismo conjunto.
 */
export const filtrarPorAlmacen = (
  data: RES_Dashboard,
  idAlmacen: number,
): RES_Dashboard => {
  /* Stock critico */
  const stockItems = data.stock_critico.items.filter(
    (item) => item.id_almacen === idAlmacen,
  );
  const sinStock = stockItems.filter((item) => item.estado === "Sin stock").length;

  const stockAlmacenes = data.stock_critico.resumen.almacenes.filter(
    (almacen) => almacen.id_almacen === idAlmacen,
  );

  /* Mantenimiento */
  const mantenimientoItems = data.mantenimiento_alertas.items.filter(
    (item) => item.id_almacen === idAlmacen,
  );
  const mantenimientoResumen = {
    vencidos: mantenimientoItems.filter((i) => i.nivel === "Vencido").length,
    criticos: mantenimientoItems.filter((i) => i.nivel === "Crítico").length,
    proximos: mantenimientoItems.filter((i) => i.nivel === "Próximo").length,
    evaluados: data.mantenimiento_alertas.resumen.evaluados,
  };

  /* Pendientes de atencion */
  const etapas = data.pendientes_atencion.etapas.filter(
    (etapa) => etapa.id_almacen === idAlmacen,
  );
  const pendientesItems = data.pendientes_atencion.items.filter(
    (item) => item.id_almacen === idAlmacen,
  );
  const vencidos = data.pendientes_atencion.vencidos.filter(
    (vencido) => vencido.id_almacen === idAlmacen,
  );

  const porTipo = new Map<string, number>();
  etapas.forEach((etapa) => {
    porTipo.set(etapa.tipo, (porTipo.get(etapa.tipo) ?? 0) + etapa.cantidad);
  });

  /* Compras pendientes: el almacen es el RECEPTOR de la orden */
  const compraItems = data.compras_pendientes.items.filter(
    (item) => item.id_almacen_recepcionista === idAlmacen,
  );

  const ocs = data.compras_pendientes.ocs
    .map((oc) => {
      const items = oc.items.filter(
        (item) => item.id_almacen_recepcionista === idAlmacen,
      );
      const itemsPendientes = items.filter(
        (item) => item.estado !== "Recepción Completa",
      );

      return {
        ...oc,
        items,
        items_pendientes: itemsPendientes.length,
        cantidad_pendiente_base: itemsPendientes.reduce(
          (suma, item) => suma + item.cantidad_pendiente_base,
          0,
        ),
      };
    })
    .filter((oc) => oc.items.length > 0);

  const porMoneda = new Map<string, { moneda: string; monto: number; ocs: number }>();
  ocs.forEach((oc) => {
    const actual = porMoneda.get(oc.moneda) ?? {
      moneda: oc.moneda,
      monto: 0,
      ocs: 0,
    };
    actual.monto += oc.total;
    actual.ocs += 1;
    porMoneda.set(oc.moneda, actual);
  });

  return {
    ...data,
    stock_critico: {
      ...data.stock_critico,
      items: stockItems,
      resumen: {
        ...data.stock_critico.resumen,
        total_items: stockItems.length,
        criticos: stockItems.length - sinStock,
        sin_stock: sinStock,
        almacenes: stockAlmacenes,
      },
    },
    mantenimiento_alertas: {
      ...data.mantenimiento_alertas,
      items: mantenimientoItems,
      resumen: mantenimientoResumen,
    },
    pendientes_atencion: {
      ...data.pendientes_atencion,
      etapas,
      items: pendientesItems,
      vencidos,
      resumen: {
        total: etapas.reduce((suma, etapa) => suma + etapa.cantidad, 0),
        vencidos: vencidos.length,
        por_tipo: Array.from(porTipo.entries()).map(([tipo, cantidad]) => ({
          tipo,
          cantidad,
        })),
      },
    },
    compras_pendientes: {
      ...data.compras_pendientes,
      ocs,
      items: compraItems,
      resumen: {
        ...data.compras_pendientes.resumen,
        total_ocs: ocs.length,
        items_pendientes: ocs.reduce(
          (suma, oc) => suma + oc.items_pendientes,
          0,
        ),
        cantidad_pendiente_base: ocs.reduce(
          (suma, oc) => suma + oc.cantidad_pendiente_base,
          0,
        ),
        antiguedad_max_dias: ocs.reduce(
          (maximo, oc) => Math.max(maximo, oc.dias_antiguedad),
          0,
        ),
        por_moneda: Array.from(porMoneda.values()).map((moneda) => ({
          ...moneda,
          monto: Math.round(moneda.monto * 100) / 100,
        })),
      },
    },
  };
};


