import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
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
  IconCash,
  IconDeviceFloppy,
  IconFlask,
  IconLock,
  IconX,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { AuxService } from "../../../../service/auxiliar.service";
import { formatNumber } from "../../../../shared/functions/formatNumber";
import { MultiFilePicker } from "../../../../presentation/utils/archivo/multifile-picker";
import { Moneda } from "../../../../shared/enums/_generic/moneda";
import { ANALISIS_ES_FACTURABLE } from "../../../../shared/enums/venta-mineral/asumido-por-analisis";
import {
  MEDIO_PAGO_DESPACHO_EXIGE_OPERACION,
  MedioPagoDespacho,
} from "../../../../shared/enums/venta-mineral/medio-pago-despacho";
import type { RES_CuentaEmpresa } from "../../../../service/responses/cuenta-empresa";
import type { AnalisisLaboratorioItem } from "../../service/venta-mineral.responses";
import { inputClasses } from "../components/input-classes";
import { round2 } from "./calculos-despacho";

interface Props {
  close: () => void;
  /** Analisis del despacho disponibles para pago directo. */
  analisisDisponibles: AnalisisLaboratorioItem[];
  /** Si se abrio desde una tarjeta especifica, viene preseleccionado. */
  analisisInicial?: AnalisisLaboratorioItem | null;
  onGuardar: (payload: {
    id_analisis: number[];
    medio_pago: string;
    numero_operacion: string | null;
    fecha_hora_pago: string;
    monto_pagado: number;
    id_cuenta_bancaria_empresa: number | null;
    observacion: string | null;
    evidencias?: File[];
  }) => Promise<boolean>;
}

interface GrupoProveedor {
  id: number;
  nombre: string;
  ruc: string | null;
  analisis: AnalisisLaboratorioItem[];
}

const SIN_LABORATORIO = 0;

const idProveedor = (analisis: AnalisisLaboratorioItem): number =>
  analisis.id_laboratorio ?? SIN_LABORATORIO;

/**
 * Registro de un pago directo sobre uno o varios analisis de laboratorio
 * del mismo proveedor (cuando no entrega factura/comprobante).
 */
