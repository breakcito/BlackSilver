import { useMemo, useState } from "react";
import {
  Alert,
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
} from "@mantine/core";
import { IconDeviceFloppy, IconPlus, IconX } from "@tabler/icons-react";
import { getCoincidencias } from "../../../../shared/functions/get-coincidencias";
import { MultiFilePicker } from "../../../../presentation/utils/archivo/multifile-picker";
import { Schema_Flete } from "../../service/venta-mineral.requests";
import type {
  CatalogoMineral,
  FleteDespachoItem,
} from "../../service/venta-mineral.responses";
import { inputClasses } from "../components/input-classes";
import {
  DEFAULTS_ROSA_HENRIQUEZ,
  pesoGuiaToneladas,
  round3,
  RUC_TRANSPORTISTA_ROSA_HENRIQUEZ,
} from "./calculos-despacho";

interface Props {
  close: () => void;
  transportistas: CatalogoMineral[];
  /** Si viene informado, el modal edita ese flete. */
  flete?: FleteDespachoItem | null;
  /** Cantidad de sacos del despacho: propone el peso de la guia. */
  cantidadSacosDespacho?: number;
  onGuardar: (payload: {
    id_transportista_mineral: number;
    placa: string | null;
    licencia_conductor: string | null;
    guia_remitente: string | null;
    peso_guia: number;
    segunda_guia_remitente?: string | null;
    peso_segunda_guia?: number | null;
    largo: number | null;
    ancho: number | null;
    alto: number | null;
    evidencias?: File[];
  }) => Promise<boolean>;
  onRegistrarTransportista: () => void;
}

/**
 * Registro y edicion de un flete del despacho.
 */
