import { useMemo, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Tooltip,
} from "@mantine/core";
import {
  IconDeviceFloppy,
  IconPlus,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { formatNumber } from "../../../../shared/functions/formatNumber";
import { getCoincidencias } from "../../../../shared/functions/get-coincidencias";
import { ElementoQuimicoMineral } from "../../../../shared/enums/venta-mineral/elemento-quimico-mineral";
import { UnidadMedidaLeyMineral } from "../../../../shared/enums/venta-mineral/unidad-medida-ley-mineral";
import { UnidadMedidaPrecioMineral } from "../../../../shared/enums/venta-mineral/unidad-medida-precio-mineral";
import {
  Schema_Liquidacion,
  type RegistrarLiquidacionRequest,
} from "../../service/venta-mineral.requests";
import type {
  FleteDespachoItem,
  LiquidacionMineralItem,
} from "../../service/venta-mineral.responses";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { RegistroCliente } from "../../../clientes/presentation/registro-cliente/registro-cliente";
import type { ClienteResponse } from "../../../clientes/service/clientes.responses";
import { inputClasses } from "../components/input-classes";
import {
  calcularImportesLiquidacion,
  calcularPagableElemento,
  DETRACCION_ESTANDAR_POR_DEFECTO,
  IGV_POR_DEFECTO,
  MERMA_POR_DEFECTO,
  round2,
  round3,
} from "./calculos-despacho";

/** La liquidacion se registra en DOLARES. */
const SIMBOLO = "$";

interface DetalleFormItem {
  elemento_quimico: string;
  ley_elemento: number | string;
  unidad_medida: string;
  precio: number | string;
  unidad_medida_precio: string;
  pagable: number | string;
}

const crearDetalleVacio = (
  elemento: string = ElementoQuimicoMineral.Plata,
): DetalleFormItem => ({
  elemento_quimico: elemento,
  ley_elemento: 0,
  unidad_medida:
    elemento === ElementoQuimicoMineral.Oro ||
    elemento === ElementoQuimicoMineral.Plata
      ? UnidadMedidaLeyMineral.Gramos
      : UnidadMedidaLeyMineral.Porcentaje,
  precio: 0,
  unidad_medida_precio:
    elemento === ElementoQuimicoMineral.Oro ||
    elemento === ElementoQuimicoMineral.Plata
      ? UnidadMedidaPrecioMineral.Onzas
      : UnidadMedidaPrecioMineral.Toneladas,
  pagable: 0,
});

interface Props {
  close: () => void;
  clientes: { id_cliente: number; razon_social: string }[];
  /** Flete del despacho: su peso neto de balanza precarga el peso humedo (TMHN). */
  flete?: FleteDespachoItem | null;
  /** Si viene informada, el modal edita esa liquidacion. */
  liquidacion?: LiquidacionMineralItem | null;
  /** Ultima liquidacion registrada del despacho (para precargar al crear una nueva). */
  ultimaLiquidacion?: LiquidacionMineralItem | null;
  onClienteCreado?: (cliente: ClienteResponse) => void;
  onGuardar: (payload: RegistrarLiquidacionRequest) => Promise<boolean>;
}

/**
 * Registro y edicion de una liquidacion de mineral con sus elementos pagables.
 */
export const ModalLiquidacion = ({
  close,
  clientes,
  flete,
  liquidacion,
  ultimaLiquidacion,
  onClienteCreado,
  onGuardar,
}: Props) => {
  const esEdicion = Boolean(liquidacion);
  const base = liquidacion ?? ultimaLiquidacion ?? null;

  const [idCliente, setIdCliente] = useState<string | null>(() =>
    base?.id_cliente ? String(base.id_cliente) : null,
  );
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [codigo, setCodigo] = useState(
    () => liquidacion?.codigo_liquidacion ?? "",
  );
  const [fecha, setFecha] = useState(() =>
    liquidacion?.fecha_liquidacion
      ? dayjs(liquidacion.fecha_liquidacion).format("YYYY-MM-DD")
      : dayjs().format("YYYY-MM-DD"),
  );
  const [fechaFijacion, setFechaFijacion] = useState(() =>
    base?.fecha_fijacion ? dayjs(base.fecha_fijacion).format("YYYY-MM-DD") : "",
  );

  /* ---------------- Pesos ---------------- */
  const [pesoHumedo, setPesoHumedo] = useState<number | string>(() => {
    if (base) return base.peso_humedo ?? 0;
    const pesoNeto = Number(flete?.peso_neto ?? 0);
    return pesoNeto > 0 ? pesoNeto : Number(flete?.peso_guia ?? 0);
  });
  const [porcentajeHumedad, setPorcentajeHumedad] = useState<number | string>(
    () => base?.porcentaje_humedad ?? 0,
  );
  const [pesoSecoEditado, setPesoSecoEditado] = useState(() => Boolean(base));
  const [pesoSecoManual, setPesoSecoManual] = useState<number | string>(() => {
    if (base) return base.peso_seco ?? 0;
    const ph = Number(flete?.peso_neto ?? 0) || Number(flete?.peso_guia ?? 0);
    return round3(ph);
  });
  const [merma, setMerma] = useState<number | string>(
    () => base?.merma ?? MERMA_POR_DEFECTO,
  );
  const [pesoSecoNetoEditado, setPesoSecoNetoEditado] = useState(() =>
    Boolean(base),
  );
  const [pesoSecoNetoManual, setPesoSecoNetoManual] = useState<number | string>(
    () => {
      if (base) return base.peso_seco_neto ?? 0;
      const ph = Number(flete?.peso_neto ?? 0) || Number(flete?.peso_guia ?? 0);
      return round3(Math.max(0, ph * (1 - MERMA_POR_DEFECTO / 100)));
    },
  );

  /* ---------------- Elementos (detalles) ---------------- */
  const [detalles, setDetalles] = useState<DetalleFormItem[]>(() => {
    if (base?.detalles && base.detalles.length > 0) {
      return base.detalles.map((d) => ({
        elemento_quimico: d.elemento_quimico,
        ley_elemento: d.ley_elemento ?? 0,
        unidad_medida: d.unidad_medida ?? UnidadMedidaLeyMineral.Gramos,
        precio: d.precio ?? 0,
        unidad_medida_precio:
          d.unidad_medida_precio ?? UnidadMedidaPrecioMineral.Onzas,
        pagable: d.pagable ?? 0,
      }));
    }
    return [crearDetalleVacio(ElementoQuimicoMineral.Plata)];
  });

  /* ---------------- Impuestos y deducciones ---------------- */
  const [totalPagablesEditado, setTotalPagablesEditado] = useState(() =>
    Boolean(base),
  );
  const [totalPagablesManual, setTotalPagablesManual] = useState<
    number | string
  >(() => (base ? (base.total_pagables ?? 0) : 0));
  const [totalDeducciones, setTotalDeducciones] = useState<number | string>(
    () => base?.total_deducciones ?? 0,
  );
  const [porcentajeIgv, setPorcentajeIgv] = useState<number | string>(
    () => base?.porcentaje_igv ?? IGV_POR_DEFECTO,
  );
  const [porcentajeDetraccion, setPorcentajeDetraccion] = useState<
    number | string
  >(() => base?.porcentaje_detraccion ?? DETRACCION_ESTANDAR_POR_DEFECTO);
  const [observaciones, setObservaciones] = useState(
    () => liquidacion?.observaciones ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [openNuevoCliente, setOpenNuevoCliente] = useState(false);

  const clientesVisibles = useMemo(() => {
    const q = busquedaCliente.trim();
    if (!q) return clientes;
    return getCoincidencias(clientes, q, {
      keys: ["razon_social"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [clientes, busquedaCliente]);

  const recalcularPesoSeco = (ph: number | string, hum: number | string) => {
    const phNum = Number(ph) || 0;
    const humNum = Number(hum) || 0;
    return round3(Math.max(0, phNum * (1 - humNum / 100)));
  };

  const recalcularPesoSecoNeto = (ps: number | string, m: number | string) => {
    const psNum = Number(ps) || 0;
    const mNum = Number(m) || 0;
    return round3(Math.max(0, psNum * (1 - mNum / 100)));
  };

  const handlePesoHumedoChange = (val: number | string) => {
    setPesoHumedo(val);
    setPesoSecoEditado(false);
    const nuevoPs = recalcularPesoSeco(val, porcentajeHumedad);
    setPesoSecoManual(nuevoPs);
    setPesoSecoNetoEditado(false);
    setPesoSecoNetoManual(recalcularPesoSecoNeto(nuevoPs, merma));
  };

  const handleHumedadChange = (val: number | string) => {
    setPorcentajeHumedad(val);
    setPesoSecoEditado(false);
    const nuevoPs = recalcularPesoSeco(pesoHumedo, val);
    setPesoSecoManual(nuevoPs);
    setPesoSecoNetoEditado(false);
    setPesoSecoNetoManual(recalcularPesoSecoNeto(nuevoPs, merma));
  };

  const handlePesoSecoChange = (val: number | string) => {
    setPesoSecoEditado(true);
    setPesoSecoManual(val);
    setPesoSecoNetoEditado(false);
    setPesoSecoNetoManual(recalcularPesoSecoNeto(val, merma));
  };

  const handleMermaChange = (val: number | string) => {
    setMerma(val);
    setPesoSecoNetoEditado(false);
    const ps = pesoSecoEditado ? pesoSecoManual : importes.peso_seco;
    setPesoSecoNetoManual(recalcularPesoSecoNeto(ps, val));
  };

  const handlePesoSecoNetoChange = (val: number | string) => {
    setPesoSecoNetoEditado(true);
    setPesoSecoNetoManual(val);
  };

  const actualizarDetalle = (
    indice: number,
    patch: Partial<DetalleFormItem>,
    recalcularPagable: boolean = false,
  ) => {
    setDetalles((prev) => {
      const siguienteLista = prev.map((item, i) => {
        if (i !== indice) return item;
        const siguiente = { ...item, ...patch };
        if (recalcularPagable) {
          const leyNum = Number(siguiente.ley_elemento) || 0;
          const precioNum = Number(siguiente.precio) || 0;
          if (leyNum > 0 && precioNum > 0) {
            siguiente.pagable = calcularPagableElemento(
              leyNum,
              siguiente.unidad_medida,
              precioNum,
              siguiente.unidad_medida_precio,
            );
          }
        }
        return siguiente;
      });
      setTotalPagablesEditado(false);
      setTotalPagablesManual(
        round2(
          siguienteLista.reduce((acc, d) => acc + (Number(d.pagable) || 0), 0),
        ),
      );
      return siguienteLista;
    });
  };

  const agregarDetalle = () => {
    const usados = new Set(detalles.map((d) => d.elemento_quimico));
    const siguienteElemento =
      Object.values(ElementoQuimicoMineral).find((el) => !usados.has(el)) ??
      ElementoQuimicoMineral.Oro;
    setDetalles((prev) => [...prev, crearDetalleVacio(siguienteElemento)]);
  };

  const quitarDetalle = (indice: number) => {
    setDetalles((prev) => {
      const siguienteLista = prev.filter((_, i) => i !== indice);
      setTotalPagablesEditado(false);
      setTotalPagablesManual(
        round2(
          siguienteLista.reduce((acc, d) => acc + (Number(d.pagable) || 0), 0),
        ),
      );
      return siguienteLista;
    });
  };

  const handleTotalPagablesChange = (val: number | string) => {
    setTotalPagablesEditado(true);
    setTotalPagablesManual(val);
  };

  const totalPagablesCalculado = useMemo(
    () =>
      round2(detalles.reduce((acc, d) => acc + (Number(d.pagable) || 0), 0)),
    [detalles],
  );

  const totalPagables = totalPagablesEditado
    ? Number(totalPagablesManual) || 0
    : totalPagablesCalculado;

  const importes = useMemo(
    () =>
      calcularImportesLiquidacion({
        peso_humedo: Number(pesoHumedo) || 0,
        porcentaje_humedad: Number(porcentajeHumedad) || 0,
        peso_seco_manual: pesoSecoEditado ? Number(pesoSecoManual) || 0 : null,
        merma: Number(merma) || 0,
        peso_seco_neto_manual: pesoSecoNetoEditado
          ? Number(pesoSecoNetoManual) || 0
          : null,
        total_pagables: totalPagables,
        total_deducciones: Number(totalDeducciones) || 0,
        porcentaje_igv: Number(porcentajeIgv) || 0,
        porcentaje_detraccion: Number(porcentajeDetraccion) || 0,
      }),
    [
      pesoHumedo,
      porcentajeHumedad,
      pesoSecoEditado,
      pesoSecoManual,
      merma,
      pesoSecoNetoEditado,
      pesoSecoNetoManual,
      totalPagables,
      totalDeducciones,
      porcentajeIgv,
      porcentajeDetraccion,
    ],
  );

  const handleSubmit = async () => {
    setError(null);

    const payload: RegistrarLiquidacionRequest = {
      id_cliente: Number(idCliente),
      codigo_liquidacion: codigo.trim().toUpperCase(),
      fecha_liquidacion: fecha,
      fecha_fijacion: fechaFijacion || null,
      peso_humedo: Number(pesoHumedo) || 0,
      porcentaje_humedad: Number(porcentajeHumedad) || 0,
      peso_seco: pesoSecoEditado
        ? Number(pesoSecoManual) || 0
        : importes.peso_seco,
      merma: Number(merma) || 0,
      peso_seco_neto: pesoSecoNetoEditado
        ? Number(pesoSecoNetoManual) || 0
        : importes.peso_seco_neto,
      total_pagables: totalPagablesEditado
        ? Number(totalPagablesManual) || 0
        : importes.total_pagables,
      total_deducciones: Number(totalDeducciones) || 0,
      porcentaje_igv: Number(porcentajeIgv) || 0,
      porcentaje_detraccion: Number(porcentajeDetraccion) || 0,
      observaciones: observaciones.trim() || null,
      detalles: detalles.map((d) => ({
        elemento_quimico: d.elemento_quimico,
        ley_elemento: Number(d.ley_elemento) || 0,
        unidad_medida: d.unidad_medida,
        precio: Number(d.precio) || 0,
        unidad_medida_precio: d.unidad_medida_precio,
        pagable: Number(d.pagable) || 0,
      })),
    };

    const parsed = Schema_Liquidacion.safeParse(payload);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Revisa los datos de la liquidacion",
      );
      return;
    }

    setSaving(true);
    const ok = await onGuardar(payload);
    setSaving(false);

    if (ok) close();
  };

  return (
    <Stack gap="md">
      {error && (
        <Alert color="red" variant="light" title="Revisa los datos" radius="md">
          {error}
        </Alert>
      )}

      {!esEdicion && ultimaLiquidacion && (
        <Alert color="indigo" variant="light" radius="md">
          Se precargaron los cálculos de la liquidación previa (
          <strong>{ultimaLiquidacion.codigo_liquidacion}</strong>). Puedes
          modificar cualquier campo.
        </Alert>
      )}

      {/* ---------------- Datos generales ---------------- */}
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
        <Group gap="xs" align="flex-end" wrap="nowrap">
          <Select
            label="Cliente"
            placeholder="Selecciona el cliente"
            data={clientesVisibles.map((c) => ({
              value: String(c.id_cliente),
              label: c.razon_social,
            }))}
            value={idCliente}
            onChange={setIdCliente}
            searchable
            searchValue={busquedaCliente}
            onSearchChange={setBusquedaCliente}
            nothingFoundMessage="Sin clientes"
            comboboxProps={{ withinPortal: true }}
            disabled={saving}
            className="flex-1"
            classNames={inputClasses}
            size="xs"
            radius="lg"
            clearable
            required
          />
          <Tooltip label="Nuevo cliente" withArrow>
            <ActionIcon
              variant="light"
              color="indigo"
              size="md"
              radius="lg"
              onClick={() => setOpenNuevoCliente(true)}
              disabled={saving}
              aria-label="Nuevo cliente"
              className="shrink-0"
            >
              <IconPlus size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
        <TextInput
          label="Código de la liquidación"
          placeholder="LIQ-0001"
          value={codigo}
          onChange={(e) => setCodigo(e.currentTarget.value.toUpperCase())}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <TextInput
          label="Fecha de liquidación"
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.currentTarget.value)}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, sm: 10 }} spacing="sm">
        <TextInput
          label="Fecha fijación"
          type="date"
          value={fechaFijacion}
          onChange={(e) => setFechaFijacion(e.currentTarget.value)}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          className="col-span-2"
          radius="lg"
        />
        <NumberInput
          label="IGV (%)"
          value={porcentajeIgv}
          onChange={setPorcentajeIgv}
          max={100}
          hideControls
          className="col-span-2"
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="Detracción (%)"
          value={porcentajeDetraccion}
          onChange={setPorcentajeDetraccion}
          max={100}
          className="col-span-2"
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <Textarea
          label="Observaciones"
          placeholder="Notas de la liquidación..."
          value={observaciones}
          onChange={(e) =>
            setObservaciones(e.currentTarget.value.toUpperCase())
          }
          autosize
          minRows={2}
          maxRows={4}
          disabled={saving}
          classNames={inputClasses}
          className="col-span-4"
          size="xs"
          radius="lg"
        />
      </SimpleGrid>

      {/* ---------------- Pesos ---------------- */}
      <Divider
        label={
          <span className="text-xs font-semibold uppercase tracking-wide">
            Pesos
          </span>
        }
        className="border-zinc-800"
        labelPosition="left"
      />

      <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="sm">
        <NumberInput
          label="TMHN (t)"
          value={pesoHumedo}
          onChange={handlePesoHumedoChange}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <NumberInput
          label="Humedad H2O (%)"
          value={porcentajeHumedad}
          onChange={handleHumedadChange}
          max={100}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="Peso seco (t)"
          value={pesoSecoEditado ? pesoSecoManual : importes.peso_seco}
          onChange={handlePesoSecoChange}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="Merma (%)"
          value={merma}
          onChange={handleMermaChange}
          max={100}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="TMSN (t)"
          value={
            pesoSecoNetoEditado ? pesoSecoNetoManual : importes.peso_seco_neto
          }
          onChange={handlePesoSecoNetoChange}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
      </SimpleGrid>

      {/* ---------------- Elementos / Pagables ---------------- */}
      <Divider
        label={
          <span className="text-xs font-semibold uppercase tracking-wide">
            Elementos
          </span>
        }
        className="border-zinc-800"
        labelPosition="left"
      />

      <div className="flex flex-row justify-between gap-4 items-center px-2">
        <Text size="xs" c="gray">
          El pagable puede calcularse automáticamente o editarse directamente.
        </Text>
        <Button
          variant="light"
          color="indigo"
          size="compact-xs"
          radius="md"
          onClick={agregarDetalle}
          leftSection={<IconPlus size={12} />}
          disabled={saving}
        >
          Agregar elemento
        </Button>
      </div>

      <Stack gap="xs">
        {detalles.map((fila, indice) => (
          <Paper
            key={`detalle-liq-${indice}`}
            p="xs"
            radius="md"
            className="bg-zinc-900/60 border border-zinc-800/80"
          >
            <Group className="flex">
              <SimpleGrid
                cols={{ base: 2, sm: 6 }}
                spacing="xs"
                className="flex-1"
              >
                <Select
                  label="Elemento"
                  clearable
                  data={Object.values(ElementoQuimicoMineral)}
                  value={fila.elemento_quimico}
                  onChange={(val) =>
                    actualizarDetalle(
                      indice,
                      { elemento_quimico: val ?? ElementoQuimicoMineral.Oro },
                      false,
                    )
                  }
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                />
                <Select
                  clearable
                  label="Und. ley"
                  data={Object.values(UnidadMedidaLeyMineral)}
                  value={fila.unidad_medida}
                  onChange={(val) =>
                    actualizarDetalle(
                      indice,
                      {
                        unidad_medida: val ?? UnidadMedidaLeyMineral.Gramos,
                      },
                      true,
                    )
                  }
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                />
                <NumberInput
                  label="Ley"
                  value={fila.ley_elemento}
                  onChange={(val) =>
                    actualizarDetalle(indice, { ley_elemento: val }, true)
                  }
                  hideControls
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                />
                <NumberInput
                  label={`Precio int. (${SIMBOLO})`}
                  value={fila.precio}
                  onChange={(val) =>
                    actualizarDetalle(indice, { precio: val }, true)
                  }
                  hideControls
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                />
                <Select
                  clearable
                  label="Und. precio"
                  data={Object.values(UnidadMedidaPrecioMineral)}
                  value={fila.unidad_medida_precio}
                  onChange={(val) =>
                    actualizarDetalle(
                      indice,
                      {
                        unidad_medida_precio:
                          val ?? UnidadMedidaPrecioMineral.Onzas,
                      },
                      true,
                    )
                  }
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                />
                <NumberInput
                  label={`Pagable (${SIMBOLO})`}
                  value={fila.pagable}
                  onChange={(val) =>
                    actualizarDetalle(indice, { pagable: val }, false)
                  }
                  hideControls
                  disabled={saving}
                  classNames={inputClasses}
                  size="xs"
                  radius="lg"
                  required
                />
              </SimpleGrid>

              <Tooltip label="Quitar elemento" withArrow>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  size="md"
                  radius="md"
                  className="mt-6"
                  disabled={saving || detalles.length <= 1}
                  onClick={() => quitarDetalle(indice)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Tooltip>
            </Group>
          </Paper>
        ))}
      </Stack>

      <Divider
        label={
          <span className="text-xs font-semibold uppercase tracking-wide">
            Montos
          </span>
        }
        className="border-zinc-800"
        labelPosition="left"
      />
      {/* ---------------- Deducciones y Valor por TM ---------------- */}
      <div className="flex flex-row gap-4 items-center relative bottom-2">
        <NumberInput
          label={`Total pagables (${SIMBOLO})`}
          value={
            totalPagablesEditado ? totalPagablesManual : importes.total_pagables
          }
          onChange={handleTotalPagablesChange}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label={`Total deducciones (${SIMBOLO})`}
          value={totalDeducciones}
          onChange={setTotalDeducciones}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <div>
          <Text size="xs" c="gray">
            Valor por tonelada (TMSN)
          </Text>
          <Badge color="indigo" variant="light" size="lg" radius="md" mt={4}>
            {SIMBOLO} {formatNumber(importes.valor_por_tonelada)} / t
          </Badge>
        </div>
      </div>

      {/* ---------------- Resumen de importes ---------------- */}
      <Paper
        p="md"
        radius="lg"
        className="bg-zinc-900/60 border border-zinc-800 relative bottom-3"
      >
        <Text size="xs" fw={700} c="gray" tt="uppercase" mb="xs">
          Importes de la liquidación ({formatNumber(importes.peso_seco_neto, 3)}{" "}
          TMSN × {SIMBOLO} {formatNumber(importes.valor_por_tonelada)})
        </Text>
        <SimpleGrid cols={{ base: 2, md: 5 }} spacing="sm">
          <Text size="xs" c="gray">
            Subtotal
            <Text size="sm" fw={600} c="zinc.200">
              {SIMBOLO} {formatNumber(importes.subtotal)}
            </Text>
          </Text>
          <Text size="xs" c="gray">
            IGV ({formatNumber(Number(porcentajeIgv) || 0)}%)
            <Text size="sm" fw={600} c="zinc.200">
              {SIMBOLO} {formatNumber(importes.igv)}
            </Text>
          </Text>
          <Text size="xs" c="gray">
            Total
            <Text size="sm" fw={700} c="indigo.3">
              {SIMBOLO} {formatNumber(importes.total)}
            </Text>
          </Text>
          <Text size="xs" c="gray">
            Detracción ({formatNumber(Number(porcentajeDetraccion) || 0)}%)
            <Text size="sm" fw={600} c="orange.3">
              {SIMBOLO} {formatNumber(importes.detraccion)}
            </Text>
          </Text>
          <Text size="xs" c="gray">
            Neto
            <Text size="sm" fw={800} c="lime.3">
              {SIMBOLO} {formatNumber(importes.neto)}
            </Text>
          </Text>
        </SimpleGrid>
      </Paper>

      <Group justify="flex-end" gap="sm">
        <Button
          variant="default"
          onClick={close}
          disabled={saving}
          size="xs"
          radius="lg"
          leftSection={<IconX size={16} />}
        >
          Cancelar
        </Button>
        <Button
          color="indigo"
          onClick={handleSubmit}
          loading={saving}
          size="xs"
          radius="lg"
          leftSection={<IconDeviceFloppy size={16} />}
        >
          {esEdicion ? "Guardar cambios" : "Registrar liquidación"}
        </Button>
      </Group>

      <ModalEstandar
        opened={openNuevoCliente}
        close={() => setOpenNuevoCliente(false)}
        title="Registrar cliente"
        size="md"
      >
        <RegistroCliente
          modoCarbon={false}
          onCancel={() => setOpenNuevoCliente(false)}
          onSuccess={(nuevo) => {
            onClienteCreado?.(nuevo);
            setIdCliente(String(nuevo.id_cliente));
            setOpenNuevoCliente(false);
          }}
        />
      </ModalEstandar>
    </Stack>
  );
};
