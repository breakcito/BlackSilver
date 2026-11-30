import { useState, type ReactNode } from "react";
import { Badge, Button, SegmentedControl, Select, Text } from "@mantine/core";
import { IconLink } from "@tabler/icons-react";

import { useTitlePage } from "../../../hooks/useTitlePage";
import {
  useDashboard,
  esRangoDeMes,
  type TIndicadorFlujo,
} from "../hooks/useDashboard";
import { useDashboardSerie } from "../hooks/useDashboardSerie";
import { CLASES_INPUT } from "./dashboard-estilos";
import { TONOS, leyendaPendientes } from "./dashboard-paleta";
import { DashboardBloque } from "./components/dashboard-bloque";
import { LeyendaTotales } from "./components/dashboard-grafico";
import { DashboardKpis } from "./components/dashboard-kpis";
import { DashboardPeriodo } from "./components/dashboard-periodo";
import { DashboardToolbar } from "./components/dashboard-toolbar";
import { BloqueCobros } from "./components/bloque-cobros";
import { BloqueCompras } from "./components/bloque-compras";
import { BloqueMantenimiento } from "./components/bloque-mantenimiento";
import { BloquePendientes } from "./components/bloque-pendientes";
import { BloqueStock } from "./components/bloque-stock";
import { BloqueTendencia, type TVista } from "./components/bloque-tendencia";

/**
 * Dashboard: la lectura de la empresa de un vistazo.
 *
 * Pensado para que quepa en una pantalla: cuatro cifras arriba, el grafico
 * de tiempo a lo ancho y los bloques operativos en dos filas.
 *
 * Cada bloque es UN grafico con su detalle en el tooltip: nada de listas
 * planas debajo ni modales. Lo que hay que ver esta a la vista; lo que
 * hay que consultar, con el cursor encima.
 */
