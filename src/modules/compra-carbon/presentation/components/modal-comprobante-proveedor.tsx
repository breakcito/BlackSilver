import { useState, useEffect, useMemo } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCoins,
  IconPlus,
  IconReceipt,
  IconRefresh,
} from "@tabler/icons-react";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { formatNumber } from "../../../../shared/functions/formatNumber";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { MultiFilePicker } from "../../../../presentation/utils/archivo/multifile-picker";
import { ProveedoresService } from "../../../proveedores/service/proveedores.service";
import type { AnticipoProveedorResponse } from "../../../proveedores/service/proveedores.responses";
import { CompraCarbonService } from "../../service/compra-carbon.service";
import type {
  CargaCompraCarbonItem,
  RespuestaRegistrarComprobanteProveedor,
} from "../../service/compra-carbon.responses";
import { inputClasses, round2 } from "./input-classes";
import { ModalRegistroRapidoAnticipo } from "./modal-registro-rapido-anticipo";

interface Props {
  opened: boolean;
  onClose: () => void;
  idCompraCarbon: number;
  idProveedor: number;
  /** Empresa compradora: los anticipos se registran a su nombre. */
  idEmpresa: number;
  nombreProveedor?: string;
  /** IGV de la compra (0 si no aplica). */
  porcentajeIgv: number;
  /** Detracción SUNAT de la compra (0 si no aplica IGV). */
  porcentajeDetraccion: number;
  cargasDisponibles: CargaCompraCarbonItem[];
  onSuccess: (data: RespuestaRegistrarComprobanteProveedor) => void;
}

