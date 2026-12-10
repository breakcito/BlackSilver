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
import { AuxService } from "../../../../service/auxiliar.service";
import { VentaCarbonService } from "../../service/venta-carbon.service";
import type {
  ComprobanteVentaCarbonItem,
  PagoVentaCarbonItem,
  VentaCarbonResumen,
} from "../../service/venta-carbon.responses";
import { inputClasses } from "../components/input-classes";

interface Props {
  venta: VentaCarbonResumen;
  comprobante: ComprobanteVentaCarbonItem;
  pago: PagoVentaCarbonItem;
  onClose: () => void;
  onSaved: (venta: VentaCarbonResumen) => void;
}

export const ModalEditarPagoVenta = ({
  venta,
  comprobante,
  pago,
  onClose,
  onSaved,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();

  const [medioPago, setMedioPago] = useState<string>(
    String(pago.medio_pago || "Transferencia"),
  );
  const [idCuentaEmpresa, setIdCuentaEmpresa] = useState<string | null>(
    pago.id_cuenta_bancaria_empresa
      ? String(pago.id_cuenta_bancaria_empresa)
      : null,
  );
  const [numeroOperacion, setNumeroOperacion] = useState(
    pago.numero_operacion ?? "",
  );
  const [fechaHoraPago, setFechaHoraPago] = useState<string | null>(
    pago.fecha_hora_pago
      ? dayjs(pago.fecha_hora_pago).format("YYYY-MM-DD HH:mm:ss")
      : null,
  );
  const [esParaDetraccion, setEsParaDetraccion] = useState(
    Boolean(pago.es_para_detraccion),
  );
  const [montoPagado, setMontoPagado] = useState<number | string>(
    Number(pago.monto_pagado ?? 0),
  );
  const [observacion, setObservacion] = useState(pago.observacion ?? "");
  const [cuentasEmpresa, setCuentasEmpresa] = useState<
    { value: string; label: string }[]
  >([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    AuxService.get_cuentas_empresa({ id_empresa: venta.id_empresa })
      .then((res) => {
        if (res.success && res.data) {
          setCuentasEmpresa(
            res.data.map((c) => ({
              value: String(c.id_cuenta_bancaria),
              label: `${c.banco_abv || c.banco} - ${c.numero_cuenta}`,
            })),
          );
        }
      })
      .catch(() => {});
  }, [venta.id_empresa]);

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
    if (!esEfectivo && !numeroOperacion.trim()) {
      notifyError(
        "El número de operación es obligatorio para transferencias y depósitos",
      );
      return;
    }

    setSaving(true);
    try {
      const res = await VentaCarbonService.actualizarPago(
        venta.id_venta_carbon,
        comprobante.id_comprobante_venta_carbon,
        pago.id_pago_venta_carbon,
        {
          medio_pago: medioPago,
          id_cuenta_bancaria_empresa:
            esEfectivo || !idCuentaEmpresa ? null : Number(idCuentaEmpresa),
          numero_operacion: numeroOperacion.trim() || null,
          fecha_hora_pago: dayjs(fechaHoraPago).format("YYYY-MM-DD HH:mm:ss"),
          es_para_detraccion: esParaDetraccion,
          monto_pagado: monto,
          observacion: observacion.trim() || null,
        },
      );

      if (res.success && res.data) {
        notifySuccess(res.message || "Pago actualizado");
        onSaved(res.data);
      } else {
        notifyError(res.message || "No se pudo actualizar el pago");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error ? err.message : "Error al actualizar el pago",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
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

      {Number(comprobante.monto_detraccion) > 0 && (
        <Switch
          label="Este pago corresponde a Detracción"
          checked={esParaDetraccion}
          onChange={(e) => setEsParaDetraccion(e.currentTarget.checked)}
          color="orange"
          size="xs"
        />
      )}

      {!esEfectivo && (
        <Select
          label="Cuenta bancaria empresa"
          placeholder="Seleccionar cuenta"
          data={cuentasEmpresa}
          value={idCuentaEmpresa}
          onChange={setIdCuentaEmpresa}
          searchable
          size="xs"
          radius="lg"
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />
      )}

      <Group grow align="flex-end">
        <TextInput
          label="Número de operación"
          placeholder={esEfectivo ? "Opcional" : "Obligatorio"}
          value={numeroOperacion}
          onChange={(e) => setNumeroOperacion(e.currentTarget.value)}
          size="xs"
          radius="lg"
          required={!esEfectivo}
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
  );
};
