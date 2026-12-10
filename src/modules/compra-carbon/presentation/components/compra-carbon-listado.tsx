import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Modal,
  Stack,
  Text,
  Textarea,
  Tooltip,
} from "@mantine/core";
import {
  ArrowDownTrayIcon,
  BanknotesIcon,
  ClockIcon,
  DocumentArrowDownIcon,
  LockClosedIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import { DataTableEstandar } from "../../../../presentation/utils/datatable-estandar";
import type { DataTableColumn } from "mantine-datatable";
import { ModalEstandar } from "../../../../presentation/utils/modal-estandar";
import { CambiosLogHistorial } from "../../../../presentation/utils/cambios-log-historial";
import { AuxService } from "../../../../service/auxiliar.service";
import { CompraCarbonService } from "../../service/compra-carbon.service";
import { useNotify } from "../../../../hooks/useNotify";
import { usePrint } from "../../../../hooks/usePrint";
import { useAnularCompraCarbon } from "../../hooks/useAnularCompraCarbon";
import { useExportarLiquidacionMultiple } from "../../hooks/useExportarLiquidacionMultiple";
import { ModalRegistroCargas } from "../modal-registro-cargas";
import { ModalLiquidacionPagos } from "../modal-liquidacion-pagos";
import { CompraCarbonDetalle } from "./compra-carbon-detalle";
import { exportarLiquidacionExcel } from "../excel/exportar-liquidacion-excel";
import { exportarLiquidacionFleteExcel } from "../excel/exportar-liquidacion-flete-excel";
import { round2 } from "./input-classes";
import { formatNumber } from "../../../../shared/functions/formatNumber";
import { EstadoCompraCarbon } from "../../../../shared/enums/compra-carbon/estado-compra-carbon";
import type {
  CargaCompraCarbonItem,
  CompraCarbonDetalleResponse,
  CompraCarbonResumen,
} from "../../service/compra-carbon.responses";
import type { RES_Empresa } from "../../../../service/responses/empresa";
import type { ProveedorResponse } from "../../../../modules/proveedores/service/proveedores.responses";

interface Props {
  compras: CompraCarbonResumen[];
  busqueda: string;
  empresasById?: Record<number, RES_Empresa>;
  proveedoresById?: Record<number, ProveedorResponse>;
  onAprobada?: (cabecera: CompraCarbonResumen) => void;
  onAnulada?: (cabecera: CompraCarbonResumen) => void;
  /** Reimprime el PDF de la cotización preliminar. */
  onReimprimir?: (compra: CompraCarbonResumen) => void;
  /** Compra recién registrada a imprimir automáticamente al montarse. */
  autoPrint?: CompraCarbonResumen | null;
  /** Callback cuando el listado ya procesó el autoPrint. */
  onAutoPrintConsumido?: () => void;
  /**
   * Callback para abrir el modal de edición de cabecera. La pagina es
   * responsable de controlar la apertura del modal y de pasar la compra
   * correspondiente al RegistroCompraCarbon en modo edicion.
   */
  onEditarCabecera?: (compra: CompraCarbonResumen) => void;
  /**
   * Callback para abrir el modal de edición de una carga individual.
   */
  onEditarCarga?: (carga: CargaCompraCarbonItem) => void;
  /**
   * Detalle de la compra devuelto por la API tras editar una carga. Se
   * aplica al modal "Cargas Recibidas" para que muestre los cambios sin
   * recargar la pagina.
   */
  detalleActualizado?: CompraCarbonDetalleResponse | null;
  onRefresh?: () => void;
}

/**
 * El historial de cambios esta oculto por ahora (sobra por ahora). Para
 * volver a mostrar el boton, cambia este flag a true.
 */
const MOSTRAR_HISTORIAL_CAMBIOS = false;

/**
 * Neto a pagar de la compra, calculado con la misma cascada que usa la
 * liquidacion (comprobante):
 *
 *   subtotal de las cargas -> IGV -> total -> detraccion -> neto
 *
 * La detraccion se redondea a entero, que es como se retiene y como queda
 * guardado en el comprobante.
 *
 * `total_real_neto` (suma de los netos por carga) NO se usa porque cada
 * carga calcula su detraccion con 2 decimales: al sumar, el neto no coincide
 * con el del comprobante. Se muestra el del comprobante, que es el que se
 * paga.
 */

const calcularTotalReal = (compra: CompraCarbonResumen): number => {
  const subtotal = Number(compra.total_real_subtotal || 0);
  const pctIgv = Number(compra.porcentaje_igv || 0);

  const igv = pctIgv > 0 ? round2((subtotal * pctIgv) / 100) : 0;
  const total = round2(subtotal + igv);

  return round2(total);
};

/**
 * Los cinco estados de `EstadoCompraCarbon`.
 */
const estadoBadge = (
  estado: string | null,
): { color: string; label: string } => {
  const e = (estado ?? "").toString();
  switch (e) {
    case EstadoCompraCarbon.Preliminar:
      return { color: "gray", label: "Preliminar" };
    case EstadoCompraCarbon.EnLiquidacion:
      return { color: "blue", label: "En Liquidación" };
    case EstadoCompraCarbon.Cerrado:
      return { color: "orange", label: "Cerrado" };
    case EstadoCompraCarbon.Pagado:
      return { color: "emerald", label: "Pagado" };
    case EstadoCompraCarbon.Anulado:
      return { color: "red", label: "Anulado" };
    default:
      return { color: "gray", label: e || "—" };
  }
};

export const CompraCarbonListado = ({
  compras,
  busqueda,
  empresasById,
  proveedoresById,
  onAnulada,
  autoPrint,
  onAutoPrintConsumido,
  onEditarCabecera,
  onEditarCarga,
  detalleActualizado,
  onRefresh,
}: Props) => {
  const { notifyError, notifySuccess } = useNotify();
  const { print, prepare } = usePrint();
  const { anular, loading: loadingAnular } = useAnularCompraCarbon();

  // Modales de flujo
  const [modalCargas, setModalCargas] = useState<CompraCarbonResumen | null>(
    null,
  );
  const [modalLiquidacion, setModalLiquidacion] =
    useState<CompraCarbonResumen | null>(null);
  const [modalHistorial, setModalHistorial] = useState<{
    correlativo: string;
    log: unknown;
  } | null>(null);

  const [openAnularModal, setOpenAnularModal] = useState<{
    id: number;
    correlativo: string;
  } | null>(null);
  const [openCerrarModal, setOpenCerrarModal] = useState<{
    id: number;
    correlativo: string;
  } | null>(null);
  const [loadingCerrar, setLoadingCerrar] = useState(false);
  const [openEliminarModal, setOpenEliminarModal] = useState<{
    id: number;
    correlativo: string;
  } | null>(null);
  const [loadingEliminar, setLoadingEliminar] = useState(false);
  const [openEliminarCargaModal, setOpenEliminarCargaModal] =
    useState<CargaCompraCarbonItem | null>(null);
  const [loadingEliminarCarga, setLoadingEliminarCarga] = useState(false);
  /**
   * Compras desplegadas (filas abiertas). Se controla de forma explicita para
   * que solo haya una abierta a la vez y para poder autodesplegar la mas
   * reciente cuando llega una lista nueva.
   */
  const [desplegadas, setDesplegadas] = useState<number[]>([]);
  /**
   * Cache del detalle de cada compra desplegada. El listado no trae las
   * cargas: se piden al desplegar la fila.
   */
  const [detalles, setDetalles] = useState<
    Record<number, CompraCarbonDetalleResponse>
  >({});
  const [detalleCargando, setDetalleCargando] = useState<number | null>(null);
  const [motivoAnular, setMotivoAnular] = useState("");
  const [printingId, setPrintingId] = useState<number | null>(null);
  const [exportingId, setExportingId] = useState<number | null>(null);
  const [exportingFleteId, setExportingFleteId] = useState<number | null>(null);

  /**
   * Compras marcadas para la exportacion masiva de liquidaciones. La
   * seleccion vive en el listado porque la tabla pagina por su cuenta: las
   * marcas deben sobrevivir al cambio de pagina.
   */
  const [idsSeleccionados, setIdsSeleccionados] = useState<number[]>([]);
  const {
    exportar: exportarLiquidacionMultiple,
    exportando: exportandoLiquidacion,
  } = useExportarLiquidacionMultiple();

  /**
   * Las compras pueden cambiar (periodo, recarga, edicion): se descartan las
   * marcas que ya no existen en el listado.
   */
  useEffect(() => {
    setIdsSeleccionados((prev) => {
      const validas = prev.filter((id) =>
        compras.some((c) => c.id_compra_carbon === id),
      );
      return validas.length === prev.length ? prev : validas;
    });
  }, [compras]);

  const handleExportarLiquidacionMasiva = async () => {
    const seleccionadas = compras.filter((c) =>
      idsSeleccionados.includes(c.id_compra_carbon),
    );
    await exportarLiquidacionMultiple(seleccionadas);
    setIdsSeleccionados([]);
  };

  const handleExportarExcel = async (r: CompraCarbonResumen) => {
    try {
      setExportingId(r.id_compra_carbon);
      const res = await CompraCarbonService.getCompraConDetalles(
        r.id_compra_carbon,
      );
      if (res.data) {
        await exportarLiquidacionExcel(res.data);
      }
    } catch (err: unknown) {
      notifyError(err instanceof Error ? err.message : "Error al exportar");
    } finally {
      setExportingId(null);
    }
  };

  const handleExportarFleteExcel = async (r: CompraCarbonResumen) => {
    try {
      setExportingFleteId(r.id_compra_carbon);
      const res = await CompraCarbonService.getCompraConDetalles(
        r.id_compra_carbon,
      );
      if (res.data) {
        await exportarLiquidacionFleteExcel(res.data);
        notifySuccess("Liquidación de fletes exportada");
      }
    } catch (err: unknown) {
      notifyError(
        err instanceof Error
          ? err.message
          : "Error al exportar la liquidación de fletes",
      );
    } finally {
      setExportingFleteId(null);
    }
  };

  const handleCerrarCompra = async (id: number) => {
    try {
      setLoadingCerrar(true);
      const res = await CompraCarbonService.cerrarCompra(id);
      if (res.success) {
        notifySuccess("Orden de compra de carbón cerrada satisfactoriamente");
        setOpenCerrarModal(null);
        onRefresh?.();
      } else {
        notifyError(res.message || "Error al cerrar la compra");
      }
    } catch (err: unknown) {
      notifyError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setLoadingCerrar(false);
    }
  };

  const ordenadas = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    const base = !term
      ? compras
      : compras.filter(
          (c) =>
            c.correlativo.toLowerCase().includes(term) ||
            c.empresa.toLowerCase().includes(term) ||
            c.proveedor.toLowerCase().includes(term),
        );
    return base.slice().sort((a, b) => b.id_compra_carbon - a.id_compra_carbon);
  }, [compras, busqueda]);

  /**
   * Foco visual de la fila desplegada: la compra abierta se resalta y las
   * demas se atenuan, para que no se confundan los datos del detalle con
   * los de otra compra.
   */
  const idsDesplegados = useMemo(() => new Set(desplegadas), [desplegadas]);
  const rowClassName = (r: CompraCarbonResumen) => {
    // Sin ninguna compra desplegada no se atenua nada.
    if (idsDesplegados.size === 0) return undefined;
    return idsDesplegados.has(r.id_compra_carbon)
      ? "fila-enfocada"
      : "fila-atenuada";
  };

  // ── Seleccion para la exportacion masiva de liquidaciones ───────────
  const seleccionadas = useMemo(
    () => new Set(idsSeleccionados),
    [idsSeleccionados],
  );
  const todasSeleccionadas =
    ordenadas.length > 0 &&
    ordenadas.every((c) => seleccionadas.has(c.id_compra_carbon));
  const algunasSeleccionadas = seleccionadas.size > 0 && !todasSeleccionadas;

  /**
   * Columna de seleccion para la exportacion masiva. El boton de exportar
   * todas las compras marcadas va en el encabezado, junto al check de
   * "seleccionar todo".
   */
  const columnaSeleccion: DataTableColumn<CompraCarbonResumen> = {
    accessor: "seleccion",
    title: (
      <Group gap={8} justify="center" wrap="nowrap">
        <Checkbox
          size="xs"
          color="indigo"
          checked={todasSeleccionadas}
          indeterminate={algunasSeleccionadas}
          onChange={(e) =>
            setIdsSeleccionados(
              e.currentTarget.checked
                ? ordenadas.map((c) => c.id_compra_carbon)
                : [],
            )
          }
          aria-label="Seleccionar todas las compras"
        />
        <Tooltip
          label={
            idsSeleccionados.length > 0
              ? `Exportar la liquidacion de ${idsSeleccionados.length} compra(s) seleccionadas en un solo archivo`
              : "Seleccione las compras a exportar"
          }
          withArrow
          position="top"
        >
          <ActionIcon
            variant="light"
            color="teal"
            radius="xl"
            size="sm"
            onClick={() => void handleExportarLiquidacionMasiva()}
            loading={exportandoLiquidacion}
            disabled={idsSeleccionados.length === 0}
            aria-label="Exportar la liquidacion de las compras seleccionadas"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
          </ActionIcon>
        </Tooltip>
      </Group>
    ),
    width: 56,
    textAlign: "center",
    render: (r: CompraCarbonResumen) => (
      <Checkbox
        size="xs"
        color="indigo"
        checked={seleccionadas.has(r.id_compra_carbon)}
        onChange={(e) => {
          // La fila se despliega al hacer clic: marcar no debe desplegarla.
          e.stopPropagation();
          setIdsSeleccionados((prev) =>
            prev.includes(r.id_compra_carbon)
              ? prev.filter((id) => id !== r.id_compra_carbon)
              : [...prev, r.id_compra_carbon],
          );
        }}
        aria-label={`Seleccionar la compra ${r.correlativo}`}
      />
    ),
  };

  const handleAnular = async () => {
    if (!openAnularModal) return;
    const { id } = openAnularModal;
    const compra = compras.find((c) => c.id_compra_carbon === id);
    const result = await anular(id);
    if (!result || !compra) {
      setOpenAnularModal(null);
      return;
    }
    onAnulada?.({
      ...compra,
      estado: EstadoCompraCarbon.Anulado,
    });
    setOpenAnularModal(null);
  };

  /**
   * Descarga (y cachea) el detalle de una compra: cabecera + cargas.
   */
  const cargarDetalle = useCallback(
    async (idCompra: number) => {
      if (detalleCargando === idCompra) return;
      setDetalleCargando(idCompra);
      try {
        const resp = await CompraCarbonService.getCompraConDetalles(idCompra);
        if (!resp.success || !resp.data) {
          notifyError(resp.message || "No se pudo cargar el detalle");
          return;
        }
        setDetalles((prev) => ({ ...prev, [idCompra]: resp.data }));
      } catch (e) {
        console.error(e);
        notifyError("Error al cargar el detalle de la compra");
      } finally {
        setDetalleCargando((prev) => (prev === idCompra ? null : prev));
      }
    },
    [detalleCargando, notifyError],
  );

  /**
   * Cambia el juego de compras desplegadas y descarga el detalle de la que
   * acaba de abrirse.
   */
  const cambiarDespliegue = useCallback(
    async (ids: number[]) => {
      setDesplegadas(ids);
      const id = ids[0];
      if (!id) return;
      await cargarDetalle(id);
    },
    [cargarDetalle],
  );

  /**
   * Firma de la lista actual. Sirve para distinguir "llego una lista nueva"
   * de "la lista es la misma": asi el auto-despliegue de la compra mas
   * reciente solo se aplica cuando la lista cambia de verdad y el usuario
   * puede replegarla sin que se vuelva a abrir sola.
   */
  const firmaListaRef = useRef<string>("");

  /**
   * Por defecto se despliega la compra mas reciente.
   */
  useEffect(() => {
    if (compras.length === 0) return;

    const firma = compras.map((c) => c.id_compra_carbon).join(",");
    if (firma === firmaListaRef.current) return;
    firmaListaRef.current = firma;

    const id = compras.reduce(
      (max, c) => (c.id_compra_carbon > max ? c.id_compra_carbon : max),
      0,
    );
    if (!id) return;
    setDesplegadas([id]);
    void cargarDetalle(id);
  }, [compras, cargarDetalle]);

  // Auto-imprimir la compra recién registrada.
  useEffect(() => {
    if (!autoPrint) return;
    void handlePrint(autoPrint);
    onAutoPrintConsumido?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint]);

  // Refleja en la fila desplegada la carga recien editada: el detalle llega
  // desde la API (cabecera + cargas), asi que no hace falta recargar nada.
  useEffect(() => {
    if (!detalleActualizado) return;
    const idCompra = detalleActualizado.cabecera?.id_compra_carbon;
    if (!idCompra) return;
    setDetalles((prev) => ({ ...prev, [idCompra]: detalleActualizado }));
  }, [detalleActualizado]);

  const [empresasCache, setEmpresasCache] = useState<
    Record<number, RES_Empresa>
  >({});

  const handlePrint = async (compra: CompraCarbonResumen) => {
    let empresa =
      (empresasById && empresasById[compra.id_empresa]) ||
      empresasCache[compra.id_empresa];
    if (!empresa) {
      try {
        const empRes = await AuxService.get_empresas();
        if (empRes.success && empRes.data) {
          const map: Record<number, RES_Empresa> = {};
          for (const e of empRes.data) {
            map[e.id_empresa] = e;
          }
          setEmpresasCache((prev) => ({ ...prev, ...map }));
          empresa = map[compra.id_empresa];
        }
      } catch (err) {
        console.error(err);
      }
    }
    if (!empresa) {
      notifyError("No se encontró la empresa para generar el PDF");
      return;
    }
    setPrintingId(compra.id_compra_carbon);
    try {
      const target = `CompraCarbon_${compra.correlativo}_${Date.now()}`;
      prepare(target);
      const CompraCarbonPDFModule = await import("../compra-carbon-pdf");
      const CompraCarbonPDF = CompraCarbonPDFModule.CompraCarbonPDF;
      print(
        <CompraCarbonPDF
          compra={{ cabecera: compra }}
          empresa={empresa}
          proveedor={
            proveedoresById ? proveedoresById[compra.id_proveedor] : null
          }
          urlLogoEmpresa={empresa.url_logo ?? null}
        />,
        { documentTitle: `Compra de Carbon - ${compra.correlativo}`, target },
      );
    } catch (e) {
      console.error(e);
      notifyError("Error al generar el PDF");
    } finally {
      setPrintingId(null);
    }
  };

  const columns: DataTableColumn<CompraCarbonResumen>[] = [
    {
      accessor: "index",
      title: "#",
      width: 50,
      textAlign: "center",
    },
    // Seleccion para la exportacion masiva: va entre el numero de fila (#) y
    // el correlativo.
    columnaSeleccion,
    {
      accessor: "correlativo",
      title: "Correlativo",
      width: 100,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => (
        <Text fw={800} size="xs" c="indigo.3" className="font-mono">
          {r.correlativo}
        </Text>
      ),
    },
    // {
    //   accessor: "created_at",
    //   title: "Fecha",
    //   width: 150,
    //   textAlign: "center",
    //   render: (r: CompraCarbonResumen) => (
    //     <Text size="xs" c="zinc.3" className="font-mono">
    //       {formatDateTime(r.created_at)}
    //     </Text>
    //   ),
    // },
    {
      accessor: "empresa",
      title: "Empresa",
      width: 150,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => (
        <Text size="xs" fw={700} className="text-white">
          {r.empresa}
        </Text>
      ),
    },
    {
      accessor: "proveedor",
      title: "Proveedor",
      width: 150,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => {
        const doc =
          r.proveedor_tipo_entidad === "Natural" && r.proveedor_dni
            ? `DNI: ${r.proveedor_dni}`
            : r.proveedor_ruc
              ? `RUC: ${r.proveedor_ruc}`
              : "";
        return (
          <Stack gap={0}>
            <Text size="xs" fw={700} className="text-zinc-100 truncate">
              {r.proveedor}
            </Text>
            {doc && (
              <Text size="10px" c="gray.5" className="font-mono" fw={600}>
                {doc}
              </Text>
            )}
          </Stack>
        );
      },
    },
    // {
    //   accessor: "proveedor_contacto",
    //   title: "Contacto",
    //   width: 100,
    //   textAlign: "center",
    //   render: (r: CompraCarbonResumen) => {
    //     const prov = proveedoresById[r.id_proveedor];
    //     if (!prov) return null;
    //     return (
    //       <Stack gap={0}>
    //         {prov.telefono && (
    //           <Text size="10px" c="zinc.3" className="font-mono">
    //             {prov.telefono}
    //           </Text>
    //         )}
    //         {prov.correo && (
    //           <Text size="10px" c="dimmed" className="truncate">
    //             {prov.correo}
    //           </Text>
    //         )}
    //         {!prov.telefono && !prov.correo && (
    //           <Text size="xs" c="dimmed" fs="italic">
    //             —
    //           </Text>
    //         )}
    //       </Stack>
    //     );
    //   },
    // },
    {
      accessor: "tipo_carbon_prometido",
      title: "Tipo Carbón",
      width: 100,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => (
        <Stack gap={2} align="center">
          <Text size="xs" fw={700} className="text-zinc-200">
            {r.tipo_carbon_prometido || "—"}
          </Text>
          {r.tipo_carbon_prometido_codigo && (
            <Badge size="xs" color="cyan" variant="filled" radius="sm">
              {r.tipo_carbon_prometido_codigo}
            </Badge>
          )}
        </Stack>
      ),
    },

    // {
    //   accessor: "aplica_igv",
    //   title: "Aplica IGV",
    //   width: 100,
    //   textAlign: "center",
    //   render: (r: CompraCarbonResumen) =>
    //     r.aplica_igv ? (
    //       <Badge variant="light" color="indigo" radius="md" size="sm">
    //         Si · {formatNumber(Number(r.porcentaje_igv))}%
    //       </Badge>
    //     ) : (
    //       <Badge variant="light" color="pink" radius="md" size="sm">
    //         No
    //       </Badge>
    //     ),
    // },
    {
      accessor: "total_cotizado",
      title: "Cotizado",
      width: 120,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => (
        <Stack gap={2} align="center">
          <Text size="xs" c="lime" fw={800}>
            {formatNumber(r.toneladas_prometidas)} TN
          </Text>
          <Text size="xs" c="gray" className="font-mono" fw={800}>
            Total: S/. {formatNumber(r.total_cotizado)}
          </Text>
          {r.aplica_igv == 1 && (
            <Badge variant="light" color="indigo" radius="md" size="sm">
              Con IGV · {formatNumber(r.porcentaje_igv)}%
            </Badge>
          )}
        </Stack>
      ),
    },
    {
      accessor: "total_real_neto",
      title: "Avance",
      width: 120,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => (
        <Stack gap={2} align="center">
          <Text size="xs" c="teal" fw={800}>
            {formatNumber(Number(r.total_toneladas_reales), 2)} TN
          </Text>
          <Text size="xs" c="white" className="font-mono" fw={800}>
            Total: S/. {formatNumber(calcularTotalReal(r))}
          </Text>
          {(r.cantidad_cargas_con_flete ?? 0) > 0 && (
            <Text size="10px" c="blue.4" className="font-mono" fw={700}>
              Flete: S/. {formatNumber(r.total_real_flete_total)}
            </Text>
          )}
        </Stack>
      ),
    },
    {
      accessor: "cargas",
      title: "Cargas",
      width: 130,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => {
        const esAnulado = r.estado === EstadoCompraCarbon.Anulado;
        // const esPagado = r.estado === EstadoCompraCarbon.Pagado;
        const esCerrado = r.estado === EstadoCompraCarbon.Cerrado;

        const esPagado = r.estado === EstadoCompraCarbon.Pagado;

        const totalCargas = r.cantidad_cargas ?? 0;
        const puedeRegistrarCarga = !esAnulado && !esCerrado;
        const puedeCerrar =
          !esAnulado && esPagado && !esCerrado && totalCargas >= 1;
        return (
          <div className="flex items-center justify-center gap-2">
            <Badge variant="light" color="cyan" radius="md" size="md">
              {r.cantidad_cargas ?? 0}
            </Badge>
            {/* 1. Registrar Carga */}
            {puedeRegistrarCarga && (
              <Tooltip label="Registrar carga" withArrow position="top">
                <ActionIcon
                  variant="filled"
                  color="blue"
                  radius="xl"
                  size="md"
                  onClick={(e) => {
                    e.stopPropagation();
                    setModalCargas(r);
                  }}
                >
                  <PlusIcon className="w-4 h-4 text-white" />
                </ActionIcon>
              </Tooltip>
            )}
            {/* 3. Cerrar Compra (solo con >= 1 carga) */}
            {puedeCerrar && (
              <Tooltip
                label="Cerrar orden (no admitir más cargas)"
                withArrow
                position="top"
              >
                <ActionIcon
                  variant="light"
                  color="orange"
                  radius="xl"
                  size="md"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenCerrarModal({
                      id: r.id_compra_carbon,
                      correlativo: r.correlativo,
                    });
                  }}
                >
                  <LockClosedIcon className="w-4 h-4" />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    // {
    //   accessor: "registrado_por",
    //   title: "Registrado por",
    //   width: 160,
    //   render: (r: CompraCarbonResumen) => (
    //     <Stack gap={0}>
    //       <Text size="xs" className="text-zinc-200 truncate">
    //         {r.empleado_registro}
    //       </Text>
    //       <Text size="11px" c="gray.5" className="font-mono">
    //         {formatDateTime(r.created_at)}
    //       </Text>
    //     </Stack>
    //   ),
    // },
    {
      accessor: "estado",
      title: "Estado",
      width: 120,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => {
        const b = estadoBadge(r.estado);
        return (
          <Badge color={b.color} variant="light" size="sm" radius="sm">
            {b.label}
          </Badge>
        );
      },
    },
    {
      accessor: "acciones",
      title: "Acciones",
      width: 130,
      textAlign: "center",
      render: (r: CompraCarbonResumen) => {
        const esAnulado = r.estado === EstadoCompraCarbon.Anulado;
        const esPagado = r.estado === EstadoCompraCarbon.Pagado;
        const esCerrado = r.estado === EstadoCompraCarbon.Cerrado;
        const totalCargas = r.cantidad_cargas ?? 0;
        const puedeLiquidar = !esAnulado && totalCargas >= 1;
        // const puedeCerrar =
        //   !esAnulado && esPagado && !esCerrado && totalCargas >= 1;
        const puedeAnular =
          !esAnulado && !esPagado && !esCerrado && totalCargas === 0;
        // Editar la cabecera mientras NO este pagada / cerrada / anulada.
        // Mismo criterio que aplica el backend (ESTADOS_CABECERA_NO_EDITABLES).
        const puedeEditarCabecera = !esAnulado && !esPagado && !esCerrado;
        const isPrinting = printingId === r.id_compra_carbon;
        const tieneCambios =
          r.log_cambios &&
          (Array.isArray(r.log_cambios)
            ? r.log_cambios.length > 0
            : typeof r.log_cambios === "string" && r.log_cambios !== "[]");

        return (
          <Stack gap={6}>
            <Group justify="center">
              {/* 0. Editar cabecera (mientras no este pagada / cerrada / anulada) */}
              {puedeEditarCabecera && (
                <Tooltip
                  label="Editar orden de compra"
                  withArrow
                  position="top"
                >
                  <ActionIcon
                    variant="light"
                    color="yellow"
                    radius="xl"
                    size="md"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditarCabecera?.(r);
                    }}
                  >
                    <PencilSquareIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}
              {/* 2. Liquidación y Pagos */}
              {puedeLiquidar && (
                <Tooltip label="Liquidación y Pagos" withArrow position="top">
                  <ActionIcon
                    variant="filled"
                    color="teal"
                    radius="xl"
                    size="md"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalLiquidacion(r);
                    }}
                  >
                    <BanknotesIcon className="w-4 h-4 text-white" />
                  </ActionIcon>
                </Tooltip>
              )}

              {/* 4. PDF (Cotización preliminar) */}
              <Tooltip label="Ver documento (PDF)" withArrow position="top">
                <ActionIcon
                  variant="light"
                  color="red"
                  radius="xl"
                  size="md"
                  loading={isPrinting}
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrint(r);
                  }}
                >
                  <DocumentArrowDownIcon className="w-4 h-4" />
                </ActionIcon>
              </Tooltip>

              {/* 6. Anular */}
              {puedeAnular && (
                <Tooltip
                  label="Anular orden preliminar"
                  withArrow
                  position="top"
                >
                  <ActionIcon
                    variant="light"
                    color="red"
                    radius="xl"
                    size="md"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenAnularModal({
                        id: r.id_compra_carbon,
                        correlativo: r.correlativo,
                      });
                    }}
                  >
                    <XCircleIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}

              {/* 7. Eliminar compra (solo si no tiene cargas registradas) */}
              {totalCargas === 0 && (
                <Tooltip label="Eliminar compra" withArrow position="top">
                  <ActionIcon
                    variant="light"
                    color="red"
                    radius="xl"
                    size="md"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenEliminarModal({
                        id: r.id_compra_carbon,
                        correlativo: r.correlativo,
                      });
                    }}
                  >
                    <TrashIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}
              {/* 5. Historial de cambios (oculto por ahora: no se muestra el
                boton. Para volver a habilitarlo, cambia el flag a true). */}
              {MOSTRAR_HISTORIAL_CAMBIOS && tieneCambios && (
                <Tooltip label="Historial de cambios" withArrow position="top">
                  <ActionIcon
                    variant="light"
                    color="gray"
                    radius="xl"
                    size="md"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalHistorial({
                        correlativo: r.correlativo,
                        log: r.log_cambios,
                      });
                    }}
                  >
                    <ClockIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>

            <Group justify="center">
              {/* Exportar Liquidación (Excel)  arrow-turn-left-down*/}
              {totalCargas > 0 && (
                <Tooltip
                  label="Exportar Liquidación de Carbón"
                  withArrow
                  position="top"
                >
                  <ActionIcon
                    variant="light"
                    color="teal"
                    radius="xl"
                    size="md"
                    loading={exportingId === r.id_compra_carbon}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportarExcel(r);
                    }}
                  >
                    <ArrowDownTrayIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}

              {/* Exportar Liquidación de Fletes (solo si hay cargas con flete) */}
              {(r.cantidad_cargas_con_flete ?? 0) > 0 && (
                <Tooltip
                  label="Exportar Liquidación de Fletes"
                  withArrow
                  position="top"
                >
                  <ActionIcon
                    variant="light"
                    color="grape"
                    radius="xl"
                    size="md"
                    loading={exportingFleteId === r.id_compra_carbon}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportarFleteExcel(r);
                    }}
                  >
                    <ArrowDownTrayIcon className="w-4 h-4" />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
          </Stack>
        );
      },
    },
  ];

  if (ordenadas.length === 0) {
    return (
      <div className="border border-dashed border-zinc-800 rounded-xl px-4 py-10 text-center">
        <Text size="sm" c="dimmed" fs="italic">
          {busqueda
            ? "Sin resultados para la busqueda."
            : "Aun no hay compras de carbon registradas."}
        </Text>
      </div>
    );
  }

  return (
    <>
      <DataTableEstandar
        idAccessor="id_compra_carbon"
        columns={columns}
        records={ordenadas}
        loading={false}
        initialPageSize={15}
        rowClassName={rowClassName}
        // Las cargas se despliegan dentro de la fila, como en venta de carbon.
        rowExpansion={{
          trigger: "click",
          allowMultiple: false,
          expanded: {
            recordIds: desplegadas,
            onRecordIdsChange: (ids: unknown[]) =>
              void cambiarDespliegue(ids.map((id) => Number(id))),
          },
          expandable: () => true,
          content: ({ record }: { record: CompraCarbonResumen }) => (
            <div className="panel-despliegue">
              <CompraCarbonDetalle
                compra={record}
                detalle={detalles[record.id_compra_carbon] ?? null}
                loading={detalleCargando === record.id_compra_carbon}
                onEditarCarga={onEditarCarga}
                onEliminarCarga={(carga) => setOpenEliminarCargaModal(carga)}
              />
            </div>
          ),
        }}
      />

      {/* Modal Registrar Cargas */}
      {modalCargas && (
        <ModalEstandar
          opened
          close={() => setModalCargas(null)}
          title={`Registrar Carga — ${modalCargas.correlativo}`}
          size="75rem"
          rightSection={
            <Text size="xs" c="gray">
              Proveedor: {modalCargas.proveedor} · Estimado:{" "}
              {formatNumber(modalCargas.toneladas_prometidas, 2)} TN (
              {modalCargas.tipo_carbon_prometido})
            </Text>
          }
          validateClose
        >
          <ModalRegistroCargas
            compra={modalCargas}
            onCancel={() => setModalCargas(null)}
            onSuccess={() => {
              // Tras registrar las cargas, abrimos directo el modal de
              // liquidacion y pagos con la misma compra para que el usuario
              // pueda registrar comprobantes / pagos sin pasos intermedios.
              // Capturamos la referencia ANTES de cerrar el modal de cargas.
              const compraACerrar = modalCargas;
              setModalCargas(null);
              setModalLiquidacion(compraACerrar);
              // El detalle cacheado de esta compra quedo desactualizado (las
              // cargas son nuevas): se recarga para que la fila desplegada
              // muestre el estado real.
              void cargarDetalle(compraACerrar.id_compra_carbon);
              onRefresh?.();
            }}
          />
        </ModalEstandar>
      )}

      {/* Modal Liquidación y Pagos */}
      {modalLiquidacion && (
        <ModalLiquidacionPagos
          idCompraCarbon={modalLiquidacion.id_compra_carbon}
          onClose={() => setModalLiquidacion(null)}
          onRefresh={() => {
            onRefresh?.();
          }}
        />
      )}

      {/* Modal Historial de Cambios */}
      {modalHistorial && (
        <ModalEstandar
          opened
          close={() => setModalHistorial(null)}
          title={`Historial de Cambios — ${modalHistorial.correlativo}`}
          size="45rem"
        >
          <div className="p-2">
            <CambiosLogHistorial
              cambiosLog={modalHistorial.log}
              titulo="Modificaciones Realizadas"
            />
          </div>
        </ModalEstandar>
      )}

      {/* Modal de confirmacion de anulacion */}
      <Modal
        opened={openAnularModal !== null}
        onClose={() => setOpenAnularModal(null)}
        centered
        radius="xl"
        withCloseButton={false}
        size="md"
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        classNames={{
          content: "bg-zinc-950 border border-white/10 shadow-2xl shadow-black",
        }}
      >
        <Stack gap="md" align="center" className="p-6">
          <Badge color="red" variant="light" size="lg" radius="xl">
            <XCircleIcon className="w-5 h-5" />
          </Badge>
          <Text fw={800} size="lg" c="white" ta="center">
            Anular compra {openAnularModal?.correlativo}
          </Text>
          <Text size="sm" c="zinc.4" ta="center">
            Esta accion cambiara el estado a{" "}
            <Text component="span" fw={700} c="red.4">
              Anulado
            </Text>
            . No se podra revertir ni aprobar después.
          </Text>
          <div className="w-full">
            <Textarea
              label="Motivo (opcional)"
              placeholder="Describe brevemente por que se anula..."
              radius="xl"
              autosize
              minRows={2}
              maxRows={5}
              value={motivoAnular}
              onChange={(e) => setMotivoAnular(e.currentTarget.value)}
              classNames={{
                input:
                  "bg-zinc-900/50 border-zinc-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 text-white placeholder:text-zinc-500 transition-all",
                label: "text-zinc-300 mb-1 font-medium text-xs",
              }}
            />
          </div>
          <Group justify="center" gap="sm" mt="xs" w="100%">
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              onClick={() => setOpenAnularModal(null)}
              disabled={loadingAnular}
              fullWidth
            >
              Cancelar
            </Button>
            <Button
              variant="filled"
              color="red"
              radius="xl"
              loading={loadingAnular}
              onClick={handleAnular}
              fullWidth
              leftSection={<XCircleIcon className="w-4 h-4" />}
            >
              Si, anular
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Modal de confirmacion de cierre de compra */}
      <Modal
        opened={openCerrarModal !== null}
        onClose={() => !loadingCerrar && setOpenCerrarModal(null)}
        centered
        radius="xl"
        withCloseButton={false}
        size="md"
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        classNames={{
          content: "bg-zinc-950 border border-white/10 shadow-2xl shadow-black",
        }}
      >
        <Stack gap="md" align="center" className="p-6">
          <Badge color="orange" variant="light" size="lg" radius="xl">
            <LockClosedIcon className="w-5 h-5" />
          </Badge>
          <Text fw={800} size="lg" c="white" ta="center">
            Cerrar orden {openCerrarModal?.correlativo}
          </Text>
          <Text size="sm" c="zinc.4" ta="center">
            Al cerrar esta orden de compra se establecerá el estado a{" "}
            <Text component="span" fw={700} c="orange.4">
              Cerrado
            </Text>{" "}
            y se registrará la fecha y usuario de cierre.
            <br />
            <br />
            <Text component="span" fw={600} c="white">
              Ya no se permitirá registrar nuevas cargas de carbón a esta orden.
            </Text>{" "}
          </Text>
          <Group justify="center" gap="sm" mt="xs" w="100%">
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              onClick={() => setOpenCerrarModal(null)}
              disabled={loadingCerrar}
              fullWidth
            >
              Cancelar
            </Button>
            <Button
              variant="filled"
              color="orange"
              radius="xl"
              loading={loadingCerrar}
              onClick={() => {
                if (openCerrarModal) {
                  handleCerrarCompra(openCerrarModal.id);
                }
              }}
              fullWidth
              leftSection={<LockClosedIcon className="w-4 h-4" />}
            >
              Sí, cerrar orden
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Modal de confirmacion de eliminacion de compra */}
      <Modal
        opened={openEliminarModal !== null}
        onClose={() => !loadingEliminar && setOpenEliminarModal(null)}
        centered
        radius="xl"
        withCloseButton={false}
        size="md"
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        classNames={{
          content: "bg-zinc-950 border border-white/10 shadow-2xl shadow-black",
        }}
      >
        <Stack gap="md" align="center" className="p-6">
          <Badge color="red" variant="light" size="lg" radius="xl">
            <TrashIcon className="w-5 h-5" />
          </Badge>
          <Text fw={800} size="lg" c="white" ta="center">
            Eliminar compra {openEliminarModal?.correlativo}
          </Text>
          <Text size="sm" c="zinc.4" ta="center">
            Esta acción eliminará permanentemente la orden de compra{" "}
            <Text component="span" fw={700} c="red.4">
              {openEliminarModal?.correlativo}
            </Text>
            . No se puede deshacer.
          </Text>
          <Group justify="center" gap="sm" mt="xs" w="100%">
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              onClick={() => setOpenEliminarModal(null)}
              disabled={loadingEliminar}
              fullWidth
            >
              Cancelar
            </Button>
            <Button
              variant="filled"
              color="red"
              radius="xl"
              loading={loadingEliminar}
              onClick={async () => {
                if (!openEliminarModal) return;
                setLoadingEliminar(true);
                try {
                  const res = await CompraCarbonService.eliminarCompra(
                    openEliminarModal.id,
                  );
                  if (res.success) {
                    notifySuccess(res.message || "Compra eliminada");
                    setOpenEliminarModal(null);
                    onRefresh?.();
                  } else {
                    notifyError(res.message || "No se pudo eliminar la compra");
                  }
                } catch (err: unknown) {
                  notifyError(
                    err instanceof Error
                      ? err.message
                      : "Error al eliminar la compra",
                  );
                } finally {
                  setLoadingEliminar(false);
                }
              }}
              fullWidth
              leftSection={<TrashIcon className="w-4 h-4" />}
            >
              Sí, eliminar compra
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Modal de confirmacion de eliminacion de carga */}
      <Modal
        opened={openEliminarCargaModal !== null}
        onClose={() => !loadingEliminarCarga && setOpenEliminarCargaModal(null)}
        centered
        radius="xl"
        withCloseButton={false}
        size="md"
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
        classNames={{
          content: "bg-zinc-950 border border-white/10 shadow-2xl shadow-black",
        }}
      >
        <Stack gap="md" align="center" className="p-6">
          <Badge color="red" variant="light" size="lg" radius="xl">
            <TrashIcon className="w-5 h-5" />
          </Badge>
          <Text fw={800} size="lg" c="white" ta="center">
            Eliminar carga ({openEliminarCargaModal?.placa || "Sin placa"})
          </Text>
          <Text size="sm" c="zinc.4" ta="center">
            Se eliminará esta carga de{" "}
            <Text component="span" fw={700} c="white">
              {formatNumber(Number(openEliminarCargaModal?.cantidad || 0), 2)}{" "}
              TN
            </Text>
            , su registro en el kardex de carbón y se descontará del stock
            actual.
          </Text>
          <Group justify="center" gap="sm" mt="xs" w="100%">
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              onClick={() => setOpenEliminarCargaModal(null)}
              disabled={loadingEliminarCarga}
              fullWidth
            >
              Cancelar
            </Button>
            <Button
              variant="filled"
              color="red"
              radius="xl"
              loading={loadingEliminarCarga}
              onClick={async () => {
                if (!openEliminarCargaModal) return;
                setLoadingEliminarCarga(true);
                try {
                  const res = await CompraCarbonService.eliminarCarga(
                    openEliminarCargaModal.id_compra_carbon,
                    openEliminarCargaModal.id_carga_compra_carbon,
                  );
                  if (res.success && res.data) {
                    notifySuccess(res.message || "Carga eliminada");
                    setDetalles((prev) => ({
                      ...prev,
                      [openEliminarCargaModal.id_compra_carbon]: res.data!,
                    }));
                    setOpenEliminarCargaModal(null);
                    onRefresh?.();
                  } else {
                    notifyError(res.message || "No se pudo eliminar la carga");
                  }
                } catch (err: unknown) {
                  notifyError(
                    err instanceof Error
                      ? err.message
                      : "Error al eliminar la carga",
                  );
                } finally {
                  setLoadingEliminarCarga(false);
                }
              }}
              fullWidth
              leftSection={<TrashIcon className="w-4 h-4" />}
            >
              Sí, eliminar carga
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
};
