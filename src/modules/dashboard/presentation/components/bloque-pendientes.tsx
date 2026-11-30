import { useMemo } from "react";
import { DonutChart } from "@mantine/charts";

import { pendientesPorTipo } from "../dashboard-calculos";
import { tonoEtapa } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  DashboardTooltip,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_PendientesAtencion } from "../../service/dashboard.responses";

interface Props {
  pendientes: RES_PendientesAtencion;
}

/**
 * Pendientes de atencion.
 *
 * El grafico responde el corte que de verdad importa: lo pendiente es de
 * requerimientos o de solicitudes de reabastecimiento. Son DOS categorias y
 * una dona las separa mejor que seis columnas con dos series: la ultima
 * barra de cada grupo no dice nada.
 *
 * El tooltip responde la otra mitad de la pregunta: EN QUE ETAPA estan.
 * Ahi se ve si el cuello de botella es la aprobacion, la consulta a
 * logistica o el despacho, con el conteo de cada etapa.
 *
 * El total pendiente va en el centro de la dona y el desglose por tipo en
 * la leyenda de la cabecera.
 */
export const BloquePendientes = ({ pendientes }: Props) => {
  const porTipo = useMemo(
    () => pendientesPorTipo(pendientes.etapas),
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
   * Tramos de la dona: un slice por tipo de documento.
   */
  const segmentos = porTipo.map((tipo) => ({
    tipo: tipo.tipo,
    name: tipo.tipo === "REQUERIMIENTO" ? "Requerimientos" : "Solicitudes",
    value: tipo.cantidad,
    color: tipo.tipo === "REQUERIMIENTO" ? "pink" : "lime",
    etapas: tipo.etapas,
  }));

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-[140px] flex-1 items-center justify-center">
        <DonutChart
          data={segmentos}
          size={140}
          thickness={16}
          paddingAngle={2}
          chartLabel={String(total)}
          valueFormatter={(valor) => `${valor} items`}
          tooltipProps={{
            content: (
              <DashboardTooltip
                radial
                total={total}
                formatear={(valor) => `${valor} items`}
                conPorcentaje
                detalle={(celda) => {
                  const etapas = (celda.etapas ?? []) as {
                    etapa: string;
                    cantidad: number;
                  }[];

                  return (
                    <TooltipLista
                      titulo="En que etapa estan"
                      items={etapas.map((etapa) => ({
                        titulo: etapa.etapa,
                        meta: `${etapa.cantidad} esperando`,
                        valor: String(etapa.cantidad),
                        tono: tonoEtapa(etapa.etapa).chip,
                      }))}
                      vacio="Sin items en este tipo"
                    />
                  );
                }}
              />
            ),
          }}
        />
      </div>
    </div>
  );
};
