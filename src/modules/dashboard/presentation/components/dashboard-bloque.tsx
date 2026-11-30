import type { ReactNode } from "react";
import { Text } from "@mantine/core";

import { TONOS, type ITonoDashboard } from "../dashboard-paleta";

interface Props {
  titulo: string;
  /** Texto de apoyo bajo el titulo. */
  descripcion?: string;
  /** Contador destacado a la derecha. */
  contador?: number | null;
  /** Tono del contador. */
  tono?: ITonoDashboard;
  loading?: boolean;
  /** Acciones a la derecha del encabezado. */
  acciones?: ReactNode;
  /** Pie del bloque: la aclaracion que evita una lectura equivocada. */
  nota?: ReactNode;
  /** Ancho dentro de la grilla del dashboard. */
  className?: string;
  children: ReactNode;
}

/**
 * Contenedor de un bloque del dashboard.
 *
 * Todos los bloques comparten la misma envoltura para que la pantalla se lea
 * como una sola pieza: mismo borde, mismo fondo, mismo encabezado.
 *
 * El encabezado es sobrio a proposito: titulo, que es, y a la derecha lo
 * que se puede cambiar o comparar. Sin etiquetas de alcance ni notas
 * repetidas: la descripcion de una linea ya dice de que periodo habla el
 * bloque.
 */
export const DashboardBloque = ({
  titulo,
  descripcion,
  contador,
  tono = TONOS.gray,
  loading = false,
  acciones,
  nota,
  className,
  children,
}: Props) => (
  <section
    className={`flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40 backdrop-blur-sm transition-colors hover:border-zinc-700/70 ${className ?? ""}`}
  >
    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-800/80 px-3 py-2">
      <div className="min-w-0">
        <Text size="sm" fw={700} className="tracking-tight text-zinc-100">
          {titulo}
        </Text>

        {descripcion && (
          <Text size="xs" className="mt-0.5 truncate text-zinc-400">
            {descripcion}
          </Text>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {acciones}

        {contador !== null && contador !== undefined && (
          <span
            className={`rounded-lg px-2 py-0.5 text-sm font-extrabold tabular-nums ${tono.suave} ${tono.texto}`}
          >
            {contador}
          </span>
        )}
      </div>
    </header>

    <div
      className={`flex min-h-0 flex-1 flex-col px-3 py-2.5 transition-opacity ${loading ? "opacity-40" : ""}`}
    >
      {children}
    </div>

    {nota && (
      <footer className="border-t border-zinc-800/80 px-3 py-1.5">
        <Text size="10px" className="leading-relaxed text-zinc-500">
          {nota}
        </Text>
      </footer>
    )}
  </section>
);
