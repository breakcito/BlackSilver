import { useMemo, useState } from "react";
import { BarChart } from "@mantine/charts";
import { Select, Text } from "@mantine/core";

import { formatearMonto, recortar } from "../dashboard-calculos";
import { CLASES_INPUT } from "../dashboard-estilos";
import { tonoCobro } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_CobrosPendientes } from "../../service/dashboard.responses";

interface Props {
  cobros: RES_CobrosPendientes;
}

/**
 * Cartera por cobrar.
 *
 * El ranking dice QUIEN debe mas y el tooltip dice QUE se le emitio: al
 * pasar el cursor por un cliente salen sus comprobantes, su saldo y cuanto
 * se cobro de cada uno.
 *
 * Soles y dolares NO se suman: el selector cambia de una moneda a la otra
 * en vez de mezclar importes que no son comparables.
 */
export const BloqueCobros = ({ cobros }: Props) => {
  const [moneda, setMoneda] = useState("Soles");

  const resumen = cobros.resumen;

  /**
   * Ranking de clientes en la moneda elegida.
   *
   * Se guardan dos campos: `etiqueta` (recortada, para el eje) y `cliente`
   * (completo, para encontrar sus comprobantes en el tooltip).
   */
  const clientes = useMemo(() => {
    const mapa = new Map<
      string,
      { etiqueta: string; cliente: string; Saldo: number; comprobantes: number }
    >();

    cobros.items
      .filter((item) => item.moneda === moneda)
      .forEach((item) => {
        const nombre = item.cliente ?? "Sin cliente";
        const actual = mapa.get(nombre) ?? {
          etiqueta: recortar(nombre, 18),
          cliente: nombre,
          Saldo: 0,
          comprobantes: 0,
        };
        actual.Saldo += item.saldo;
        actual.comprobantes += 1;
        mapa.set(nombre, actual);
      });

    return Array.from(mapa.values())
      .sort((a, b) => b.Saldo - a.Saldo)
      .slice(0, 8);
  }, [cobros.items, moneda]);

  const avancePromedio = useMemo(() => {
    if (cobros.items.length === 0) return 0;
    const suma = cobros.items.reduce(
      (total, item) => total + item.avance_pct,
      0,
    );
    return suma / cobros.items.length;
  }, [cobros.items]);

  const controles = (
    <Select
      aria-label="Moneda de la cartera"
      data={["Soles", "Dólares"]}
      value={moneda}
      onChange={(valor) => valor && setMoneda(valor)}
      radius="lg"
      size="xs"
      w={110}
      classNames={CLASES_INPUT}
      comboboxProps={{ withinPortal: true }}
    />
  );

  if (cobros.error) {
    return (
      <div className="space-y-3">
        {controles}
        <DashboardGraficoError mensaje={cobros.error} />
      </div>
    );
  }

  if (cobros.items.length === 0) {
    return (
      <div className="space-y-3">
        {controles}
        <DashboardGraficoVacio
          texto="No hay comprobantes emitidos pendientes de cobro"
          subtexto="Todo lo emitido en el periodo esta pagado"
        />
      </div>
    );
  }

  const saldoDeLaMoneda =
    resumen.por_moneda.find((item) => item.moneda === moneda)?.saldo ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {controles}

        <Text size="10px" className="tabular-nums text-zinc-500">
          Saldo {formatearMonto(moneda, saldoDeLaMoneda)} ·{" "}
          {resumen.total_comprobantes} comprobantes · avance{" "}
          {avancePromedio.toFixed(1)}%
          {resumen.saldo_anticipos > 0
            ? ` · anticipos por aplicar ${formatearMonto("Soles", resumen.saldo_anticipos)}`
            : ""}
        </Text>
      </div>

      {clientes.length === 0 ? (
        <DashboardGraficoVacio
          texto={`No hay saldo pendiente en ${moneda.toLowerCase()}`}
          subtexto="Cambia de moneda para ver el resto de la cartera"
        />
      ) : (
        <BarChart
          h={Math.max(140, clientes.length * 32)}
          data={clientes}
          dataKey="etiqueta"
          orientation="vertical"
          series={[{ name: "Saldo", color: "pink" }]}
          gridAxis="x"
          tickLine="none"
          yAxisProps={{ width: 118 }}
          valueFormatter={(valor) => formatearMonto(moneda, valor)}
          tooltipProps={{
            content: (
              <DashboardTooltip
                formatear={(valor) => formatearMonto(moneda, valor)}
                detalle={(fila) => {
                  const cliente = String(fila.cliente ?? "");

                  const comprobantes = cobros.items.filter(
                    (item) =>
                      item.moneda === moneda &&
                      (item.cliente ?? "Sin cliente") === cliente,
                  );

                  return (
                    <TooltipLista
                      titulo="Comprobantes pendientes"
                      items={comprobantes.map((comprobante) => ({
                        titulo: comprobante.codigo ?? `#${comprobante.id_comprobante}`,
                        meta: `${comprobante.tipo.replace(/_/g, " ").toLowerCase()} · emitida el ${comprobante.fecha_emision}`,
                        valor: `${formatearMonto(comprobante.moneda, comprobante.saldo)} · cobrado ${comprobante.avance_pct}%`,
                        tono: tonoCobro(comprobante.estado).chip,
                      }))}
                    />
                  );
                }}
              />
            ),
          }}
          barProps={{ radius: [0, 4, 4, 0], maxBarSize: 18 }}
        />
      )}
    </div>
  );
};
