import { useEffect, useState } from "react";
import { Button, Group, Stack, Textarea, TextInput } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { CompraCarbonService } from "../../service/compra-carbon.service";
import type { CompraCarbonDetalleResponse } from "../../service/compra-carbon.responses";
import { inputClasses } from "./input-classes";

interface Props {
  opened: boolean;
  onClose: () => void;
  idCompraCarbon: number;
  tipo: "proveedor" | "transporte";
  idComprobante: number;
  codigoInicial: string;
  fechaEmisionInicial: string;
  observacionInicial?: string | null;
  onSuccess: (detalle: CompraCarbonDetalleResponse) => void;
}

export const ModalEditarComprobanteCompra = ({
  opened,
  onClose,
  idCompraCarbon,
  tipo,
  idComprobante,
  codigoInicial,
  fechaEmisionInicial,
  observacionInicial,
  onSuccess,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();

  const [codigo, setCodigo] = useState(codigoInicial);
  const [fechaEmision, setFechaEmision] = useState<string | null>(
    fechaEmisionInicial ? dayjs(fechaEmisionInicial).format("YYYY-MM-DD") : null,
  );
  const [observacion, setObservacion] = useState(observacionInicial ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (opened) {
      setCodigo(codigoInicial);
      setFechaEmision(
        fechaEmisionInicial ? dayjs(fechaEmisionInicial).format("YYYY-MM-DD") : null,
      );
      setObservacion(observacionInicial ?? "");
    }
  }, [opened, codigoInicial, fechaEmisionInicial, observacionInicial]);

  const handleGuardar = async () => {
    if (!codigo.trim()) {
      notifyError("El código del comprobante es obligatorio");
      return;
    }
    if (!fechaEmision) {
      notifyError("La fecha de emisión es obligatoria");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        codigo_comprobante: codigo.trim(),
        fecha_emision: dayjs(fechaEmision).format("YYYY-MM-DD"),
        observacion: observacion.trim() || null,
      };
      const res =
        tipo === "proveedor"
          ? await CompraCarbonService.actualizarComprobanteProveedor(
              idCompraCarbon,
              idComprobante,
              payload,
            )
          : await CompraCarbonService.actualizarComprobanteTransporte(
              idCompraCarbon,
              idComprobante,
              payload,
            );

      if (res.success && res.data) {
        notifySuccess(res.message || "Comprobante actualizado");
        onSuccess(res.data);
        onClose();
      } else {
        notifyError(res.message || "No se pudo actualizar el comprobante");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error ? err.message : "Error al actualizar comprobante",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalEstandar
      opened={opened}
      close={onClose}
      title={
        tipo === "proveedor"
          ? "Editar Comprobante del Proveedor"
          : "Editar Comprobante de Transporte"
      }
      size="md"
    >
      <Stack gap="sm">
        <TextInput
          label="Número / Código de comprobante"
          placeholder="Ej. F001-000123"
          value={codigo}
          onChange={(e) => setCodigo(e.currentTarget.value)}
          size="xs"
          radius="lg"
          required
          classNames={inputClasses}
        />

        <DatePickerInput
          label="Fecha de emisión"
          placeholder="Seleccionar fecha"
          value={fechaEmision}
          onChange={setFechaEmision}
          valueFormat="DD/MM/YYYY"
          size="xs"
          radius="lg"
          required
          popoverProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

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
