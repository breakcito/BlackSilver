import { Select } from "@mantine/core";
import dayjs from "dayjs";

import { MESES } from "../../../../shared/variables/meses";
import { CLASES_INPUT } from "../dashboard-estilos";
import type { IPeriodoDashboard } from "../../hooks/useDashboard";

interface Props {
  /** Rango actual del bloque. */
  rango: IPeriodoDashboard;
  anios: number[];
  onCambio: (rango: IPeriodoDashboard) => void;
  /** El rango no es un mes natural (preset "hoy", "7 dias", personalizado). */
  parcial?: boolean;
}

/**
 * Rango de un mes natural.
 */
const rangoDeMes = (mes: number, anio: number): IPeriodoDashboard => {
  const base = dayjs(`${anio}-${String(mes).padStart(2, "0")}-01`);
  return {
    fecha_inicio: base.startOf("month").format("YYYY-MM-DD"),
    fecha_fin: base.endOf("month").format("YYYY-MM-DD"),
  };
};

/**
 * Control de periodo de un bloque de flujo.
 *
 * El bloque puede apartarse del rango general y mirar su propio mes: por
 * eso el control sigue estando en la cabecera de cada bloque, y no solo en
 * la barra de herramientas.
 *
 * Cuando el rango NO es un mes natural (porque el rango general es "hoy",
 * "ultimos 7 dias" o un rango personalizado), los selectores se muestran
 * igual, pero se avisan con `parcial`: el bloque esta midiendo algo mas
 * chico que el mes que se ve en el selector.
 */
export const DashboardPeriodo = ({
  rango,
  anios,
  onCambio,
  parcial = false,
}: Props) => {
  const dataAnios = anios.map((a) => ({ value: String(a), label: String(a) }));

  const inicio = dayjs(rango.fecha_inicio);
  const mes = inicio.month() + 1;
  const anio = inicio.year();

  return (
    <div className="flex items-center gap-1.5">
      {parcial && (
        <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-amber-300">
          Rango parcial
        </span>
      )}

      <Select
        aria-label="Mes"
        data={MESES}
        value={String(mes)}
        onChange={(valor) => valor && onCambio(rangoDeMes(Number(valor), anio))}
        radius="lg"
        size="xs"
        w={92}
        classNames={CLASES_INPUT}
        comboboxProps={{ withinPortal: true }}
      />

      <Select
        aria-label="Año"
        data={dataAnios}
        value={String(anio)}
        onChange={(valor) => valor && onCambio(rangoDeMes(mes, Number(valor)))}
        radius="lg"
        size="xs"
        w={76}
        classNames={CLASES_INPUT}
        comboboxProps={{ withinPortal: true }}
      />
    </div>
  );
};
