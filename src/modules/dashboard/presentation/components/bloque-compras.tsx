import { useMemo } from "react";
import { BarChart } from "@mantine/charts";

import { enPlural } from "../../../../shared/functions/en-plural";
import { comprasPorEstado, EJE_CONTEO, formatearMonto } from "../dashboard-calculos";
import { tonoRecepcion } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_ComprasPendientes } from "../../service/dashboard.responses";

interface Props {
  compras: RES_ComprasPendientes;
}

/**
 * Compras pendientes de recepcion.
 *
 * Las barras dicen COMO esta la recepcion (en transito, en recepcion,
 * pedida...) y el tooltip dice QUE ordenes son: al pasar el cursor por un
 * estado salen las ordenes, su proveedor, lo que falta y hace cuantos dias
 * esperan.
 *
 * No hay una barra por orden: con muchas ordenes abiertas serian decenas
 * de barras y el grafico no diria nada.
 */
export const BloqueCompras = ({ compras }: Props) => {
  const resumen = compras.resumen;

  const datos = useMemo(
    () =>
      comprasPorEstado(compras).map((estado) => ({
        estado: estado.estado,
        Items: estado.items,
        ocs: compras.ocs.filter((oc) =>
          oc.items.some((item) => item.estado === estado.estado),
        ),
      })),
    [compras],
  );

  if (compras.error) {
    return <DashboardGraficoError mensaje={compras.error} />;
  }

  if (resumen.total_ocs === 0) {
    return (
      <DashboardGraficoVacio
        texto="No hay ordenes de compra sin recepcion"
        subtexto="Todo lo formalizado en el periodo llego al almacen"
      />
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-[10px] leading-relaxed tabular-nums text-zinc-500">
        <span className="font-bold text-zinc-300">
          {resumen.total_ocs}{" "}
          {enPlural("orden abierta", resumen.total_ocs)}
        </span>{" "}
        · {resumen.items_pendientes}{" "}
        {enPlural("item por recibir", resumen.items_pendientes)} · la mas
        antigua lleva {resumen.antiguedad_max_dias} d
        {resumen.transferencias_en_transito > 0
          ? ` · ${resumen.transferencias_en_transito} en transito`
          : ""}
        {resumen.por_moneda
          .map(
            (moneda) =>
              ` · ${formatearMonto(moneda.moneda, moneda.monto)} comprometidos`,
          )
          .join("")}
      </div>

      {resumen.recepciones_con_incidencia > 0 && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[10px] text-red-200">
          {resumen.recepciones_con_incidencia} recepcion(es) registrada(s) con
          incidencia.
        </div>
      )}

      <BarChart
        h={Math.max(120, datos.length * 34)}
        data={datos}
        dataKey="estado"
        orientation="vertical"
        series={[{ name: "Items", color: "violet" }]}
        gridAxis="x"
        tickLine="none"
        xAxisProps={EJE_CONTEO}
        yAxisProps={{ width: 130 }}
        valueFormatter={(valor) => `${valor}`}
        tooltipProps={{
          content: (
            <DashboardTooltip
              conPorcentaje
              detalle={(fila) => {
                const ocs = (fila.ocs ?? []) as RES_ComprasPendientes["ocs"];

                return (
                  <TooltipLista
                    titulo="Ordenes en este estado"
                    items={ocs.map((oc) => ({
                      titulo: `${oc.correlativo ?? `OC #${oc.id_orden_compra}`} · ${oc.proveedor ?? "Sin proveedor"}`,
                      meta: `${oc.items_pendientes} por recibir · ${oc.dias_antiguedad} d · ${oc.estado}`,
                      valor: formatearMonto(oc.moneda, oc.total),
                      tono: tonoRecepcion(oc.estado).chip,
                    }))}
                    vacio="Sin ordenes en este estado"
                  />
                );
              }}
            />
          ),
        }}
        barProps={{ radius: [0, 4, 4, 0], maxBarSize: 22 }}
      />
    </div>
  );
};