export const ModalComprobanteProveedor = ({
  opened,
  onClose,
  idCompraCarbon,
  idProveedor,
  idEmpresa,
  nombreProveedor,
  porcentajeIgv,
  porcentajeDetraccion,
  cargasDisponibles,
  onSuccess,
}: Props) => {
  const { notifyError, notifyInfo, notifySuccess } = useNotify();

  // Estados del Formulario
  const [codigoComprobante, setCodigoComprobante] = useState("");
  const [fechaEmision, setFechaEmision] = useState(
    dayjs().format("YYYY-MM-DD"),
  );
  const [cargasSeleccionadas, setCargasSeleccionadas] = useState<number[]>([]);
  const [anticiposSeleccionados, setAnticiposSeleccionados] = useState<
    Record<number, number | "">
  >({});
  const [archivos, setArchivos] = useState<File[]>([]);
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Estados de Anticipos
  const [anticipos, setAnticipos] = useState<AnticipoProveedorResponse[]>([]);
  const [loadingAnticipos, setLoadingAnticipos] = useState(false);
  const [modalNuevoAnticipo, setModalNuevoAnticipo] = useState(false);

  // Cargar anticipos del proveedor
  const cargarAnticipos = async () => {
    if (!idProveedor) return;
    setLoadingAnticipos(true);
    try {
      const resp =
        await ProveedoresService.getAnticiposPorProveedor(idProveedor);
      if (resp && resp.success && Array.isArray(resp.data)) {
        // Filtrar no anulados y con saldo mayor a 0
        const disponibles = resp.data.filter((a) => {
          const esAnulado =
            Number(a.esta_anulado) === 1 || a.estado === "Anulado";
          const saldo = Number(a.saldo_actual);
          return !esAnulado && saldo > 0.001;
        });
        setAnticipos(disponibles);
      } else {
        setAnticipos([]);
      }
    } catch (err) {
      console.error("Error al cargar anticipos del proveedor:", err);
      setAnticipos([]);
    } finally {
      setLoadingAnticipos(false);
    }
  };

  useEffect(() => {
    if (opened) {
      cargarAnticipos();
      // Pre-seleccionar todas las cargas por comodidad
      setCargasSeleccionadas(
        cargasDisponibles.map((c) => c.id_carga_compra_carbon),
      );
      setAnticiposSeleccionados({});
      setCodigoComprobante("");
      setArchivos([]);
      setObservacion("");
    }
  }, [opened, idProveedor]);

  // Cálculos dinámicos. Misma cascada que aplica el backend al registrar
  // el comprobante: subtotal -> base imponible -> IGV -> total -> detracción.
  const totalCargas = useMemo(() => {
    const seleccionadas = cargasDisponibles.filter((c) =>
      cargasSeleccionadas.includes(c.id_carga_compra_carbon),
    );
    const suma = seleccionadas.reduce(
      (acc, c) => acc + Number(c.subtotal || 0),
      0,
    );
    return round2(suma);
  }, [cargasDisponibles, cargasSeleccionadas]);

  const totalAnticiposAplicados = useMemo(() => {
    const suma = Object.values(anticiposSeleccionados).reduce<number>(
      (acc, val) => acc + (Number(val) || 0),
      0,
    );
    return round2(suma);
  }, [anticiposSeleccionados]);

  const baseImponible = useMemo(() => {
    return round2(Math.max(0, totalCargas - totalAnticiposAplicados));
  }, [totalCargas, totalAnticiposAplicados]);

  const montoIgv = useMemo(() => {
    if (porcentajeIgv <= 0) return 0;
    return round2((baseImponible * porcentajeIgv) / 100);
  }, [baseImponible, porcentajeIgv]);

  const importeTotal = useMemo(() => {
    return round2(baseImponible + montoIgv);
  }, [baseImponible, montoIgv]);

  // La detraccion se redondea a entero (sin decimales): es el monto que se
  // retiene al proveedor y es lo que queda guardado en el comprobante.
  const montoDetraccion = useMemo(() => {
    if (porcentajeDetraccion <= 0) return 0;
    return Math.round((importeTotal * porcentajeDetraccion) / 100);
  }, [importeTotal, porcentajeDetraccion]);

  const totalNetoAPagar = useMemo(() => {
    return round2(Math.max(0, importeTotal - montoDetraccion));
  }, [importeTotal, montoDetraccion]);

  // Selección de todos / ninguno de cargas
  const handleToggleTodasCargas = () => {
    if (cargasSeleccionadas.length === cargasDisponibles.length) {
      setCargasSeleccionadas([]);
    } else {
      setCargasSeleccionadas(
        cargasDisponibles.map((c) => c.id_carga_compra_carbon),
      );
    }
  };

  // Si baja el total de las cargas seleccionadas y la suma de anticipos lo supera,
  // recortar desde el último anticipo seleccionado para mantener suma <= total.
  useEffect(() => {
    setAnticiposSeleccionados((prev) => {
      const entries = Object.entries(prev);
      if (entries.length === 0) return prev;
      const suma = round2(
        entries.reduce((acc, [, v]) => acc + (Number(v) || 0), 0),
      );
      if (suma <= totalCargas) return prev;

      let exceso = round2(suma - totalCargas);
      const copia = { ...prev };
      for (let i = entries.length - 1; i >= 0 && exceso > 0; i--) {
        const [idStr, val] = entries[i];
        const id = Number(idStr);
        const num = Number(val) || 0;
        if (num <= 0) {
          delete copia[id];
          continue;
        }
        if (num <= exceso) {
          exceso = round2(exceso - num);
          delete copia[id];
        } else {
          copia[id] = round2(num - exceso);
          exceso = 0;
        }
      }
      return copia;
    });
  }, [totalCargas]);

  // Manejo de anticipos
  const handleToggleAnticipo = (
    idAnticipo: number,
    checked: boolean,
    saldoOverride?: number,
  ) => {
    if (!checked) {
      setAnticiposSeleccionados((prev) => {
        if (!(idAnticipo in prev)) return prev;
        const copia = { ...prev };
        delete copia[idAnticipo];
        return copia;
      });
      return;
    }

    const anticipo = anticipos.find((a) => a.id_anticipo === idAnticipo);
    const saldoMax =
      saldoOverride ?? (anticipo ? Number(anticipo.saldo_actual) : 0);
    if (saldoMax <= 0) return;

    const otrosAnticipos = Object.entries(anticiposSeleccionados).reduce(
      (acc, [id, val]) =>
        Number(id) === idAnticipo ? acc : acc + (Number(val) || 0),
      0,
    );
    const faltaCubrir = round2(Math.max(0, totalCargas - otrosAnticipos));
    if (faltaCubrir <= 0) {
      notifyInfo(
        "El monto a pagar ya está cubierto por los anticipos seleccionados",
      );
      return;
    }

    setAnticiposSeleccionados((prev) => ({
      ...prev,
      [idAnticipo]: round2(Math.min(saldoMax, faltaCubrir)),
    }));
  };

  const handleSetMontoAnticipo = (
    idAnticipo: number,
    valor: number | string,
  ) => {
    if (valor === "") {
      setAnticiposSeleccionados((prev) => ({
        ...prev,
        [idAnticipo]: "",
      }));
      return;
    }

    const anticipo = anticipos.find((a) => a.id_anticipo === idAnticipo);
    const saldoMax = anticipo ? Number(anticipo.saldo_actual) : 0;
    const otrosAnticipos = Object.entries(anticiposSeleccionados).reduce(
      (acc, [id, val]) =>
        Number(id) === idAnticipo ? acc : acc + (Number(val) || 0),
      0,
    );
    const maxPermitido = round2(
      Math.min(saldoMax, Math.max(0, totalCargas - otrosAnticipos)),
    );
    const montoValido = round2(
      Math.min(Math.max(0, Number(valor) || 0), maxPermitido),
    );

    setAnticiposSeleccionados((prev) => ({
      ...prev,
      [idAnticipo]: montoValido,
    }));
  };

  const handleGuardar = async () => {
    if (!codigoComprobante.trim()) {
      notifyError("Ingrese el número de comprobante (factura/boleta)");
      return;
    }
    if (!fechaEmision) {
      notifyError("Ingrese la fecha de emisión del comprobante");
      return;
    }
    if (cargasSeleccionadas.length === 0) {
      notifyError("Debe seleccionar al menos una carga para este comprobante");
      return;
    }
    if (totalAnticiposAplicados > totalCargas) {
      notifyError(
        `El total de anticipos aplicados (S/ ${formatNumber(totalAnticiposAplicados)}) no puede superar el subtotal de las cargas (S/ ${formatNumber(totalCargas)})`,
      );
      return;
    }

    const payloadAnticipos = Object.entries(anticiposSeleccionados)
      .filter(([, monto]) => Number(monto) > 0)
      .map(([id, monto]) => ({
        id_anticipo_proveedor: Number(id),
        monto_retirado: Number(monto),
      }));

    setGuardando(true);
    try {
      const res = await CompraCarbonService.registrarComprobanteProveedor(
        idCompraCarbon,
        {
          codigo_comprobante: codigoComprobante.trim().toUpperCase(),
          fecha_emision: fechaEmision,
          observacion: observacion.trim() || undefined,
          ids_cargas: cargasSeleccionadas,
          anticipos: payloadAnticipos.length > 0 ? payloadAnticipos : undefined,
          evidencias: archivos.length > 0 ? archivos : undefined,
        },
      );

      if (res && res.success) {
        notifySuccess("Factura / Comprobante registrado exitosamente");
        onSuccess(res.data);
        onClose();
      } else {
        notifyError(res?.message || "Error al registrar el comprobante");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error
          ? err.message
          : "Error inesperado al guardar comprobante",
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <ModalEstandar
        opened={opened}
        close={onClose}
        title="Registrar Comprobante"
        size="xl"
        validateClose
        rightSection={
          <Group justify="space-between">
            <Badge color="indigo" variant="light" size="sm">
              Aplica IGV
            </Badge>
            <div>
              <Text size="xs" c="gray">
                Proveedor
              </Text>
              <Text size="sm" fw={700} c="white">
                {nombreProveedor}
              </Text>
            </div>
          </Group>
        }
      >
        <Stack gap="md">
          {/* Datos Principales */}
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <TextInput
              label="Número de comprobante"
              placeholder="Ej. F001-000123"
              value={codigoComprobante}
              onChange={(e) =>
                setCodigoComprobante(e.currentTarget.value.toUpperCase())
              }
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />
            <TextInput
              label="Fecha de emisión"
              type="date"
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.currentTarget.value)}
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />
          </SimpleGrid>

          {/* Impuestos de la orden de compra (no editables aqui) */}
          {/* <Group
            justify="space-between"
            p="sm"
            className="bg-zinc-900/60 rounded-xl border border-zinc-800"
          >
            <div>
              <Text size="xs" fw={600} c="white">
                Impuestos de la orden de compra
              </Text>
              <Text size="xs" c="gray">
                Se aplican automaticamente a esta factura
              </Text>
            </div>
            <Group gap="xs">
              <Badge color="indigo" variant="light" size="sm">
                IGV {formatNumber(porcentajeIgv)}%
              </Badge>
              <Badge
                color={porcentajeDetraccion > 0 ? "orange" : "gray"}
                variant="light"
                size="sm"
              >
                Detracción {formatNumber(porcentajeDetraccion)}%
              </Badge>
            </Group>
          </Group> */}

          {/* Cargas Disponibles */}
          <div>
            <Group justify="space-between" mb={4}>
              <Text size="xs" fw={700} c="white">
                Cargas a incluir en esta factura ({cargasSeleccionadas.length}/
                {cargasDisponibles.length}):
              </Text>
              {cargasDisponibles.length > 1 && (
                <Button
                  variant="subtle"
                  size="compact-xs"
                  color="indigo"
                  onClick={handleToggleTodasCargas}
                >
                  {cargasSeleccionadas.length === cargasDisponibles.length
                    ? "Deseleccionar todas"
                    : "Seleccionar todas"}
                </Button>
              )}
            </Group>

            {cargasDisponibles.length === 0 ? (
              <Paper
                p="sm"
                className="bg-zinc-950/60 border border-zinc-800 text-center"
              >
                <Text size="xs" c="gray">
                  No hay cargas pendientes de facturación en esta orden de
                  compra.
                </Text>
              </Paper>
            ) : (
              <Paper
                p="xs"
                radius="md"
                className="bg-zinc-950/60 border border-zinc-800 max-h-48 overflow-y-auto"
              >
                <Stack gap={6}>
                  {cargasDisponibles.map((c) => {
                    const estaCheck = cargasSeleccionadas.includes(
                      c.id_carga_compra_carbon,
                    );
                    return (
                      <Group
                        key={c.id_carga_compra_carbon}
                        justify="space-between"
                        className={`p-1.5 rounded-lg transition-colors ${
                          estaCheck
                            ? "bg-indigo-950/20 border border-indigo-900/30"
                            : "hover:bg-zinc-900/40"
                        }`}
                      >
                        <Checkbox
                          size="xs"
                          label={
                            <Text size="xs" c={estaCheck ? "white" : "zinc.4"}>
                              Ticket #{c.codigo_ticket_balanza} · Placa{" "}
                              {c.placa} ({formatNumber(c.cantidad, 2)} TN -{" "}
                              {c.tipo_carbon_nombre})
                            </Text>
                          }
                          checked={estaCheck}
                          onChange={(e) => {
                            if (e.currentTarget.checked) {
                              setCargasSeleccionadas((prev) => [
                                ...prev,
                                c.id_carga_compra_carbon,
                              ]);
                            } else {
                              setCargasSeleccionadas((prev) =>
                                prev.filter(
                                  (id) => id !== c.id_carga_compra_carbon,
                                ),
                              );
                            }
                          }}
                        />
                        <Text
                          size="xs"
                          fw={700}
                          c={estaCheck ? "teal" : "gray"}
                        >
                          S/ {formatNumber(c.subtotal)}
                        </Text>
                      </Group>
                    );
                  })}
                </Stack>
              </Paper>
            )}
          </div>

          {/* Sección de Anticipos del Proveedor */}
          <div>
            <Group justify="space-between" mb={4}>
              <Group gap="xs">
                <IconCoins size={16} className="text-yellow-400" />
                <Text size="xs" fw={700} c="white">
                  Anticipos del proveedor para amortizar:
                </Text>
              </Group>
              <Group gap="xs">
                <Button
                  variant="light"
                  size="compact-xs"
                  color="yellow"
                  radius="md"
                  leftSection={<IconPlus size={12} />}
                  onClick={() => setModalNuevoAnticipo(true)}
                >
                  Registrar Anticipo
                </Button>
                <Tooltip label="Refrescar lista de anticipos">
                  <Button
                    variant="subtle"
                    size="compact-xs"
                    color="yellow"
                    loading={loadingAnticipos}
                    onClick={cargarAnticipos}
                    leftSection={<IconRefresh size={12} />}
                  >
                    Actualizar
                  </Button>
                </Tooltip>
              </Group>
            </Group>

            {loadingAnticipos ? (
              <Paper
                p="sm"
                className="bg-zinc-950/60 border border-zinc-800 text-center"
              >
                <Group justify="center" gap="xs">
                  <Loader size="xs" color="yellow" />
                  <Text size="xs" c="gray">
                    Consultando anticipos disponibles del proveedor...
                  </Text>
                </Group>
              </Paper>
            ) : anticipos.length === 0 ? (
              <Paper
                p="sm"
                radius="md"
                className="bg-zinc-950/40 border border-dashed border-zinc-800"
              >
                <Group justify="space-between" align="center">
                  <Group gap="xs">
                    <ThemeIcon
                      color="yellow"
                      variant="light"
                      size="sm"
                      radius="xl"
                    >
                      <IconAlertCircle size={14} />
                    </ThemeIcon>
                    <Text size="xs" c="gray">
                      El proveedor no cuenta con anticipos libres. Puedes
                      registrar uno ahora mismo.
                    </Text>
                  </Group>
                </Group>
              </Paper>
            ) : (
              <Paper
                p="xs"
                radius="md"
                className="bg-zinc-950/60 border border-zinc-800 max-h-48 overflow-y-auto"
              >
                <SimpleGrid cols={2} spacing="xs">
                  {anticipos.map((a) => {
                    const saldoDisp = Number(a.saldo_actual);
                    const otrosAnticipos = Object.entries(
                      anticiposSeleccionados,
                    ).reduce(
                      (acc, [id, val]) =>
                        Number(id) === a.id_anticipo
                          ? acc
                          : acc + (Number(val) || 0),
                      0,
                    );
                    const maxPermitido = round2(
                      Math.min(
                        saldoDisp,
                        Math.max(0, totalCargas - otrosAnticipos),
                      ),
                    );
                    const montoUsado = anticiposSeleccionados[a.id_anticipo];
                    const isChecked = Object.prototype.hasOwnProperty.call(
                      anticiposSeleccionados,
                      a.id_anticipo,
                    );

                    return (
                      <Group
                        key={a.id_anticipo}
                        justify="space-between"
                        align="center"
                        className={`p-2.5 rounded-lg border transition-colors ${
                          isChecked
                            ? "bg-zinc-900/80 border-amber-500/50"
                            : "bg-zinc-900/40 border-zinc-800/80"
                        }`}
                      >
                        <Group gap="xs" align="flex-start" className="flex-1">
                          <Checkbox
                            size="xs"
                            color="yellow"
                            checked={isChecked}
                            onChange={(e) => {
                              handleToggleAnticipo(
                                a.id_anticipo,
                                e.currentTarget.checked,
                              );
                            }}
                            className="mt-0.5"
                          />

                          <div>
                            <Group gap="xs">
                              <Badge color="yellow" variant="outline" size="xs">
                                {dayjs(a.fecha_hora_pago).format("DD/MM/YYYY")}
                              </Badge>
                              {a.codigo_comprobante && (
                                <Text size="xs" c="gray">
                                  Doc: {a.codigo_comprobante}
                                </Text>
                              )}
                            </Group>
                            <Text size="xs" c="gray" mt={2}>
                              Saldo disp.:{" "}
                              <span className="text-emerald-400 font-bold">
                                S/ {formatNumber(saldoDisp)}
                              </span>
                            </Text>
                          </div>
                        </Group>

                        <NumberInput
                          placeholder="Monto"
                          max={maxPermitido}
                          min={0}
                          fixedDecimalScale
                          size="xs"
                          radius="md"
                          w={110}
                          disabled={!isChecked}
                          value={isChecked ? (montoUsado ?? "") : ""}
                          onChange={(val) =>
                            handleSetMontoAnticipo(a.id_anticipo, val)
                          }
                        />
                      </Group>
                    );
                  })}
                </SimpleGrid>
              </Paper>
            )}
          </div>

          {/* Observación */}
          <Textarea
            label="Observación"
            placeholder="Opcional"
            value={observacion}
            onChange={(e) => setObservacion(e.currentTarget.value)}
            classNames={inputClasses}
            size="xs"
            radius="lg"
          />

          {/* Adjuntos / Factura Digital */}
          <div className="bg-zinc-950/40 p-3 rounded-2xl border border-dashed border-zinc-800">
            <MultiFilePicker
              label="Evidencias / Factura digital (PDF, XML, Imagen)"
              description="Archivos permitidos: PDF, XML o imágenes"
              files={archivos}
              onFilesChange={setArchivos}
              multiple
            />
          </div>

          {/* Resumen Financiero de la Factura */}
          <Paper
            p="sm"
            radius="md"
            className="bg-indigo-950/20 border border-indigo-900/40"
          >
            <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
              <div>
                <Text size="xs" c="gray">
                  Subtotal
                </Text>
                <Text size="sm" fw={700} c="white">
                  S/ {formatNumber(totalCargas)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  Anticipos descontados
                </Text>
                <Text
                  size="sm"
                  fw={700}
                  c={totalAnticiposAplicados > 0 ? "yellow.4" : "gray"}
                >
                  -S/ {formatNumber(totalAnticiposAplicados)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  Base Imponible
                </Text>
                <Text size="sm" fw={700} c="white">
                  S/ {formatNumber(baseImponible)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  IGV ({formatNumber(porcentajeIgv)}%)
                </Text>
                <Text size="sm" fw={700} c="indigo.4">
                  S/ {formatNumber(montoIgv)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  Importe Total
                </Text>
                <Text size="sm" fw={800} c="white">
                  S/ {formatNumber(importeTotal)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  Detracción ({formatNumber(porcentajeDetraccion)}%)
                </Text>
                <Text size="sm" fw={700} c="orange.4">
                  S/ {formatNumber(montoDetraccion)}
                </Text>
              </div>

              <div>
                <Text size="xs" c="gray">
                  Neto a pagar en banco
                </Text>
                <Text size="sm" fw={800} c="teal.4">
                  S/ {formatNumber(totalNetoAPagar)}
                </Text>
              </div>
            </SimpleGrid>
          </Paper>

          {/* Botones de Acción */}
          <Group justify="flex-end" gap="xs" mt="xs">
            <Button
              variant="default"
              size="xs"
              radius="lg"
              onClick={onClose}
              disabled={guardando}
            >
              Cancelar
            </Button>
            <Button
              color="indigo"
              size="xs"
              radius="lg"
              loading={guardando}
              leftSection={<IconReceipt size={14} />}
              onClick={handleGuardar}
            >
              Guardar Factura
            </Button>
          </Group>
        </Stack>
      </ModalEstandar>

      <ModalRegistroRapidoAnticipo
        opened={modalNuevoAnticipo}
        onClose={() => setModalNuevoAnticipo(false)}
        idProveedor={idProveedor}
        idEmpresa={idEmpresa}
        nombreProveedor={nombreProveedor}
        onSuccess={(nuevo) => {
          setAnticipos((prev) => [nuevo, ...prev]);
          handleToggleAnticipo(
            nuevo.id_anticipo,
            true,
            Number(nuevo.saldo_actual),
          );
        }}
      />
    </>
  );
};
