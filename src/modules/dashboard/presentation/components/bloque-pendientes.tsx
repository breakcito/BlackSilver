import { useMemo } from "react";
import { BarChart } from "@mantine/charts";

import {
  conteoPorEtapaYTipo,
  formatearCantidad,
} from "../dashboard-calculos";
import { tonoEtapa } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  LeyendaLateral,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_PendientesAtencion } from "../../service/dashboard.responses";

interface Props {
  pendientes: RES_PendientesAtencion;
}

/**
 * Etiqueta corta de una etapa para el eje.
 *
 * Los nombres del proceso son largos ("Esperando Aprobacion") y en un eje
 * angosto no caben: se cortan y no dicen nada. En el tooltip va el nombre
 * completo.
 */
const ETIQUETA_CORTA: Record<string, string> = {
  "Esperando Aprobación": "Esp. Apr.",
  Aprobado: "Aprobado",
  "Consultando a Logística": "Cons. Log.",
  "Aprobado por Logística": "Apr. Log.",
  "Solicitando Préstamo": "Sol. Pr.",
  "En Despacho": "Despacho",
};

/**
 * Pendientes de atencion (embudo logistico).
 *
 * Columnas verticales, una por etapa del proceso y dos series: lo que
 * viene de requerimientos y lo que viene de solicitudes de reabastecimiento.
 * Separarlas importa: un almacen puede tener pendientes de un tipo y
 * ninguno del otro, y la columna vacia ya lo dice.
 *
 * La cadena COMPLETA se dibuja siempre, aunque una etapa tenga cero: un
 * grafico con una sola barra no dice donde se traba el flujo, y las etapas
 * en cero son justamente las que hay que mirar.
 *
 * El tooltip da que se pidio en cada etapa y cuanto salio de plazo.
 */
export const BloquePendientes = ({ pendientes }: Props) => {
  const etapas = useMemo(
    () => conteoPorEtapaYTipo(pendientes.etapas),
    [pendientes.etapas],
  );

  const total = pendientes.resumen.total;

  if (pendientes.error) {
    return <DashboardGraficoError mensaje={pendientes.error} />;
  }

  if (total === 0) {
    return (
      <DashboardGraficoVacio
        texto="Nada esperando atencion"
        subtexto="No hay items pendientes en la cadena logistica"
      />
    );
  }

  /**
   * Leyenda lateral: el color pegado al nombre y la cifra al lado.
   *
   * Es la unica leyenda del bloque: la de abajo repetiria los mismos
   * numeros en otro formato.
   */
  const leyenda = (
    <LeyendaLateral
      items={[
        {
          color: "pink",
          texto: "Requerim.",
          valor: String(
            pendientes.resumen.por_tipo.find(
              (tipo) => tipo.tipo === "REQUERIMIENTO",
            )?.cantidad ?? 0,
          ),
        },
        {
          color: "lime",
          texto: "Solicitud",
          valor: String(
            pendientes.resumen.por_tipo.find((tipo) => tipo.tipo === "SOLICITUD")
              ?.cantidad ?? 0,
          ),
        },
      ]}
    />
  );

  return (
    <div className="flex items-stretch gap-3">
      <div className="min-w-0 flex-1">
        <BarChart
          h={168}
          data={etapas}
          dataKey="etapa"
          series={[
            { name: "Requerimientos", color: "pink" },
            { name: "Solicitudes", color: "lime" },
          ]}
          gridAxis="y"
          tickLine="none"
          xAxisProps={{
            interval: 0,
            height: 26,
            tick: { fontSize: 8 },
            tickFormatter: (valor: string) =>
              ETIQUETA_CORTA[String(valor)] ?? String(valor),
          }}
          yAxisProps={{ allowDecimals: false, width: 26 }}
          valueFormatter={(valor) => `${valor}`}
          tooltipProps={{
            content: (
              <DashboardTooltip
                conPorcentaje
                detalle={(fila) => {
                  const etapa = String(fila.etapa ?? "");

                  const items = pendientes.items.filter(
                    (item) => item.etapa === etapa,
                  );

                  const vencidos = pendientes.vencidos.filter(
                    (vencido) => vencido.etapa === etapa,
                  );

                  return (
                    <div className="space-y-2">
                      <TooltipLista
                        titulo="Que se pidio"
                        items={items.map((item) => ({
                          titulo: item.producto,
                          meta: `${item.almacen ?? "Sin almacen"}${
                            item.correlativo ? ` · ${item.correlativo}` : ""
                          }`,
                          valor: `${formatearCantidad(item.cantidad_solicitada_base)}${
                            item.unidad ? ` ${item.unidad}` : ""
                          }`,
                          tono: tonoEtapa(item.etapa).chip,
                        }))}
                        vacio="Sin items en esta etapa"
                      />

                      {vencidos.length > 0 && (
                        <TooltipLista
                          titulo="Fuera de plazo"
                          items={vencidos.map((vencido) => ({
                            titulo: vencido.producto,
                            meta: vencido.almacen ?? "Sin almacen",
                            valor: `+${vencido.dias_vencido} d`,
                            tono: "red",
                          }))}
                        />
                      )}
                    </div>
                  );
                }}
              />
            ),
          }}
          barProps={{ radius: [3, 3, 0, 0], maxBarSize: 16 }}
        />
      </div>

      {leyenda}
    </div>
  );
};
