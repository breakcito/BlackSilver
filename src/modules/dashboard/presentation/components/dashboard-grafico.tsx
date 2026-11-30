import type { ReactNode } from "react";
import { Text } from "@mantine/core";

import { PUNTO_TONO } from "../dashboard-paleta";

// Sin este CSS el grafico circular no tiene alto: el ResponsiveContainer
// mide cero y el sector no se dibuja (solo se ve la etiqueta del centro).
import "@mantine/charts/styles.css";

/**
 * Utilidades compartidas por los graficos del dashboard.
 *
 * Los graficos usan la libreria de Mantine (`@mantine/charts`), que ya
 * viene en la version del tema: no hace falta instalar nada ni mezclar
 * otra libreria de charts con la de los componentes.
 */

/**
 * Estado vacio de un grafico.
 *
 * Se explica por que no hay grafico en vez de dejar un eje vacio: sin
 * datos, un grafico con ceros seria un grafico que miente.
 */
export const DashboardGraficoVacio = ({
  texto,
  subtexto,
}: {
  texto: string;
  subtexto?: ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-800 px-4 py-10 text-center">
    <Text size="xs" className="text-zinc-400">
      {texto}
    </Text>
    {subtexto && (
      <Text size="10px" className="max-w-xs text-zinc-600">
        {subtexto}
      </Text>
    )}
  </div>
);

/**
 * Aviso de un bloque que no se pudo calcular.
 *
 * El backend aísla cada indicador: si uno falla, el resto del dashboard
 * sigue funcionando. Este aviso dice que falto ese, sin romper la pagina.
 */
export const DashboardGraficoError = ({ mensaje }: { mensaje?: string }) => (
  <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-8 text-center">
    <Text size="xs" className="text-red-300">
      {mensaje ?? "No se pudo calcular este indicador"}
    </Text>
    <Text size="10px" className="text-zinc-500">
      Los demas indicadores del dashboard siguen disponibles
    </Text>
  </div>
);

/**
 * Leyenda de un grafico con el color al costado.
 *
 * Es la unica forma de leer la composicion de una barra sin hover: por
 * eso el color va pegado al nombre y no suelto.
 */
export const LeyendaTotales = ({
  items,
}: {
  items: { color: string; texto: string; valor?: string }[];
}) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    {items.map((item) => (
      <span key={item.texto} className="inline-flex items-center gap-1.5">
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${PUNTO_TONO[item.color] ?? PUNTO_TONO.gray}`}
        />
        <span className="text-[10px] text-zinc-400">{item.texto}</span>
        {item.valor && (
          <span className="text-[10px] font-bold tabular-nums text-zinc-200">
            {item.valor}
          </span>
        )}
      </span>
    ))}
  </div>
);

/**
 * Leyenda lateral: la misma informacion que `LeyendaTotales`, pero en
 * columna al costado del grafico.
 *
 * Cuando el grafico ya tiene series con color, la leyenda al costado es la
 * que manda: una segunda leyenda abajo repetiria el color y la cifra, y el
 * usuario tendria que leer dos veces lo mismo.
 */
export const LeyendaLateral = ({
  items,
}: {
  items: { color: string; texto: string; valor?: string }[];
}) => (
  <div className="flex shrink-0 flex-col justify-center gap-1.5">
    {items.map((item) => (
      <div
        key={item.texto}
        className="flex items-center gap-1.5 whitespace-nowrap"
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${PUNTO_TONO[item.color] ?? PUNTO_TONO.gray}`}
        />
        <span className="text-[10px] text-zinc-400">{item.texto}</span>
        {item.valor && (
          <span className="text-[10px] font-bold tabular-nums text-zinc-200">
            {item.valor}
          </span>
        )}
      </div>
    ))}
  </div>
);

/* ── Tooltip ─────────────────────────────────────────────────────────── */

