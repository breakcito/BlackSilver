import { useMemo } from "react";
import { BarChart } from "@mantine/charts";

import {
  EJE_CONTEO,
  formatearCantidad,
  porcentaje,
  recortar,
  stockPorAlmacen,
} from "../dashboard-calculos";
import { tonoStock } from "../dashboard-paleta";
import {
  DashboardGraficoError,  DashboardGraficoVacio,
  DashboardTooltip,
  LeyendaTotales,
  TooltipLista,
} from "./dashboard-grafico";
import type { RES_StockCritico } from "../../service/dashboard.responses";

interface Props {
  stock: RES_StockCritico;
}

/**
 * Stock critico por almacen.
 *
 * El grafico responde DONDE se concentra el faltante y el tooltip responde
 * QUE falta: al pasar el cursor por un almacen salen sus productos, cuanto
 * hay y cuanto falta. No hace falta una lista abajo: seria la misma
 * informacion en dos formatos.
 *
 * El color de la leyenda (amarillo critico, rojo sin stock) dice el estado,
 * asi que las filas no lo repiten.
 */
export const BloqueStock = ({ stock }: Props) => {
  const resumen = stock.resumen;

  const datos = useMemo(
    () =>
      stockPorAlmacen(resumen).map((almacen) => ({
        almacen: recortar(almacen.almacen, 14),
        Criticos: almacen.criticos,
        "Sin stock": almacen.sin_stock,
        id_almacen: almacen.id_almacen,
      })),
    [resumen],
  );

  if (stock.error) {
    return <DashboardGraficoError mensaje={stock.error} />;
  }

  if (stock.items.length === 0) {
    return (
      <DashboardGraficoVacio
        texto="Ningun producto por debajo de su stock minimo"
        subtexto="Todos los almacenes estan por encima de su minimo"
      />
    );
  }

  return (
    <div className="flex h-full flex-col gap-2">
      <LeyendaTotales
        items={[
          {
            color: "yellow",
            texto: "Criticos",
            valor: `${resumen.criticos} (${porcentaje(resumen.criticos, resumen.total_items)}%)`,
          },
          {
            color: "red",
            texto: "Sin stock",
            valor: `${resumen.sin_stock} (${porcentaje(resumen.sin_stock, resumen.total_items)}%)`,
          },
        ]}
      />

      <div className="min-h-[130px] flex-1">
        <BarChart
          h="100%"
        mih={130}
          data={datos}
          dataKey="almacen"
          orientation="vertical"
          type="stacked"
          series={[
            { name: "Criticos", color: "yellow" },
            { name: "Sin stock", color: "red" },
          ]}
          gridAxis="x"
          tickLine="none"
          xAxisProps={EJE_CONTEO}
          yAxisProps={{ width: 110 }}
          valueFormatter={(valor) => `${valor}`}
          tooltipProps={{
            content: (
              <DashboardTooltip
                conPorcentaje
                detalle={(fila) => {
                  const idAlmacen = (fila.id_almacen ?? null) as number | null;

                  const productos = stock.items.filter(
                    (item) => item.id_almacen === idAlmacen,
                  );

                  return (
                    <TooltipLista
                      titulo="Que falta reponer"
                      items={productos.map((item) => ({
                        titulo: item.producto,
                        meta: `${item.categoria ?? "Sin categoria"}${item.unidad ? ` · ${item.unidad}` : ""}`,
                        valor: `Faltan ${formatearCantidad(item.faltante_base)}${item.unidad ? ` ${item.unidad}` : ""}`,
                        tono: tonoStock(item.estado).chip,
                      }))}
                    />
                  );
                }}
              />
            ),
          }}
          barProps={{
            radius: [0, 4, 4, 0],
            maxBarSize: 22,
          }}
        />
      </div>
    </div>
  );
};
