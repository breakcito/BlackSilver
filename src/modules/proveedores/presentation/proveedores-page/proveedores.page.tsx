import {
  ActionIcon,
  Badge,
  Button,
  rem,
  Stack,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconBuilding,
  IconEye,
  IconFlame,
  IconPlus,
  IconSearch,
  IconTruck,
  IconTruckDelivery,
} from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DataTableColumn } from "mantine-datatable";
import dayjs from "dayjs";
import "dayjs/locale/es";

import { useTitlePage } from "../../../../hooks/useTitlePage";
import { useNotify } from "../../../../hooks/useNotify";
import { useProveedores } from "../../hooks/useProveedores";
import { AuxService } from "../../../../service/auxiliar.service";
import type { RES_Transportista } from "../../../../service/responses/transportista";
import {
  TransportistasMineralService,
  type RES_TransportistaMineral,
} from "../../service/transportistas-mineral.service";
import { TransporteCarbon } from "../transporte-carbon/transporte-carbon";
import { FormTransporteCarbon } from "../transporte-carbon/form-transporte-carbon";
import { CuentasTransportista } from "../transporte-carbon/cuentas-transportista";
import { TransporteMineral } from "../transporte-mineral/transporte-mineral";
import { FormTransporteMineral } from "../transporte-mineral/form-transporte-mineral";
import { RegistroProveedor } from "../registro-proveedor/registro-proveedor";
import { RegistroProveedorCarbon } from "../registro-proveedor-carbon/registro-proveedor-carbon";
import { EdicionProveedor } from "../edicion-proveedor/edicion-proveedor";
import { CuentasBancarias } from "../cuentas-bancarias/cuentas-bancarias";
import { PersonalExternoProveedor } from "../personal-externo-proveedor/personal-externo-proveedor";
import { TiposCarbonProveedor } from "../tipos-carbon-proveedor/tipos-carbon-proveedor";
import { LugaresExtraccionProveedor } from "../lugares-extraccion-proveedor/lugares-extraccion-proveedor";
import { AlmacenesCarbonProveedor } from "../almacenes-carbon-proveedor/almacenes-carbon-proveedor";
import { AnticiposProveedor } from "../anticipos-proveedor/anticipos-proveedor";
import { ContratoProveedor } from "../contrato-proveedor/contrato-proveedor";
import type {
  AlmacenCarbonResponse,
  AnticipoProveedorResponse,
  CuentaBancariaResponse,
  LugarExtraccionResponse,
  ProveedorResponse,
  TipoCarbonProveedorResponse,
} from "../../service/proveedores.responses";
import { Proveedor } from "./components/proveedor";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { BotonRecargar } from "../../../../presentation/utils/boton-recargar";
import { DataTableEstandar } from "../../../../presentation/utils/datatable-estandar";
import { parseCambiosLog } from "../../../../presentation/utils/parse-cambios-log";

dayjs.locale("es");

type ModoProveedor =
  | "logistica"
  | "carbon"
  | "transporte_carbon"
  | "transporte_mineral";

interface CambioProveedorGlobal {
  id: string;
  id_proveedor: number;
  proveedor: string;
  fecha: string;
  id_empleado: number | null;
  nombre_empleado: string;
  campo: string;
  valor_anterior: unknown;
  valor_nuevo: unknown;
}

/** Los flags viajan como 0/1 desde MySQL: se muestran como Sí/No. */
const formatValorCambio = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (v === 0 || v === "0") return "No";
  if (v === 1 || v === "1") return "Sí";
  return String(v);
};