export const ModalPagoDirectoAnalisis = ({
  close,
  analisisDisponibles,
  analisisInicial,
  onGuardar,
}: Props) => {
  const [cuentas, setCuentas] = useState<RES_CuentaEmpresa[]>([]);
  const [idsAnalisis, setIdsAnalisis] = useState<number[]>(() =>
    analisisInicial ? [analisisInicial.id_analisis_laboratorio] : [],
  );
  const [medioPago, setMedioPago] = useState<string>(
    MedioPagoDespacho.Transferencia,
  );
  const [idCuenta, setIdCuenta] = useState<string | null>(null);
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [fechaHoraPago, setFechaHoraPago] = useState(
    dayjs().format("YYYY-MM-DDTHH:mm"),
  );
  const [montoPagado, setMontoPagado] = useState<number | string>(() =>
    analisisInicial ? Number(analisisInicial.costo_servicio) || 0 : 0,
  );
  const [montoEditadoManual, setMontoEditadoManual] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const res = await AuxService.get_cuentas_empresa({});
        if (cancel) return;
        if (res.success && res.data) setCuentas(res.data);
      } catch (e) {
        console.error(e);
      }
    })();

    return () => {
      cancel = true;
    };
  }, []);

  const analisisPagables = useMemo(
    () =>
      analisisDisponibles.filter(
        (a) =>
          ANALISIS_ES_FACTURABLE(a.asumido_por) &&
          !a.id_comprobante_analisis_despacho &&
          !a.id_pago_comprobante_analisis_despacho,
      ),
    [analisisDisponibles],
  );

  const proveedorActivo = useMemo(() => {
    const marcado = analisisPagables.find((a) =>
      idsAnalisis.includes(a.id_analisis_laboratorio),
    );
    return marcado ? idProveedor(marcado) : null;
  }, [analisisPagables, idsAnalisis]);

  const gruposProveedor = useMemo(() => {
    const porId = new Map<number, GrupoProveedor>();

    analisisPagables.forEach((analisis) => {
      const id = idProveedor(analisis);
      const grupo = porId.get(id);

      if (grupo) {
        grupo.analisis.push(analisis);
        return;
      }

      porId.set(id, {
        id,
        nombre: analisis.laboratorio?.trim() || "Sin laboratorio",
        ruc: analisis.laboratorio_ruc,
        analisis: [analisis],
      });
    });

    return Array.from(porId.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre),
    );
  }, [analisisPagables]);

  const grupoActivo = useMemo(
    () => gruposProveedor.find((g) => g.id === proveedorActivo) ?? null,
    [gruposProveedor, proveedorActivo],
  );

  const analisisMarcados = useMemo(
    () =>
      analisisPagables.filter((a) =>
        idsAnalisis.includes(a.id_analisis_laboratorio),
      ),
    [analisisPagables, idsAnalisis],
  );

  const totalSeleccionado = useMemo(
    () =>
      round2(
        analisisMarcados.reduce(
          (acc, a) => acc + (Number(a.costo_servicio) || 0),
          0,
        ),
      ),
    [analisisMarcados],
  );

  const [totalCalibrado, setTotalCalibrado] = useState<number>(
    analisisInicial ? Number(analisisInicial.costo_servicio) || 0 : 0,
  );

  if (!montoEditadoManual && totalCalibrado !== totalSeleccionado) {
    setTotalCalibrado(totalSeleccionado);
    setMontoPagado(totalSeleccionado);
  }

  const handleToggle = (idAnalisis: number, marcado: boolean) => {
    setMontoEditadoManual(false);

    if (marcado) {
      const analisis = analisisPagables.find(
        (a) => a.id_analisis_laboratorio === idAnalisis,
      );
      const yaMarcado = analisisPagables.find((a) =>
        idsAnalisis.includes(a.id_analisis_laboratorio),
      );

      if (
        !analisis ||
        (yaMarcado && idProveedor(yaMarcado) !== idProveedor(analisis))
      ) {
        return;
      }

      setIdsAnalisis((prev) =>
        prev.includes(idAnalisis) ? prev : [...prev, idAnalisis],
      );
      return;
    }

    setIdsAnalisis((prev) => prev.filter((id) => id !== idAnalisis));
  };

  const exigeOperacion = MEDIO_PAGO_DESPACHO_EXIGE_OPERACION(medioPago);

  const cuentasVisibles = useMemo(
    () =>
      cuentas
        .filter((c) => (c.moneda ?? Moneda.Soles) === Moneda.Soles)
        .map((c) => ({
          value: String(c.id_cuenta_bancaria),
          label: `${c.banco} · ${c.numero_cuenta} (${c.moneda ?? Moneda.Soles})`,
        })),
    [cuentas],
  );

  const montoNum = Number(montoPagado) || 0;

  const handleSubmit = async () => {
    setError(null);

    if (idsAnalisis.length === 0) {
      setError("Selecciona al menos un analisis para pagar");
      return;
    }
    const proveedores = new Set(analisisMarcados.map(idProveedor));
    if (proveedores.size > 1) {
      setError("Los analisis de un pago directo deben ser del mismo laboratorio");
      return;
    }
    if (exigeOperacion && !numeroOperacion.trim()) {
      setError("El numero de operacion es obligatorio para este medio de pago");
      return;
    }
    if (exigeOperacion && !idCuenta) {
      setError("Debe indicar la cuenta bancaria desde donde se realizo el pago");
      return;
    }
    if (!fechaHoraPago) {
      setError("Debe indicar la fecha y hora del pago");
      return;
    }
    if (montoNum <= 0) {
      setError("El monto pagado debe ser mayor a 0");
      return;
    }

    setSaving(true);
    const ok = await onGuardar({
      id_analisis: idsAnalisis,
      medio_pago: medioPago,
      numero_operacion: numeroOperacion.trim() || null,
      fecha_hora_pago: fechaHoraPago,
      monto_pagado: montoNum,
      id_cuenta_bancaria_empresa: idCuenta ? Number(idCuenta) : null,
      observacion: observacion.trim() || null,
      evidencias: archivos.length > 0 ? archivos : undefined,
    });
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

      <Paper
        p="sm"
        radius="lg"
        className="bg-zinc-950/60 border border-zinc-800"
      >
        <Group gap="xs" mb="xs">
          <IconFlask size={16} className="text-teal-400" />
          <Text size="xs" fw={700} c="white">
            Análisis a pagar directamente
          </Text>
          <Badge color="teal" variant="light" size="xs" radius="sm">
            {analisisMarcados.length} de {analisisPagables.length}
          </Badge>
        </Group>

        {gruposProveedor.length === 0 ? (
          <Text size="xs" c="dimmed" ta="center" py="sm">
            No hay analisis propios pendientes para pago directo.
          </Text>
        ) : (
          <Stack gap="sm">
            {gruposProveedor.map((grupo) => {
              const bloqueadoGrupo =
                proveedorActivo !== null && grupo.id !== proveedorActivo;
              const marcados = grupo.analisis.filter((a) =>
                idsAnalisis.includes(a.id_analisis_laboratorio),
              ).length;

              return (
                <div key={grupo.id}>
                  <Group gap="xs" mb={4} wrap="nowrap">
                    <Text
                      size="xs"
                      fw={700}
                      c={bloqueadoGrupo ? "dimmed" : "teal.3"}
                      truncate
                    >
                      {grupo.nombre}
                    </Text>
                    {grupo.ruc && (
                      <Text size="xs" c="gray.5" className="font-mono">
                        {grupo.ruc}
                      </Text>
                    )}
                    <Badge
                      color={bloqueadoGrupo ? "gray" : "teal"}
                      variant="light"
                      size="xs"
                      radius="sm"
                    >
                      {marcados}/{grupo.analisis.length}
                    </Badge>
                    {bloqueadoGrupo && (
                      <IconLock size={12} className="text-zinc-600" />
                    )}
                  </Group>

                  <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xs">
                    {grupo.analisis.map((analisis) => {
                      const marcado = idsAnalisis.includes(
                        analisis.id_analisis_laboratorio,
                      );
                      const bloqueado = bloqueadoGrupo && !marcado;

                      return (
                        <Group
                          key={analisis.id_analisis_laboratorio}
                          justify="space-between"
                          wrap="nowrap"
                          className={`p-2 rounded-lg border transition-colors ${
                            bloqueado
                              ? "bg-zinc-950/40 border-zinc-800/50 opacity-50"
                              : marcado
                                ? "bg-zinc-900/80 border-teal-500/50"
                                : "bg-zinc-900/40 border-zinc-800/80"
                          }`}
                        >
                          <Group
                            gap="xs"
                            align="flex-start"
                            wrap="nowrap"
                            className="flex-1"
                          >
                            <Tooltip
                              label={`Solo puedes pagar analisis de ${grupoActivo?.nombre}`}
                              withArrow
                              disabled={!bloqueado}
                            >
                              <Checkbox
                                size="xs"
                                color="teal"
                                checked={marcado}
                                disabled={bloqueado}
                                onChange={(e) =>
                                  handleToggle(
                                    analisis.id_analisis_laboratorio,
                                    e.currentTarget.checked,
                                  )
                                }
                                className="mt-0.5"
                              />
                            </Tooltip>
                            <div className="min-w-0">
                              <Text
                                size="xs"
                                c="gray"
                                className="uppercase"
                                fw={600}
                                truncate
                              >
                                {analisis.codigo_cliente ?? "Sin codigo"}
                              </Text>
                              <Text size="xs" c="gray.5">
                                Costo: S/ {formatNumber(analisis.costo_servicio)}
                              </Text>
                            </div>
                          </Group>
                        </Group>
                      );
                    })}
                  </SimpleGrid>
                </div>
              );
            })}
          </Stack>
        )}
      </Paper>

      <Group grow align="flex-start">
        <Select
          label="Medio de pago"
          data={Object.values(MedioPagoDespacho)}
          value={medioPago}
          onChange={(valor) =>
            setMedioPago(valor ?? MedioPagoDespacho.Transferencia)
          }
          allowDeselect={false}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <Select
          label="Cuenta bancaria de la empresa"
          placeholder={
            exigeOperacion ? "Selecciona la cuenta" : "Opcional en efectivo"
          }
          data={cuentasVisibles}
          value={idCuenta}
          onChange={setIdCuenta}
          searchable
          nothingFoundMessage="Sin cuentas registradas"
          comboboxProps={{ withinPortal: true }}
          disabled={saving || !exigeOperacion}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
      </Group>

      <Group grow align="flex-start">
        <TextInput
          label="Numero de operacion"
          placeholder={
            exigeOperacion ? "Ej. OP-000123" : "Opcional en efectivo"
          }
          value={numeroOperacion}
          onChange={(e) =>
            setNumeroOperacion(e.currentTarget.value.toUpperCase())
          }
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <TextInput
          label="Fecha y hora del pago"
          type="datetime-local"
          value={fechaHoraPago}
          onChange={(e) => setFechaHoraPago(e.currentTarget.value)}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
      </Group>

      <Group grow align="flex-start">
        <NumberInput
          label="Monto pagado (S/)"
          value={montoPagado}
          onChange={(val) => {
            setMontoEditadoManual(true);
            setMontoPagado(val);
          }}
          fixedDecimalScale
          hideControls
          leftSection={<IconCash size={16} />}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <div className="pt-6">
          <Text size="xs" c="gray">
            Total análisis seleccionados
            <Text size="sm" fw={700} c="orange.3">
              S/ {formatNumber(totalSeleccionado)}
            </Text>
          </Text>
        </div>
      </Group>

      <Textarea
        label="Observacion"
        placeholder="Notas del pago directo..."
        value={observacion}
        onChange={(e) => setObservacion(e.currentTarget.value.toUpperCase())}
        autosize
        minRows={2}
        maxRows={4}
        disabled={saving}
        classNames={inputClasses}
        size="xs"
        radius="lg"
      />

      <MultiFilePicker
        label="Evidencias del pago"
        files={archivos}
        onFilesChange={setArchivos}
      />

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
          color="teal"
          onClick={handleSubmit}
          loading={saving}
          size="xs"
          radius="lg"
          leftSection={<IconDeviceFloppy size={16} />}
        >
          Registrar pago directo
        </Button>
      </Group>
    </Stack>
  );
};
