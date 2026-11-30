import { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";

import { useNotify } from "../../../hooks/useNotify";
import { useAuditoriaStore } from "../../../stores/auditoria.store";
import {
  aplicarModoAuditoria,
  filtrarPorAlmacen,
} from "../presentation/dashboard-calculos";
import { DashboardService } from "../service/dashboard.service";
import type { RES_Dashboard } from "../service/dashboard.responses";

/** Indicadores que se miden sobre un periodo. */
export type TIndicadorFlujo = "balance" | "cobros" | "compras";

export const INDICADORES_FLUJO: TIndicadorFlujo[] = [
  "balance",
  "cobros",
  "compras",
];

/** Periodos rapidos que se ofrecen en la barra de herramientas. */
export type TPresetPeriodo =
  | "hoy"
  | "semana"
  | "mes"
  | "mes-anterior"
  | "trimestre"
  | "anio"
  | "personalizado";

/** Rango de fechas de un indicador de flujo (YYYY-MM-DD). */
export interface IPeriodoDashboard {
  fecha_inicio: string;
  fecha_fin: string;
}

/**
 * Rango del preset elegido.
 *
 * "Hoy" y "ultimos 7 dias" no son meses naturales: por eso el rango se
 * guarda tal cual y el control por bloque muestra las fechas exactas en vez
 * de un mes que no corresponde.
 */
const rangoPreset = (
  preset: TPresetPeriodo,
  personalizado: IPeriodoDashboard | null,
): IPeriodoDashboard => {
  const hoy = dayjs();

  switch (preset) {
    case "hoy":
      return {
        fecha_inicio: hoy.format("YYYY-MM-DD"),
        fecha_fin: hoy.format("YYYY-MM-DD"),
      };

    case "semana":
      return {
        fecha_inicio: hoy.subtract(6, "day").format("YYYY-MM-DD"),
        fecha_fin: hoy.format("YYYY-MM-DD"),
      };

    case "mes-anterior": {
      const mes = hoy.subtract(1, "month");
      return {
        fecha_inicio: mes.startOf("month").format("YYYY-MM-DD"),
        fecha_fin: mes.endOf("month").format("YYYY-MM-DD"),
      };
    }

    case "trimestre":
      return {
        fecha_inicio: hoy.subtract(2, "month").startOf("month").format("YYYY-MM-DD"),
        fecha_fin: hoy.endOf("month").format("YYYY-MM-DD"),
      };

    case "anio":
      return {
        fecha_inicio: `${hoy.year()}-01-01`,
        fecha_fin: `${hoy.year()}-12-31`,
      };

    case "personalizado":
      return (
        personalizado ?? {
          fecha_inicio: hoy.startOf("month").format("YYYY-MM-DD"),
          fecha_fin: hoy.endOf("month").format("YYYY-MM-DD"),
        }
      );

    case "mes":
    default:
      return {
        fecha_inicio: hoy.startOf("month").format("YYYY-MM-DD"),
        fecha_fin: hoy.endOf("month").format("YYYY-MM-DD"),
      };
  }
};

/**
 * Un rango es de mes natural cuando empieza el dia 1 y termina el ultimo
 * dia del mes. Solo en ese caso el control por bloque puede mostrar un
 * mes y un anio: en cualquier otro rango mostraria una fecha distinta de
 * la que se esta midiendo.
 */
export const esRangoDeMes = (rango: IPeriodoDashboard): boolean => {
  const inicio = dayjs(rango.fecha_inicio);
  const fin = dayjs(rango.fecha_fin);

  return (
    inicio.isValid() &&
    fin.isValid() &&
    inicio.date() === 1 &&
    fin.date() === fin.daysInMonth() &&
    inicio.month() === fin.month() &&
    inicio.year() === fin.year()
  );
};

/**
 * Rango del mes en curso.
 *
 * Es el punto de partida del selector de rango personalizado: si el
 * usuario abre "Personalizado" sin tocar las fechas, ya ve un rango
 * valido en vez de un campo vacio.
 */
const rangoMesActual = (): IPeriodoDashboard => {
  const hoy = dayjs();

  return {
    fecha_inicio: hoy.startOf("month").format("YYYY-MM-DD"),
    fecha_fin: hoy.endOf("month").format("YYYY-MM-DD"),
  };
};

/**
 * Estado y logica del Dashboard.
 *
 * El dashboard pide TODO en una sola llamada: los indicadores van en el
 * mismo payload para que todos los bloques hablen del mismo snapshot.
 *
 * Hay DOS capas de periodo, y a proposito:
 *
 * 1. El PRESET GLOBAL (barra de herramientas) mueve a la vez los tres
 *    indicadores de flujo. Es la forma rapida de leer "la empresa en este
 *    mes".
 * 2. Cada bloque de flujo puede apartarse del preset y mirar su propio
 *    mes. Cuando eso pasa, la barra lo dice y ofrece
 *    unificar: un filtro nunca queda escondido.
 *
 * Los indicadores de ESTADO (stock critico, mantenimiento y pendientes de
 * atencion) son una foto del ahora: no llevan periodo. Un item que espera
 * accion espera hoy igual que ayer, asi que filtrarlo por fecha lo
 * esconderia justo cuando mas importa.
 */
export const useDashboard = () => {
  const { notify } = useNotify();

  const [preset, setPreset] = useState<TPresetPeriodo>("mes");
  const [rangoPersonalizado, setRangoPersonalizado] =
    useState<IPeriodoDashboard | null>(rangoMesActual);
  const [overrides, setOverrides] = useState<
    Partial<Record<TIndicadorFlujo, IPeriodoDashboard>>
  >({});
  const [almacenActivo, setAlmacenActivo] = useState<number | null>(null);
  const [mesesTendencia, setMesesTendencia] = useState(12);

  const [datos, setDatos] = useState<RES_Dashboard | null>(null);
  const [loading, setLoading] = useState(false);

  const enModoAuditable = useAuditoriaStore((state) => state.en_modo_auditable);

  /* ── Periodos ──────────────────────────────────────────────────────── */

  const rangoComun = useMemo(
    () => rangoPreset(preset, rangoPersonalizado),
    [preset, rangoPersonalizado],
  );

  /**
   * Periodo efectivo de cada indicador de flujo.
   *
   * Un bloque con override propio manda sobre el rango comun; el resto
   * sigue al preset.
   */
  const periodos = useMemo(() => {
    const resultado = {} as Record<TIndicadorFlujo, IPeriodoDashboard>;

    INDICADORES_FLUJO.forEach((indicador) => {
      resultado[indicador] = overrides[indicador] ?? rangoComun;
    });

    return resultado;
  }, [rangoComun, overrides]);

  /** Indicadores que se apartaron del preset global. */
  const indicadoresConPeriodoPropio = useMemo(
    () => INDICADORES_FLUJO.filter((indicador) => overrides[indicador] !== undefined),
    [overrides],
  );

  /* ── Carga ─────────────────────────────────────────────────────────── */

  const cargar = useCallback(async () => {
    setLoading(true);

    try {
      const result = await DashboardService.getIndicadores({
        balance: periodos.balance,
        cobros: periodos.cobros,
        compras: periodos.compras,
      });

      if (result.success) {
        setDatos(result.data);
      } else {
        notify({ type: "error", content: result.message });
      }
    } catch (error) {
      console.error(error);
      notify({
        type: "error",
        content: "Error al cargar los indicadores del dashboard",
      });
    } finally {
      setLoading(false);
    }
  }, [periodos, notify]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /* ── Modo Auditoria y filtro por almacen ──────────────────────────── */

  const visibles = useMemo(() => {
    if (!datos) return null;

    const conAuditoria = aplicarModoAuditoria(datos, enModoAuditable);

    return almacenActivo === null
      ? conAuditoria
      : filtrarPorAlmacen(conAuditoria, almacenActivo);
  }, [datos, enModoAuditable, almacenActivo]);

  /* ── Almacenes disponibles ─────────────────────────────────────────── */

  /**
   * Union de los almacenes que aparecen en los indicadores que SI tienen
   * dimension de almacen.
   *
   * Se arma sobre los datos SIN filtrar: si se armara sobre los filtrados,
   * al elegir un almacen el selector se quedaria con una sola opcion y
   * dejaria de haber forma de volver a "Todos".
   */
  const almacenes = useMemo(() => {
    const mapa = new Map<number, string>();
    if (!datos) return [];

    datos.stock_critico.resumen.almacenes.forEach((almacen) => {
      mapa.set(almacen.id_almacen, almacen.almacen);
    });

    datos.mantenimiento_alertas.items.forEach((item) => {
      if (item.id_almacen !== null) {
        mapa.set(item.id_almacen, item.almacen ?? `Almacen ${item.id_almacen}`);
      }
    });

    datos.pendientes_atencion.etapas.forEach((etapa) => {
      if (etapa.id_almacen !== null) {
        mapa.set(
          etapa.id_almacen,
          etapa.almacen ?? `Almacen ${etapa.id_almacen}`,
        );
      }
    });

    datos.compras_pendientes.items.forEach((item) => {
      if (item.id_almacen_recepcionista !== null) {
        mapa.set(
          item.id_almacen_recepcionista,
          item.almacen ?? `Almacen ${item.id_almacen_recepcionista}`,
        );
      }
    });

    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ value: String(id), label: nombre }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [datos]);

  /* ── Acciones de los filtros ───────────────────────────────────────── */

  /**
   * Aplica un preset a TODOS los indicadores de flujo y descarta los
   * periodos propios: es el "volver a mirar todo igual".
   */
  const aplicarPreset = useCallback((nuevo: TPresetPeriodo) => {
    setPreset(nuevo);
    setOverrides({});
  }, []);

  /**
   * Aparta un indicador de flujo del preset global.
   */
  const apartarPeriodo = useCallback(
    (indicador: TIndicadorFlujo, rango: IPeriodoDashboard) => {
      setOverrides((previos) => ({ ...previos, [indicador]: rango }));
    },
    [],
  );

  /**
   * Devuelve un indicador al rango comun.
   */
  const unificarPeriodo = useCallback((indicador: TIndicadorFlujo) => {
    setOverrides((previos) => {
      const siguiente = { ...previos };
      delete siguiente[indicador];
      return siguiente;
    });
  }, []);

  /**
   * Unifica todos los indicadores con el rango comun.
   */
  const unificarTodos = useCallback(() => setOverrides({}), []);

  /**
   * Rango de un mes natural, para el control por bloque.
   */
  const rangoMes = useCallback((mes: number, anio: number): IPeriodoDashboard => {
    const base = dayjs(`${anio}-${String(mes).padStart(2, "0")}-01`);
    return {
      fecha_inicio: base.startOf("month").format("YYYY-MM-DD"),
      fecha_fin: base.endOf("month").format("YYYY-MM-DD"),
    };
  }, []);

  /* ── Años disponibles ──────────────────────────────────────────────── */

  const anios = useMemo(() => {
    const actual = dayjs().year();
    return Array.from({ length: 6 }, (_, i) => actual - i);
  }, []);

  return {
    // Periodos
    preset,
    aplicarPreset,
    rangoPersonalizado,
    setRangoPersonalizado,
    periodos,
    rangoComun,
    indicadoresConPeriodoPropio,
    apartarPeriodo,
    unificarPeriodo,
    unificarTodos,
    rangoMes,
    anios,

    // Almacen
    almacenes,
    almacenActivo,
    setAlmacenActivo,

    // Tendencia
    mesesTendencia,
    setMesesTendencia,

    // Datos
    datos: visibles,
    loading,
    cargar,

    // Contexto
    enModoAuditable,
  };
};
