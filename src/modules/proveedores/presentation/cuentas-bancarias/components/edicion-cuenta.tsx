import {
  ActionIcon,
  Button,
  Group,
  Select,
  Stack,
  Switch,
  TextInput,
  Alert,
  Tooltip,
  Badge,
} from "@mantine/core";
import {
  IconCash,
  IconDeviceFloppy,
  IconExclamationCircle,
  IconPlus,
} from "@tabler/icons-react";
import { Moneda } from "../../../../../shared/enums/_generic/moneda";
import { useEdicionCuentaBancaria } from "../../../hooks/useEdicionCuentaBancaria";
import { useEffect, useState } from "react";
import type { CuentaBancariaResponse } from "../../../service/proveedores.responses";
import { ModalEstandar } from "../../../../../presentation/utils/modal-estandar";
import { RegistroBanco } from "./registro-banco";

interface EdicionCuentaBancariaProps {
  hook: ReturnType<typeof useEdicionCuentaBancaria>;
  onCancel: () => void;
}

export const EdicionCuentaBancaria = ({
  hook,
  onCancel,
}: EdicionCuentaBancariaProps) => {
  const {
    bancos,
    cargarBancos,
    agregarBanco,
    idBanco,
    setIdBanco,
    moneda,
    setMoneda,
    monedaFija,
    numeroCuenta,
    setNumeroCuenta,
    cci,
    setCci,
    esParaDetraccion,
    setEsParaDetraccion,
    detraccionHabilitada,
    error,
    isSubmitting,
    handleGuardar,
    reset,
  } = hook;
  const [openBanco, setOpenBanco] = useState(false);

  useEffect(() => {
    cargarBancos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inputClasses = {
    input:
      "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white placeholder:text-zinc-500 transition-all",
    label: "text-zinc-300 mb-1 font-medium text-xs",
  };

  const bancosOptions = bancos.map((b) => ({
    value: String(b.id_banco),
    label: `${b.nombre}${b.es_nacional ? " (Nacional)" : ""}`,
  }));

  const monedasOptions = (Object.values(Moneda) as Moneda[]).map((m) => ({
    value: m,
    label: m,
  }));

  return (
    <>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleGuardar();
      }}
      className="flex flex-col gap-6"
    >
      {error && (
        <Alert
          icon={<IconExclamationCircle size={16} />}
          color="red"
          variant="filled"
        >
          {error}
        </Alert>
      )}

      <Stack gap="md">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 flex items-end gap-2">
            <Select
              label="Banco"
              placeholder="Seleccione un banco"
              withAsterisk
              required
              radius="xl"
              size="xs"
              searchable
              disabled={isSubmitting}
              data={bancosOptions}
              value={idBanco}
              onChange={setIdBanco}
              className="flex-1"
              classNames={inputClasses}
              comboboxProps={{ withinPortal: true }}
            />
            <Tooltip label="Añadir nuevo banco" withArrow>
              <ActionIcon
                type="button"
                variant="light"
                color="indigo"
                size="lg"
                radius="xl"
                disabled={isSubmitting}
                onClick={() => setOpenBanco(true)}
                aria-label="Añadir nuevo banco"
              >
                <IconPlus size={16} />
              </ActionIcon>
            </Tooltip>
          </div>
          {monedaFija ? (
            <div className="flex flex-col gap-1">
              <span className="text-zinc-300 mb-1 font-medium text-xs">
                Moneda
              </span>
              <Badge
                color="blue"
                variant="light"
                radius="xl"
                size="lg"
                leftSection={<IconCash size={14} />}
                className="self-start"
              >
                {monedaFija}
              </Badge>
            </div>
          ) : (
            <Select
              label="Moneda"
              withAsterisk
              required
              radius="xl"
              size="xs"
              disabled={isSubmitting}
              data={monedasOptions}
              value={moneda}
              onChange={(val) => setMoneda(val as Moneda | null)}
              classNames={inputClasses}
              comboboxProps={{ withinPortal: true }}
            />
          )}
        </div>

        <div className="flex items-end gap-4">
          <TextInput
            className="flex-1"
            label="Número de Cuenta"
            placeholder="Ej. 1234567890"
            withAsterisk
            required
            maxLength={20}
            disabled={isSubmitting}
            radius="xl"
            size="xs"
            classNames={inputClasses}
            value={numeroCuenta}
            onChange={(e) =>
              setNumeroCuenta(e.currentTarget.value.replace(/\D/g, ""))
            }
          />
          <Tooltip
            label={
              detraccionHabilitada
                ? "Marca si esta cuenta se usará para detracciones"
                : "Solo aplica para cuentas en Soles de un banco nacional"
            }
            withArrow
            position="top"
            multiline
            w={220}
          >
            <div className="pb-2">
              <Switch
                label="Detracción"
                checked={esParaDetraccion}
                onChange={(e) => setEsParaDetraccion(e.currentTarget.checked)}
                disabled={isSubmitting || !detraccionHabilitada}
                color="yellow"
                size="sm"
              />
            </div>
          </Tooltip>
        </div>

        <TextInput
          label="CCI (opcional)"
          placeholder="Ej. 00212345678901234567"
          maxLength={23}
          disabled={isSubmitting}
          radius="xl"
          size="xs"
          classNames={inputClasses}
          value={cci}
          onChange={(e) => setCci(e.currentTarget.value.replace(/\D/g, ""))}
        />
      </Stack>

      <Group justify="flex-end" gap="md" mt="xs">
        <Button
          variant="subtle"
          onClick={() => {
            reset();
            onCancel();
          }}
          disabled={isSubmitting}
          radius="xl"
          size="xs"
          className="text-zinc-400 hover:text-white hover:bg-zinc-800/50 transition-colors"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          loading={isSubmitting}
          radius="xl"
          size="xs"
          leftSection={<IconDeviceFloppy size={16} />}
          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-900/20 border-0 px-6"
        >
          Guardar Cambios
        </Button>
      </Group>
    </form>

    <ModalEstandar
      opened={openBanco}
      close={() => setOpenBanco(false)}
      title="Registrar Nuevo Banco"
      validateClose
      size="sm"
    >
      <RegistroBanco
        onCancel={() => setOpenBanco(false)}
        onSuccess={(b) => {
          agregarBanco(b);
          setOpenBanco(false);
        }}
      />
    </ModalEstandar>
    </>
  );
};

export type { CuentaBancariaResponse };
