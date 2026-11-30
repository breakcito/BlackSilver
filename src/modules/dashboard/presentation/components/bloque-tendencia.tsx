import { useMemo } from "react";
import { AreaChart, BarChart } from "@mantine/charts";
import { Text } from "@mantine/core";

import {
  formatoCompacto,
  formatearMonto,
  humanizarOrigen,
  puntosSerieBalance,
  serieBalance,
} from "../dashboard-calculos";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  LeyendaTotales,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_SerieDashboard } from "../../service/dashboard.responses";

export type TVista = "flujo" | "resultado";

interface Props {
  serie: RES_SerieDashboard | null;
  loading: boolean;
  error: string | null;
  /** Lectura del grafico: flujo (barras) o resultado (area). */
  vista: TVista;
  /** Moneda de la serie: la elige el control de la cabecera del bloque. */
  moneda: string;
}

/**
 * Evolucion mensual del balance.
 *
 * Dos lecturas, porque son dos preguntas distintas:
 *
 * - FLUJO: cuanto entro y cuanto salio cada mes (barras agrupadas).
 * - RESULTADO: cuanto quedo (area, con la linea de cero).
 *
 * El detalle de cada mes (de donde salio la plata) esta en el tooltip de
 * la barra: la serie del backend ya viene con el desglose por origen, asi
 * que no hace falta una tabla aparte.
 *
 * Los controles (vista y moneda) viven en la cabecera del bloque: asi el
 * grafico ocupa solo lo que necesita y la pantalla no crece por un renglon
 * de controles.
 */
