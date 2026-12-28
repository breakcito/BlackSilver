import { useState, useEffect, useMemo } from "react";
import {
  Badge,
  Button,
  Checkbox,
  FileInput,
  Group,
  Loader,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCoins,
  IconCreditCard,
  IconPlus,
  IconRefresh,
  IconUpload,
} from "@tabler/icons-react";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { formatNumber } from "../../../../shared/functions/formatNumber";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { AuxService } from "../../../../service/auxiliar.service";
import { ProveedoresService } from "../../../proveedores/service/proveedores.service";
import type {
  AnticipoProveedorResponse,
  CuentaBancariaResponse,
} from "../../../proveedores/service/proveedores.responses";
import { CompraCarbonService } from "../../service/compra-carbon.service";
import type {
  CargaCompraCarbonItem,
  ComprobanteCompraCarbonItem,
  RespuestaRegistrarPagoProveedor,
} from "../../service/compra-carbon.responses";
import { inputClasses, round2 } from "./input-classes";
import { ModalRegistroRapidoAnticipo } from "./modal-registro-rapido-anticipo";
import { SelectCuenta, type CuentaOparable } from "./select-cuenta";

interface Props {
  opened: boolean;
  onClose: () => void;
  idCompraCarbon: number;
  idEmpresa: number;
  idProveedor: number;
  nombreProveedor?: string;
  /** Si tiene comprobante es pago a factura con IGV; si es null es pago directo sin IGV */
  comprobante: ComprobanteCompraCarbonItem | null;
  /** Cargas sin pago directo disponible (solo si no aplica IGV) */
  cargasDisponiblesDirectas?: CargaCompraCarbonItem[];
  /**
   * `true` si la cabecera de la compra aplica IGV (modo "con factura"). Usado
   * para sugerir el medio de pago por defecto: Transferencia si aplica IGV,
   * Efectivo si NO aplica IGV. El usuario siempre puede cambiarlo.
   */
  aplicaIgv?: boolean;
  /** Detracción SUNAT de la compra (0 si no aplica IGV). */
  porcentajeDetraccion?: number;
  onSuccess: (data: RespuestaRegistrarPagoProveedor) => void;
}

