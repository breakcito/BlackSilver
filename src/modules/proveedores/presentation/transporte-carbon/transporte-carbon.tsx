import { useState } from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconBuildingBank,
  IconPencil,
  IconPhone,
  IconTrash,
} from "@tabler/icons-react";
import type { DataTableColumn } from "mantine-datatable";
import { DataTableEstandar } from "../../../../presentation/utils/datatable-estandar";
import type { RES_Transportista } from "../../../../service/responses/transportista";

interface Props {
  transportistas: RES_Transportista[];
  loading: boolean;
  onOpenCuentas: (transportista: RES_Transportista) => void;
  onEditar: (transportista: RES_Transportista) => void;
  onEliminar: (id: number) => Promise<void>;
  eliminandoId: number | null;
}

export const TransporteCarbon = ({
  transportistas,
  loading,
  onOpenCuentas,
  onEditar,
  onEliminar,
  eliminandoId,
}: Props) => {
  const [aEliminar, setAEliminar] = useState<RES_Transportista | null>(null);

  const columnas: DataTableColumn<RES_Transportista>[] = [
    { accessor: "index", title: "#", textAlign: "center", width: 50 },
    {
      accessor: "razon_social",
      title: "Transportista",
      width: 250,
      render: (r) => {
        return (
          <div className="min-w-0">
            <Text size="sm" fw={500} className="text-zinc-200 truncate">
              {r.razon_social}
            </Text>
            <Text size="xs" c="gray.5">
              {r.tipo_entidad}
              {r.ruc ? ` · RUC: ${r.ruc}` : ""}
            </Text>
          </div>
        );
      },
    },
    {
      accessor: "cantidad_cuentas_bancarias",
      title: "Cuentas Bancarias",
      textAlign: "center",
      width: 160,
      render: (r) => {
        const count = Number(r.cantidad_cuentas_bancarias ?? 0);
        return (
          <Button
            variant="light"
            color={count > 0 ? "teal" : "gray"}
            size="xs"
            radius="lg"
            leftSection={<IconBuildingBank size={14} />}
            rightSection={
              <Badge
                size="xs"
                variant="filled"
                color={count > 0 ? "teal" : "dark"}
                circle
              >
                {count}
              </Badge>
            }
            onClick={() => onOpenCuentas(r)}
          >
            Cuentas
          </Button>
        );
      },
    },
    {
      accessor: "telefono",
      title: "Teléfono",
      width: 160,
      render: (r) =>
        r.telefono ? (
          <Group gap={6} wrap="nowrap">
            <IconPhone size={14} className="text-zinc-500" />
            <Text size="xs" className="text-zinc-300">
              {r.telefono}
            </Text>
          </Group>
        ) : (
          <Text size="xs" c="dimmed">
            —
          </Text>
        ),
    },

    {
      accessor: "acciones",
      title: "Acciones",
      textAlign: "center",
      width: 120,
      render: (r) => (
        <Group gap={6} justify="center" wrap="nowrap">
          <Tooltip label="Editar transportista" withArrow>
            <ActionIcon
              variant="light"
              color="indigo"
              radius="xl"
              size="md"
              aria-label="Editar transportista"
              onClick={() => onEditar(r)}
            >
              <IconPencil size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Eliminar transportista" withArrow>
            <ActionIcon
              variant="light"
              color="red"
              radius="xl"
              size="md"
              aria-label="Eliminar transportista"
              loading={eliminandoId === r.id_transportista}
              onClick={() => setAEliminar(r)}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      ),
    },
  ];

  return (
    <>
      <DataTableEstandar
        idAccessor="id_transportista"
        columns={columnas}
        records={transportistas}
        loading={loading}
      />

      <Modal
        opened={aEliminar !== null}
        onClose={() => eliminandoId === null && setAEliminar(null)}
        centered
        radius="xl"
        withCloseButton={false}
        size="sm"
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        classNames={{
          content: "bg-zinc-950 border border-white/10 shadow-2xl shadow-black",
        }}
      >
        <Stack gap="md" align="center" p="md">
          <ThemeIcon color="red" variant="light" size={44} radius="xl">
            <IconTrash size={22} />
          </ThemeIcon>
          <Text fw={700} size="md" c="white" ta="center">
            Eliminar transportista
          </Text>
          <Text size="xs" c="gray.4" ta="center">
            ¿Deseas eliminar{" "}
            <Text component="span" fw={700} c="white">
              {aEliminar?.razon_social}
            </Text>
            ? Se marcará como inactivo.
          </Text>
          <Group grow w="100%" gap="xs">
            <Button
              variant="default"
              size="xs"
              radius="lg"
              onClick={() => setAEliminar(null)}
              disabled={eliminandoId !== null}
            >
              Cancelar
            </Button>
            <Button
              color="red"
              size="xs"
              radius="lg"
              loading={eliminandoId !== null}
              onClick={() => {
                if (!aEliminar) return;
                const id = aEliminar.id_transportista;
                void onEliminar(id).finally(() => setAEliminar(null));
              }}
            >
              Eliminar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
};
