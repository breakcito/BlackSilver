import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Grid,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconBuildingBank,
  IconCash,
  IconCreditCard,
  IconExclamationCircle,
  IconPencil,
  IconPlus,
} from "@tabler/icons-react";
import { z } from "zod";
import { useNotify } from "../../../../hooks/useNotify";
import { AuxService } from "../../../../service/auxiliar.service";
import type { RES_Banco } from "../../../../service/responses/banco";
import type { RES_CuentaTransportista } from "../../../../service/responses/cuenta-transportista";
import type { RES_Transportista } from "../../../../service/responses/transportista";
import { Moneda } from "../../../../shared/enums/_generic/moneda";
import { getCoincidencias } from "../../../../shared/functions/get-coincidencias";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { RegistroBanco } from "../cuentas-bancarias/components/registro-banco";

const SchemaCuentaTransportista = z.object({
  id_banco: z.number().int().positive("Debe seleccionar un banco"),
  moneda: z.nativeEnum(Moneda),
  numero_cuenta: z
    .string()
    .trim()
    .min(1, "El número de cuenta es obligatorio")
    .max(50, "Máximo 50 caracteres"),
  cci: z.string().trim().max(50, "Máximo 50 caracteres"),
  es_para_detraccion: z.boolean(),
});

const inputClasses = {
  input:
    "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white placeholder:text-zinc-500 transition-all",
  dropdown:
    "bg-zinc-950 border-zinc-800 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl",
  option:
    "text-zinc-300 hover:bg-zinc-800 hover:text-white data-[selected]:bg-indigo-600 data-[selected]:text-white font-medium transition-colors",
  label: "text-zinc-400 font-medium text-xs mb-1",
};

interface Props {
  transportista: RES_Transportista;
  onCountChange?: (idTransportista: number, count: number) => void;
}