export const BloqueTendencia = ({
  serie,
  loading,
  error,
  vista,
  moneda,
}: Props) => {
  const puntos = useMemo(() => {
    if (!serie) return [];
    return puntosSerieBalance(serieBalance(serie.series, moneda));
  }, [serie, moneda]);

  const hayMovimiento = puntos.some(
    (punto) => punto.Ingresos !== 0 || punto.Egresos !== 0,
  );

  const formatear = (valor: number) => formatearMonto(moneda, valor);

  /**
   * Detalle del mes.
   *
   * Cada vista dice algo DISTINTO, o no lo diria:
   *
   * - FLUJO: de donde salio el dinero que entro y salio (los origenes).
   * - RESULTADO: cuanto quedo y como se movio respecto del mes anterior.
   *   El origins de este mes van debajo, porque el resultado sale de ahi.
   *
   * La variacion mes a mes es la razon de ser del bloque: sin ella el
   * grafico dice cuanto se movio el dinero, pero no si va para mejor o para
   * peor.
   */
  const detalle = (fila: Record<string, unknown>) => {
    const origenes = (fila.origenes ?? []) as {
      origen: string;
      ambito: string;
      tipo: string;
      monto: number;
    }[];

    const mes = String(fila.mes ?? "");
    const indice = puntos.findIndex((punto) => punto.mes === mes);
    const anterior = indice > 0 ? puntos[indice - 1] : null;

    const resultado = Number(fila.Resultado ?? 0);

    const variacion =
      anterior && anterior.Resultado !== 0
        ? ((resultado - anterior.Resultado) / Math.abs(anterior.Resultado)) * 100
        : null;

    const comparacion =
      vista === "resultado" ? (
        <div className="mb-1.5">
          <Text size="10px" fw={700} className="text-zinc-200">
            {variacion === null
              ? anterior
                ? "Sin base de comparacion"
                : "Primer mes de la ventana"
              : `Variacion vs ${anterior?.etiqueta}: ${variacion > 0 ? "+" : ""}${variacion.toFixed(1)}%`}
          </Text>
          <Text size="9px" className="text-zinc-500">
            {anterior
              ? `Mes anterior: ${formatearMonto(moneda, anterior.Resultado)}`
              : ""}
          </Text>
        </div>
      ) : null;

    if (origenes.length === 0) {
      return (
        <div className="space-y-1.5">
          {comparacion}
          <Text size="10px" className="text-zinc-500">
            Sin movimientos registrados en este mes
          </Text>
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        {comparacion}
        <TooltipLista
          titulo="De donde salio"
          items={origenes.map((origen) => ({
            titulo: humanizarOrigen(origen.origen),
            meta: origen.ambito,
            valor: formatearMonto(moneda, origen.monto),
            tono: origen.tipo === "INGRESO" ? "lime" : "red",
          }))}
        />
      </div>
    );
  };

  /**
   * Leyenda propia.
   *
   * La de Mantine se dibuja con el tamano de fuente del tema y en una
   * pantalla de dashboard compite con el grafico: esta va en 10px y solo
   * dice lo que hace falta.
   */
  const leyenda = (
    <LeyendaTotales
      items={
        vista === "flujo"
          ? [
              { color: "lime", texto: "Ingresos" },
              { color: "red", texto: "Egresos" },
            ]
          : [{ color: "cyan", texto: "Resultado del mes" }]
      }
    />
  );

  if (error) {
    return <DashboardGraficoError mensaje={error} />;
  }

  return (
    <div className="flex h-full flex-col">
      {loading && !serie && (
        <div className="flex min-h-[160px] flex-1 items-center justify-center">
          <Text size="xs" className="text-zinc-500">
            Cargando la serie de tendencia...
          </Text>
        </div>
      )}

      {!loading && !serie && (
        <div className="flex flex-1">
          <DashboardGraficoVacio
            texto="Sin serie de tendencia disponible"
            subtexto="El backend no pudo calcular la evolucion del balance"
          />
        </div>
      )}

      {serie && puntos.length === 0 && (
        <div className="flex flex-1">
          <DashboardGraficoVacio
            texto={`Sin movimientos de ${moneda.toLowerCase()} en la ventana`}
            subtexto="Cambia de moneda o de ventana para ver el movimiento"
          />
        </div>
      )}

      {serie && puntos.length > 0 && !hayMovimiento && (
        <div className="flex flex-1">
          <DashboardGraficoVacio
            texto={`La ventana no tiene movimientos de ${moneda.toLowerCase()}`}
            subtexto={`${serie.meses} meses sin ingresos ni egresos en esta moneda: no hay una tendencia que graficar`}
          />
        </div>
      )}

      {serie && puntos.length > 0 && hayMovimiento && (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5">
          <div className="min-h-[160px] flex-1">
            {vista === "flujo" ? (
              <BarChart
                h="100%"
        mih={160}
                data={puntos}
                dataKey="etiqueta"
                series={[
                  { name: "Ingresos", color: "lime" },
                  { name: "Egresos", color: "red" },
                ]}
                gridAxis="y"
                tickLine="none"
                xAxisProps={{ tick: { fontSize: 9 } }}
                valueFormatter={formatoCompacto}
                tooltipProps={{
                  content: (
                    <DashboardTooltip
                      formatear={formatear}
                      conPorcentaje
                      detalle={detalle}
                    />
                  ),
                }}
                barProps={{ radius: [3, 3, 0, 0], maxBarSize: 14 }}
              />
            ) : (
              <AreaChart
                h="100%"
        mih={160}
                data={puntos}
                dataKey="etiqueta"
                series={[{ name: "Resultado", color: "cyan" }]}
                gridAxis="y"
                tickLine="none"
                xAxisProps={{ tick: { fontSize: 9 } }}
                curveType="monotone"
                withGradient
                withDots={false}
                strokeWidth={2}
                referenceLines={[{ y: 0, color: "zinc", label: "" }]}
                valueFormatter={formatoCompacto}
                tooltipProps={{
                  content: (
                    <DashboardTooltip formatear={formatear} detalle={detalle} />
                  ),
                }}
              />
            )}
          </div>

          {leyenda}
        </div>
      )}
    </div>
  );
};
