import { useMemo } from "react";
import { BarChart } from "@mantine/charts";
import { Text } from "@mantine/core";

import { formatearMonto } from "../dashboard-calculos";
import { tonoCobro } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  TooltipLista,
} from "./dashboard-grafico";
import type {
  RES_CobrosPendientes,
  RES_ComprobantePendiente,
} from "../../service/dashboard.responses";

interface Props {
  cobros: RES_CobrosPendientes;
  /** Moneda de la cartera: la elige el control de la cabecera del bloque. */
  moneda: string;
}

/**
 * Nombre legible del tipo de comprobante.
 *
 * Los tipos son los conceptos de la cadena: liquidacion del despacho, flete,
 * molienda, analisis y venta de carbon. Cada uno tiene una contraparte
 * distinta, y por eso agrupar por tipo es agrupar por a quien hay que
 * perseguir.
 */
const ETIQUETA_TIPO: Record<string, string> = {
  LIQUIDACION: "Liquidación",
  FLETE: "Flete",
  MOLIENDA: "Molienda",
  ANALISIS: "Análisis",
  VENTA_CARBON: "Venta carbón",
};

/**
 * Cartera por cobrar.
 *
 * El grafico agrupa por TIPO de comprobante, no por cliente: son cinco
 * conceptos de la cadena (liquidacion, flete, molienda, analisis, venta de
 * carbon) y cada uno tiene una contraparte distinta. Por cliente habia
 * decenas de barras de nombres largos que no se comparaban entre si; por
 * tipo las barras son pocas, cortas y el saldo de cada una es comparable.
 *
 * El tooltip responde la otra mitad de la pregunta: DE QUIEN es. Al pasar
 * el cursor por un tipo salen los clientes que lo deben, su comprobante y
 * cuanto se cobro de cada uno.
 *
 * Soles y dolares NO se suman: el selector cambia de una moneda a la otra
 * en vez de mezclar importes que no son comparables. Vive en la cabecera
 * del bloque, junto al selector de periodo, para que los dos filtros que
 * acotan la lectura se vean juntos.
 */
export const BloqueCobros = ({ cobros, moneda }: Props) => {
  const resumen = cobros.resumen;

  /**
   * Saldo por tipo de comprobante, en la moneda elegida.
   */
  const porTipo = useMemo(() => {
    const mapa = new Map<
      string,
      { tipo: string; etiqueta: string; Saldo: number; comprobantes: number }
    >();

    cobros.items
      .filter((item) => item.moneda === moneda)
      .forEach((item) => {
        const actual = mapa.get(item.tipo) ?? {
          tipo: item.tipo,
          etiqueta: ETIQUETA_TIPO[item.tipo] ?? item.tipo,
          Saldo: 0,
          comprobantes: 0,
        };

        actual.Saldo += item.saldo;
        actual.comprobantes += 1;

        mapa.set(item.tipo, actual);
      });

    return Array.from(mapa.values()).sort((a, b) => b.Saldo - a.Saldo);
  }, [cobros.items, moneda]);

  const avancePromedio = useMemo(() => {
    const delTipo = cobros.items.filter((item) => item.moneda === moneda);

    if (delTipo.length === 0) return 0;

    const suma = delTipo.reduce((total, item) => total + item.avance_pct, 0);

    return suma / delTipo.length;
  }, [cobros.items, moneda]);

  if (cobros.error) {
    return <DashboardGraficoError mensaje={cobros.error} />;
  }

  if (cobros.items.length === 0) {
    return (
      <DashboardGraficoVacio
        texto="No hay comprobantes emitidos pendientes de cobro"
        subtexto="Todo lo emitido en el periodo esta pagado"
      />
    );
  }

  if (porTipo.length === 0) {
    return (
      <DashboardGraficoVacio
        texto={`No hay saldo pendiente en ${moneda.toLowerCase()}`}
        subtexto="Cambia de moneda para ver el resto de la cartera"
      />
    );
  }

  const saldoDeLaMoneda =
    resumen.por_moneda.find((item) => item.moneda === moneda)?.saldo ?? 0;

  return (
    <div className="flex h-full flex-col gap-2">
      <Text size="10px" className="tabular-nums text-zinc-500">
        Saldo {formatearMonto(moneda, saldoDeLaMoneda)} ·{" "}
        {resumen.total_comprobantes} comprobantes · avance{" "}
        {avancePromedio.toFixed(1)}%
        {resumen.saldo_anticipos > 0
          ? ` · anticipos por aplicar ${formatearMonto("Soles", resumen.saldo_anticipos)}`
          : ""}
      </Text>

      <div className="min-h-[120px] flex-1">
        <BarChart
          h="100%"
        mih={120}
          data={porTipo}
          dataKey="etiqueta"
          orientation="vertical"
          series={[{ name: "Saldo", color: "pink" }]}
          gridAxis="x"
          tickLine="none"
          xAxisProps={{ allowDecimals: false, domain: [0, "dataMax"] as [number, string] }}
          yAxisProps={{ width: 88 }}
          valueFormatter={(valor) => formatearMonto(moneda, valor)}
          tooltipProps={{
            content: (
              <DashboardTooltip
                formatear={(valor) => formatearMonto(moneda, valor)}
                conPorcentaje
                detalle={(fila) => {
                  const tipo = String(fila.tipo ?? "");

                  const comprobantes: RES_ComprobantePendiente[] =
                    cobros.items.filter(
                      (item) => item.moneda === moneda && item.tipo === tipo,
                    );

                  return (
                    <TooltipLista
                      titulo="Clientes que deben"
                      items={comprobantes.map((comprobante) => ({
                        titulo: comprobante.cliente ?? "Sin cliente",
                        meta: `${comprobante.codigo ?? `#${comprobante.id_comprobante}`} · ${comprobante.avance_pct}% cobrado`,
                        valor: formatearMonto(comprobante.moneda, comprobante.saldo),
                        tono: tonoCobro(comprobante.estado).chip,
                      }))}
                      vacio="Sin comprobantes de este tipo"
                    />
                  );
                }}
              />
            ),
          }}
          barProps={{ radius: [0, 4, 4, 0], maxBarSize: 18 }}
        />
      </div>
    </div>
  );
};
