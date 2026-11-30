import { useMemo, useState } from "react";
import { ActionIcon, Badge, Button, Select, Text, Tooltip } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import {
  IconBuildingWarehouse,
  IconCalendarEvent,
  IconChartLine,
  IconRefresh,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import "@mantine/dates/styles.css";

import { getCoincidencias } from "../../../../shared/functions/get-coincidencias";
import { CLASES_INPUT } from "../dashboard-estilos";
import type {
  IPeriodoDashboard,
  TIndicadorFlujo,
  TPresetPeriodo,
} from "../../hooks/useDashboard";

const PRESETS: { value: TPresetPeriodo; label: string }[] = [
  { value: "hoy", label: "Hoy" },
  { value: "semana", label: "Ultimos 7 dias" },
  { value: "mes", label: "Este mes" },
  { value: "mes-anterior", label: "Mes anterior" },
  { value: "trimestre", label: "Ultimos 3 meses" },
  { value: "anio", label: "Este año" },
  { value: "personalizado", label: "Personalizado" },
];

const MESES_TENDENCIA = [
  { value: "6", label: "6 meses" },
  { value: "12", label: "12 meses" },
];

/** Nombre legible del indicador, para los avisos de periodo propio. */
const NOMBRE_INDICADOR: Record<TIndicadorFlujo, string> = {
  balance: "Balance",
  cobros: "Cobros",
  compras: "Compras",
};

/**
 * Bloques que SI tienen dimension de almacen.
 *
 * El filtro por almacen recorta solo estos: el balance y los cobros son
 * magnitudes de toda la empresa. Decirlo en la barra evita que el usuario
 * espere un recorte que no va a llegar.
 */
const AFECTADOS_POR_ALMACEN = [
  "Stock critico",
  "Mantenimiento",
  "Pendientes",
  "Compras",
];

interface Props {
  preset: TPresetPeriodo;
  onPreset: (preset: TPresetPeriodo) => void;
  rangoPersonalizado: IPeriodoDashboard | null;
  onRangoPersonalizado: (rango: IPeriodoDashboard) => void;
  almacenes: { value: string; label: string }[];
  almacenActivo: number | null;
  onAlmacen: (id: number | null) => void;
  mesesTendencia: number;
  onMesesTendencia: (meses: number) => void;
  indicadoresConPeriodoPropio: TIndicadorFlujo[];
  onUnificar: () => void;
  loading: boolean;
  onRecargar: () => void;
}

/**
 * Barra de herramientas del dashboard.
 *
 * Es el lugar donde vive el ALCANCE de la lectura: que periodo se mira, de
 * que almacen y con que ventana de tendencia. Todo lo que se elige aqui
 * mueve datos de verdad, y todo cambio se refleja en los bloques.
 */
export const DashboardToolbar = ({
  preset,
  onPreset,
  rangoPersonalizado,
  onRangoPersonalizado,
  almacenes,
  almacenActivo,
  onAlmacen,
  mesesTendencia,
  onMesesTendencia,
  indicadoresConPeriodoPropio,
  onUnificar,
  loading,
  onRecargar,
}: Props) => {
  const [busquedaAlmacen, setBusquedaAlmacen] = useState("");

  /**
   * Almacenes visibles segun lo que se escribe.
   *
   * Se usa la busqueda tolerante del proyecto (Fuse + FlexSearch) porque es
   * un catalogo: escribir "almc" tiene que encontrar "Almacen Central".
   */
  const almacenesVisibles = useMemo(() => {
    const query = busquedaAlmacen.trim();
    if (!query) return almacenes;

    return getCoincidencias(almacenes, query, {
      keys: ["label"],
      fuseThreshold: 0.4,
    }).map((resultado) => resultado.item);
  }, [almacenes, busquedaAlmacen]);

  const nombreAlmacen = useMemo(() => {
    if (almacenActivo === null) return null;
    return almacenes.find((a) => a.value === String(almacenActivo))?.label ?? null;
  }, [almacenes, almacenActivo]);

  return (
    <section className="rounded-xl border border-zinc-800 bg-linear-to-r from-zinc-900/80 via-zinc-900/50 to-zinc-900/80 px-3 py-2 backdrop-blur-sm">
      <div className="flex flex-wrap items-end gap-2.5">
        {/* Periodo */}
        <div className="min-w-[168px]">
          <Text
            size="9px"
            fw={700}
            className="mb-1 uppercase tracking-[0.14em] text-zinc-500"
          >
            Periodo
          </Text>
          <Select
            aria-label="Periodo del dashboard"
            data={PRESETS}
            value={preset}
            onChange={(valor) => valor && onPreset(valor as TPresetPeriodo)}
            leftSection={
              <IconCalendarEvent className="h-4 w-4 text-zinc-500" />
            }
            radius="lg"
            size="xs"
            w={190}
            classNames={CLASES_INPUT}
            comboboxProps={{ withinPortal: true }}
          />
        </div>

        {/* Rango personalizado */}
        {preset === "personalizado" && (
          <div className="min-w-[220px]">
            <Text
              size="9px"
              fw={700}
              className="mb-1 uppercase tracking-[0.14em] text-zinc-500"
            >
              Rango de fechas
            </Text>
            <DatePickerInput
              type="range"
              aria-label="Rango de fechas"
              placeholder="Desde - Hasta"
              valueFormat="DD/MM/YYYY"
              locale="es"
              value={[
                rangoPersonalizado?.fecha_inicio ?? null,
                rangoPersonalizado?.fecha_fin ?? null,
              ]}
              onChange={(valor) => {
                const [inicio, fin] = valor;
                if (!inicio || !fin) return;
                onRangoPersonalizado({
                  fecha_inicio: inicio,
                  fecha_fin: fin,
                });
              }}
              radius="lg"
              size="xs"
              w={230}
              classNames={CLASES_INPUT}
              popoverProps={{ withinPortal: true }}
            />
          </div>
        )}

        {/* Almacen */}
        <div className="min-w-[190px]">
          <Text
            size="9px"
            fw={700}
            className="mb-1 uppercase tracking-[0.14em] text-zinc-500"
          >
            Almacen
          </Text>
          <Select
            aria-label="Almacen"
            data={almacenesVisibles}
            value={almacenActivo === null ? null : String(almacenActivo)}
            onChange={(valor) =>
              onAlmacen(valor === null ? null : Number(valor))
            }
            leftSection={
              <IconBuildingWarehouse className="h-4 w-4 text-zinc-500" />
            }
            placeholder="Todos los almacenes"
            searchable
            searchValue={busquedaAlmacen}
            onSearchChange={setBusquedaAlmacen}
            nothingFoundMessage="Sin coincidencias"
            radius="lg"
            size="xs"
            w={230}
            classNames={CLASES_INPUT}
            comboboxProps={{ withinPortal: true }}
          />
        </div>

        {/* Ventana de tendencia */}
        <div className="min-w-[130px]">
          <Text
            size="9px"
            fw={700}
            className="mb-1 uppercase tracking-[0.14em] text-zinc-500"
          >
            Tendencia
          </Text>
          <Select
            aria-label="Ventana de tendencia"
            data={MESES_TENDENCIA}
            value={String(mesesTendencia)}
            onChange={(valor) => valor && onMesesTendencia(Number(valor))}
            leftSection={<IconChartLine className="h-4 w-4 text-zinc-500" />}
            radius="lg"
            size="xs"
            w={140}
            classNames={CLASES_INPUT}
            comboboxProps={{ withinPortal: true }}
          />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Tooltip
            label={`Actualizado ${dayjs().format("DD/MM/YYYY HH:mm")}. El periodo anterior se calcula sobre los mismos dias, justo antes.`}
            withArrow
          >
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              radius="lg"
              onClick={onRecargar}
              loading={loading}
              aria-label="Actualizar indicadores"
              className="text-zinc-400 transition-colors hover:text-indigo-300"
            >
              <IconRefresh className="h-4 w-4" />
            </ActionIcon>
          </Tooltip>
        </div>
      </div>

      {/* Contexto de los filtros: que cambia y que no */}
      {(indicadoresConPeriodoPropio.length > 0 || almacenActivo !== null) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-2">
          {indicadoresConPeriodoPropio.length > 0 && (
            <>
              <Badge
                size="sm"
                radius="sm"
                variant="light"
                color="cyan"
                className="uppercase tracking-wide"
              >
                {indicadoresConPeriodoPropio.length} con periodo propio
              </Badge>

              <Text size="xs" className="text-zinc-400">
                {indicadoresConPeriodoPropio
                  .map((indicador) => NOMBRE_INDICADOR[indicador])
                  .join(", ")}
              </Text>

              <Button
                size="compact-xs"
                radius="lg"
                variant="light"
                color="indigo"
                onClick={onUnificar}
              >
                Unificar con el periodo general
              </Button>
            </>
          )}

          {almacenActivo !== null && (
            <>
              <Badge
                size="sm"
                radius="sm"
                variant="light"
                color="indigo"
                className="uppercase tracking-wide"
              >
                Almacen: {nombreAlmacen}
              </Badge>

              <Text size="xs" className="text-zinc-400">
                Afecta a {AFECTADOS_POR_ALMACEN.join(", ").toLowerCase()}. El
                balance y los cobros son de toda la empresa.
              </Text>
            </>
          )}
        </div>
      )}
    </section>
  );
};