export const ModalPagoProveedor = ({
  opened,
  onClose,
  idCompraCarbon,
  idEmpresa,
  idProveedor,
  nombreProveedor,
  comprobante,
  cargasDisponiblesDirectas = [],
  aplicaIgv,
  porcentajeDetraccion = 0,
  onSuccess,
}: Props) => {
  const { notifyError, notifyInfo, notifySuccess } = useNotify();
  const idEmpresaEfectivo = idEmpresa || 1;

  // Estados del Formulario de Pago
  const [idCuentaEmpresa, setIdCuentaEmpresa] = useState<string | null>(null);
  const [idCuentaProveedor, setIdCuentaProveedor] = useState<string | null>(
    null,
  );
  const [medioPago, setMedioPago] = useState<string>("Transferencia");
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [fechaHoraPago, setFechaHoraPago] = useState(
    dayjs().format("YYYY-MM-DDTHH:mm"),
  );
  const [esParaDetraccion, setEsParaDetraccion] = useState(false);
  const [montoPagado, setMontoPagado] = useState<number | string>("");
  const [observacion, setObservacion] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Modo Directo (Sin IGV)
  const [cargasSeleccionadas, setCargasSeleccionadas] = useState<number[]>([]);
  const [anticiposSeleccionados, setAnticiposSeleccionados] = useState<
    Record<number, number | "">
  >({});

  // Cuentas Bancarias
  const [cuentasEmpresa, setCuentasEmpresa] = useState<CuentaOparable[]>([]);
  const [cuentasProveedor, setCuentasProveedor] = useState<
    CuentaOparable[]
  >([]);

  // Anticipos del Proveedor (en caso de pago directo sin IGV)
  const [anticipos, setAnticipos] = useState<AnticipoProveedorResponse[]>([]);
  const [loadingAnticipos, setLoadingAnticipos] = useState(false);
  const [modalNuevoAnticipo, setModalNuevoAnticipo] = useState(false);

  // Cargar cuentas bancarias
  const cargarCuentas = async () => {
    try {
      // 1. Cuentas empresa (soles)
      const empRes = await AuxService.get_cuentas_empresa({
        id_empresa: idEmpresaEfectivo,
      });
      if (empRes?.success && Array.isArray(empRes.data)) {
        const ctas: CuentaOparable[] = empRes.data.map((c) => ({
          id_cuenta_bancaria: c.id_cuenta_bancaria,
          banco: c.banco,
          banco_abv: c.banco_abv ?? c.banco,
          numero_cuenta: c.numero_cuenta,
          es_para_detraccion: Boolean(c.es_para_detraccion),
        }));
        setCuentasEmpresa(ctas);
      }

      // 2. Cuentas proveedor
      const provRes = await ProveedoresService.getCuentasBancarias(idProveedor);
      if (Array.isArray(provRes)) {
        setCuentasProveedor(
          provRes.map((c: CuentaBancariaResponse) => ({
            id_cuenta_bancaria: c.id_cuenta_bancaria,
            banco: c.banco,
            banco_abv: c.banco_abv,
            numero_cuenta: c.numero_cuenta,
            es_para_detraccion: Boolean(c.es_para_detraccion),
          })),
        );
      }
    } catch (e) {
      console.error("Error al cargar cuentas bancarias:", e);
    }
  };

  // Cargar anticipos cuando es pago directo
  const cargarAnticipos = async () => {
    if (!idProveedor || comprobante !== null) return;
    setLoadingAnticipos(true);
    try {
      const resp =
        await ProveedoresService.getAnticiposPorProveedor(idProveedor);
      if (resp && resp.success && Array.isArray(resp.data)) {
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
    } catch (e) {
      console.error("Error al cargar anticipos:", e);
      setAnticipos([]);
    } finally {
      setLoadingAnticipos(false);
    }
  };

  useEffect(() => {
    if (opened) {
      cargarCuentas();
      // Default segun aplica_igv: si NO aplica IGV sugerimos Efectivo, caso
      // contrario Transferencia. El usuario siempre puede cambiarlo.
      setMedioPago(aplicaIgv ? "Transferencia" : "Efectivo");
      setNumeroOperacion("");
      setFechaHoraPago(dayjs().format("YYYY-MM-DDTHH:mm"));
      setObservacion("");
      setArchivos([]);
      setEsParaDetraccion(false);
      setIdCuentaEmpresa(null);
      setIdCuentaProveedor(null);

      if (comprobante) {
        // Sugerir saldo pendiente neto o de detracción
        const pendienteNeto = Math.max(
          0,
          Number(comprobante.monto_neto) - Number(comprobante.avance_pago_neto),
        );
        const pendienteDet = Math.max(
          0,
          Number(comprobante.monto_detraccion) -
            Number(comprobante.avance_pago_detraccion),
        );
        const saldoSugerido = pendienteNeto > 0 ? pendienteNeto : pendienteDet;
        setMontoPagado(saldoSugerido > 0 ? saldoSugerido : "");
      } else {
        // Modo directo
        cargarAnticipos();
        const todosIds = cargasDisponiblesDirectas.map(
          (c) => c.id_carga_compra_carbon,
        );
        setCargasSeleccionadas(todosIds);
        setAnticiposSeleccionados({});
      }
    }
    // aplicaIgv intencionalmente omitido: solo se evalua al abrir; cambios
    // posteriores no deben resetear el medio de pago ya elegido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, comprobante, idEmpresa, idProveedor]);

  // Si cambia el switch de detracción en comprobante, ajustar sugerencia de monto
  useEffect(() => {
    if (comprobante) {
      if (esParaDetraccion) {
        const pendienteDet = Math.max(
          0,
          Number(comprobante.monto_detraccion) -
            Number(comprobante.avance_pago_detraccion),
        );
        setMontoPagado(pendienteDet > 0 ? pendienteDet : "");
      } else {
        const pendienteNeto = Math.max(
          0,
          Number(comprobante.monto_neto) - Number(comprobante.avance_pago_neto),
        );
        setMontoPagado(pendienteNeto > 0 ? pendienteNeto : "");
      }
      setIdCuentaProveedor(null);
    }
  }, [esParaDetraccion, comprobante]);

  // Cálculos para Pago Directo (Sin IGV)
  const totalCargasDirectas = useMemo(() => {
    if (comprobante) return 0;
    const seleccionadas = cargasDisponiblesDirectas.filter((c) =>
      cargasSeleccionadas.includes(c.id_carga_compra_carbon),
    );
    const suma = seleccionadas.reduce(
      (acc, c) => acc + Number(c.subtotal || 0),
      0,
    );
    return round2(suma);
  }, [comprobante, cargasDisponiblesDirectas, cargasSeleccionadas]);

  const totalAnticiposDirectos = useMemo(() => {
    if (comprobante) return 0;
    const suma = Object.values(anticiposSeleccionados).reduce<number>(
      (acc, val) => acc + (Number(val) || 0),
      0,
    );
    return round2(suma);
  }, [comprobante, anticiposSeleccionados]);

  const montoNetoDirectoSugerido = useMemo(() => {
    if (comprobante) return 0;
    return round2(Math.max(0, totalCargasDirectas - totalAnticiposDirectos));
  }, [comprobante, totalCargasDirectas, totalAnticiposDirectos]);

  // Saldo pendiente del comprobante al que se esta pagando. El pago no puede
  // excederlo: un sobrepago no queda registrado en ningun lado y el comprobante
  // se cerraria como pagado con el saldo en negativo.
  const saldoPendiente = useMemo(() => {
    if (!comprobante) return 0;
    const neto = round2(
      Number(comprobante.monto_neto) - Number(comprobante.avance_pago_neto),
    );
    const detraccion = round2(
      Number(comprobante.monto_detraccion) -
        Number(comprobante.avance_pago_detraccion),
    );
    return esParaDetraccion ? detraccion : neto;
  }, [comprobante, esParaDetraccion]);

  // Actualizar automáticamente monto a pagar sugerido en pago directo
  useEffect(() => {
    if (!comprobante) {
      setMontoPagado(montoNetoDirectoSugerido);
    }
  }, [montoNetoDirectoSugerido, comprobante]);

  // Si baja el total de las cargas seleccionadas y la suma de anticipos lo supera,
  // recortar desde el último anticipo seleccionado para mantener suma <= total.
  useEffect(() => {
    if (comprobante) return;
    setAnticiposSeleccionados((prev) => {
      const entries = Object.entries(prev);
      if (entries.length === 0) return prev;
      const suma = round2(
        entries.reduce((acc, [, v]) => acc + (Number(v) || 0), 0),
      );
      if (suma <= totalCargasDirectas) return prev;

      let exceso = round2(suma - totalCargasDirectas);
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
  }, [comprobante, totalCargasDirectas]);

  const handleToggleAnticipoDirecto = (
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
    const faltaCubrir = round2(
      Math.max(0, totalCargasDirectas - otrosAnticipos),
    );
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

  const handleSetMontoAnticipoDirecto = (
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
      Math.min(saldoMax, Math.max(0, totalCargasDirectas - otrosAnticipos)),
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
    const montoNum = Number(montoPagado) || 0;
    // Las cuentas bancarias y el N° de operación solo son obligatorios cuando
    // el pago es bancario (Transferencia / Depósito) y hay monto por transferir.
    if (medioPago !== "Efectivo" && montoNum > 0 && !idCuentaEmpresa) {
      notifyError(
        "Para transferencias o depósitos debe seleccionar la cuenta bancaria de origen de la empresa",
      );
      return;
    }
    if (medioPago !== "Efectivo" && montoNum > 0 && !idCuentaProveedor) {
      notifyError(
        "Para transferencias o depósitos debe seleccionar la cuenta de destino del proveedor",
      );
      return;
    }
    if (medioPago !== "Efectivo" && montoNum > 0 && !numeroOperacion.trim()) {
      notifyError("Ingrese el número de operación bancaria");
      return;
    }
    if (
      !comprobante &&
      totalCargasDirectas > 0 &&
      montoNum <= 0 &&
      totalAnticiposDirectos <= 0
    ) {
      notifyError("Ingrese un monto a pagar válido o aplique anticipos");
      return;
    }
    if (comprobante && montoNum <= 0) {
      notifyError("Ingrese un monto a pagar válido mayor a 0");
      return;
    }
    // No se permite pagar mas que el saldo pendiente del comprobante.
    if (comprobante && montoNum - saldoPendiente > 0.01) {
      notifyError(
        `El monto a pagar (S/ ${formatNumber(montoNum)}) supera el saldo pendiente (S/ ${formatNumber(saldoPendiente)})`,
      );
      return;
    }
    // En pago directo el monto en efectivo mas los anticipos amortizados no
    // puede superar el importe de las cargas selecuradas.
    if (
      !comprobante &&
      totalCargasDirectas > 0 &&
      montoNum + totalAnticiposDirectos - totalCargasDirectas > 0.01
    ) {
      notifyError(
        `El monto a pagar (S/ ${formatNumber(montoNum)}) más los anticipos aplicados (S/ ${formatNumber(totalAnticiposDirectos)}) supera el total de las cargas (S/ ${formatNumber(totalCargasDirectas)})`,
      );
      return;
    }
    if (!fechaHoraPago) {
      notifyError("Ingrese la fecha y hora de la transacción");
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
      const res = await CompraCarbonService.registrarPagoProveedor(
        idCompraCarbon,
        {
          id_comprobante_compra_carbon: comprobante
            ? comprobante.id_comprobante_compra_carbon
            : undefined,
          id_cuenta_bancaria_empresa:
            medioPago === "Efectivo" || montoNum <= 0 || !idCuentaEmpresa
              ? undefined
              : Number(idCuentaEmpresa),
          id_cuenta_bancaria_proveedor:
            medioPago === "Efectivo" || montoNum <= 0 || !idCuentaProveedor
              ? undefined
              : Number(idCuentaProveedor),
          medio_pago: medioPago,
          numero_operacion: numeroOperacion.trim() || undefined,
          fecha_hora_pago:
            fechaHoraPago.replace("T", " ") +
            (fechaHoraPago.length === 16 ? ":00" : ""),
          es_para_detraccion: comprobante ? esParaDetraccion : false,
          monto_pagado: montoNum,
          observacion: observacion.trim() || undefined,
          ids_cargas:
            !comprobante && cargasSeleccionadas.length > 0
              ? cargasSeleccionadas
              : undefined,
          anticipos:
            !comprobante && payloadAnticipos.length > 0
              ? payloadAnticipos
              : undefined,
          evidencias: archivos.length > 0 ? archivos : undefined,
        },
      );

      if (res && res.success) {
        notifySuccess("Pago registrado exitosamente");
        onSuccess(res.data);
        onClose();
      } else {
        notifyError(res?.message || "Error al registrar el pago");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error
          ? err.message
          : "Error inesperado al guardar el pago",
      );
    } finally {
      setGuardando(false);
    }
  };

  const cuentasProveedorFiltradas = useMemo(
    () =>
      cuentasProveedor.filter((c) =>
        esParaDetraccion
          ? Number(c.es_para_detraccion) === 1
          : Number(c.es_para_detraccion) !== 1,
      ),
    [cuentasProveedor, esParaDetraccion],
  );

  // Se preselecciona la primera cuenta de la lista, respetando el filtro del
  // tipo de pago: al pagar detraccion solo valen las cuentas de detraccion, y
  // al pagar el neto solo las cuentas corrientes. En efectivo no hay cuenta
  // de destino: el selector ni siquiera se muestra.
  useEffect(() => {
    if (medioPago === "Efectivo") {
      setIdCuentaProveedor(null);
      return;
    }
    if (cuentasProveedorFiltradas.length === 0) {
      setIdCuentaProveedor(null);
      return;
    }
    const sigueVigente = cuentasProveedorFiltradas.some(
      (c) => String(c.id_cuenta_bancaria) === idCuentaProveedor,
    );
    if (!sigueVigente) {
      setIdCuentaProveedor(
        String(cuentasProveedorFiltradas[0].id_cuenta_bancaria),
      );
    }
  }, [cuentasProveedorFiltradas, idCuentaProveedor, medioPago]);

  return (
    <>
      <ModalEstandar
        opened={opened}
        close={onClose}
        title={
          comprobante
            ? `Registrar Pago a Factura: ${comprobante.codigo_comprobante}`
            : "Registrar Pago Directo"
        }
        size="lg"
        validateClose
        rightSection={
          comprobante && porcentajeDetraccion > 0 ? (
            <Checkbox
              checked={esParaDetraccion}
              onChange={(e) => setEsParaDetraccion(e.currentTarget.checked)}
              size="xs"
              color="orange"
              styles={{ root: { pointerEvents: "all" } }}
              label={
                <div className="leading-tight">
                  <Text size="xs" fw={600} c="white">
                    Pagar detracción
                  </Text>
                  <Text size="xs" c="gray">
                    Pendiente: S/{" "}
                    {formatNumber(
                      Math.max(
                        0,
                        Number(comprobante.monto_detraccion) -
                          Number(comprobante.avance_pago_detraccion),
                      ),
                    )}
                  </Text>
                </div>
              }
            />
          ) : null
        }
      >
        <Stack gap="md">
          {/* Cabecera Informativa */}
          <Paper
            p="xs"
            radius="md"
            className="bg-zinc-900/60 border border-zinc-800"
          >
            <Group justify="space-between" align="center">
              <div>
                <Text size="xs" c="dimmed">
                  Proveedor
                </Text>
                <Text size="sm" fw={700} c="white">
                  {nombreProveedor || "Proveedor"}
                </Text>
              </div>
              {comprobante ? (
                <Group gap="xs">
                  <Badge color="indigo" variant="light" size="sm">
                    Factura {comprobante.codigo_comprobante}
                  </Badge>
                  {porcentajeDetraccion > 0 && (
                    <Badge color="orange" variant="light" size="sm">
                      Detracción {formatNumber(porcentajeDetraccion)}%
                    </Badge>
                  )}
                </Group>
              ) : (
                <Badge color="gray" variant="light" size="sm">
                  Modalidad Directa (Sin IGV)
                </Badge>
              )}
            </Group>
          </Paper>

          {/* Cuentas de la Empresa (Origen) */}
          <SelectCuenta
            label={
              medioPago === "Efectivo"
                ? "Cuenta bancaria de la empresa (opcional en efectivo)"
                : "Cuenta bancaria de la empresa (origen)"
            }
            placeholder={
              medioPago === "Efectivo"
                ? "Opcional para efectivo"
                : "Seleccione cuenta de Cupper en soles"
            }
            cuentas={cuentasEmpresa}
            destino="empresa"
            idEntidad={idEmpresaEfectivo}
            value={idCuentaEmpresa}
            onChange={setIdCuentaEmpresa}
            disabled={guardando}
            clearable={medioPago === "Efectivo"}
            autoSelectFirst={medioPago !== "Efectivo"}
            required={medioPago !== "Efectivo" && Number(montoPagado) > 0}
          />

          {/* Medio de pago y N° Operación */}
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <Select
              label="Medio de pago"
              data={["Transferencia", "Depósito", "Efectivo"]}
              value={medioPago}
              onChange={(val) => setMedioPago(val || "Transferencia")}
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />

            <TextInput
              label="N° Operación"
              placeholder={
                medioPago === "Efectivo" || Number(montoPagado) <= 0
                  ? "Opcional"
                  : "Ej. 0987654"
              }
              value={numeroOperacion}
              onChange={(e) => setNumeroOperacion(e.currentTarget.value)}
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required={medioPago !== "Efectivo" && Number(montoPagado) > 0}
            />
          </SimpleGrid>

          {/* Cuenta Destino del Proveedor */}
          {medioPago !== "Efectivo" && (
            <SelectCuenta
              label="Cuenta bancaria del proveedor"
              placeholder={
                cuentasProveedorFiltradas.length > 0
                  ? "Seleccione cuenta del proveedor"
                  : "Sin cuentas registradas para este tipo"
              }
              cuentas={cuentasProveedorFiltradas}
              destino="proveedor"
              idEntidad={idProveedor}
              value={idCuentaProveedor}
              onChange={setIdCuentaProveedor}
              disabled={guardando}
              predeterminadoDetraccion={esParaDetraccion}
              required={Number(montoPagado) > 0}
            />
          )}

          {/* Fecha y Monto a Pagar */}
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <TextInput
              label="Fecha y hora de pago"
              type="datetime-local"
              value={fechaHoraPago}
              onChange={(e) => setFechaHoraPago(e.currentTarget.value)}
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />

            <NumberInput
              label="Monto a pagar (S/)"
              placeholder="0.00"
              value={montoPagado}
              onChange={setMontoPagado}
              fixedDecimalScale
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />
          </SimpleGrid>

          {/* Modo Sin IGV: Selección de Cargas */}
          {!comprobante && cargasDisponiblesDirectas.length > 0 && (
            <div>
              <Text size="xs" fw={700} c="white" mb={4}>
                Cargas abarcadas por este pago ({cargasSeleccionadas.length}/
                {cargasDisponiblesDirectas.length}):
              </Text>
              <Paper
                p="xs"
                radius="md"
                className="bg-zinc-950/60 border border-zinc-800 max-h-40 overflow-y-auto"
              >
                <Stack gap={6}>
                  {cargasDisponiblesDirectas.map((c) => {
                    const check = cargasSeleccionadas.includes(
                      c.id_carga_compra_carbon,
                    );
                    return (
                      <Group
                        key={c.id_carga_compra_carbon}
                        justify="space-between"
                        className="p-1 rounded hover:bg-zinc-900/40"
                      >
                        <Checkbox
                          size="xs"
                          label={`Ticket #${c.codigo_ticket_balanza} · Placa ${c.placa} (${formatNumber(c.cantidad, 2)} TN)`}
                          checked={check}
                          onChange={(e) => {
                            if (e.currentTarget.checked) {
                              setCargasSeleccionadas((p) => [
                                ...p,
                                c.id_carga_compra_carbon,
                              ]);
                            } else {
                              setCargasSeleccionadas((p) =>
                                p.filter(
                                  (id) => id !== c.id_carga_compra_carbon,
                                ),
                              );
                            }
                          }}
                        />
                        <Text size="xs" fw={700} c="white">
                          S/ {formatNumber(c.subtotal)}
                        </Text>
                      </Group>
                    );
                  })}
                </Stack>
              </Paper>
            </div>
          )}

          {/* Modo Sin IGV: Anticipos Disponibles para amortizar */}
          {!comprobante && (
            <div>
              <Group justify="space-between" mb={4}>
                <Group gap="xs">
                  <IconCoins size={16} className="text-yellow-400" />
                  <Text size="xs" fw={700} c="white">
                    Anticipos:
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
                  <Tooltip label="Refrescar anticipos">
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
                  p="xs"
                  className="bg-zinc-950/60 border border-zinc-800 text-center"
                >
                  <Group justify="center" gap="xs">
                    <Loader size="xs" color="yellow" />
                    <Text size="xs" c="dimmed">
                      Consultando anticipos...
                    </Text>
                  </Group>
                </Paper>
              ) : anticipos.length === 0 ? (
                <Paper
                  p="xs"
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
                      <Text size="xs" c="dimmed">
                        El proveedor no tiene anticipos con saldo libre para
                        descontar.
                      </Text>
                    </Group>
                  </Group>
                </Paper>
              ) : (
                <Paper
                  p="xs"
                  radius="md"
                  className="bg-zinc-950/60 border border-zinc-800 max-h-44 overflow-y-auto"
                >
                  <Stack gap={6}>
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
                          Math.max(0, totalCargasDirectas - otrosAnticipos),
                        ),
                      );
                      const usado = anticiposSeleccionados[a.id_anticipo];
                      const isChecked = Object.prototype.hasOwnProperty.call(
                        anticiposSeleccionados,
                        a.id_anticipo,
                      );
                      const fechaCorta = a.fecha_hora_pago
                        ? dayjs(a.fecha_hora_pago).format("DD/MM/YYYY")
                        : "—";
                      return (
                        <Group
                          key={a.id_anticipo}
                          justify="space-between"
                          align="center"
                          wrap="nowrap"
                          className={`p-1.5 rounded-lg border ${isChecked ? "bg-yellow-950/30 border-yellow-800/60" : "bg-zinc-900/40 border-zinc-800/80"}`}
                        >
                          <Checkbox
                            size="xs"
                            color="yellow"
                            label={
                              <div className="min-w-0 leading-tight">
                                <Text size="xs" fw={700} c="white">
                                  {a.codigo_comprobante}
                                </Text>
                                <Group
                                  gap={6}
                                  wrap="nowrap"
                                  mt={2}
                                  className="text-[11px] text-zinc-300"
                                >
                                  <span>
                                    <span className="text-zinc-300">Disponible:</span>{" "}
                                    <span className="text-emerald-400 font-bold">
                                      S/ {formatNumber(saldoDisp)}
                                    </span>
                                  </span>
                                  <span className="text-zinc-300">·</span>
                                  <span>
                                    <span className="text-zinc-300">
                                      Fecha:
                                    </span>{" "}
                                    {fechaCorta}
                                  </span>
                                  {a.medio_pago ? (
                                    <>
                                      <span className="text-zinc-300">·</span>
                                      <span>{a.medio_pago}</span>
                                    </>
                                  ) : null}
                                  {a.cuenta_proveedor_banco ? (
                                    <>
                                      <span className="text-zinc-300">·</span>
                                      <span className="truncate max-w-30">
                                        {a.cuenta_proveedor_banco}
                                        {a.cuenta_proveedor_moneda
                                          ? ` (${a.cuenta_proveedor_moneda})`
                                          : ""}
                                      </span>
                                    </>
                                  ) : null}
                                </Group>
                              </div>
                            }
                            checked={isChecked}
                            onChange={(e) => {
                              handleToggleAnticipoDirecto(
                                a.id_anticipo,
                                e.currentTarget.checked,
                              );
                            }}
                          />
                          <NumberInput
                            placeholder="Monto"
                            max={maxPermitido}
                            min={0}
                            size="xs"
                            radius="lg"
                            w={90}
                            // Forzamos a `""` cuando NO esta marcado: Mantine
                            // NumberInput retiene su valor tipeado interno aunque
                            // el value controlado sea vacio al alternar disabled.
                            value={isChecked ? (usado ?? "") : ""}
                            fixedDecimalScale
                            disabled={!isChecked}
                            onChange={(val) =>
                              handleSetMontoAnticipoDirecto(a.id_anticipo, val)
                            }
                          />
                        </Group>
                      );
                    })}
                  </Stack>
                </Paper>
              )}
            </div>
          )}

          {/* Voucher y Evidencias */}
          <FileInput
            label="Constancia de pago / Voucher (opcional)"
            placeholder="Adjuntar voucher o constancia bancaria"
            multiple
            value={archivos}
            onChange={setArchivos}
            leftSection={<IconUpload size={16} />}
            classNames={inputClasses}
            size="xs"
            radius="lg"
          />

          {/* Observación */}
          <TextInput
            label="Observación"
            placeholder="Detalle o glosa del pago..."
            value={observacion}
            onChange={(e) => setObservacion(e.currentTarget.value)}
            classNames={inputClasses}
            size="xs"
            radius="lg"
          />

          {/* Resumen del Pago */}
          <Paper
            p="xs"
            radius="md"
            className="bg-indigo-950/20 border border-indigo-900/40"
          >
            <Group justify="space-between">
              <Text size="xs" c="gray">
                Medio: <span className="text-white font-bold">{medioPago}</span>
              </Text>
              {!comprobante && totalAnticiposDirectos > 0 && (
                <Text size="xs" c="yellow.4">
                  Anticipos: -S/ {formatNumber(totalAnticiposDirectos)}
                </Text>
              )}
              <Text size="sm" fw={800} c="teal.4">
                Monto a transferir: S/ {formatNumber(Number(montoPagado) || 0)}
              </Text>
            </Group>
          </Paper>

          {/* Botones */}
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
              leftSection={<IconCreditCard size={14} />}
              onClick={handleGuardar}
            >
              Registrar Pago
            </Button>
          </Group>
        </Stack>
      </ModalEstandar>

      <ModalRegistroRapidoAnticipo
        opened={modalNuevoAnticipo}
        onClose={() => setModalNuevoAnticipo(false)}
        idProveedor={idProveedor}
        idEmpresa={idEmpresaEfectivo}
        nombreProveedor={nombreProveedor}
        onSuccess={(nuevo) => {
          setAnticipos((prev) => [nuevo, ...prev]);
          handleToggleAnticipoDirecto(
            nuevo.id_anticipo,
            true,
            Number(nuevo.saldo_actual),
          );
        }}
      />
    </>
  );
};
