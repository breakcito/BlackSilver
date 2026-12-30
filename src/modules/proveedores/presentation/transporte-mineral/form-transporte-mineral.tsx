import { useState } from "react";
import { Alert, Button, Group, Stack, TextInput } from "@mantine/core";
import { IconDeviceFloppy, IconExclamationCircle } from "@tabler/icons-react";
import { z } from "zod";
import { useNotify } from "../../../../hooks/useNotify";
import {
  TransportistasMineralService,
  type RES_TransportistaMineral,
} from "../../service/transportistas-mineral.service";

const SchemaTransportistaMineral = z.object({
  razon_social: z
    .string()
    .trim()
    .min(3, "La razón social debe tener al menos 3 caracteres")
    .max(500, "La razón social es demasiado larga"),
  ruc: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^\d{11}$/.test(val),
      "El RUC debe tener exactamente 11 dígitos",
    ),
});

interface Props {
  transportista?: RES_TransportistaMineral | null;
  onCancel: () => void;
  onSuccess: (transportista: RES_TransportistaMineral) => void;
}

const inputClasses = {
  input:
    "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white placeholder:text-zinc-500 transition-all",
  label: "text-zinc-400 font-medium text-xs mb-1",
};

export const FormTransporteMineral = ({
  transportista,
  onCancel,
  onSuccess,
}: Props) => {
  const { notifySuccess, notifyError } = useNotify();
  const esEdicion = Boolean(transportista);

  const [razonSocial, setRazonSocial] = useState(
    transportista?.razon_social ?? "",
  );
  const [ruc, setRuc] = useState(transportista?.ruc ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    const parsed = SchemaTransportistaMineral.safeParse({
      razon_social: razonSocial,
      ruc,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        razon_social: parsed.data.razon_social,
        ruc: parsed.data.ruc || null,
      };
      const res =
        esEdicion && transportista
          ? await TransportistasMineralService.actualizarTransportistaMineral(
              transportista.id,
              payload,
            )
          : await TransportistasMineralService.crearTransportistaMineral(
              payload,
            );

      if (res.success && res.data) {
        notifySuccess(
          res.message ||
            (esEdicion
              ? "Transportista actualizado correctamente"
              : "Transportista registrado correctamente"),
        );
        onSuccess(res.data);
      } else {
        const msg = res.message || "No se pudo guardar el transportista";
        setError(msg);
        notifyError(msg);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al guardar el transportista";
      setError(msg);
      notifyError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="md">
      {error && (
        <Alert
          color="red"
          variant="light"
          icon={<IconExclamationCircle size={16} />}
          radius="md"
        >
          {error}
        </Alert>
      )}

      <TextInput
        label="Razón Social"
        placeholder="Ej. Transportes Mineral S.A.C."
        value={razonSocial}
        onChange={(e) => setRazonSocial(e.currentTarget.value)}
        required
        size="xs"
        radius="lg"
        disabled={saving}
        classNames={inputClasses}
      />

      <TextInput
        label="RUC (opcional)"
        placeholder="11 dígitos"
        value={ruc}
        onChange={(e) =>
          setRuc(e.currentTarget.value.replace(/\D/g, "").slice(0, 11))
        }
        maxLength={11}
        size="xs"
        radius="lg"
        disabled={saving}
        classNames={inputClasses}
      />

      <Group justify="flex-end" gap="sm" mt="xs">
        <Button
          variant="default"
          size="xs"
          radius="lg"
          onClick={onCancel}
          disabled={saving}
        >
          Cancelar
        </Button>
        <Button
          color="indigo"
          size="xs"
          radius="lg"
          loading={saving}
          leftSection={<IconDeviceFloppy size={16} />}
          onClick={() => void handleSubmit()}
        >
          {esEdicion ? "Guardar cambios" : "Registrar transportista"}
        </Button>
      </Group>
    </Stack>
  );
};
