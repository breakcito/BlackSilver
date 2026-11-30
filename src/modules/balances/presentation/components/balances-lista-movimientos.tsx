import { useEffect, useMemo, useState } from "react";
import { Badge, Group, HoverCard, Pagination, Stack, Text } from "@mantine/core";

import { BalanceTipo } from "../../../../shared/enums/balances/balances";
import { formatearMonto } from "../balances-calculos";
import type {
  RES_MovimientoBalance,
  RES_OperacionAgrupada,
} from "../../service/balances.responses";

interface Props {
  movimientos: RES_MovimientoBalance[];
  loading: boolean;
  /** Etiqueta legible del origen, indexada por su valor. */
  etiquetas: Map<string, string>;
}

/** Movimientos por pagina: tres columnas de cuatro filas. */
const POR_PAGINA = 15;

/**
 * Fecha corta de una operacion: "26 nov 2026".
 */
const fechaOperacion = (fecha: string): string => {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return fecha;

  const meses = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];

  return `${String(d.getDate()).padStart(2, "0")} ${meses[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * Desglose de la operacion agrupada del gasto, al pasar el mouse.
 *
 * El gasto de produccion de carbon cuelga de una operacion que reune N
 * zarandeos o N blendings. El popover se abre al pasar el mouse por la
 * TARJETA entera y su flecha senala de que gasto viene.
 */
const DesgloseOperacion = ({
  operacion,
  children,
}: {
  operacion: RES_OperacionAgrupada;
  children: React.ReactNode;
}) => {
  return (
    <HoverCard
      width={360}
      shadow="lg"
      openDelay={120}
      closeDelay={80}
      withinPortal
      withArrow
      arrowSize={10}
      styles={{
        // La flecha sale del desplegable con su mismo fondo, asi que sin
        // fijarle el borde queda del color del fondo y no se ve: se le da
        // un borde mas claro para que senale de que gasto viene.
        arrow: {
          backgroundColor: "#18181b",
          borderColor: "#52525b",
        },
      }}
    >
      <HoverCard.Target>{children}</HoverCard.Target>

      <HoverCard.Dropdown className="bg-zinc-900 border-zinc-800 p-2.5">
        <Stack gap={4}>
          {operacion.operaciones.map((o, i) => (
            <div
              key={`${o.tipo}-${o.correlativo ?? o.fecha}-${i}`}
              className={
                i > 0 ? "border-t border-zinc-800 pt-2 mt-1" : undefined
              }
            >
              <div className="flex items-baseline justify-between gap-3">
                <Text size="xs" fw={700} className="text-zinc-100">
                  {o.correlativo ??
                    (o.tipo === "blending" ? "Blending" : "Zarandeo")}
                </Text>
                {o.cantidad !== null && (
                  <Text
                    size="xs"
                    className="text-zinc-300 tabular-nums shrink-0"
                  >
                    {o.cantidad.toFixed(2)} TN
                  </Text>
                )}
              </div>
              <Text size="xs" className="text-zinc-300">
                {[fechaOperacion(o.fecha), o.tipo_carbon]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </div>
          ))}
        </Stack>
      </HoverCard.Dropdown>
    </HoverCard>
  );
};

/**
 * Ficha de un movimiento.
 *
 * En una tabla los movimientos quedan dispersos en una fila muy ancha y hay
 * que seguir la linea con la vista. Como ficha, la informacion esta junta:
 * fecha, monto, categoria, descripcion y detalle.
 *
 * No se muestra el codigo del documento que origina el movimiento (la
 * "referencia"): es informacion de tramite, no de dinero, y el balance es
 * un resumen economico. El codigo sigue en la respuesta del API y se puede
 * buscar, pero no ocupa lugar en la tarjeta.
 *
 * Los gastos que pertenecen a una operacion agrupada explican su origen en
 * el popover al pasar el mouse por la tarjeta.
 */
const Ficha = ({
  movimiento,
  etiquetaCategoria,
}: {
  movimiento: RES_MovimientoBalance;
  etiquetaCategoria: string;
}) => {
  const esIngreso = movimiento.tipo === BalanceTipo.Ingreso;
  const operacion = movimiento.operacion_agrupada ?? null;
  const tieneOperacion = Boolean(operacion && operacion.operaciones.length > 0);

  const tarjeta = (
    <div
      className={`rounded-xl border bg-zinc-900/50 p-3 transition-colors ${
        tieneOperacion
          ? "border-zinc-800 hover:border-teal-700/60 hover:bg-zinc-900/80"
          : "border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/80"
      }`}
    >
      {/* Encabezado: fecha, categoria y monto */}
      <div className="flex items-baseline justify-between gap-2">
        <Group gap={"xs"} className="min-w-0">
          <Text
            size="xs"
            fw={600}
            className="text-zinc-200 tabular-nums shrink-0"
          >
            {dayjsCorto(movimiento.fecha)}
          </Text>
          <Badge
            size="sm"
            radius="sm"
            variant="light"
            color={movimiento.ambito === "MINERAL" ? "indigo" : "cyan"}
            title={etiquetaCategoria}
          >
            {etiquetaCategoria}
          </Badge>
        </Group>
        <Text
          size="sm"
          fw={800}
          className={`whitespace-nowrap shrink-0 tabular-nums leading-none ${
            esIngreso ? "text-teal-400" : "text-red-400"
          }`}
        >
          {esIngreso ? "+" : "−"}
          {formatearMonto(movimiento.moneda, Math.abs(movimiento.monto))}
        </Text>
      </div>

      {/* Descripcion y detalle */}
      <Text size="xs" fw={600} className="mt-1.5 text-zinc-100 leading-snug">
        {movimiento.descripcion || "—"}
      </Text>
      {movimiento.detalle && (
        <Text size="xs" className="mt-0.5 text-zinc-300 leading-snug italic">
          {movimiento.detalle}
        </Text>
      )}
    </div>
  );

  if (!tieneOperacion) {
    return tarjeta;
  }

  return (
    <DesgloseOperacion operacion={operacion!}>{tarjeta}</DesgloseOperacion>
  );
};

/** "07 nov 26" */
const dayjsCorto = (fecha: string): string => {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return fecha;
  const meses = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  return `${String(d.getDate()).padStart(2, "0")} ${meses[d.getMonth()]} ${String(
    d.getFullYear(),
  ).slice(2)}`;
};

/**
 * Lista de movimientos del periodo, en dos columnas.
 *
 * Cada movimiento es una ficha. En dos columnas las fichas llenan el ancho
 * de la pantalla y se leen de arriba hacia abajo, como una lista, sin el
 * costo de una tabla muy ancha.
 */
export const BalancesListaMovimientos = ({
  movimientos,
  loading,
  etiquetas,
}: Props) => {
  const [pagina, setPagina] = useState(1);

  const totalPaginas = Math.max(1, Math.ceil(movimientos.length / POR_PAGINA));

  // Si el filtro deja menos paginas, se vuelve a la primera.
  useEffect(() => {
    setPagina(1);
  }, [movimientos]);

  const visibles = useMemo(() => {
    const desde = (pagina - 1) * POR_PAGINA;
    return movimientos.slice(desde, desde + POR_PAGINA);
  }, [movimientos, pagina]);

  if (movimientos.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-800 px-4 py-14 text-center">
        <Text size="xs" className="text-zinc-500">
          {loading
            ? "Cargando movimientos..."
            : "No hay movimientos que cumplan los filtros aplicados."}
        </Text>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
        {visibles.map((m) => (
          <Ficha
            key={m.id_origen}
            movimiento={m}
            etiquetaCategoria={etiquetas.get(m.origen) ?? m.origen}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <Text size="xs" className="text-zinc-400 tabular-nums">
          {movimientos.length}{" "}
          {movimientos.length === 1 ? "movimiento" : "movimientos"}
          {totalPaginas > 1 && ` · página ${pagina} de ${totalPaginas}`}
        </Text>
        {totalPaginas > 1 && (
          <Pagination
            size="sm"
            radius="lg"
            value={pagina}
            onChange={setPagina}
            total={totalPaginas}
            siblings={1}
            getItemProps={(page) => ({
              "aria-label": `Página ${page}`,
            })}
          />
        )}
      </div>
    </div>
  );
};
