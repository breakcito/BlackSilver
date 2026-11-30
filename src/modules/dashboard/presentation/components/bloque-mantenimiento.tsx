import { useMemo } from "react";
import { BarChart } from "@mantine/charts";
import { Text } from "@mantine/core";

import { formatearCantidad, recortar } from "../dashboard-calculos";
import { tonoMantenimiento } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  LeyendaTotales,
} from "./dashboard-grafico";
import type { RES_MantenimientoAlertas } from "../../service/dashboard.responses";

interface Props {
  mantenimiento: RES_MantenimientoAlertas;
}

const LIMITE_MAQUINAS = 6;

/**
 * Como se mide cada dimension de control.
 *
 * La misma maquinaria puede llevar horometro, odometro o contador de
 * vueltas: el dato dice en cual de las tres se esta midiendo la alerta,
 * porque "faltan 50" no significa lo mismo si son horas, kilometros o
 * vueltas.
 */
const DIMENSION: Record<string, { etiqueta: string; unidad: string }> = {
  horas: { etiqueta: "Horometro", unidad: "h" },
  kilometros: { etiqueta: "Odometro", unidad: "km" },
  vueltas: { etiqueta: "Vueltas", unidad: "vueltas" },
};

/**
 * Alertas de mantenimiento de la maquinaria.
 *
 * Una barra por maquina: el nombre de la maquina que necesita intervencion
 * esta SIEMPRE a la vista (es la etiqueta del eje), no escondido en un
 * tooltip. La barra dice cuanto recorrido lleva consumido del proximo
 * servicio: la mas larga es la mas urgente.
 *
 * El COLOR de la barra es el nivel (vencido, critico, proximo): asi se ve
 * de un vistazo que maquina hay que sacar de la mina hoy, sin pasar el
 * cursor. La leyenda al lado dice cuantas hay de cada nivel.
 *
 * El tooltip da el detalle: que dimension se esta midiendo, cuanto le
 * falta y cuando fue el servicio.
 */
export const BloqueMantenimiento = ({ mantenimiento }: Props) => {
  const resumen = mantenimiento.resumen;

  /**
   * Una serie por nivel, en grafico apilado.
   *
   * Cada maquina tiene valor solo en la serie de su nivel, asi que la barra
   * se dibuja entera en el color de ese nivel. Es la unica forma de que el
   * color del grafico y el de la leyenda sean el mismo.
   */
  const datos = useMemo(
    () =>
      [...mantenimiento.items]
        .sort((a, b) => b.porcentaje_restante - a.porcentaje_restante)
        .slice(0, LIMITE_MAQUINAS)
        .map((activo) => {
          const consumido = Math.max(
            0,
            Math.min(100, Math.round(100 - activo.porcentaje_restante)),
          );

          return {
            etiqueta: recortar(activo.correlativo ?? activo.producto, 16),
            Vencido: activo.nivel === "Vencido" ? consumido : 0,
            "Crítico": activo.nivel === "Crítico" ? consumido : 0,
            "Próximo": activo.nivel === "Próximo" ? consumido : 0,
            id_activo_fijo: activo.id_activo_fijo,
            producto: activo.producto,
            nivel: activo.nivel,
            ubicacion: activo.mina ?? activo.almacen ?? "Sin ubicacion",
            dimension: activo.dimension,
          };
        }),
    [mantenimiento.items],
  );

  if (mantenimiento.error) {
    return <DashboardGraficoError mensaje={mantenimiento.error} />;
  }

  if (mantenimiento.items.length === 0) {
    return (
      <DashboardGraficoVacio
        texto="Ninguna maquina cerca de su proximo mantenimiento"
        subtexto={`Se evaluaron ${resumen.evaluados} activos y ninguno necesita intervencion`}
      />
    );
  }

  return (
    <div className="space-y-2">
      <LeyendaTotales
        items={[
          { color: "red", texto: "Vencidos", valor: String(resumen.vencidos) },
          { color: "yellow", texto: "Criticos", valor: String(resumen.criticos) },
          { color: "cyan", texto: "Proximos", valor: String(resumen.proximos) },
        ]}
      />

      <BarChart
        h={Math.max(140, datos.length * 30)}
        data={datos}
        dataKey="etiqueta"
        orientation="vertical"
        type="stacked"
        series={[
          { name: "Vencido", color: "red" },
          { name: "Crítico", color: "yellow" },
          { name: "Próximo", color: "cyan" },
        ]}
        gridAxis="x"
        tickLine="none"
        xAxisProps={{ allowDecimals: false, domain: [0, 100] }}
        yAxisProps={{ width: 96 }}
        valueFormatter={(valor) => `${valor}%`}
        tooltipProps={{
          content: (
            <DashboardTooltip
              ocultarCeros
              formatear={(valor) => `${valor}% consumido`}
              detalle={(fila) => {
                const item = fila as {
                  id_activo_fijo?: number;
                  producto?: string;
                  nivel?: string;
                  ubicacion?: string;
                  dimension?: string;
                };

                const maquina = mantenimiento.items.find(
                  (activo) => activo.id_activo_fijo === item.id_activo_fijo,
                );

                const principal = maquina
                  ? (maquina.dimensiones.find(
                      (d) => d.dimension === maquina.dimension,
                    ) ?? maquina.dimensiones[0])
                  : undefined;

                const info = principal
                  ? (DIMENSION[principal.dimension] ?? {
                      etiqueta: principal.dimension,
                      unidad: principal.dimension,
                    })
                  : null;

                return (
                  <div className="space-y-1">
                    <Text size="10px" className="text-zinc-200">
                      {item.producto}
                    </Text>
                    <Text size="10px" className="text-zinc-500">
                      {info?.etiqueta ?? item.dimension} · {item.ubicacion}
                    </Text>
                    {principal && info && (
                      <Text
                        size="10px"
                        fw={700}
                        className={tonoMantenimiento(item.nivel ?? "").texto}
                      >
                        {principal.restantes < 0
                          ? `Vencio hace ${formatearCantidad(Math.abs(principal.restantes))} ${info.unidad}`
                          : `Faltan ${formatearCantidad(principal.restantes)} ${info.unidad}`}
                      </Text>
                    )}
                    {principal && info && (
                      <Text size="10px" className="text-zinc-500">
                        Uso {formatearCantidad(principal.total)} · servicio{" "}
                        {formatearCantidad(principal.servicio)}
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
  );
};
