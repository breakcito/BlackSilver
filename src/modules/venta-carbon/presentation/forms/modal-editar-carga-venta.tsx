import { useState } from "react";
import {
  Button,
  Group,
  NumberInput,
  SimpleGrid,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import dayjs from "dayjs";

import { useNotify } from "../../../../hooks/useNotify";
import { EstadoCargaVentaCarbon } from "../../../../shared/enums/venta-carbon/estado-carga-venta-carbon";
import { VentaCarbonService } from "../../service/venta-carbon.service";
import type {
  CargaVentaCarbonItem,
  VentaCarbonResumen,
} from "../../service/venta-carbon.responses";
import { inputClasses } from "../components/input-classes";

interface Props {
  venta: VentaCarbonResumen;
  carga: CargaVentaCarbonItem;
  onClose: () => void;
  onSaved: (venta: VentaCarbonResumen) => void;
}

export const ModalEditarCargaVenta = ({
  venta,
  carga,
  onClose,
  onSaved,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();

  const esEnCamino = carga.estado === EstadoCargaVentaCarbon.EnCamino;

  const [cantidad, setCantidad] = useState<number | string>(
    Number(carga.cantidad_toneladas ?? 0),
  );
  const [fechaSalida, setFechaSalida] = useState<string | null>(
    carga.fecha_hora_salida
      ? dayjs(carga.fecha_hora_salida).format("YYYY-MM-DD HH:mm:ss")
      : null,
  );
  const [fechaIngreso, setFechaIngreso] = useState<string | null>(
    carga.fecha_hora_ingreso
      ? dayjs(carga.fecha_hora_ingreso).format("YYYY-MM-DD HH:mm:ss")
      : null,
  );
  const [segundaPlaca, setSegundaPlaca] = useState(carga.segunda_placa ?? "");
  const [guiaRemitente, setGuiaRemitente] = useState(
    carga.guia_remitente ?? "",
  );
  const [guiaTransportista, setGuiaTransportista] = useState(
    carga.guia_transportista ?? "",
  );
  const [ticketBalanza, setTicketBalanza] = useState(
    carga.codigo_ticket_balanza ?? "",
  );
  const [ceniza, setCeniza] = useState<number | string>(
    Number(carga.porcentaje_ceniza ?? 0),
  );
  const [humedad, setHumedad] = useState<number | string>(
    Number(carga.porcentaje_humedad ?? 0),
  );
  const [azufre, setAzufre] = useState<number | string>(
    Number(carga.porcentaje_azufre ?? 0),
  );
  const [pizarra, setPizarra] = useState<number | string>(
    Number(carga.porcentaje_pizarra ?? 0),
  );
  const [fueAceptado, setFueAceptado] = useState(Boolean(carga.fue_aceptado));
  const [observacion, setObservacion] = useState(carga.observacion ?? "");
  const [saving, setSaving] = useState(false);

  const handleGuardar = async () => {
    const tn = Number(cantidad);
    if (!Number.isFinite(tn) || tn <= 0) {
      notifyError("La cantidad de toneladas debe ser mayor a 0");
      return;
    }

    setSaving(true);
    try {
      const res = await VentaCarbonService.actualizarCarga(
        venta.id_venta_carbon,
        carga.id_carga_venta_carbon,
        {
          cantidad_toneladas: tn,
          fecha_hora_salida: fechaSalida
            ? dayjs(fechaSalida).format("YYYY-MM-DD HH:mm:ss")
            : null,
          ...(esEnCamino
            ? {
                segunda_placa: segundaPlaca.trim() || null,
                porcentaje_ceniza: Number(ceniza) || 0,
              }
            : {
                fecha_hora_ingreso: fechaIngreso
                  ? dayjs(fechaIngreso).format("YYYY-MM-DD HH:mm:ss")
                  : null,
                segunda_placa: segundaPlaca.trim() || null,
                guia_remitente: guiaRemitente.trim() || null,
                guia_transportista: guiaTransportista.trim() || null,
                codigo_ticket_balanza: ticketBalanza.trim() || null,
                porcentaje_ceniza: Number(ceniza) || 0,
                porcentaje_humedad: Number(humedad) || 0,
                porcentaje_azufre: Number(azufre) || 0,
                porcentaje_pizarra: Number(pizarra) || 0,
                fue_aceptado: fueAceptado,
                observacion: observacion.trim() || null,
              }),
        },
      );

      if (res.success && res.data) {
        notifySuccess(res.message || "Carga actualizada");
        onSaved(res.data);
      } else {
        notifyError(res.message || "No se pudo actualizar la carga");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error ? err.message : "Error al actualizar la carga",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="sm">
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <NumberInput
          label="Cantidad (TN)"
          value={cantidad}
          onChange={setCantidad}
          min={0.01}
          decimalScale={3}
          hideControls
          size="xs"
          radius="lg"
          required
          classNames={inputClasses}
        />

        <DateTimePicker
          label="Fecha y hora de salida"
          value={fechaSalida}
          onChange={setFechaSalida}
          valueFormat="DD/MM/YYYY HH:mm"
          size="xs"
          radius="lg"
          popoverProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <TextInput
          label="Segunda placa (opcional)"
          value={segundaPlaca}
          onChange={(e) => setSegundaPlaca(e.currentTarget.value)}
          size="xs"
          radius="lg"
          classNames={inputClasses}
        />

        <NumberInput
          label="% Ceniza"
          value={ceniza}
          onChange={setCeniza}
          min={0}
          max={100}
          decimalScale={2}
          hideControls
          size="xs"
          radius="lg"
          classNames={inputClasses}
        />
      </SimpleGrid>

      {!esEnCamino && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <DateTimePicker
              label="Fecha y hora de ingreso"
              value={fechaIngreso}
              onChange={setFechaIngreso}
              valueFormat="DD/MM/YYYY HH:mm"
              size="xs"
              radius="lg"
              popoverProps={{ withinPortal: true }}
              classNames={inputClasses}
            />
            <TextInput
              label="Ticket balanza"
              value={ticketBalanza}
              onChange={(e) => setTicketBalanza(e.currentTarget.value)}
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
            <TextInput
              label="Guía remitente"
              value={guiaRemitente}
              onChange={(e) => setGuiaRemitente(e.currentTarget.value)}
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
            <TextInput
              label="Guía transportista"
              value={guiaTransportista}
              onChange={(e) => setGuiaTransportista(e.currentTarget.value)}
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
            <NumberInput
              label="% Humedad"
              value={humedad}
              onChange={setHumedad}
              min={0}
              max={100}
              decimalScale={2}
              hideControls
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
            <NumberInput
              label="% Azufre"
              value={azufre}
              onChange={setAzufre}
              min={0}
              max={100}
              decimalScale={2}
              hideControls
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
            <NumberInput
              label="% Pizarra"
              value={pizarra}
              onChange={setPizarra}
              min={0}
              max={100}
              decimalScale={2}
              hideControls
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
          </SimpleGrid>

          <Switch
            label="Carga aceptada por el cliente"
            checked={fueAceptado}
            onChange={(e) => setFueAceptado(e.currentTarget.checked)}
            color="teal"
            size="xs"
          />

          <Textarea
            label="Observación"
            value={observacion}
            onChange={(e) => setObservacion(e.currentTarget.value)}
            size="xs"
            radius="lg"
            minRows={2}
            classNames={inputClasses}
          />
        </>
      )}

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
