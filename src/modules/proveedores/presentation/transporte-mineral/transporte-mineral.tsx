import { useState } from "react";
import {
  ActionIcon,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import type { DataTableColumn } from "mantine-datatable";
import { DataTableEstandar } from "../../../../presentation/utils/datatable-estandar";
import type { RES_TransportistaMineral } from "../../service/transportistas-mineral.service";

interface Props {
  transportistas: RES_TransportistaMineral[];
  loading: boolean;
  onEditar: (transportista: RES_TransportistaMineral) => void;
  onEliminar: (id: number) => Promise<void>;
  eliminandoId: number | null;
}

export const TransporteMineral = ({
  transportistas,
  loading,
  onEditar,
  onEliminar,
  eliminandoId,
}: Props) => {
  const [aEliminar, setAEliminar] = useState<RES_TransportistaMineral | null>(
    null,
  );

  const columnas: DataTableColumn<RES_TransportistaMineral>[] = [
    { accessor: "index", title: "#", textAlign: "center", width: 50 },
    {
      accessor: "razon_social",
      title: "Transportista",
      width: 260,
      render: (r) => (
        <div className="min-w-0">
          <Text size="sm" fw={500} className="text-zinc-200 truncate">
            {r.razon_social}
          </Text>
        </div>
      ),
    },
    {
      accessor: "ruc",
      title: "RUC",
      width: 160,
      render: (r) => (
        <Text size="xs" className="text-zinc-300 font-mono">
          {r.ruc || "—"}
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
              loading={eliminandoId === r.id}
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
        idAccessor="id"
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
            ¿Eliminar{" "}
            <Text component="span" fw={700} c="white">
              {aEliminar?.razon_social}
            </Text>
            ? Si tiene fletes o comprobantes asociados no podrá eliminarse.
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
                const id = aEliminar.id;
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
