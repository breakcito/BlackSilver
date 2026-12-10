import { useMemo, useState } from "react";
import {
  Button,
  Group,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";

import { useNotify } from "../../../../hooks/useNotify";
import { getCoincidencias } from "../../../../shared/functions/get-coincidencias";
import { useCatalogosCabeceraVenta } from "../../hooks/useCatalogosCabeceraVenta";
import { VentaCarbonService } from "../../service/venta-carbon.service";
import type { VentaCarbonResumen } from "../../service/venta-carbon.responses";
import { inputClasses } from "../components/input-classes";

interface Props {
  venta: VentaCarbonResumen;
  onClose: () => void;
  onSaved: (venta: VentaCarbonResumen) => void;
}

export const ModalEditarVenta = ({ venta, onClose, onSaved }: Props) => {
  const { notifyError, notifySuccess } = useNotify();
  const { empresas, clientes, almacenesEmpresa, almacenesCliente, loading } =
    useCatalogosCabeceraVenta();

  const [idEmpresa, setIdEmpresa] = useState<string | null>(
    String(venta.id_empresa),
  );
  const [idCliente, setIdCliente] = useState<string | null>(
    String(venta.id_cliente),
  );
  const [idClienteDestino, setIdClienteDestino] = useState<string | null>(
    String(venta.id_cliente_destino),
  );
  const [idAlmacenSalida, setIdAlmacenSalida] = useState<string | null>(
    String(venta.id_almacen_empresa_salida),
  );
  const [idAlmacenLlegada, setIdAlmacenLlegada] = useState<string | null>(
    String(venta.id_almacen_cliente_llegada),
  );
  const [porcentajeIgv, setPorcentajeIgv] = useState<number | string>(
    Number(venta.porcentaje_igv ?? 18),
  );
  const [porcentajeDetraccion, setPorcentajeDetraccion] = useState<
    number | string
  >(Number(venta.porcentaje_detraccion ?? 10));
  const [saving, setSaving] = useState(false);
  const [qCliente, setQCliente] = useState("");
  const [qDestino, setQDestino] = useState("");

  const tieneCargas = (venta.cantidad_cargas ?? 0) > 0;
  const tieneLiquidaciones = (venta.cantidad_liquidaciones ?? 0) > 0;

  const clientesOptions = useMemo(
    () =>
      clientes.map((c) => ({
        value: String(c.id_cliente),
        label: c.razon_social,
      })),
    [clientes],
  );

  const clientesVisibles = useMemo(() => {
    const q = qCliente.trim();
    if (!q) return clientesOptions;
    return getCoincidencias(clientesOptions, q, {
      keys: ["label"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [clientesOptions, qCliente]);

  const destinosVisibles = useMemo(() => {
    const q = qDestino.trim();
    if (!q) return clientesOptions;
    return getCoincidencias(clientesOptions, q, {
      keys: ["label"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [clientesOptions, qDestino]);

  const almacenesLlegadaOptions = useMemo(() => {
    const idDest = Number(idClienteDestino || 0);
    const filtrados =
      idDest > 0
        ? almacenesCliente.filter((a) => Number(a.id_cliente) === idDest)
        : almacenesCliente;
    const fuente = filtrados.length > 0 ? filtrados : almacenesCliente;
    return fuente.map((a) => ({
      value: String(a.id_almacen),
      label: a.direccion,
    }));
  }, [almacenesCliente, idClienteDestino]);

  const handleGuardar = async () => {
    if (
      !idEmpresa ||
      !idCliente ||
      !idClienteDestino ||
      !idAlmacenSalida ||
      !idAlmacenLlegada
    ) {
      notifyError("Completa todos los campos obligatorios");
      return;
    }

    setSaving(true);
    try {
      const res = await VentaCarbonService.actualizarVenta(
        venta.id_venta_carbon,
        {
          id_empresa: Number(idEmpresa),
          id_cliente: Number(idCliente),
          id_cliente_destino: Number(idClienteDestino),
          id_almacen_empresa_salida: Number(idAlmacenSalida),
          id_almacen_cliente_llegada: Number(idAlmacenLlegada),
          porcentaje_igv: Number(porcentajeIgv) || 0,
          porcentaje_detraccion: Number(porcentajeDetraccion) || 0,
        },
      );
      if (res.success && res.data) {
        notifySuccess(res.message || "Venta actualizada");
        onSaved(res.data);
      } else {
        notifyError(res.message || "No se pudo actualizar la venta");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error ? err.message : "Error al actualizar la venta",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="sm">
      {(tieneCargas || tieneLiquidaciones) && (
        <Text size="xs" c="yellow.4">
          {tieneLiquidaciones
            ? "Esta venta ya tiene liquidaciones: cliente facturado, IGV, detracción y almacén de salida están bloqueados."
            : "Esta venta ya tiene cargas despachadas: el almacén de salida está bloqueado."}
        </Text>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <Select
          label="Empresa vendedora"
          data={empresas.map((e) => ({
            value: String(e.id_empresa),
            label: e.razon_social,
          }))}
          value={idEmpresa}
          onChange={setIdEmpresa}
          disabled={loading}
          searchable
          size="xs"
          radius="lg"
          required
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <Select
          label="Cliente facturado"
          data={clientesVisibles}
          value={idCliente}
          onChange={(v) => {
            setIdCliente(v);
            setQCliente("");
          }}
          searchable
          searchValue={qCliente}
          onSearchChange={setQCliente}
          nothingFoundMessage="Sin coincidencias"
          disabled={loading || tieneLiquidaciones}
          size="xs"
          radius="lg"
          required
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <Select
          label="Cliente destino"
          data={destinosVisibles}
          value={idClienteDestino}
          onChange={(v) => {
            setIdClienteDestino(v);
            setQDestino("");
          }}
          searchable
          searchValue={qDestino}
          onSearchChange={setQDestino}
          nothingFoundMessage="Sin coincidencias"
          disabled={loading}
          size="xs"
          radius="lg"
          required
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <Select
          label="Almacén de salida (Empresa)"
          data={almacenesEmpresa.map((a) => ({
            value: String(a.id_almacen),
            label: a.nombre,
          }))}
          value={idAlmacenSalida}
          onChange={setIdAlmacenSalida}
          disabled={loading || tieneCargas}
          searchable
          size="xs"
          radius="lg"
          required
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <Select
          label="Almacén de llegada (Cliente)"
          data={almacenesLlegadaOptions}
          value={idAlmacenLlegada}
          onChange={setIdAlmacenLlegada}
          disabled={loading}
          searchable
          size="xs"
          radius="lg"
          required
          comboboxProps={{ withinPortal: true }}
          classNames={inputClasses}
        />

        <Group grow>
          <NumberInput
            label="IGV (%)"
            value={porcentajeIgv}
            onChange={setPorcentajeIgv}
            min={0}
            max={100}
            decimalScale={2}
            hideControls
            disabled={tieneLiquidaciones}
            size="xs"
            radius="lg"
            classNames={inputClasses}
          />
          <NumberInput
            label="Detracción (%)"
            value={porcentajeDetraccion}
            onChange={setPorcentajeDetraccion}
            min={0}
            max={100}
            decimalScale={2}
            hideControls
            disabled={tieneLiquidaciones}
            size="xs"
            radius="lg"
            classNames={inputClasses}
          />
        </Group>
      </SimpleGrid>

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