export const ProveedoresPage = () => {
  useTitlePage("Proveedores");
  const { notifyError, notifySuccess } = useNotify();
  const [modo, setModo] = useState<ModoProveedor>("logistica");
  const modoCarbon = modo === "carbon";
  const esModoTransporte =
    modo === "transporte_carbon" || modo === "transporte_mineral";

  const {
    proveedores,
    loading,
    insertProveedor,
    updateProveedor,
    replaceProveedor,
    eliminarProveedor,
    eliminandoId,
    recargar,
  } = useProveedores(modoCarbon);

  // Estado Transporte Carbón
  const [transportistasCarbon, setTransportistasCarbon] = useState<
    RES_Transportista[]
  >([]);
  const [loadingTransCarbon, setLoadingTransCarbon] = useState(false);
  const [cargadoTransCarbon, setCargadoTransCarbon] = useState(false);
  const [openRegistroTransCarbon, setOpenRegistroTransCarbon] = useState(false);
  const [transCarbonEnEdicion, setTransCarbonEnEdicion] =
    useState<RES_Transportista | null>(null);
  const [transCarbonCuentas, setTransCarbonCuentas] =
    useState<RES_Transportista | null>(null);
  const [eliminandoTransCarbonId, setEliminandoTransCarbonId] = useState<
    number | null
  >(null);

  // Estado Transporte Mineral
  const [transportistasMineral, setTransportistasMineral] = useState<
    RES_TransportistaMineral[]
  >([]);
  const [loadingTransMineral, setLoadingTransMineral] = useState(false);
  const [cargadoTransMineral, setCargadoTransMineral] = useState(false);
  const [openRegistroTransMineral, setOpenRegistroTransMineral] =
    useState(false);
  const [transMineralEnEdicion, setTransMineralEnEdicion] =
    useState<RES_TransportistaMineral | null>(null);
  const [eliminandoTransMineralId, setEliminandoTransMineralId] = useState<
    number | null
  >(null);

  const cargarTransportistasCarbon = useCallback(async () => {
    setLoadingTransCarbon(true);
    try {
      const res = await AuxService.get_transportistas();
      if (res.success && Array.isArray(res.data)) {
        setTransportistasCarbon(res.data);
      } else {
        setTransportistasCarbon([]);
      }
      setCargadoTransCarbon(true);
    } catch {
      notifyError("Error al cargar transportistas de carbón");
    } finally {
      setLoadingTransCarbon(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargarTransportistasMineral = useCallback(async () => {
    setLoadingTransMineral(true);
    try {
      const res = await TransportistasMineralService.getTransportistasMineral();
      if (res.success && Array.isArray(res.data)) {
        setTransportistasMineral(res.data);
      } else {
        setTransportistasMineral([]);
      }
      setCargadoTransMineral(true);
    } catch {
      notifyError("Error al cargar transportistas de mineral");
    } finally {
      setLoadingTransMineral(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (modo === "transporte_carbon" && !cargadoTransCarbon) {
      void cargarTransportistasCarbon();
    }
    if (modo === "transporte_mineral" && !cargadoTransMineral) {
      void cargarTransportistasMineral();
    }
  }, [
    modo,
    cargadoTransCarbon,
    cargadoTransMineral,
    cargarTransportistasCarbon,
    cargarTransportistasMineral,
  ]);

  const eliminarTransCarbon = async (id: number) => {
    setEliminandoTransCarbonId(id);
    try {
      const res = await AuxService.eliminar_transportista(id);
      if (res.success) {
        setTransportistasCarbon((prev) =>
          prev.filter((t) => t.id_transportista !== id),
        );
        notifySuccess(res.message || "Transportista eliminado correctamente");
      } else {
        notifyError(res.message || "No se pudo eliminar el transportista");
      }
    } catch {
      notifyError("Error al eliminar el transportista");
    } finally {
      setEliminandoTransCarbonId(null);
    }
  };

  const eliminarTransMineral = async (id: number) => {
    setEliminandoTransMineralId(id);
    try {
      const res =
        await TransportistasMineralService.eliminarTransportistaMineral(id);
      if (res.success) {
        setTransportistasMineral((prev) => prev.filter((t) => t.id !== id));
        notifySuccess(res.message || "Transportista eliminado correctamente");
      } else {
        notifyError(res.message || "No se pudo eliminar el transportista");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error
          ? err.message
          : "Error al eliminar el transportista",
      );
    } finally {
      setEliminandoTransMineralId(null);
    }
  };

  const [openRegistro, setOpenRegistro] = useState(false);
  const [proveedorEnEdicion, setProveedorEnEdicion] =
    useState<ProveedorResponse | null>(null);
  const [openCambios, setOpenCambios] = useState(false);
  const [selectedProveedor, setSelectedProveedor] =
    useState<ProveedorResponse | null>(null);
  const [proveedorPersonal, setProveedorPersonal] =
    useState<ProveedorResponse | null>(null);
  const [proveedorTiposCarbon, setProveedorTiposCarbon] =
    useState<ProveedorResponse | null>(null);
  const [proveedorLugares, setProveedorLugares] =
    useState<ProveedorResponse | null>(null);
  const [proveedorAlmacenes, setProveedorAlmacenes] =
    useState<ProveedorResponse | null>(null);
  const [proveedorAnticipos, setProveedorAnticipos] =
    useState<ProveedorResponse | null>(null);
  const [proveedorContrato, setProveedorContrato] =
    useState<ProveedorResponse | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const proveedorEnGestion = selectedProveedor
    ? (proveedores.find(
        (p) => p.id_proveedor === selectedProveedor.id_proveedor,
      ) ?? selectedProveedor)
    : null;

  const proveedorPersonalEnGestion = proveedorPersonal
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorPersonal.id_proveedor,
      ) ?? proveedorPersonal)
    : null;

  const proveedorTiposCarbonEnGestion = proveedorTiposCarbon
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorTiposCarbon.id_proveedor,
      ) ?? proveedorTiposCarbon)
    : null;

  const proveedorLugaresEnGestion = proveedorLugares
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorLugares.id_proveedor,
      ) ?? proveedorLugares)
    : null;

  const proveedorAlmacenesEnGestion = proveedorAlmacenes
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorAlmacenes.id_proveedor,
      ) ?? proveedorAlmacenes)
    : null;

  const proveedorAnticiposEnGestion = proveedorAnticipos
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorAnticipos.id_proveedor,
      ) ?? proveedorAnticipos)
    : null;

  const proveedorContratoEnGestion = proveedorContrato
    ? (proveedores.find(
        (p) => p.id_proveedor === proveedorContrato.id_proveedor,
      ) ?? proveedorContrato)
    : null;

  const actualizarCuentas = (
    proveedor: ProveedorResponse,
    cuentas: CuentaBancariaResponse[],
  ): ProveedorResponse => ({
    ...proveedor,
    cuentas_bancarias: cuentas,
    cantidad_cuentas_bancarias: cuentas.length,
  });

  const handleCuentaActualizada = (cuenta: CuentaBancariaResponse) => {
    if (!selectedProveedor) return;

    // selectedProveedor queda stale tras cada cambio; leer el array
    // actual desde el state global para no perder cuentas previas.
    const proveedorActual = proveedores.find(
      (p) => p.id_proveedor === selectedProveedor.id_proveedor,
    );
    const cuentasActuales = proveedorActual?.cuentas_bancarias ?? [];

    const cuentasActualizadas = cuentasActuales.map((c) =>
      c.id_cuenta_bancaria === cuenta.id_cuenta_bancaria ? cuenta : c,
    );

    updateProveedor(
      selectedProveedor.id_proveedor,
      actualizarCuentas(
        proveedorActual ?? selectedProveedor,
        cuentasActualizadas,
      ),
    );
  };

  const handleCuentaAgregada = (cuenta: CuentaBancariaResponse) => {
    if (!selectedProveedor) return;

    // selectedProveedor queda stale tras cada cambio; leer el array
    // actual desde el state global para no perder cuentas previas.
    const proveedorActual = proveedores.find(
      (p) => p.id_proveedor === selectedProveedor.id_proveedor,
    );
    const cuentasActuales = proveedorActual?.cuentas_bancarias ?? [];

    const cuentasActualizadas = [cuenta, ...cuentasActuales];

    updateProveedor(
      selectedProveedor.id_proveedor,
      actualizarCuentas(
        proveedorActual ?? selectedProveedor,
        cuentasActualizadas,
      ),
    );
  };

  const handleTiposCarbonGuardados = (
    proveedor: ProveedorResponse,
    tipos: TipoCarbonProveedorResponse[],
  ) => {
    updateProveedor(proveedor.id_proveedor, {
      cantidad_tipos_carbon: tipos.length,
      tipos_carbon: tipos,
    });
  };

  const handleLugaresGuardados = (
    proveedor: ProveedorResponse,
    lugares: LugarExtraccionResponse[],
  ) => {
    updateProveedor(proveedor.id_proveedor, {
      cantidad_lugares_extraccion: lugares.length,
      lugares_extraccion: lugares,
    });
  };

  const handleAlmacenesGuardados = (
    proveedor: ProveedorResponse,
    almacenes: AlmacenCarbonResponse[],
  ) => {
    updateProveedor(proveedor.id_proveedor, {
      cantidad_almacenes_carbon: almacenes.length,
      almacenes_carbon: almacenes,
    });
  };

  const handleAnticiposGuardados = (
    proveedor: ProveedorResponse,
    anticipos: AnticipoProveedorResponse[],
  ) => {
    // Solo cuentan para el badge los NO anulados: el backend ya filtra
    // `esta_anulado = 0` en el subquery de `get_proveedores`.
    const activos = anticipos.filter((a) => !a.esta_anulado);
    // `Number(...)` es obligatorio: el backend devuelve DECIMAL como
    // string ("25", "30", "21") por PDO; sin la coercion JS concatena
    // y aparecen numeros raros en el badge (ej. "25" + "30" + "21" =
    // "253021" en vez de 76). Mismo motivo que `formatMontoPEN`.
    updateProveedor(proveedor.id_proveedor, {
      cantidad_anticipos: activos.length,
      suma_saldo_anticipos: activos.reduce(
        (acc, a) => acc + Number(a.saldo_actual ?? 0),
        0,
      ),
      anticipos,
    });
  };

  const iconStyle = { width: rem(18), height: rem(18) };

  const cambiosGlobal = useMemo<CambioProveedorGlobal[]>(() => {
    const lista: CambioProveedorGlobal[] = [];
    proveedores.forEach((p) => {
      const logs = parseCambiosLog(p.cambios_log);
      logs.forEach((log) => {
        const nombreEmpleado = log.nombre_empleado?.trim() || "—";
        log.cambios.forEach((cambio) => {
          lista.push({
            id: `${p.id_proveedor}-${log.update_at}-${cambio.campo_bd ?? cambio.campo ?? Math.random()}`,
            id_proveedor: p.id_proveedor,
            proveedor: p.razon_social,
            fecha: log.update_at,
            id_empleado: log.id_empleado ?? null,
            nombre_empleado: nombreEmpleado,
            campo: cambio.campo ?? cambio.campo_bd ?? "—",
            valor_anterior: cambio.valor_anterior,
            valor_nuevo: cambio.valor_nuevo,
          });
        });
      });
    });
    lista.sort((a, b) => dayjs(b.fecha).valueOf() - dayjs(a.fecha).valueOf());
    return lista;
  }, [proveedores]);

  const cambiosColumns: DataTableColumn<CambioProveedorGlobal>[] = [
    { accessor: "index", title: "#", textAlign: "center", width: 50 },
    {
      accessor: "proveedor",
      title: "Proveedor",
      width: 220,
      render: (r) => (
        <Text size="sm" className="text-zinc-200 font-medium">
          {r.proveedor}
        </Text>
      ),
    },
    {
      accessor: "campo",
      title: "Campo",
      width: 180,
      render: (r) => (
        <Badge color="indigo" variant="light" size="sm" radius="sm">
          {r.campo}
        </Badge>
      ),
    },
    {
      accessor: "valor_anterior",
      title: "Valor Anterior",
      width: 160,
      render: (r) => (
        <Text size="xs" className="text-zinc-400 line-through">
          {formatValorCambio(r.valor_anterior)}
        </Text>
      ),
    },
    {
      accessor: "valor_nuevo",
      title: "Valor Nuevo",
      width: 160,
      render: (r) => (
        <Text size="xs" className="text-emerald-300 font-semibold">
          {formatValorCambio(r.valor_nuevo)}
        </Text>
      ),
    },
    {
      accessor: "nombre_empleado",
      title: "Modificado por",
      width: 200,
      render: (r) => (
        <Text size="xs" className="text-zinc-300">
          {r.nombre_empleado}
        </Text>
      ),
    },
    {
      accessor: "fecha",
      title: "Fecha",
      width: 170,
      render: (r) => (
        <Text size="xs" className="text-zinc-400">
          {dayjs(r.fecha).format("DD MMM YYYY, HH:mm:ss")}
        </Text>
      ),
    },
  ];

  const transportistasCarbonFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return transportistasCarbon;
    return transportistasCarbon.filter(
      (t) =>
        t.razon_social.toLowerCase().includes(q) ||
        (t.ruc ?? "").toLowerCase().includes(q) ||
        (t.telefono ?? "").toLowerCase().includes(q),
    );
  }, [transportistasCarbon, busqueda]);

  const transportistasMineralFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return transportistasMineral;
    return transportistasMineral.filter(
      (t) =>
        t.razon_social.toLowerCase().includes(q) ||
        (t.ruc ?? "").toLowerCase().includes(q),
    );
  }, [transportistasMineral, busqueda]);

  const labelNuevo =
    modo === "carbon"
      ? "Nuevo Proveedor de Carbon"
      : modo === "transporte_carbon"
        ? "Nuevo Transportista de Carbon"
        : modo === "transporte_mineral"
          ? "Nuevo Transportista de Mineral"
          : "Nuevo Proveedor";

  const handleRecargarActivo = () => {
    if (modo === "transporte_carbon") {
      void cargarTransportistasCarbon();
    } else if (modo === "transporte_mineral") {
      void cargarTransportistasMineral();
    } else {
      recargar();
    }
  };

  const loadingActivo =
    modo === "transporte_carbon"
      ? loadingTransCarbon
      : modo === "transporte_mineral"
        ? loadingTransMineral
        : loading;

  const handleOpenNuevo = () => {
    if (modo === "transporte_carbon") {
      setOpenRegistroTransCarbon(true);
    } else if (modo === "transporte_mineral") {
      setOpenRegistroTransMineral(true);
    } else {
      setOpenRegistro(true);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <Tabs
        value={modo}
        onChange={(v) => setModo((v as ModoProveedor) ?? "logistica")}
        variant="pills"
        color="pink"
        classNames={{
          root: "space-y-6",
          list: "bg-zinc-950/80 p-0 rounded-[20px] border border-zinc-800 w-fit shrink-0 overflow-hidden gap-0",
          tab: "rounded-none px-6 py-3 transition-all duration-300 data-[active]:bg-pink-600! data-[active]:text-white text-zinc-400 hover:text-zinc-200 font-bold",
        }}
      >
        <div className="flex flex-col lg:flex-row gap-4 items-end justify-between">
          <div className="flex flex-col md:flex-row items-end gap-4 flex-1 w-full">
            <Tabs.List>
              <Tabs.Tab
                value="logistica"
                leftSection={<IconBuilding style={iconStyle} />}
              >
                Logistica
              </Tabs.Tab>
              <Tabs.Tab
                value="carbon"
                leftSection={<IconFlame style={iconStyle} />}
              >
                Carbon
              </Tabs.Tab>
              <Tabs.Tab
                value="transporte_carbon"
                leftSection={<IconTruckDelivery style={iconStyle} />}
              >
                Transporte Carbon
              </Tabs.Tab>
              <Tabs.Tab
                value="transporte_mineral"
                leftSection={<IconTruck style={iconStyle} />}
              >
                Transporte Mineral
              </Tabs.Tab>
            </Tabs.List>

            <TextInput
              label={
                esModoTransporte ? "Buscar Transportista" : "Buscar Proveedor"
              }
              placeholder={
                esModoTransporte
                  ? "Buscar por razon social o RUC..."
                  : "Buscar por razon social, RUC o DNI..."
              }
              leftSection={<IconSearch size={16} className="text-zinc-400" />}
              radius="lg"
              size="sm"
              value={busqueda}
              onChange={(e) => setBusqueda(e.currentTarget.value)}
              className="flex-1 min-w-50"
              classNames={{
                label: "text-zinc-400 mb-1 font-medium",
                input:
                  "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white placeholder:text-zinc-500 transition-all h-[38px]",
              }}
            />
          </div>

          <div className="flex gap-2 items-center shrink-0 mb-px">
            <BotonRecargar
              onReload={handleRecargarActivo}
              loading={loadingActivo}
            />
            {!esModoTransporte && (
              <Tooltip
                label="Ver historial de cambios"
                position="bottom"
                withArrow
              >
                <ActionIcon
                  variant="default"
                  color="zinc.4"
                  radius="lg"
                  size={36}
                  onClick={() => setOpenCambios(true)}
                  className="border border-zinc-700/50"
                  aria-label="Ver historial de cambios"
                >
                  <IconEye size={18} stroke={1.5} />
                </ActionIcon>
              </Tooltip>
            )}
            <Button
              leftSection={<IconPlus size={18} />}
              radius="lg"
              size="sm"
              onClick={handleOpenNuevo}
              className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-900/20 shrink-0 h-9.5 px-8"
            >
              {labelNuevo}
            </Button>
          </div>
        </div>

        <Tabs.Panel value="logistica">
          <Proveedor
            proveedores={proveedores}
            loading={loading}
            modoCarbon={false}
            onOpenCuentas={(p) => setSelectedProveedor(p)}
            onOpenPersonal={(p) => setProveedorPersonal(p)}
            onEditar={(p) => setProveedorEnEdicion(p)}
            onEliminar={(p) => {
              void eliminarProveedor(p.id_proveedor);
            }}
            eliminandoId={eliminandoId}
          />
        </Tabs.Panel>

        <Tabs.Panel value="carbon">
          <Proveedor
            proveedores={proveedores}
            loading={loading}
            modoCarbon={true}
            onOpenCuentas={(p) => setSelectedProveedor(p)}
            onOpenPersonal={(p) => setProveedorPersonal(p)}
            onOpenTiposCarbon={(p) => setProveedorTiposCarbon(p)}
            onOpenLugaresExtraccion={(p) => setProveedorLugares(p)}
            onOpenAlmacenesCarbon={(p) => setProveedorAlmacenes(p)}
            onOpenAnticipos={(p) => setProveedorAnticipos(p)}
            onOpenContrato={(p) => setProveedorContrato(p)}
            onEditar={(p) => setProveedorEnEdicion(p)}
            onEliminar={(p) => {
              void eliminarProveedor(p.id_proveedor);
            }}
            eliminandoId={eliminandoId}
          />
        </Tabs.Panel>

        <Tabs.Panel value="transporte_carbon">
          <TransporteCarbon
            transportistas={transportistasCarbonFiltrados}
            loading={loadingTransCarbon}
            onOpenCuentas={(t) => setTransCarbonCuentas(t)}
            onEditar={(t) => setTransCarbonEnEdicion(t)}
            onEliminar={eliminarTransCarbon}
            eliminandoId={eliminandoTransCarbonId}
          />
        </Tabs.Panel>

        <Tabs.Panel value="transporte_mineral">
          <TransporteMineral
            transportistas={transportistasMineralFiltrados}
            loading={loadingTransMineral}
            onEditar={(t) => setTransMineralEnEdicion(t)}
            onEliminar={eliminarTransMineral}
            eliminandoId={eliminandoTransMineralId}
          />
        </Tabs.Panel>
      </Tabs>

      {/* Modal: Registro de Proveedor */}
      <ModalEstandar
        opened={openRegistro}
        close={() => setOpenRegistro(false)}
        title={modoCarbon ? "Nuevo Proveedor de Carbon" : "Nuevo Proveedor"}
        size="lg"
        validateClose
      >
        {modoCarbon ? (
          <RegistroProveedorCarbon
            onCancel={() => setOpenRegistro(false)}
            onSuccess={(p) => {
              insertProveedor(p);
              setOpenRegistro(false);
            }}
          />
        ) : (
          <RegistroProveedor
            onCancel={() => setOpenRegistro(false)}
            onSuccess={(p) => {
              insertProveedor(p);
              setOpenRegistro(false);
            }}
          />
        )}
      </ModalEstandar>

      {/* Modal: Edición de Proveedor */}
      <ModalEstandar
        opened={!!proveedorEnEdicion}
        validateClose
        close={() => setProveedorEnEdicion(null)}
        title={
          proveedorEnEdicion
            ? `Editar: ${proveedorEnEdicion.razon_social}`
            : "Editar Proveedor"
        }
        size="lg"
      >
        {proveedorEnEdicion && (
          <EdicionProveedor
            proveedor={proveedorEnEdicion}
            modoCarbon={modoCarbon}
            onCancel={() => setProveedorEnEdicion(null)}
            onSuccess={(p) => {
              replaceProveedor(p);
              setProveedorEnEdicion(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Modal: Historial de Cambios */}
      <ModalEstandar
        opened={openCambios}
        close={() => setOpenCambios(false)}
        title="Historial de Cambios de Proveedores"
        size="min(1250px, 95vw)"
      >
        {cambiosGlobal.length === 0 ? (
          <Stack align="center" gap="md" py={60}>
            <IconEye size={40} stroke={1.5} className="text-zinc-700" />
            <Text
              size="sm"
              fw={700}
              className="text-zinc-400 uppercase tracking-widest"
            >
              Sin cambios registrados
            </Text>
            <Text size="xs" c="dimmed">
              Aún no se han registrado modificaciones en los proveedores.
            </Text>
          </Stack>
        ) : (
          <div className="mt-2">
            <DataTableEstandar
              idAccessor="id"
              columns={cambiosColumns}
              records={cambiosGlobal}
              loading={false}
            />
          </div>
        )}
      </ModalEstandar>

      {/* Modal: Gestión de Cuentas Bancarias */}
      <ModalEstandar
        opened={!!selectedProveedor}
        close={() => setSelectedProveedor(null)}
        title={
          proveedorEnGestion
            ? `Cuentas Bancarias: ${proveedorEnGestion.razon_social}`
            : ""
        }
        size="xl"
      >
        {proveedorEnGestion && (
          <CuentasBancarias
            proveedor={proveedorEnGestion}
            onCuentaActualizada={handleCuentaActualizada}
            onCuentaAgregada={handleCuentaAgregada}
          />
        )}
      </ModalEstandar>

      {/* Modal: Personal Externo del proveedor (disponible en ambos modos) */}
      <ModalEstandar
        opened={!!proveedorPersonal}
        close={() => setProveedorPersonal(null)}
        title={
          proveedorPersonalEnGestion
            ? `Contactos de ${proveedorPersonalEnGestion.razon_social}`
            : ""
        }
        size="lg"
      >
        {proveedorPersonalEnGestion && (
          <PersonalExternoProveedor proveedor={proveedorPersonalEnGestion} />
        )}
      </ModalEstandar>

      {/* Modal: Tipos de carbon del proveedor (solo tab Carbon) */}
      <ModalEstandar
        opened={!!proveedorTiposCarbon}
        close={() => setProveedorTiposCarbon(null)}
        title="Tipos de carbon"
        size="md"
      >
        {proveedorTiposCarbonEnGestion && (
          <TiposCarbonProveedor
            proveedor={proveedorTiposCarbonEnGestion}
            key={proveedorTiposCarbonEnGestion.id_proveedor}
            onGuardados={(tipos) => {
              handleTiposCarbonGuardados(proveedorTiposCarbonEnGestion, tipos);
              setProveedorTiposCarbon(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Modal: Lugares de extraccion del proveedor (solo tab Carbon) */}
      <ModalEstandar
        opened={!!proveedorLugares}
        close={() => setProveedorLugares(null)}
        title="Lugares de extraccion"
        size="lg"
      >
        {proveedorLugaresEnGestion && (
          <LugaresExtraccionProveedor
            proveedor={proveedorLugaresEnGestion}
            key={proveedorLugaresEnGestion.id_proveedor}
            onGuardados={(lugares) => {
              handleLugaresGuardados(proveedorLugaresEnGestion, lugares);
              setProveedorLugares(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Modal: Almacenes de carbon del proveedor (solo tab Carbon) */}
      <ModalEstandar
        opened={!!proveedorAlmacenes}
        close={() => setProveedorAlmacenes(null)}
        title="Almacenes de Carbon"
        size="lg"
      >
        {proveedorAlmacenesEnGestion && (
          <AlmacenesCarbonProveedor
            proveedor={proveedorAlmacenesEnGestion}
            onAlmacenGuardado={(almacenes) => {
              handleAlmacenesGuardados(proveedorAlmacenesEnGestion, almacenes);
              // NO cerramos el modal: el componente refresca su lista
              // local tras cada accion y emite el array refrescado para
              // que el padre actualice su estado global. El usuario
              // cierra manualmente cuando termine.
            }}
          />
        )}
      </ModalEstandar>

      {/* Anticipos de carbon del proveedor (solo tab Carbon).
          El componente monta su propio `ModalEstandar` porque necesita
          inyectar los KPIs de resumen en el `rightSection` de la cabecera. */}
      {proveedorAnticiposEnGestion && (
        <AnticiposProveedor
          proveedor={proveedorAnticiposEnGestion}
          abierto={!!proveedorAnticipos}
          onClose={() => setProveedorAnticipos(null)}
          onChanged={(anticipos) => {
            handleAnticiposGuardados(proveedorAnticiposEnGestion, anticipos);
          }}
        />
      )}

      {/* Modal: Archivos del Contrato del proveedor (solo tab Carbon, read-only) */}
      <ModalEstandar
        opened={!!proveedorContrato}
        close={() => setProveedorContrato(null)}
        title={
          proveedorContratoEnGestion
            ? `Archivos del Contrato: ${proveedorContratoEnGestion.razon_social}`
            : "Archivos del Contrato"
        }
        size="md"
      >
        {proveedorContratoEnGestion && (
          <ContratoProveedor proveedor={proveedorContratoEnGestion} />
        )}
      </ModalEstandar>

      {/* Modales: Transporte Carbón */}
      <ModalEstandar
        opened={openRegistroTransCarbon}
        close={() => setOpenRegistroTransCarbon(false)}
        title="Nuevo Transportista de Carbón"
        size="md"
        validateClose
      >
        <FormTransporteCarbon
          onCancel={() => setOpenRegistroTransCarbon(false)}
          onSuccess={(nuevo) => {
            setTransportistasCarbon((prev) => [nuevo, ...prev]);
            setOpenRegistroTransCarbon(false);
          }}
        />
      </ModalEstandar>

      <ModalEstandar
        opened={transCarbonEnEdicion !== null}
        close={() => setTransCarbonEnEdicion(null)}
        title={
          transCarbonEnEdicion
            ? `Editar: ${transCarbonEnEdicion.razon_social}`
            : "Editar Transportista"
        }
        size="md"
        validateClose
      >
        {transCarbonEnEdicion && (
          <FormTransporteCarbon
            transportista={transCarbonEnEdicion}
            onCancel={() => setTransCarbonEnEdicion(null)}
            onSuccess={(actualizado) => {
              setTransportistasCarbon((prev) =>
                prev.map((t) =>
                  t.id_transportista === actualizado.id_transportista
                    ? actualizado
                    : t,
                ),
              );
              setTransCarbonEnEdicion(null);
            }}
          />
        )}
      </ModalEstandar>

      <ModalEstandar
        opened={transCarbonCuentas !== null}
        close={() => setTransCarbonCuentas(null)}
        title={
          transCarbonCuentas
            ? `Cuentas Bancarias: ${transCarbonCuentas.razon_social}`
            : "Cuentas Bancarias"
        }
        size="xl"
      >
        {transCarbonCuentas && (
          <CuentasTransportista
            transportista={transCarbonCuentas}
            onCountChange={(idTrans, count) => {
              setTransportistasCarbon((prev) =>
                prev.map((t) =>
                  t.id_transportista === idTrans
                    ? { ...t, cantidad_cuentas_bancarias: count }
                    : t,
                ),
              );
            }}
          />
        )}
      </ModalEstandar>

      {/* Modales: Transporte Mineral */}
      <ModalEstandar
        opened={openRegistroTransMineral}
        close={() => setOpenRegistroTransMineral(false)}
        title="Nuevo Transportista de Mineral"
        size="md"
        validateClose
      >
        <FormTransporteMineral
          onCancel={() => setOpenRegistroTransMineral(false)}
          onSuccess={(nuevo) => {
            setTransportistasMineral((prev) => [nuevo, ...prev]);
            setOpenRegistroTransMineral(false);
          }}
        />
      </ModalEstandar>

      <ModalEstandar
        opened={transMineralEnEdicion !== null}
        close={() => setTransMineralEnEdicion(null)}
        title={
          transMineralEnEdicion
            ? `Editar: ${transMineralEnEdicion.razon_social}`
            : "Editar Transportista de Mineral"
        }
        size="md"
        validateClose
      >
        {transMineralEnEdicion && (
          <FormTransporteMineral
            transportista={transMineralEnEdicion}
            onCancel={() => setTransMineralEnEdicion(null)}
            onSuccess={(actualizado) => {
              setTransportistasMineral((prev) =>
                prev.map((t) => (t.id === actualizado.id ? actualizado : t)),
              );
              setTransMineralEnEdicion(null);
            }}
          />
        )}
      </ModalEstandar>
    </div>
  );
};
