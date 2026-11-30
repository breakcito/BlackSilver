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
   * Detalle del mes: de donde salio la plata.
   */
  const detalle = (fila: Record<string, unknown>) => {
    const origenes = (fila.origenes ?? []) as {
      origen: string;
      ambito: string;
      tipo: string;
      monto: number;
    }[];

    if (origenes.length === 0) {
      return (
        <Text size="10px" className="text-zinc-500">
          Sin movimientos registrados en este mes
        </Text>
      );
    }

    return (
      <TooltipLista
        titulo="De donde salio"
        items={origenes.map((origen) => ({
          titulo: humanizarOrigen(origen.origen),
          meta: origen.ambito,
          valor: formatearMonto(moneda, origen.monto),
          tono: origen.tipo === "INGRESO" ? "lime" : "red",
        }))}
      />
    );
  };

  if (error) {
    return <DashboardGraficoError mensaje={error} />;
  }

  return (
    <div>
      {loading && !serie && (
        <div className="flex h-[160px] items-center justify-center">
          <Text size="xs" className="text-zinc-500">
            Cargando la serie de tendencia...
          </Text>
        </div>
      )}

      {!loading && !serie && (
        <DashboardGraficoVacio
          texto="Sin serie de tendencia disponible"
          subtexto="El backend no pudo calcular la evolucion del balance"
        />
      )}

      {serie && puntos.length === 0 && (
        <DashboardGraficoVacio
          texto={`Sin movimientos de ${moneda.toLowerCase()} en la ventana`}
          subtexto="Cambia de moneda o de ventana para ver el movimiento"
        />
      )}

      {serie && puntos.length > 0 && !hayMovimiento && (
        <DashboardGraficoVacio
          texto={`La ventana no tiene movimientos de ${moneda.toLowerCase()}`}
          subtexto={`${serie.meses} meses sin ingresos ni egresos en esta moneda: no hay una tendencia que graficar`}
        />
      )}

      {serie && puntos.length > 0 && hayMovimiento && (
        <>
          {vista === "flujo" ? (
            <BarChart
              h={160}
              data={puntos}
              dataKey="etiqueta"
              series={[
                { name: "Ingresos", color: "lime" },
                { name: "Egresos", color: "red" },
              ]}
              gridAxis="y"
              tickLine="none"
              withLegend
              legendProps={{ verticalAlign: "bottom", height: 22 }}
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
              barProps={{ radius: [3, 3, 0, 0], maxBarSize: 18 }}
            />
          ) : (
            <AreaChart
              h={160}
              data={puntos}
              dataKey="etiqueta"
              series={[{ name: "Resultado", color: "cyan" }]}
              gridAxis="y"
              tickLine="none"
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
        </>
      )}
    </div>
  );
};