export const ModalFlete = ({
  close,
  transportistas,
  flete,
  cantidadSacosDespacho,
  onGuardar,
  onRegistrarTransportista,
}: Props) => {
  const esEdicion = Boolean(flete);

  const [idTransportista, setIdTransportista] = useState<string | null>(() =>
    flete?.id_transportista_mineral
      ? String(flete.id_transportista_mineral)
      : null,
  );
  const [placa, setPlaca] = useState(() => flete?.placa ?? "");
  const [licencia, setLicencia] = useState(
    () => flete?.licencia_conductor ?? "",
  );
  const [guia, setGuia] = useState(() => flete?.guia_remitente ?? "");
  const [pesoGuia, setPesoGuia] = useState<number | string>(
    () =>
      flete?.peso_guia ??
      (cantidadSacosDespacho ? pesoGuiaToneladas(cantidadSacosDespacho) : 0),
  );
  const [segundaGuia, setSegundaGuia] = useState(
    () => flete?.segunda_guia_remitente ?? "",
  );

  const pesoNetoBalanza = Number(flete?.peso_neto ?? 0);

  const [pesoSegundaGuiaEditado, setPesoSegundaGuiaEditado] = useState(
    () =>
      flete?.peso_segunda_guia !== null &&
      flete?.peso_segunda_guia !== undefined,
  );
  const [pesoSegundaGuia, setPesoSegundaGuia] = useState<number | string>(
    () => {

      if (pesoNetoBalanza > 0) {
        return Math.max(
          0,
          round3(pesoNetoBalanza - (Number(flete?.peso_guia) || 0)),
        );
      }
      return 0;
    },
  );

  const [largo, setLargo] = useState<number | string>(() => flete?.largo ?? 0);
  const [ancho, setAncho] = useState<number | string>(() => flete?.ancho ?? 0);
  const [alto, setAlto] = useState<number | string>(() => flete?.alto ?? 0);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [busquedaTransportista, setBusquedaTransportista] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const transportistasVisibles = useMemo(() => {
    const q = busquedaTransportista.trim();
    if (!q) return transportistas;
    return getCoincidencias(transportistas, q, {
      keys: ["razon_social", "ruc"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [transportistas, busquedaTransportista]);

  const handleTransportistaChange = (valor: string | null) => {
    setIdTransportista(valor);
    if (!valor) return;

    const transp = transportistas.find((t) => String(t.id) === valor);
    if (transp?.ruc?.trim() === RUC_TRANSPORTISTA_ROSA_HENRIQUEZ) {
      setPlaca(DEFAULTS_ROSA_HENRIQUEZ.placa);
      setLicencia(DEFAULTS_ROSA_HENRIQUEZ.licencia_conductor);
      setLargo(DEFAULTS_ROSA_HENRIQUEZ.largo);
      setAncho(DEFAULTS_ROSA_HENRIQUEZ.ancho);
      setAlto(DEFAULTS_ROSA_HENRIQUEZ.alto);
    }
  };

  const handlePesoGuiaChange = (valor: number | string) => {
    setPesoGuia(valor);
    if (esEdicion && !pesoSegundaGuiaEditado && pesoNetoBalanza > 0) {
      setPesoSegundaGuia(
        Math.max(0, round3(pesoNetoBalanza - (Number(valor) || 0))),
      );
    }
  };

  const handleSubmit = async () => {
    setError(null);

    const payload = {
      id_transportista_mineral: Number(idTransportista),
      placa: placa.trim() || null,
      licencia_conductor: licencia.trim() || null,
      guia_remitente: guia.trim() || null,
      peso_guia: Number(pesoGuia) || 0,
      segunda_guia_remitente: esEdicion
        ? segundaGuia.trim().toUpperCase() || null
        : undefined,
      peso_segunda_guia: esEdicion ? Number(pesoSegundaGuia) || 0 : undefined,
      largo: Number(largo) || null,
      ancho: Number(ancho) || null,
      alto: Number(alto) || null,
    };

    const parsed = Schema_Flete.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos del flete");
      return;
    }

    setSaving(true);
    const ok = await onGuardar({
      ...payload,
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

      <Group gap="xs" align="flex-end" wrap="nowrap">
        <Select
          label="Transportista"
          placeholder="Selecciona el transportista"
          data={transportistasVisibles.map((t) => ({
            value: String(t.id),
            label: t.razon_social,
          }))}
          value={idTransportista}
          onChange={handleTransportistaChange}
          searchable
          searchValue={busquedaTransportista}
          onSearchChange={setBusquedaTransportista}
          nothingFoundMessage="Sin transportistas registrados"
          comboboxProps={{ withinPortal: true }}
          disabled={saving}
          className="flex-1"
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <Button
          variant="light"
          color="indigo"
          size="xs"
          radius="lg"
          onClick={onRegistrarTransportista}
          leftSection={<IconPlus size={14} />}
          className="shrink-0"
        >
          Nuevo transportista
        </Button>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <TextInput
          label="Placa"
          placeholder="ABC-123"
          value={placa}
          onChange={(e) => setPlaca(e.currentTarget.value.toUpperCase())}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <TextInput
          label="Licencia del conductor"
          placeholder="Q12345678"
          value={licencia}
          onChange={(e) => setLicencia(e.currentTarget.value.toUpperCase())}
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
      </SimpleGrid>

      {/* Guias de remision */}
      <SimpleGrid cols={{ base: 1, sm: esEdicion ? 2 : 1 }} spacing="sm">
        <Paper
          p="sm"
          radius="md"
          className="bg-zinc-900/50 border border-zinc-800/80"
        >
          <Text size="xs" fw={700} c="indigo.3" tt="uppercase" mb="xs">
            1era Guía
          </Text>
          <Stack gap="xs">
            <TextInput
              label="Código de guía"
              placeholder="N. 000123"
              value={guia}
              onChange={(e) => setGuia(e.currentTarget.value.toUpperCase())}
              disabled={saving}
              classNames={inputClasses}
              size="xs"
              radius="lg"
            />
            <NumberInput
              label="Peso (tn)"
              value={pesoGuia}
              onChange={handlePesoGuiaChange}
              hideControls
              disabled={saving}
              classNames={inputClasses}
              size="xs"
              radius="lg"
              required
            />
          </Stack>
        </Paper>

        {esEdicion && (
          <Paper
            p="sm"
            radius="md"
            className="bg-zinc-900/50 border border-zinc-800/80"
          >
            <Group justify="space-between" mb="xs">
              <Text size="xs" fw={700} c="cyan.3" tt="uppercase">
                2da Guía
              </Text>
              {pesoNetoBalanza > 0 && (
                <Text size="11px" c="gray">
                  Peso neto: {pesoNetoBalanza} tn
                </Text>
              )}
            </Group>
            <Stack gap="xs">
              <TextInput
                label="Código de guía"
                placeholder="GRR-000123"
                value={segundaGuia}
                onChange={(e) =>
                  setSegundaGuia(e.currentTarget.value.toUpperCase())
                }
                disabled={saving}
                classNames={inputClasses}
                size="xs"
                radius="lg"
              />
              <NumberInput
                label="Peso (tn)"
                value={pesoSegundaGuia}
                onChange={(valor) => {
                  setPesoSegundaGuiaEditado(true);
                  setPesoSegundaGuia(valor);
                }}
                hideControls
                disabled={saving}
                classNames={inputClasses}
                size="xs"
                radius="lg"
              />
            </Stack>
          </Paper>
        )}
      </SimpleGrid>

      <Divider
        label={
          <span className="text-xs font-semibold uppercase tracking-wide">
            Dimensiones de tolva
          </span>
        }
        className="border-zinc-800"
        labelPosition="left"
      />

      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
        <NumberInput
          label="Largo (m)"
          value={largo}
          onChange={setLargo}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="Ancho (m)"
          value={ancho}
          onChange={setAncho}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
        <NumberInput
          label="Alto (m)"
          value={alto}
          onChange={setAlto}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
        />
      </SimpleGrid>

      <div className="my-1">
        <MultiFilePicker
          label="Evidencias del flete"
          files={archivos}
          onFilesChange={setArchivos}
        />
      </div>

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
          {esEdicion ? "Guardar cambios" : "Registrar flete"}
        </Button>
      </Group>
    </Stack>
  );
};