export const CuentasTransportista = ({
  transportista,
  onCountChange,
}: Props) => {
  const { notifySuccess, notifyError } = useNotify();

  const [cuentas, setCuentas] = useState<RES_CuentaTransportista[]>([]);
  const [bancos, setBancos] = useState<RES_Banco[]>([]);
  const [loadingCuentas, setLoadingCuentas] = useState(true);
  const [loadingBancos, setLoadingBancos] = useState(true);

  // Formulario alta
  const [idBanco, setIdBanco] = useState<string | null>(null);
  const [qBanco, setQBanco] = useState("");
  const [moneda, setMoneda] = useState<Moneda>(Moneda.Soles);
  const [numeroCuenta, setNumeroCuenta] = useState("");
  const [cci, setCci] = useState("");
  const [esDetraccion, setEsDetraccion] = useState(false);
  const [errorCrear, setErrorCrear] = useState<string | null>(null);
  const [savingCrear, setSavingCrear] = useState(false);

  // Modal nuevo banco
  const [openBanco, setOpenBanco] = useState(false);
  const [bancoTarget, setBancoTarget] = useState<"crear" | "editar">("crear");

  // Modal edición
  const [cuentaAEditar, setCuentaAEditar] =
    useState<RES_CuentaTransportista | null>(null);
  const [editIdBanco, setEditIdBanco] = useState<string | null>(null);
  const [editQBanco, setEditQBanco] = useState("");
  const [editMoneda, setEditMoneda] = useState<Moneda>(Moneda.Soles);
  const [editNumeroCuenta, setEditNumeroCuenta] = useState("");
  const [editCci, setEditCci] = useState("");
  const [editEsDetraccion, setEditEsDetraccion] = useState(false);
  const [errorEdit, setErrorEdit] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const cargarCuentas = useCallback(async () => {
    setLoadingCuentas(true);
    try {
      const res = await AuxService.get_cuentas_transportista({
        id_transportista: transportista.id_transportista,
      });
      if (res.success && Array.isArray(res.data)) {
        setCuentas(res.data);
        onCountChange?.(transportista.id_transportista, res.data.length);
      } else {
        setCuentas([]);
      }
    } catch {
      notifyError("Error al cargar las cuentas bancarias del transportista");
    } finally {
      setLoadingCuentas(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transportista.id_transportista]);

  useEffect(() => {
    void cargarCuentas();
  }, [cargarCuentas]);

  useEffect(() => {
    let cancel = false;
    setLoadingBancos(true);
    AuxService.get_bancos()
      .then((res) => {
        if (!cancel && res.success && Array.isArray(res.data)) {
          setBancos(res.data);
        }
      })
      .catch(() => {
        if (!cancel) notifyError("Error al cargar los bancos");
      })
      .finally(() => {
        if (!cancel) setLoadingBancos(false);
      });
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bancosCrearVisibles = useMemo(() => {
    const q = qBanco.trim();
    if (!q) return bancos;
    return getCoincidencias(bancos, q, {
      keys: ["nombre", "abreviatura"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [bancos, qBanco]);

  const bancosEditVisibles = useMemo(() => {
    const q = editQBanco.trim();
    if (!q) return bancos;
    return getCoincidencias(bancos, q, {
      keys: ["nombre", "abreviatura"],
      fuseThreshold: 0.4,
    }).map((r) => r.item);
  }, [bancos, editQBanco]);

  const bancoCrear = bancos.find((b) => String(b.id_banco) === idBanco);
  const puedeDetraccionCrear =
    Number(bancoCrear?.es_nacional ?? 0) === 1 && moneda === Moneda.Soles;

  const bancoEdit = bancos.find((b) => String(b.id_banco) === editIdBanco);
  const puedeDetraccionEdit =
    Number(bancoEdit?.es_nacional ?? 0) === 1 && editMoneda === Moneda.Soles;

  const handleCrear = async () => {
    setErrorCrear(null);
    const parsed = SchemaCuentaTransportista.safeParse({
      id_banco: idBanco ? Number(idBanco) : 0,
      moneda,
      numero_cuenta: numeroCuenta,
      cci,
      es_para_detraccion: puedeDetraccionCrear ? esDetraccion : false,
    });
    if (!parsed.success) {
      setErrorCrear(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSavingCrear(true);
    try {
      const res = await AuxService.crear_cuenta_transportista({
        id_transportista: transportista.id_transportista,
        id_banco: parsed.data.id_banco,
        moneda: parsed.data.moneda,
        numero_cuenta: parsed.data.numero_cuenta,
        cci: parsed.data.cci || null,
        es_para_detraccion: parsed.data.es_para_detraccion,
      });
      if (res.success && res.data) {
        notifySuccess("Cuenta bancaria registrada");
        setCuentas((prev) => {
          const next = [res.data, ...prev];
          onCountChange?.(transportista.id_transportista, next.length);
          return next;
        });
        setIdBanco(null);
        setQBanco("");
        setMoneda(Moneda.Soles);
        setNumeroCuenta("");
        setCci("");
        setEsDetraccion(false);
      } else {
        const msg = res.message || "No se pudo registrar la cuenta";
        setErrorCrear(msg);
        notifyError(msg);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al registrar la cuenta";
      setErrorCrear(msg);
      notifyError(msg);
    } finally {
      setSavingCrear(false);
    }
  };

  const abrirEdicion = (cuenta: RES_CuentaTransportista) => {
    setCuentaAEditar(cuenta);
    setEditIdBanco(String(cuenta.id_banco));
    setEditQBanco("");
    setEditMoneda(cuenta.moneda);
    setEditNumeroCuenta(cuenta.numero_cuenta);
    setEditCci(cuenta.cci ?? "");
    setEditEsDetraccion(Boolean(Number(cuenta.es_para_detraccion)));
    setErrorEdit(null);
  };

  const handleActualizar = async () => {
    if (!cuentaAEditar) return;
    setErrorEdit(null);
    const parsed = SchemaCuentaTransportista.safeParse({
      id_banco: editIdBanco ? Number(editIdBanco) : 0,
      moneda: editMoneda,
      numero_cuenta: editNumeroCuenta,
      cci: editCci,
      es_para_detraccion: puedeDetraccionEdit ? editEsDetraccion : false,
    });
    if (!parsed.success) {
      setErrorEdit(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await AuxService.actualizar_cuenta_transportista(
        cuentaAEditar.id_cuenta_bancaria,
        {
          id_banco: parsed.data.id_banco,
          moneda: parsed.data.moneda,
          numero_cuenta: parsed.data.numero_cuenta,
          cci: parsed.data.cci || null,
          es_para_detraccion: parsed.data.es_para_detraccion,
        },
      );
      if (res.success && res.data) {
        notifySuccess("Cuenta bancaria actualizada");
        setCuentas((prev) =>
          prev.map((c) =>
            c.id_cuenta_bancaria === res.data.id_cuenta_bancaria ? res.data : c,
          ),
        );
        setCuentaAEditar(null);
      } else {
        const msg = res.message || "No se pudo actualizar la cuenta";
        setErrorEdit(msg);
        notifyError(msg);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al actualizar la cuenta";
      setErrorEdit(msg);
      notifyError(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <Stack gap="lg">
      {/* Formulario de registro */}
      <Paper
        p="md"
        radius="lg"
        className="bg-zinc-900/60 border border-zinc-800"
      >
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="sm">
          Registrar nueva cuenta bancaria
        </Text>

        {errorCrear && (
          <Alert
            color="red"
            variant="light"
            icon={<IconExclamationCircle size={16} />}
            radius="md"
            mb="sm"
          >
            {errorCrear}
          </Alert>
        )}

        <Grid align="flex-end" gutter="sm">
          <Grid.Col span={{ base: 12, sm: 5 }}>
            <Group gap={6} wrap="nowrap" align="flex-end">
              <Select
                label="Banco"
                placeholder="Seleccionar banco"
                data={bancosCrearVisibles.map((b) => ({
                  value: String(b.id_banco),
                  label: `${b.nombre} (${b.abreviatura})`,
                }))}
                value={idBanco}
                onChange={(val) => {
                  setIdBanco(val);
                  const b = bancos.find((x) => String(x.id_banco) === val);
                  if (!b || Number(b.es_nacional) !== 1) {
                    setEsDetraccion(false);
                  } else if (moneda === Moneda.Soles) {
                    setEsDetraccion(true);
                  }
                }}
                searchable
                searchValue={qBanco}
                onSearchChange={setQBanco}
                nothingFoundMessage="Sin coincidencias"
                rightSection={
                  loadingBancos ? <Loader size={14} color="indigo" /> : null
                }
                size="xs"
                radius="lg"
                required
                comboboxProps={{ withinPortal: true, zIndex: 400 }}
                classNames={inputClasses}
                className="flex-1"
              />
              <Tooltip label="Registrar nuevo banco" withArrow zIndex={400}>
                <ActionIcon
                  size="lg"
                  radius="lg"
                  variant="light"
                  color="indigo"
                  aria-label="Registrar nuevo banco"
                  onClick={() => {
                    setBancoTarget("crear");
                    setOpenBanco(true);
                  }}
                >
                  <IconPlus className="w-4 h-4" />
                </ActionIcon>
              </Tooltip>
            </Group>
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 3 }}>
            <Select
              label="Moneda"
              data={[
                { value: Moneda.Soles, label: "Soles" },
                { value: Moneda.Dolares, label: "Dólares" },
              ]}
              value={moneda}
              onChange={(v) => {
                const next = v === Moneda.Dolares ? Moneda.Dolares : Moneda.Soles;
                setMoneda(next);
                if (next !== Moneda.Soles) setEsDetraccion(false);
              }}
              size="xs"
              radius="lg"
              required
              comboboxProps={{ withinPortal: true, zIndex: 400 }}
              classNames={inputClasses}
            />
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 4 }}>
            <TextInput
              label="Número de cuenta"
              placeholder="Ej. 001-0000123"
              value={numeroCuenta}
              onChange={(e) => setNumeroCuenta(e.currentTarget.value)}
              size="xs"
              radius="lg"
              required
              classNames={inputClasses}
            />
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 5 }}>
            <TextInput
              label="CCI (opcional)"
              placeholder="Código interbancario"
              value={cci}
              onChange={(e) => setCci(e.currentTarget.value)}
              size="xs"
              radius="lg"
              classNames={inputClasses}
            />
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 4 }}>
            <Switch
              label="Cuenta de detracción"
              checked={puedeDetraccionCrear ? esDetraccion : false}
              onChange={(e) => setEsDetraccion(e.currentTarget.checked)}
              disabled={!puedeDetraccionCrear}
              color="yellow"
              size="xs"
            />
            {!puedeDetraccionCrear && (
              <Text size="10px" c="dimmed" mt={2}>
                Solo Banco de la Nación en Soles
              </Text>
            )}
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 3 }}>
            <Button
              fullWidth
              color="indigo"
              size="xs"
              radius="lg"
              leftSection={<IconPlus size={14} />}
              loading={savingCrear}
              onClick={() => void handleCrear()}
            >
              Agregar cuenta
            </Button>
          </Grid.Col>
        </Grid>
      </Paper>

      {/* Lista de cuentas */}
      <Stack gap="xs">
        <Text size="xs" fw={700} c="dimmed" tt="uppercase">
          Cuentas registradas ({cuentas.length})
        </Text>

        {loadingCuentas ? (
          <Group justify="center" py="xl">
            <Loader size="sm" color="indigo" />
          </Group>
        ) : cuentas.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 bg-zinc-900/20 border border-dashed border-zinc-800 rounded-xl">
            <IconCreditCard
              size={36}
              className="text-zinc-700 mb-2"
              stroke={1.2}
            />
            <Text size="sm" c="dimmed">
              Este transportista no tiene cuentas bancarias registradas.
            </Text>
          </div>
        ) : (
          cuentas.map((cuenta) => {
            const isSoles = cuenta.moneda === Moneda.Soles;
            const esDetr = Boolean(Number(cuenta.es_para_detraccion));
            return (
              <div
                key={cuenta.id_cuenta_bancaria}
                className="p-4 bg-zinc-900/40 border border-zinc-800/60 rounded-xl hover:bg-zinc-800/40 hover:border-zinc-700/50 transition-all"
              >
                <Grid align="center" gutter="md">
                  <Grid.Col span={{ base: 12, sm: 4 }}>
                    <Group gap="sm" wrap="nowrap">
                      <ThemeIcon
                        variant="light"
                        color={isSoles ? "teal" : "blue"}
                        size="lg"
                        radius="xl"
                      >
                        <IconBuildingBank size={18} stroke={1.5} />
                      </ThemeIcon>
                      <Stack gap={0} className="min-w-0">
                        <Text
                          size="sm"
                          fw={600}
                          className="text-zinc-200 truncate"
                        >
                          {cuenta.banco}{" "}
                          {cuenta.banco_abv && (
                            <span className="text-zinc-500 text-[10px]">
                              ({cuenta.banco_abv})
                            </span>
                          )}
                        </Text>
                        <Group gap={5} wrap="nowrap">
                          <IconCreditCard size={13} className="text-zinc-500" />
                          <Text size="xs" className="text-zinc-400 font-mono">
                            {cuenta.numero_cuenta}
                          </Text>
                        </Group>
                      </Stack>
                    </Group>
                  </Grid.Col>

                  <Grid.Col span={{ base: 6, sm: 2 }}>
                    <Badge
                      color={isSoles ? "teal" : "blue"}
                      variant="light"
                      size="sm"
                      radius="xl"
                      leftSection={<IconCash size={12} />}
                    >
                      {cuenta.moneda}
                    </Badge>
                  </Grid.Col>

                  <Grid.Col span={{ base: 6, sm: 3 }}>
                    <Text size="10px" fw={700} c="dimmed" tt="uppercase">
                      CCI
                    </Text>
                    <Text
                      size="xs"
                      className={
                        cuenta.cci
                          ? "text-zinc-300 font-mono"
                          : "text-zinc-600 italic"
                      }
                    >
                      {cuenta.cci || "No registrado"}
                    </Text>
                  </Grid.Col>

                  <Grid.Col span={{ base: 12, sm: 3 }}>
                    <Group justify="flex-end" gap="xs" wrap="nowrap">
                      {esDetr ? (
                        <Badge
                          color="yellow"
                          variant="light"
                          size="sm"
                          radius="xl"
                        >
                          Detracción
                        </Badge>
                      ) : (
                        <Badge
                          color="gray"
                          variant="outline"
                          size="sm"
                          radius="xl"
                        >
                          Estándar
                        </Badge>
                      )}
                      <Tooltip label="Editar cuenta" withArrow>
                        <ActionIcon
                          variant="light"
                          color="indigo"
                          radius="xl"
                          size="md"
                          aria-label="Editar cuenta"
                          onClick={() => abrirEdicion(cuenta)}
                        >
                          <IconPencil size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Grid.Col>
                </Grid>
              </div>
            );
          })
        )}
      </Stack>

      {/* Modal: Editar Cuenta */}
      <ModalEstandar
        opened={cuentaAEditar !== null}
        close={() => setCuentaAEditar(null)}
        title="Editar Cuenta Bancaria"
        size="md"
        zIndex={350}
      >
        <Stack gap="sm">
          {errorEdit && (
            <Alert
              color="red"
              variant="light"
              icon={<IconExclamationCircle size={16} />}
              radius="md"
            >
              {errorEdit}
            </Alert>
          )}

          <Group gap={6} wrap="nowrap" align="flex-end">
            <Select
              label="Banco"
              data={bancosEditVisibles.map((b) => ({
                value: String(b.id_banco),
                label: `${b.nombre} (${b.abreviatura})`,
              }))}
              value={editIdBanco}
              onChange={(val) => {
                setEditIdBanco(val);
                const b = bancos.find((x) => String(x.id_banco) === val);
                if (!b || Number(b.es_nacional) !== 1) {
                  setEditEsDetraccion(false);
                }
              }}
              searchable
              searchValue={editQBanco}
              onSearchChange={setEditQBanco}
              nothingFoundMessage="Sin coincidencias"
              size="xs"
              radius="lg"
              required
              comboboxProps={{ withinPortal: true, zIndex: 400 }}
              classNames={inputClasses}
              className="flex-1"
            />
            <Tooltip label="Registrar nuevo banco" withArrow zIndex={400}>
              <ActionIcon
                size="lg"
                radius="lg"
                variant="light"
                color="indigo"
                aria-label="Registrar nuevo banco"
                onClick={() => {
                  setBancoTarget("editar");
                  setOpenBanco(true);
                }}
              >
                <IconPlus className="w-4 h-4" />
              </ActionIcon>
            </Tooltip>
          </Group>

          <Select
            label="Moneda"
            data={[
              { value: Moneda.Soles, label: "Soles" },
              { value: Moneda.Dolares, label: "Dólares" },
            ]}
            value={editMoneda}
            onChange={(v) => {
              const next = v === Moneda.Dolares ? Moneda.Dolares : Moneda.Soles;
              setEditMoneda(next);
              if (next !== Moneda.Soles) setEditEsDetraccion(false);
            }}
            size="xs"
            radius="lg"
            required
            comboboxProps={{ withinPortal: true, zIndex: 400 }}
            classNames={inputClasses}
          />

          <TextInput
            label="Número de cuenta"
            value={editNumeroCuenta}
            onChange={(e) => setEditNumeroCuenta(e.currentTarget.value)}
            size="xs"
            radius="lg"
            required
            classNames={inputClasses}
          />

          <TextInput
            label="CCI (opcional)"
            value={editCci}
            onChange={(e) => setEditCci(e.currentTarget.value)}
            size="xs"
            radius="lg"
            classNames={inputClasses}
          />

          <Switch
            label="Cuenta de detracción"
            checked={puedeDetraccionEdit ? editEsDetraccion : false}
            onChange={(e) => setEditEsDetraccion(e.currentTarget.checked)}
            disabled={!puedeDetraccionEdit}
            color="yellow"
            size="xs"
          />

          <Group justify="flex-end" gap="xs" mt="xs">
            <Button
              variant="default"
              size="xs"
              radius="lg"
              onClick={() => setCuentaAEditar(null)}
              disabled={savingEdit}
            >
              Cancelar
            </Button>
            <Button
              color="indigo"
              size="xs"
              radius="lg"
              loading={savingEdit}
              onClick={() => void handleActualizar()}
            >
              Guardar cambios
            </Button>
          </Group>
        </Stack>
      </ModalEstandar>

      {/* Modal: Nuevo Banco */}
      <ModalEstandar
        opened={openBanco}
        close={() => setOpenBanco(false)}
        title="Registrar Nuevo Banco"
        validateClose
        size="sm"
        zIndex={450}
      >
        <RegistroBanco
          onCancel={() => setOpenBanco(false)}
          onSuccess={(banco) => {
            setBancos((prev) => [...prev, banco]);
            if (bancoTarget === "crear") {
              setIdBanco(String(banco.id_banco));
              setEsDetraccion(
                Number(banco.es_nacional) === 1 && moneda === Moneda.Soles,
              );
            } else {
              setEditIdBanco(String(banco.id_banco));
              setEditEsDetraccion(
                Number(banco.es_nacional) === 1 && editMoneda === Moneda.Soles,
              );
            }
            setOpenBanco(false);
          }}
        />
      </ModalEstandar>
    </Stack>
  );
};
