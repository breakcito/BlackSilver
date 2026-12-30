import { useEffect, useState } from "react";
import {
  Button,
  Group,
  NumberInput,
  Select,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { AuxService } from "../../../../service/auxiliar.service";
import { CompraCarbonService } from "../../service/compra-carbon.service";
import type { CompraCarbonDetalleResponse } from "../../service/compra-carbon.responses";
import { SelectCuenta, type CuentaOparable } from "./select-cuenta";
import { inputClasses } from "./input-classes";

export interface PagoCompraEditable {
  tipo: "proveedor" | "transporte";
  idPago: number;
  esPagoDirecto?: boolean;
  permiteDetraccion: boolean;
  idTransportista?: number;
  medioPago: string;
  idCuentaEmpresa: number | null;
  idCuentaDestino: number | null;
  numeroOperacion: string | null;
  fechaHoraPago: string;
  esParaDetraccion: boolean;
  montoPagado: number;
  observacion: string | null;
}

interface Props {
  opened: boolean;
  onClose: () => void;
  idCompraCarbon: number;
  idEmpresa: number;
  idProveedor: number;
  pago: PagoCompraEditable;
  onSuccess: (detalle: CompraCarbonDetalleResponse) => void;
}

export const ModalEditarPagoCompra = ({
  opened,
  onClose,
  idCompraCarbon,
  idEmpresa,
  idProveedor,
  pago,
  onSuccess,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();

  const [medioPago, setMedioPago] = useState<string>(pago.medioPago || "Transferencia");
  const [idCuentaEmpresa, setIdCuentaEmpresa] = useState<string | null>(
    pago.idCuentaEmpresa ? String(pago.idCuentaEmpresa) : null,
  );
  const [idCuentaDestino, setIdCuentaDestino] = useState<string | null>(
    pago.idCuentaDestino ? String(pago.idCuentaDestino) : null,
  );
  const [numeroOperacion, setNumeroOperacion] = useState(pago.numeroOperacion ?? "");
  const [fechaHoraPago, setFechaHoraPago] = useState<string | null>(
    pago.fechaHoraPago ? dayjs(pago.fechaHoraPago).format("YYYY-MM-DD HH:mm:ss") : null,
  );
  const [esParaDetraccion, setEsParaDetraccion] = useState(Boolean(pago.esParaDetraccion));
  const [montoPagado, setMontoPagado] = useState<number | string>(pago.montoPagado);
  const [observacion, setObservacion] = useState(pago.observacion ?? "");
  const [saving, setSaving] = useState(false);

  const [cuentasEmpresa, setCuentasEmpresa] = useState<CuentaOparable[]>([]);
  const [cuentasDestino, setCuentasDestino] = useState<CuentaOparable[]>([]);

  useEffect(() => {
    if (!opened) return;
    setMedioPago(pago.medioPago || "Transferencia");
    setIdCuentaEmpresa(pago.idCuentaEmpresa ? String(pago.idCuentaEmpresa) : null);
    setIdCuentaDestino(pago.idCuentaDestino ? String(pago.idCuentaDestino) : null);
    setNumeroOperacion(pago.numeroOperacion ?? "");
    setFechaHoraPago(
      pago.fechaHoraPago ? dayjs(pago.fechaHoraPago).format("YYYY-MM-DD HH:mm:ss") : null,
    );
    setEsParaDetraccion(Boolean(pago.esParaDetraccion));
    setMontoPagado(pago.montoPagado);
    setObservacion(pago.observacion ?? "");
  }, [opened, pago]);

  useEffect(() => {
    if (!opened) return;
    AuxService.get_cuentas_empresa({ id_empresa: idEmpresa })
      .then((res) => {
        if (res.success && res.data) {
          setCuentasEmpresa(
            res.data.map((c) => ({
              id_cuenta_bancaria: c.id_cuenta_bancaria,
              banco: c.banco,
              banco_abv: c.banco_abv ?? c.banco,
              numero_cuenta: c.numero_cuenta,
              es_para_detraccion: c.es_para_detraccion ?? 0,
            })),
          );
        }
      })
      .catch(() => {});

    if (pago.tipo === "proveedor") {
      AuxService.get_cuentas_proveedor({ id_proveedor: idProveedor })
        .then((res) => {
          if (res.success && res.data) {
            const lista = Array.isArray(res.data) ? res.data : [res.data];
            setCuentasDestino(
              lista.map((c) => ({
                id_cuenta_bancaria: c.id_cuenta_bancaria,
                banco: c.banco,
                banco_abv: c.banco_abv ?? c.banco,
                numero_cuenta: c.numero_cuenta,
                es_para_detraccion: c.es_para_detraccion ?? 0,
              })),
            );
          }
        })
        .catch(() => {});
    } else if (pago.idTransportista) {
      AuxService.get_cuentas_transportista({
        id_transportista: pago.idTransportista,
      })
        .then((res) => {
          if (res.success && res.data) {
            const lista = Array.isArray(res.data) ? res.data : [res.data];
            setCuentasDestino(
              lista.map((c) => ({
                id_cuenta_bancaria: c.id_cuenta_bancaria,
                banco: c.banco,
                banco_abv: c.banco_abv ?? c.banco,
                numero_cuenta: c.numero_cuenta,
                es_para_detraccion: c.es_para_detraccion ?? 0,
              })),
            );
          }
        })
        .catch(() => {});
    }
  }, [opened, idEmpresa, idProveedor, pago.tipo, pago.idTransportista]);

  const cuentasDestinoVisibles =
    pago.tipo === "transporte"
      ? cuentasDestino.filter((c) =>
          esParaDetraccion
            ? Number(c.es_para_detraccion) === 1
            : Number(c.es_para_detraccion) !== 1,
        )
      : cuentasDestino;

  const esEfectivo = medioPago === "Efectivo";

  const handleGuardar = async () => {
    const monto = Number(montoPagado);
    if (!Number.isFinite(monto) || monto <= 0) {
      notifyError("El monto pagado debe ser mayor a 0");
      return;
    }
    if (!fechaHoraPago) {
      notifyError("La fecha y hora de pago son obligatorias");
      return;
    }
    if (!esEfectivo && !idCuentaEmpresa) {
      notifyError("Selecciona la cuenta bancaria de origen de la empresa");
      return;
    }
    if (!esEfectivo && pago.tipo === "proveedor" && !idCuentaDestino) {
      notifyError("Selecciona la cuenta bancaria destino del proveedor");
      return;
    }

    setSaving(true);
    try {
      const fechaFormateada = dayjs(fechaHoraPago).format("YYYY-MM-DD HH:mm:ss");
      const res =
        pago.tipo === "proveedor"
          ? await CompraCarbonService.actualizarPagoProveedor(idCompraCarbon, pago.idPago, {
              medio_pago: medioPago,
              id_cuenta_bancaria_empresa: esEfectivo ? null : Number(idCuentaEmpresa),
              id_cuenta_bancaria_proveedor: esEfectivo ? null : Number(idCuentaDestino),
              numero_operacion: numeroOperacion.trim() || null,
              fecha_hora_pago: fechaFormateada,
              es_para_detraccion: pago.esPagoDirecto ? false : esParaDetraccion,
              monto_pagado: monto,
              observacion: observacion.trim() || null,
            })
          : await CompraCarbonService.actualizarPagoTransporte(idCompraCarbon, pago.idPago, {
              medio_pago: medioPago,
              id_cuenta_bancaria_empresa: esEfectivo ? null : Number(idCuentaEmpresa),
              id_cuenta_bancaria_transportista:
                esEfectivo || !idCuentaDestino ? null : Number(idCuentaDestino),
              numero_operacion: numeroOperacion.trim() || null,
              fecha_hora_pago: fechaFormateada,
              es_para_detraccion: esParaDetraccion,
              monto_pagado: monto,
              observacion: observacion.trim() || null,
            });

      if (res.success && res.data) {
        notifySuccess(res.message || "Pago actualizado correctamente");
        onSuccess(res.data);
        onClose();
      } else {
        notifyError(res.message || "No se pudo actualizar el pago");
      }
    } catch (err: unknown) {
      notifyError(err instanceof Error ? err.message : "Error al actualizar pago");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalEstandar
      opened={opened}
      close={onClose}
      title={
        pago.tipo === "proveedor"
          ? "Editar Pago al Proveedor"
          : "Editar Pago de Transporte"
      }
      size="md"
    >
      <Stack gap="sm">
        <Group grow align="flex-end">
          <Select
            label="Medio de pago"
            data={["Transferencia", "Depósito", "Efectivo"]}
            value={medioPago}
            onChange={(v) => setMedioPago(v || "Transferencia")}
            size="xs"
            radius="lg"
            required
            comboboxProps={{ withinPortal: true }}
            classNames={inputClasses}
          />
          <NumberInput
            label="Monto pagado (S/)"
            value={montoPagado}
            onChange={setMontoPagado}
            min={0.01}
            decimalScale={2}
            fixedDecimalScale
            thousandSeparator=","
            hideControls
            size="xs"
            radius="lg"
            required
            classNames={inputClasses}
          />
        </Group>

        {pago.permiteDetraccion && !pago.esPagoDirecto && (
          <Switch
            label="Este pago corresponde a Detracción"
            checked={esParaDetraccion}
            onChange={(e) => {
              const checked = e.currentTarget.checked;
              setEsParaDetraccion(checked);
              if (pago.tipo === "transporte" && idCuentaDestino) {
                const sigueValida = cuentasDestino.some(
                  (c) =>
                    String(c.id_cuenta_bancaria) === idCuentaDestino &&
                    (checked
                      ? Number(c.es_para_detraccion) === 1
                      : Number(c.es_para_detraccion) !== 1),
                );
                if (!sigueValida) {
                  setIdCuentaDestino(null);
                }
              }
            }}
            color="orange"
            size="xs"
          />
        )}

        {!esEfectivo && (
          <>
            <SelectCuenta
              label="Cuenta origen (Empresa)"
              placeholder="Seleccionar cuenta"
              cuentas={cuentasEmpresa}
              destino="empresa"
              idEntidad={idEmpresa}
              value={idCuentaEmpresa}
              clearable
              onChange={setIdCuentaEmpresa}
              autoSelectFirst={false}
              required
            />
            <SelectCuenta
              label={
                pago.tipo === "proveedor"
                  ? "Cuenta destino (Proveedor)"
                  : "Cuenta destino (Transportista)"
              }
              placeholder="Seleccionar cuenta"
              cuentas={cuentasDestinoVisibles}
              destino={pago.tipo === "proveedor" ? "proveedor" : "transportista"}
              idEntidad={
                pago.tipo === "proveedor" ? idProveedor : (pago.idTransportista ?? 0)
              }
              value={idCuentaDestino}
              onChange={setIdCuentaDestino}
              autoSelectFirst={false}
              clearable={pago.tipo === "transporte"}
              predeterminadoDetraccion={esParaDetraccion}
              onCuentaCreada={(nueva) => {
                setCuentasDestino((prev) =>
                  prev.some(
                    (c) => c.id_cuenta_bancaria === nueva.id_cuenta_bancaria,
                  )
                    ? prev
                    : [...prev, nueva],
                );
              }}
              required={pago.tipo === "proveedor"}
            />
          </>
        )}

        <Group grow align="flex-end">
          <TextInput
            label="Número de operación"
            placeholder="Opcional"
            value={numeroOperacion}
            onChange={(e) => setNumeroOperacion(e.currentTarget.value)}
            size="xs"
            radius="lg"
            classNames={inputClasses}
          />
          <DateTimePicker
            label="Fecha y hora de pago"
            value={fechaHoraPago}
            onChange={setFechaHoraPago}
            valueFormat="DD/MM/YYYY HH:mm"
            size="xs"
            radius="lg"
            required
            popoverProps={{ withinPortal: true }}
            classNames={inputClasses}
          />
        </Group>

        <Textarea
          label="Observación"
          placeholder="Opcional"
          value={observacion}
          onChange={(e) => setObservacion(e.currentTarget.value)}
          size="xs"
          radius="lg"
          minRows={2}
          classNames={inputClasses}
        />

        <Group justify="flex-end" gap="xs" mt="xs">
          <Button
            variant="subtle"
            color="gray"
            size="xs"
            radius="lg"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            variant="filled"
            color="indigo"
            size="xs"
            radius="lg"
            loading={saving}
            onClick={handleGuardar}
          >
            Guardar cambios
          </Button>
        </Group>
      </Stack>
    </ModalEstandar>
  );
};
