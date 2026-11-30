import { useMemo } from "react";
import { Text, Tooltip } from "@mantine/core";

import { formatearCantidad, recortar } from "../dashboard-calculos";
import { tonoMantenimiento } from "../dashboard-paleta";
import {
  DashboardGraficoError,
  DashboardGraficoVacio,
  LeyendaTotales,
} from "./dashboard-grafico";
import type { RES_MantenimientoAlertas } from "../../service/dashboard.responses";

interface Props {
  mantenimiento: RES_MantenimientoAlertas;
}

const LIMITE_MAQUINAS = 5;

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
 * NO es un grafico: es una lista con semaforo. La pregunta del bloque es
 * "que maquina saco de la mina hoy", y la respuesta no es un porcentaje
 * consumido sino un nombre y una cantidad ("le faltan 12 h"). Un grafico de
 * barras obligaria al lector a traducir el eje; una fila lo dice directo.
 *
 * Ademas rompe la repeticion: el resto de bloques son graficos, y este es
 * el unico que se lee como una lista.
 *
 * El color de la franja es el nivel (vencido, critico, proximo) y la cifra
 * de la derecha es lo que falta para el proximo servicio.
 */
export const BloqueMantenimiento = ({ mantenimiento }: Props) => {
  const resumen = mantenimiento.resumen;

  /**
   * Lo mas urgente primero: el vencido va de cabeza y el proximo al
   * final, asi la lista se lee de arriba hacia abajo.
   */
  const maquinas = useMemo(() => {
    const prioridad = { Vencido: 0, "Crítico": 1, "Próximo": 2 } as Record<
      string,
      number
    >;

    return [...mantenimiento.items].sort((a, b) => {
      const diferencia =
        (prioridad[a.nivel] ?? 3) - (prioridad[b.nivel] ?? 3);

      if (diferencia !== 0) return diferencia;

      return a.porcentaje_restante - b.porcentaje_restante;
    });
  }, [mantenimiento.items]);

  if (mantenimiento.error) {
    return <DashboardGraficoError mensaje={mantenimiento.error} />;
  }

  if (mantenimiento.items.length === 0) {
    return (
      <DashboardGraficoVacio
        texto="Ninguna maquina cerca de su proximo mantenimiento"
        subtexto={
          <span className="text-violet-300/70">
            Se evaluaron {resumen.evaluados} activos y ninguno necesita
            intervencion
          </span>
        }
      />
    );
  }

  const visibles = maquinas.slice(0, LIMITE_MAQUINAS);
  const ocultas = maquinas.length - visibles.length;

  return (
    <div className="flex h-full flex-col gap-1.5">
      <LeyendaTotales
        items={[
          {
            color: tonoMantenimiento("Vencido").chip,
            texto: "Vencidos",
            valor: String(resumen.vencidos),
          },
          {
            color: tonoMantenimiento("Crítico").chip,
            texto: "Criticos",
            valor: String(resumen.criticos),
          },
          {
            color: tonoMantenimiento("Próximo").chip,
            texto: "Proximos",
            valor: String(resumen.proximos),
          },
        ]}
      />

      <div className="min-h-0 flex-1 divide-y divide-zinc-800/60 overflow-y-auto">
        {visibles.map((activo) => {
          const principal =
            activo.dimensiones.find((d) => d.dimension === activo.dimension) ??
            activo.dimensiones[0];

          const info = principal
            ? (DIMENSION[principal.dimension] ?? {
                etiqueta: principal.dimension,
                unidad: principal.dimension,
              })
            : null;

          const tono = tonoMantenimiento(activo.nivel);

          const titulo = activo.correlativo ?? activo.producto;
          const descripcion = [
            activo.correlativo ? recortar(activo.producto, 20) : null,
            info?.etiqueta ?? activo.dimension,
          ]
            .filter(Boolean)
            .join(" · ");

          const cifra =
            principal && info
              ? principal.restantes < 0
                ? `Vencio hace ${formatearCantidad(Math.abs(principal.restantes))} ${info.unidad}`
                : `Faltan ${formatearCantidad(principal.restantes)} ${info.unidad}`
              : `${Math.round(activo.porcentaje_restante)}%`;

          return (
            <Tooltip
              key={activo.id_activo_fijo}
              withArrow
              position="left"
              color="dark"
              label={
                <div className="space-y-0.5">
                  <Text size="10px" fw={700} className="text-white">
                    {activo.producto}
                  </Text>
                  <Text size="10px" className="text-zinc-300">
                    {info?.etiqueta ?? activo.dimension} ·{" "}
                    {activo.mina ?? activo.almacen ?? "Sin ubicacion"}
                  </Text>
                  {principal && info && (
                    <Text size="10px" className="text-zinc-400">
                      Uso {formatearCantidad(principal.total)} · servicio{" "}
                      {formatearCantidad(principal.servicio)}
                    </Text>
                  )}
                </div>
              }
            >
              <div className="flex items-center gap-2 py-1">
                <span
                  className={`h-7 w-[3px] shrink-0 rounded-full ${tono.barra}`}
                />

                <div className="min-w-0 flex-1">
                  <Text
                    size="10px"
                    fw={700}
                    className="truncate text-zinc-100"
                  >
                    {titulo}
                  </Text>
                  <Text size="9px" className="truncate text-zinc-500">
                    {descripcion}
                  </Text>
                </div>

                <Text
                  size="10px"
                  fw={700}
                  className={`shrink-0 whitespace-nowrap tabular-nums ${tono.texto}`}
                >
                  {cifra}
                </Text>
              </div>
            </Tooltip>
          );
        })}
      </div>

      {ocultas > 0 && (
        <Text size="9px" className="text-zinc-500">
          y {ocultas} maquina{ocultas === 1 ? "" : "s"} mas
        </Text>
      )}
    </div>
  );
};