/** Entrada que recharts entrega al tooltip. */
interface IEntradaTooltip {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export interface IPropsTooltip {
  /** Etiqueta del eje (mes, almacen, cliente...). */
  label?: ReactNode;
  payload?: ReadonlyArray<IEntradaTooltip>;
  active?: boolean;
  /** Da formato al valor. */
  formatear?: (valor: number) => string;
  /** Muestra el porcentaje de cada valor sobre el total. */
  conPorcentaje?: boolean;
  /**
   * El grafico es radial (una dona): se muestra el sector bajo el cursor.
   *
   * Se declara de forma explicita porque un grafico circular y uno
   * cartesiano llegan al tooltip con forma distinta, y adivinarlo por los
   * campos del payload es pedir un fallo silencioso.
   */
  radial?: boolean;
  /**
   * Total del grafico, cuando el payload solo trae el sector bajo el cursor.
   *
   * En una dona el payload trae un solo sector: sin el total, el
   * porcentaje seria siempre 100%.
   */
  total?: number;
  /**
   * Oculta las series que valen cero.
   *
   * Un grafico de barras apiladas por nivel lleva una serie por nivel, y
   * en cada barra solo una tiene valor. Mostrar las otras dos en cero es
   * ruido: el tooltip tiene que decir que pasa, no enumerar lo que no.
   */
  ocultarCeros?: boolean;
  /** Encabezado propio del tooltip. */
  titulo?: string;
  /**
   * Detalle de la fila sobre la que se esta pasando el cursor.
   *
   * Es la capa de detalle del dashboard: el grafico muestra el agregado y
   * el tooltip muestra los registros que lo componen.
   */
  detalle?: (fila: Record<string, unknown>) => ReactNode;
}

/**
 * Tooltip de los graficos del dashboard.
 *
 * Se usa uno propio en vez del de Mantine por dos razones: el eje usa un
 * formato compacto (1.2K) que en un tooltip se pierde, y hace falta el
 * detalle de cada elemento (los registros que componen el agregado).
 */
export const DashboardTooltip = ({
  label,
  payload,
  formatear,
  conPorcentaje = false,
  ocultarCeros = false,
  radial = false,
  total: totalExterno,
  titulo,
  detalle,
}: IPropsTooltip) => {
  if (!payload || payload.length === 0) return null;

  const esRadial = radial || payload[0]?.dataKey === undefined;

  /* Tramos de un grafico circular: se muestra el hovered y el total */
  if (esRadial) {
    const hovered = payload[0];
    const celda = (hovered?.payload ?? {}) as {
      name?: string;
      value?: number;
      color?: string;
    };

    const nombre = celda.name ?? String(hovered?.name ?? "");
    const valor = Number(celda.value ?? hovered?.value ?? 0);
    const total =
      totalExterno ??
      payload.reduce(
        (suma, entrada) =>
          suma +
          Number((entrada.payload as { value?: number })?.value ?? entrada.value ?? 0),
        0,
      );

    return (
      <div className="max-w-[340px] rounded-xl border border-zinc-700 bg-zinc-950/95 px-3 py-2 shadow-xl backdrop-blur-sm">
        <Text size="xs" fw={700} className="text-zinc-100">
          {nombre}
        </Text>

        <div className="mt-1 flex items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${PUNTO_TONO[celda.color ?? ""] ?? PUNTO_TONO.gray}`}
          />
          <Text size="xs" fw={700} className="tabular-nums text-white">
            {formatear ? formatear(valor) : valor.toLocaleString("es-PE")}
          </Text>
          {conPorcentaje && total > 0 && (
            <Text size="10px" className="text-zinc-400">
              {((valor / total) * 100).toFixed(1)}% del total
            </Text>
          )}
        </div>

        {detalle && (
          <div className="mt-1.5 border-t border-zinc-800 pt-1.5">
            {detalle(celda as Record<string, unknown>)}
          </div>
        )}
      </div>
    );
  }

  /* Series de un grafico cartesiano */
  const visibles = ocultarCeros
    ? payload.filter((entrada) => Number(entrada.value ?? 0) !== 0)
    : payload;

  const total = visibles.reduce(
    (suma, entrada) => suma + Number(entrada.value ?? 0),
    0,
  );

  return (
    <div className="max-w-[340px] rounded-xl border border-zinc-700 bg-zinc-950/95 px-3 py-2 shadow-xl backdrop-blur-sm">
      <Text size="xs" fw={700} className="text-zinc-100">
        {titulo ?? label}
      </Text>

      <div className="mt-1 space-y-0.5">
        {visibles.map((entrada, indice) => {
          /**
           * El color del punto es el de la BARRA, no el de la serie: cuando
           * cada fila trae su propio color, el punto tiene que picked el
           * mismo para que el tooltip no contradiga al grafico.
           */
          const colorBarra =
            (entrada.payload as { color?: string } | undefined)?.color ??
            entrada.color;

          return (
            <div
              key={`${entrada.dataKey ?? entrada.name ?? indice}`}
              className="flex items-center gap-2"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: colorBarra }}
              />
              <span className="text-[10px] text-zinc-400">{entrada.name}</span>
              <span className="text-xs font-bold tabular-nums text-white">
                {formatear
                  ? formatear(Number(entrada.value ?? 0))
                  : Number(entrada.value ?? 0).toLocaleString("es-PE")}
              </span>
              {conPorcentaje && total > 0 && (
                <span className="text-[10px] text-zinc-500">
                  {((Number(entrada.value ?? 0) / total) * 100).toFixed(0)}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      {detalle && payload[0]?.payload && (
        <div className="mt-1.5 border-t border-zinc-800 pt-1.5">
          {detalle(payload[0].payload)}
        </div>
      )}
    </div>
  );
};

/**
 * Lista de registros dentro de un tooltip.
 *
 * Es la pieza que reemplaza a las listas planas que estaban debajo de los
 * graficos: la misma informacion, pero a la vista del puntero.
 */
export const TooltipLista = ({
  titulo,
  items,
  vacio,
}: {
  titulo?: string;
  items: {
    titulo: string;
    meta?: string;
    valor?: string;
    tono?: string;
  }[];
  vacio?: string;
}) => {
  if (items.length === 0) {
    return vacio ? (
      <Text size="10px" className="text-zinc-500">
        {vacio}
      </Text>
    ) : null;
  }

  return (
    <div className="space-y-1">
      {titulo && (
        <Text
          size="9px"
          fw={700}
          className="uppercase tracking-[0.12em] text-zinc-500"
        >
          {titulo}
        </Text>
      )}

      <div className="max-h-52 space-y-1 overflow-y-auto">
        {items.map((item, indice) => (
          <div key={`${item.titulo}-${indice}`} className="flex items-start gap-2">
            {item.tono && (
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${PUNTO_TONO[item.tono] ?? PUNTO_TONO.gray}`}
              />
            )}
            <div className="min-w-0 flex-1 overflow-hidden">
              <Text size="10px" className="block truncate text-zinc-200">
                {item.titulo}
              </Text>
              {item.meta && (
                <Text size="9px" className="block truncate text-zinc-500">
                  {item.meta}
                </Text>
              )}
            </div>
            {item.valor && (
              <Text
                size="10px"
                fw={700}
                className="shrink-0 whitespace-nowrap tabular-nums text-zinc-200"
              >
                {item.valor}
              </Text>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