export const DashboardPage = () => {
  useTitlePage("Dashboard");

  const {
    preset,
    aplicarPreset,
    rangoPersonalizado,
    setRangoPersonalizado,
    periodos,
    rangoComun,
    indicadoresConPeriodoPropio,
    apartarPeriodo,
    unificarPeriodo,
    unificarTodos,
    anios,
    almacenes,
    almacenActivo,
    setAlmacenActivo,
    mesesTendencia,
    setMesesTendencia,
    datos,
    loading,
    cargar,
  } = useDashboard();

  const {
    serie,
    loading: cargandoSerie,
    error: errorSerie,
  } = useDashboardSerie(rangoComun.fecha_fin, mesesTendencia);

  /* Lectura y moneda del grafico de tendencia */
  const [vista, setVista] = useState<TVista>("flujo");
  const [monedaTendencia, setMonedaTendencia] = useState("Soles");

  /* Moneda de la cartera por cobrar */
  const [monedaCobros, setMonedaCobros] = useState("Soles");

  if (!datos) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Text size="sm" className="text-zinc-500">
          {loading
            ? "Cargando indicadores..."
            : "No se pudieron cargar los indicadores"}
        </Text>
      </div>
    );
  }

  /**
   * Cabecera de un bloque de flujo: su periodo propio.
   *
   * Cuando el bloque se aparta del rango general se avisa y se ofrece
   * volver: un filtro nunca queda escondido. `extra` cuelga al lado de los
   * selectores de periodo, para que los filtros que acotan la misma
   * lectura se vean juntos.
   */
  const accionesFlujo = (indicador: TIndicadorFlujo, extra?: ReactNode) => {
    const esPropio = indicadoresConPeriodoPropio.includes(indicador);
    const rango = periodos[indicador];

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {esPropio && (
          <>
            <Badge
              size="xs"
              radius="sm"
              variant="light"
              color="cyan"
              leftSection={<IconLink className="h-3 w-3" />}
            >
              Periodo propio
            </Badge>

            <Button
              size="compact-xs"
              radius="lg"
              variant="subtle"
              color="gray"
              onClick={() => unificarPeriodo(indicador)}
            >
              Volver al general
            </Button>
          </>
        )}

        <DashboardPeriodo
          rango={rango}
          anios={anios}
          parcial={!esRangoDeMes(rango)}
          onCambio={(nuevo) => apartarPeriodo(indicador, nuevo)}
        />

        {extra}
      </div>
    );
  };

  /**
   * Controles de la tendencia, en la cabecera del bloque.
   *
   * Van arriba para que el grafico no tenga que reservar un renglon de
   * controles encima: la pantalla es el recurso escaso.
   */
  const controlesTendencia = (
    <div className="flex flex-wrap items-center gap-1.5">
      <SegmentedControl
        size="xs"
        radius="lg"
        color="indigo"
        value={vista}
        onChange={(valor) => setVista(valor as TVista)}
        data={[
          { value: "flujo", label: "Ingresos / Egresos" },
          { value: "resultado", label: "Resultado" },
        ]}
      />

      <Select
        aria-label="Moneda de la tendencia"
        data={["Soles", "D�lares"]}
        value={monedaTendencia}
        onChange={(valor) => valor && setMonedaTendencia(valor)}
        radius="lg"
        size="xs"
        w={104}
        classNames={CLASES_INPUT}
        comboboxProps={{ withinPortal: true }}
      />
    </div>
  );

  return (
    <div className="animate-fade-in space-y-3">
      {/* Alcance */}
      <DashboardToolbar
        preset={preset}
        onPreset={aplicarPreset}
        rangoPersonalizado={rangoPersonalizado}
        onRangoPersonalizado={setRangoPersonalizado}
        almacenes={almacenes}
        almacenActivo={almacenActivo}
        onAlmacen={setAlmacenActivo}
        mesesTendencia={mesesTendencia}
        onMesesTendencia={setMesesTendencia}
        indicadoresConPeriodoPropio={indicadoresConPeriodoPropio}
        onUnificar={unificarTodos}
        loading={loading}
        onRecargar={() => void cargar()}
      />

      {/* Cifras */}
      <DashboardKpis datos={datos} loading={loading} />

      {/* Fila 1: la serie del tiempo y los dos bloque de almacen */}
      <div className="grid gap-3 xl:grid-cols-12">
        <div className="h-full xl:col-span-5">
          <DashboardBloque
            titulo="Evolucion del balance"
            descripcion={`${mesesTendencia} meses`}
            acciones={controlesTendencia}
            loading={cargandoSerie}
          >
            <BloqueTendencia
              serie={serie}
              loading={cargandoSerie}
              error={errorSerie}
              vista={vista}
              moneda={monedaTendencia}
            />
          </DashboardBloque>
        </div>

        <div className="h-full xl:col-span-4">
          <DashboardBloque
            titulo="Stock critico por almacen"
            descripcion="Por debajo del stock minimo"
            contador={datos.stock_critico.resumen.total_items}
            loading={loading}
          >
            <BloqueStock stock={datos.stock_critico} />
          </DashboardBloque>
        </div>

        <div className="h-full xl:col-span-3">
          <DashboardBloque
            titulo="Alertas de mantenimiento"
            descripcion="Maquinas que necesitan intervencion"
            contador={
              datos.mantenimiento_alertas.resumen.vencidos +
              datos.mantenimiento_alertas.resumen.criticos
            }
            tono={TONOS.violet}
            loading={loading}
          >
            <BloqueMantenimiento mantenimiento={datos.mantenimiento_alertas} />
          </DashboardBloque>
        </div>
      </div>

      {/* Fila 2: el embudo, la cartera y el abastecimiento */}
      <div className="grid gap-3 xl:grid-cols-12">
        <div className="h-full xl:col-span-3">
          <DashboardBloque
            titulo="Pendientes de atencion"
            descripcion="Items que esperan accion"
            contador={datos.pendientes_atencion.resumen.total}
            acciones={
              <LeyendaTotales
                items={leyendaPendientes(
                  datos.pendientes_atencion.resumen.por_tipo,
                )}
              />
            }
            loading={loading}
          >
            <BloquePendientes pendientes={datos.pendientes_atencion} />
          </DashboardBloque>
        </div>

        <div className="h-full xl:col-span-4">
          <DashboardBloque
            titulo="Cobros pendientes"
            descripcion="Por tipo de comprobante"
            contador={datos.cobros_pendientes.resumen.total_comprobantes}
            acciones={accionesFlujo(
              "cobros",
              <Select
                aria-label="Moneda de la cartera"
                data={["Soles", "D�lares"]}
                value={monedaCobros}
                onChange={(valor) => valor && setMonedaCobros(valor)}
                radius="lg"
                size="xs"
                w={104}
                classNames={CLASES_INPUT}
                comboboxProps={{ withinPortal: true }}
              />,
            )}
            loading={loading}
          >
            <BloqueCobros
              cobros={datos.cobros_pendientes}
              moneda={monedaCobros}
            />
          </DashboardBloque>
        </div>

        <div className="h-full xl:col-span-5">
          <DashboardBloque
            titulo="Compras pendientes de recepcion"
            descripcion="Ordenes por antiguedad"
            contador={datos.compras_pendientes.resumen.total_ocs}
            acciones={accionesFlujo("compras")}
            loading={loading}
          >
            <BloqueCompras compras={datos.compras_pendientes} />
          </DashboardBloque>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
