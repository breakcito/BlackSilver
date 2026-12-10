import { useState } from "react";
import { Button, Group, Stack, Textarea, TextInput } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { VentaCarbonService } from "../../service/venta-carbon.service";
import type {
  ComprobanteVentaCarbonItem,
  VentaCarbonResumen,
} from "../../service/venta-carbon.responses";
import { inputClasses } from "../components/input-classes";

interface Props {
  venta: VentaCarbonResumen;
  comprobante: ComprobanteVentaCarbonItem;
  onClose: () => void;
  onSaved: (venta: VentaCarbonResumen) => void;
}

export const ModalEditarComprobanteVenta = ({
  venta,
  comprobante,
  onClose,
  onSaved,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();

  const [codigo, setCodigo] = useState(comprobante.codigo_comprobante);
  const [fechaEmision, setFechaEmision] = useState<string | null>(
    comprobante.fecha_emision
      ? dayjs(comprobante.fecha_emision).format("YYYY-MM-DD")
      : null,
  );
  const [observacion, setObservacion] = useState(comprobante.observacion ?? "");
  const [saving, setSaving] = useState(false);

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
      const res = await VentaCarbonService.actualizarComprobante(
        venta.id_venta_carbon,
        comprobante.id_comprobante_venta_carbon,
        {
          codigo_comprobante: codigo.trim(),
          fecha_emision: dayjs(fechaEmision).format("YYYY-MM-DD"),
          observacion: observacion.trim() || null,
        },
      );
      if (res.success && res.data) {
        notifySuccess(res.message || "Comprobante actualizado");
        onSaved(res.data);
      } else {
        notifyError(res.message || "No se pudo actualizar el comprobante");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error
          ? err.message
          : "Error al actualizar el comprobante",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="sm">
      <TextInput
        label="Código de comprobante"
        value={codigo}
        onChange={(e) => setCodigo(e.currentTarget.value)}
        size="xs"
        radius="lg"
        required
        classNames={inputClasses}
      />

      <DatePickerInput
        label="Fecha de emisión"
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
  );
};
