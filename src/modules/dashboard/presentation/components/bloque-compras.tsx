import { useMemo } from "react";
import { BarChart } from "@mantine/charts";
import { Text } from "@mantine/core";

import { enPlural } from "../../../../shared/functions/en-plural";
import { EJE_CONTEO, formatearMonto } from "../dashboard-calculos";
import { tonoRecepcion } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  LeyendaTotales,
} from "./dashboard-grafico";
import type { RES_ComprasPendientes } from "../../service/dashboard.responses";

interface Props {
  compras: RES_ComprasPendientes;
}

const LIMITE_ORDENES = 8;

/**
 * Compras pendientes de recepcion.
 *
 * Una barra por ORDEN, ordenada por antiguedad: la mas vieja primero. La
 * pregunta del bloque es "que orden hay que perseguir", y la respuesta es
 * una lista concreta con un numero: cuantos dias lleva esperando.
 *
 * ANTES era una dona con el estado de recepcion de cada item. Se descarto
 * por una razon concreta: el estado de un item es casi siempre "Pendiente"
 * (una orden que no llego tiene todos sus items sin tocar), asi que la dona
 * terminaba con un solo tramo y no decia nada. El estado de la orden
 * ("Generada" o "En Recepcion") si se ve, en el color de la barra.
 *
 * La antiguedad se mide en dias y no en dinero a proposito: soles y dolares
 * no se suman, pero los dias si.
 */
export const BloqueCompras = ({ compras }: Props) => {
  const resumen = compras.resumen;

  /**
   * Ordenes que de verdad tienen algo por recibir: una orden sin pendientes
   * no compite por un lugar en la grilla.
   */
  const pendientes = useMemo(
    () => compras.ocs.filter((oc) => oc.items_pendientes > 0),
    [compras.ocs],
  );

  /**
   * Las que mas tiempo llevan esperando, y solo las que de verdad tienen
   * algo por recibir.
   */
  const ordenes = useMemo(
    () =>
      [...pendientes]
        .sort((a, b) => b.dias_antiguedad - a.dias_antiguedad)
        .slice(0, LIMITE_ORDENES)
        .map((oc) => ({
          etiqueta: oc.correlativo ?? `OC #${oc.id_orden_compra}`,
          Dias: oc.dias_antiguedad,
          color: tonoRecepcion(oc.estado).chip,
          oc,
        })),
    [pendientes],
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

  if (ordenes.length === 0) {
    return (
      <DashboardGraficoVacio
        texto="Las ordenes abiertas ya se recibieron completas"
        subtexto="Quedan ordenes formalizadas, pero sin items por recibir"
      />
    );
  }

  return (
    <div className="flex h-full flex-col gap-2">
      <Text size="10px" className="leading-relaxed tabular-nums text-zinc-500">
        <span className="font-bold text-zinc-300">
          {resumen.total_ocs} {enPlural("orden abierta", resumen.total_ocs)}
        </span>{" "}
        · {resumen.items_pendientes}{" "}
        {enPlural("pendiente", resumen.items_pendientes)} por recibir · la mas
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
      </Text>

      {resumen.recepciones_con_incidencia > 0 && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[10px] text-red-200">
          {resumen.recepciones_con_incidencia} recepcion(es) con incidencia.
        </div>
      )}

      <div className="min-h-[120px] flex-1">
        <BarChart
          h="100%"
        mih={120}
          data={ordenes}
          dataKey="etiqueta"
          orientation="vertical"
          series={[{ name: "Dias", color: "violet" }]}
          gridAxis="x"
          tickLine="none"
          xAxisProps={EJE_CONTEO}
          yAxisProps={{ width: 92 }}
          valueFormatter={(valor) => `${valor} d`}
          tooltipProps={{
            content: (
              <DashboardTooltip
                formatear={(valor) => `${valor} dias esperando`}
                detalle={(fila) => {
                  const oc = (fila.oc ?? null) as
                    | RES_ComprasPendientes["ocs"][number]
                    | null;

                  if (!oc) return null;

                  return (
                    <div className="space-y-0.5">
                      <Text size="10px" fw={700} className="text-zinc-100">
                        {oc.proveedor ?? "Sin proveedor"}
                      </Text>
                      <Text size="10px" className="text-zinc-400">
                        {oc.items_pendientes} por recibir · {oc.estado}
                      </Text>
                      <Text size="10px" fw={700} className="text-zinc-200">
                        {formatearMonto(oc.moneda, oc.total)}
                      </Text>
                      {oc.pago_vencido && (
                        <Text size="10px" className="text-red-300">
                          Pago vencido
                        </Text>
                      )}
                    </div>
                  );
                }}
              />
            ),
          }}
          barProps={{ radius: [0, 4, 4, 0], maxBarSize: 16 }}
        />
      </div>

      <LeyendaTotales
        items={[
          {
            color: "yellow",
            texto: "Generadas",
            valor: String(
              pendientes.filter((orden) => orden.estado === "Generada").length,
            ),
          },
          {
            color: "cyan",
            texto: "En recepcion",
            valor: String(
              pendientes.filter((orden) => orden.estado === "En Recepción")
                .length,
            ),
          },
        ]}
      />
    </div>
  );
};
