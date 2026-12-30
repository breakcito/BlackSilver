import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  Select,
  Stack,
  TextInput,
} from "@mantine/core";
import { IconDeviceFloppy, IconExclamationCircle } from "@tabler/icons-react";
import { z } from "zod";
import { useNotify } from "../../../../hooks/useNotify";
import { AuxService } from "../../../../service/auxiliar.service";
import type { RES_Transportista } from "../../../../service/responses/transportista";
import { TipoEntidad } from "../../../../shared/enums/_generic/tipo-entidad";

const SchemaTransportistaCarbon = z
  .object({
    tipo_entidad: z.nativeEnum(TipoEntidad),
    razon_social: z
      .string()
      .trim()
      .min(2, "La razón social o nombre es obligatorio")
      .max(255, "La razón social es demasiado larga"),
    ruc: z
      .string()
      .trim()
      .regex(/^\d{11}$/, "El RUC debe tener exactamente 11 dígitos"),
    telefono: z.string().trim().max(64, "El teléfono es demasiado largo"),
  })
  .superRefine((data, ctx) => {
    if (
      data.tipo_entidad === TipoEntidad.Juridica &&
      !data.ruc.startsWith("20")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ruc"],
        message: "El RUC de una persona jurídica debe comenzar con 20",
      });
    }
    if (
      data.tipo_entidad === TipoEntidad.Natural &&
      !data.ruc.startsWith("10")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ruc"],
        message: "El RUC de una persona natural debe comenzar con 10",
      });
    }
  });

interface Props {
  transportista?: RES_Transportista | null;
  onCancel: () => void;
  onSuccess: (transportista: RES_Transportista) => void;
}

const inputClasses = {
  input:
    "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white placeholder:text-zinc-500 transition-all",
  dropdown:
    "bg-zinc-950 border-zinc-800 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl",
  option:
    "text-zinc-300 hover:bg-zinc-800 hover:text-white data-[selected]:bg-indigo-600 data-[selected]:text-white font-medium transition-colors",
  label: "text-zinc-400 font-medium text-xs mb-1",
};

export const FormTransporteCarbon = ({
  transportista,
  onCancel,
  onSuccess,
}: Props) => {
  const { notifySuccess, notifyError } = useNotify();
  const esEdicion = Boolean(transportista);

  const [tipoEntidad, setTipoEntidad] = useState<TipoEntidad>(
    transportista?.tipo_entidad === TipoEntidad.Natural
      ? TipoEntidad.Natural
      : TipoEntidad.Juridica,
  );
  const [razonSocial, setRazonSocial] = useState(
    transportista?.razon_social ?? "",
  );
  const [ruc, setRuc] = useState(transportista?.ruc ?? "");
  const [telefono, setTelefono] = useState(transportista?.telefono ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    const parsed = SchemaTransportistaCarbon.safeParse({
      tipo_entidad: tipoEntidad,
      razon_social: razonSocial,
      ruc,
      telefono,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tipo_entidad: parsed.data.tipo_entidad,
        razon_social: parsed.data.razon_social,
        ruc: parsed.data.ruc,
        telefono: parsed.data.telefono || null,
      };
      const res =
        esEdicion && transportista
          ? await AuxService.actualizar_transportista(
              transportista.id_transportista,
              payload,
            )
          : await AuxService.crear_transportista(payload);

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

      <Group grow align="flex-end">
        <Select
          label="Tipo de entidad"
          data={[
            { value: TipoEntidad.Juridica, label: "Jurídica (RUC 20)" },
            { value: TipoEntidad.Natural, label: "Natural (RUC 10)" },
          ]}
          value={tipoEntidad}
          onChange={(v) =>
            setTipoEntidad(
              v === TipoEntidad.Natural
                ? TipoEntidad.Natural
                : TipoEntidad.Juridica,
            )
          }
          size="xs"
          radius="lg"
          required
          disabled={saving}
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <TextInput
          label="RUC"
          placeholder={
            tipoEntidad === TipoEntidad.Juridica
              ? "20XXXXXXXXX"
              : "10XXXXXXXXX"
          }
          value={ruc}
          onChange={(e) =>
            setRuc(e.currentTarget.value.replace(/\D/g, "").slice(0, 11))
          }
          maxLength={11}
          size="xs"
          radius="lg"
          required
          disabled={saving}
          classNames={inputClasses}
        />
      </Group>

      <TextInput
        label={
          tipoEntidad === TipoEntidad.Juridica
            ? "Razón Social"
            : "Nombre / Razón Social"
        }
        placeholder="Ej. Transportes del Norte S.A.C."
        value={razonSocial}
        onChange={(e) => setRazonSocial(e.currentTarget.value)}
        size="xs"
        radius="lg"
        required
        disabled={saving}
        classNames={inputClasses}
      />

      <TextInput
        label="Teléfono (opcional)"
        placeholder="Ej. 999888777"
        value={telefono}
        onChange={(e) => setTelefono(e.currentTarget.value)}
        maxLength={64}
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
