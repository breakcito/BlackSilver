import { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  NumberInput,
  SimpleGrid,
  Stack,

} from "@mantine/core";
import { IconDeviceFloppy, IconX } from "@tabler/icons-react";
import dayjs from "dayjs";
import { MultiFilePicker } from "../../../../presentation/utils/archivo/multifile-picker";
import type {
  ComprobanteDespachoItem,
  FleteDespachoItem,
} from "../../service/venta-mineral.responses";
import { ComprobanteFormPanel } from "../components/comprobante-form-panel";
import { inputClasses } from "../components/input-classes";
import {
  calcularImportesDesdeTotal,
  DETRACCION_ESTANDAR_POR_DEFECTO,
  IGV_POR_DEFECTO,
  RUC_MOLINO_IOLITE,
  subtotalFlete,
} from "./calculos-despacho";

interface Props {
  close: () => void;
  /** Flete del despacho para precargar las toneladas del peso neto de balanza. */
  flete?: FleteDespachoItem | null;
  /** RUC del molino de destino (IOLITE 20606320648 es autodetraible). */
  molinoRuc?: string | null;
  /** Si viene informado, el modal edita ese comprobante. */
  comprobante?: ComprobanteDespachoItem | null;
  onGuardar: (payload: {
    codigo_comprobante: string;
    fecha_emision: string;
    con_detraccion: boolean;
    es_autodetraible: boolean;
    porcentaje_detraccion: number;
    porcentaje_igv: number;
    cantidad_toneladas: number;
    precio_por_tonelada: number;
    evidencias?: File[];
  }) => Promise<boolean>;
}

/**
 * Registro y edicion del comprobante de molienda.
 *
 * El importe (cantidad_toneladas x precio_por_tonelada) YA incluye IGV,
 * por lo que se desglosa a partir del total. Por defecto es autodetraible.
 */
export const ModalComprobanteMolienda = ({
  close,
  flete,
  molinoRuc,
  comprobante,
  onGuardar,
}: Props) => {
  const esEdicion = Boolean(comprobante);
  const esIolite = (molinoRuc ?? "").trim() === RUC_MOLINO_IOLITE;

  const [codigo, setCodigo] = useState(
    () => comprobante?.codigo_comprobante ?? "",
  );
  const [fecha, setFecha] = useState(() =>
    comprobante?.fecha_emision
      ? dayjs(comprobante.fecha_emision).format("YYYY-MM-DD")
      : dayjs().format("YYYY-MM-DD"),
  );
  const [conDetraccion, setConDetraccion] = useState(
    () => comprobante?.con_detraccion ?? true,
  );
  const [esAutodetraible, setEsAutodetraible] = useState(
    () => comprobante?.es_autodetraible ?? true,
  );
  const [porcentajeDetraccion, setPorcentajeDetraccion] = useState<
    number | string
  >(
    () => comprobante?.porcentaje_detraccion ?? DETRACCION_ESTANDAR_POR_DEFECTO,
  );
  const [porcentajeIgv, setPorcentajeIgv] = useState<number | string>(
    () => comprobante?.porcentaje_igv ?? IGV_POR_DEFECTO,
  );
  const [cantidadToneladas, setCantidadToneladas] = useState<number | string>(
    () => {
      if (comprobante?.cantidad_toneladas)
        return comprobante.cantidad_toneladas;
      const pesoNeto = Number(flete?.peso_neto ?? 0);
      if (pesoNeto > 0) return pesoNeto;
      return Number(flete?.peso_guia ?? 0);
    },
  );
  const [precioPorTonelada, setPrecioPorTonelada] = useState<number | string>(
    () => comprobante?.precio_por_tonelada ?? 0,
  );
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const totalBruto = useMemo(
    () =>
      subtotalFlete(
        Number(cantidadToneladas) || 0,
        Number(precioPorTonelada) || 0,
      ),
    [cantidadToneladas, precioPorTonelada],
  );

  const importes = useMemo(
    () =>
      calcularImportesDesdeTotal(
        totalBruto,
        Number(porcentajeIgv) || 0,
        conDetraccion ? Number(porcentajeDetraccion) || 0 : 0,
        conDetraccion && esAutodetraible,
      ),
    [
      totalBruto,
      porcentajeIgv,
      porcentajeDetraccion,
      conDetraccion,
      esAutodetraible,
    ],
  );

  const handleSubmit = async () => {
    setError(null);

    if (!codigo.trim()) {
      setError("Ingresa el numero del comprobante");
      return;
    }
    if (!fecha) {
      setError("Ingresa la fecha de emision");
      return;
    }
    if ((Number(cantidadToneladas) || 0) <= 0) {
      setError("Ingresa la cantidad de toneladas");
      return;
    }
    if ((Number(precioPorTonelada) || 0) <= 0) {
      setError("Ingresa el precio por tonelada");
      return;
    }

    setSaving(true);
    const ok = await onGuardar({
      codigo_comprobante: codigo.trim().toUpperCase(),
      fecha_emision: fecha,
      con_detraccion: conDetraccion,
      es_autodetraible: conDetraccion && esAutodetraible,
      porcentaje_detraccion: Number(porcentajeDetraccion) || 0,
      porcentaje_igv: Number(porcentajeIgv) || 0,
      cantidad_toneladas: Number(cantidadToneladas) || 0,
      precio_por_tonelada: Number(precioPorTonelada) || 0,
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

      {esIolite && (
        <Badge color="cyan" variant="light" size="sm" radius="sm">
          Molino IOLITE · Autodetraíble
        </Badge>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <NumberInput
          label="Cantidad de toneladas (tn)"
          value={cantidadToneladas}
          onChange={setCantidadToneladas}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
        <NumberInput
          label="Precio por tonelada (S/)"
          value={precioPorTonelada}
          onChange={setPrecioPorTonelada}
          hideControls
          disabled={saving}
          classNames={inputClasses}
          size="xs"
          radius="lg"
          required
        />
      </SimpleGrid>

      <ComprobanteFormPanel
        codigo={codigo}
        setCodigo={setCodigo}
        fecha={fecha}
        setFecha={setFecha}
        conDetraccion={conDetraccion}
        setConDetraccion={setConDetraccion}
        esAutodetraible={esAutodetraible}
        setEsAutodetraible={setEsAutodetraible}
        porcentajeDetraccion={porcentajeDetraccion}
        setPorcentajeDetraccion={setPorcentajeDetraccion}
        porcentajeIgv={porcentajeIgv}
        setPorcentajeIgv={setPorcentajeIgv}
        importes={importes}
        disabled={saving}
      />

      <MultiFilePicker
        label="Evidencias del comprobante"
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
          color="indigo"
          onClick={handleSubmit}
          loading={saving}
          size="xs"
          radius="lg"
          leftSection={<IconDeviceFloppy size={16} />}
        >
          {esEdicion ? "Guardar cambios" : "Registrar comprobante"}
        </Button>
      </Group>
    </Stack>
  );
};
