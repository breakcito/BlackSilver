import { useCallback, useState } from "react";
import { Badge, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { ArrowPathIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useTitlePage } from "../../../hooks/useTitlePage";
import { useNotify } from "../../../hooks/useNotify";
import { useVentaCarbon } from "../hooks/useVentaCarbon";
import { useRegistroVentasExcel } from "../hooks/useRegistroVentasExcel";
import { ModalEstandar } from "../../../presentation/utils/modal-estandar";
import { VentaCarbonFilter } from "./components/venta-carbon-filter";
import { VentaCarbonListado } from "./components/venta-carbon-listado";
import { EmptyStateVentaCarbon } from "./components/empty-state-venta-carbon";
import { RegistroVentaCarbon } from "./forms/registro-venta-carbon";
import { ModalDespacharCargas } from "./forms/modal-despachar-cargas";
import { ModalConfirmarLlegada } from "./forms/modal-confirmar-llegada";
import { ModalLiquidacion } from "./forms/modal-liquidacion";
import { ModalComprobante } from "./forms/modal-comprobante";
import { ModalPago } from "./forms/modal-pago";
import { ModalEditarVenta } from "./forms/modal-editar-venta";
import { ModalEditarCargaVenta } from "./forms/modal-editar-carga-venta";
import { ModalEditarComprobanteVenta } from "./forms/modal-editar-comprobante-venta";
import { ModalEditarPagoVenta } from "./forms/modal-editar-pago-venta";
import { VentaCarbonService } from "../service/venta-carbon.service";
import type {
  CargaVentaCarbonItem,
  ComprobanteVentaCarbonItem,
  LiquidacionVentaCarbonItem,
  PagoVentaCarbonItem,
  VentaCarbonResumen,
} from "../service/venta-carbon.responses";

export const VentaCarbonPage = () => {
  useTitlePage("Venta de Carbon");
  const { notifyError, notifySuccess } = useNotify();

  const {
    ventas,
    loading,
    busqueda,
    setBusqueda,
    mes,
    anio,
    cambiarPeriodo,
    recargar,
    insertVenta,
    updateVentaLocal,
    detalleCargando,
    desplegadas,
    setDesplegadas,
    cambiarDespliegue,
    refrescarDetalle,
  } = useVentaCarbon();

  /** Exportacion del "Registro de Ventas" del anio seleccionado. */
  const {
    exportar: exportarRegistroVentas,
    exportando: exportandoRegistroVentas,
  } = useRegistroVentasExcel();

  const [openRegistro, setOpenRegistro] = useState(false);
  const [ventaDespachar, setVentaDespachar] =
    useState<VentaCarbonResumen | null>(null);
  const [llegada, setLlegada] = useState<{
    venta: VentaCarbonResumen;
    carga: CargaVentaCarbonItem;
  } | null>(null);

  /** Liquidacion a registrar (`null`) o a editar. */
  const [liquidacion, setLiquidacion] = useState<{
    venta: VentaCarbonResumen;
    liquidacion: LiquidacionVentaCarbonItem | null;
    tipoInicial: number | null;
    cargasIniciales: number[];
  } | null>(null);

  /** Comprobante a registrar sobre una liquidacion confirmada. */
  const [comprobante, setComprobante] = useState<{
    venta: VentaCarbonResumen;
    liquidacion: LiquidacionVentaCarbonItem;
  } | null>(null);

  /** Pago a registrar sobre el comprobante de una liquidacion. */
  const [pago, setPago] = useState<{
    venta: VentaCarbonResumen;
    comprobante: ComprobanteVentaCarbonItem;
  } | null>(null);

  // Estados de edición y eliminación
  const [ventaAEditar, setVentaAEditar] = useState<VentaCarbonResumen | null>(
    null,
  );
  const [cargaAEditar, setCargaAEditar] = useState<{
    venta: VentaCarbonResumen;
    carga: CargaVentaCarbonItem;
  } | null>(null);
  const [comprobanteAEditar, setComprobanteAEditar] = useState<{
    venta: VentaCarbonResumen;
    comprobante: ComprobanteVentaCarbonItem;
  } | null>(null);
  const [pagoAEditar, setPagoAEditar] = useState<{
    venta: VentaCarbonResumen;
    comprobante: ComprobanteVentaCarbonItem;
    pago: PagoVentaCarbonItem;
  } | null>(null);
  const [itemAEliminar, setItemAEliminar] = useState<{
    titulo: string;
    descripcion: string;
    ejecutar: () => Promise<void>;
  } | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const mostrarEmpty = !loading && ventas.length === 0 && !busqueda;

  /**
   * Busca una venta en el listado. El arbol (cargas, liquidaciones,
   * comprobantes y pagos) ya viene en el listado: no hace falta pedirla.
   */
  const ventaConDetalle = useCallback(
    (idVentaCarbon: number): VentaCarbonResumen | null =>
      ventas.find((v) => v.id_venta_carbon === idVentaCarbon) ?? null,
    [ventas],
  );

  const abrirDespacho = useCallback(
    (idVentaCarbon: number) => {
      const venta = ventaConDetalle(idVentaCarbon);
      if (venta) setVentaDespachar(venta);
    },
    [ventaConDetalle],
  );

  const abrirLiquidacion = useCallback(
    (idVentaCarbon: number) => {
      const venta = ventaConDetalle(idVentaCarbon);
      if (venta) {
        setLiquidacion({
          venta,
          liquidacion: null,
          tipoInicial: null,
          cargasIniciales: [],
        });
      }
    },
    [ventaConDetalle],
  );

  /**
   * Abre la liquidacion de un grupo de cargas del mismo tipo: todas las
   * cargas del grupo quedan preseleccionadas y el usuario puede excluir
   * alguna en el modal.
   */
  const abrirLiquidacionGrupo = useCallback(
    (
      idVentaCarbon: number,
      idTipoCarbon: number,
      idsCargas: number[],
    ) => {
      const venta = ventaConDetalle(idVentaCarbon);
      if (venta) {
        setLiquidacion({
          venta,
          liquidacion: null,
          tipoInicial: idTipoCarbon,
          cargasIniciales: idsCargas,
        });
      }
    },
    [ventaConDetalle],
  );

  /** Confirma la liquidacion: habilita el registro de su comprobante. */
  const handleConfirmarLiquidacion = useCallback(
    async (venta: VentaCarbonResumen, liq: LiquidacionVentaCarbonItem) => {
      try {
        const res = await VentaCarbonService.confirmarLiquidacion(
          venta.id_venta_carbon,
          liq.id_liquidacion_venta_carbon,
        );
        if (res.success) {
          notifySuccess("Liquidacion confirmada correctamente");
          await refrescarDetalle(venta.id_venta_carbon);
        } else {
          notifyError(res.message || "No se pudo confirmar la liquidacion");
        }
      } catch (err) {
        notifyError(
          err instanceof Error
            ? err.message
            : "Error al confirmar la liquidacion",
        );
      }
    },
    [notifyError, notifySuccess, refrescarDetalle],
  );

  /**
   * Tras una operacion se recarga SOLO el detalle de la venta afectada:
   * la lista completa no se vuelve a consultar.
   */
  const refrescar = useCallback(
    async (idVentaCarbon: number) => {
      await refrescarDetalle(idVentaCarbon);
    },
    [refrescarDetalle],
  );

  return (
    <div className="space-y-6 animate-fade-in p-1">
      <VentaCarbonFilter
        busqueda={busqueda}
        setBusqueda={setBusqueda}
        openCreate={() => setOpenRegistro(true)}
        mes={mes}
        anio={anio}
        cambiarPeriodo={cambiarPeriodo}
        recargar={recargar}
        loading={loading}
        onExportarRegistroVentas={() => void exportarRegistroVentas(anio, mes)}
        exportandoRegistroVentas={exportandoRegistroVentas}
      />

      {loading && ventas.length === 0 ? (
        <Stack align="center" gap="md" py={100}>
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
            <ArrowPathIcon className="w-6 h-6 text-indigo-400 absolute inset-0 m-auto animate-pulse" />
          </div>
          <Text
            size="xs"
            fw={900}
            className="uppercase tracking-[0.3em] text-zinc-500"
          >
            Consultando Ventas de Carbon...
          </Text>
        </Stack>
      ) : mostrarEmpty ? (
        <EmptyStateVentaCarbon busqueda={busqueda} />
      ) : (
        <VentaCarbonListado
          ventas={ventas}
          loading={loading}
          desplegadas={desplegadas}
          detalleCargando={detalleCargando}
          onExpandedChange={(ids) => void cambiarDespliegue(ids)}
          onConfirmarLlegada={(venta, carga) => setLlegada({ venta, carga })}
          onDespacharCargas={(venta) =>
            void abrirDespacho(venta.id_venta_carbon)
          }
          onLiquidar={(venta) => void abrirLiquidacion(venta.id_venta_carbon)}
          onLiquidarGrupo={(venta, idTipoCarbon, idsCargas) =>
            void abrirLiquidacionGrupo(
              venta.id_venta_carbon,
              idTipoCarbon,
              idsCargas,
            )
          }
          onEditarLiquidacion={(venta, liq) =>
            setLiquidacion({
              venta,
              liquidacion: liq,
              tipoInicial: null,
              cargasIniciales: [],
            })
          }
          onConfirmarLiquidacion={handleConfirmarLiquidacion}
          onRegistrarComprobante={(venta, liq) =>
            setComprobante({ venta, liquidacion: liq })
          }
          onRegistrarPago={(venta, _liq, cmp) =>
            setPago({ venta, comprobante: cmp })
          }
          onEditarVenta={(venta) => setVentaAEditar(venta)}
          onEliminarVenta={(venta) =>
            setItemAEliminar({
              titulo: `Eliminar venta ${venta.correlativo}`,
              descripcion:
                "Esta acción eliminará permanentemente la venta de carbón. No se puede deshacer.",
              ejecutar: async () => {
                const res = await VentaCarbonService.eliminarVenta(
                  venta.id_venta_carbon,
                );
                if (res.success) {
                  notifySuccess(res.message || "Venta eliminada");
                  await recargar();
                } else {
                  notifyError(res.message || "No se pudo eliminar la venta");
                }
              },
            })
          }
          onEditarCarga={(venta, carga) => setCargaAEditar({ venta, carga })}
          onEliminarCarga={(venta, carga) =>
            setItemAEliminar({
              titulo: `Eliminar carga (${carga.blending_correlativo || "Sin blending"})`,
              descripcion:
                "Se eliminará la carga, su movimiento en el kardex de carbón y se devolverá el stock al blending correspondiente.",
              ejecutar: async () => {
                const res = await VentaCarbonService.eliminarCarga(
                  venta.id_venta_carbon,
                  carga.id_carga_venta_carbon,
                );
                if (res.success && res.data) {
                  notifySuccess(res.message || "Carga eliminada");
                  updateVentaLocal(res.data);
                } else {
                  notifyError(res.message || "No se pudo eliminar la carga");
                }
              },
            })
          }
          onEliminarLiquidacion={(venta, liq) =>
            setItemAEliminar({
              titulo: `Eliminar liquidación (${liq.tipo_carbon || "Carbón"})`,
              descripcion:
                "Las cargas de esta liquidación volverán a estado Llegada Confirmada y quedarán disponibles para liquidar nuevamente.",
              ejecutar: async () => {
                const res = await VentaCarbonService.eliminarLiquidacion(
                  venta.id_venta_carbon,
                  liq.id_liquidacion_venta_carbon,
                );
                if (res.success && res.data) {
                  notifySuccess(res.message || "Liquidación eliminada");
                  updateVentaLocal(res.data);
                } else {
                  notifyError(
                    res.message || "No se pudo eliminar la liquidación",
                  );
                }
              },
            })
          }
          onEditarComprobante={(venta, cmp) =>
            setComprobanteAEditar({ venta, comprobante: cmp })
          }
          onEliminarComprobante={(venta, cmp) =>
            setItemAEliminar({
              titulo: `Eliminar comprobante ${cmp.codigo_comprobante}`,
              descripcion:
                "Se eliminará el comprobante y se restituirán al saldo los anticipos del cliente aplicados.",
              ejecutar: async () => {
                const res = await VentaCarbonService.eliminarComprobante(
                  venta.id_venta_carbon,
                  cmp.id_comprobante_venta_carbon,
                );
                if (res.success && res.data) {
                  notifySuccess(res.message || "Comprobante eliminado");
                  updateVentaLocal(res.data);
                } else {
                  notifyError(
                    res.message || "No se pudo eliminar el comprobante",
                  );
                }
              },
            })
          }
          onEditarPago={(venta, cmp, p) =>
            setPagoAEditar({ venta, comprobante: cmp, pago: p })
          }
          onEliminarPago={(venta, cmp, p) =>
            setItemAEliminar({
              titulo: `Eliminar pago de S/ ${p.monto_pagado}`,
              descripcion:
                "Se eliminará el pago y se recalcularán los avances y el estado del comprobante y sus cargas.",
              ejecutar: async () => {
                const res = await VentaCarbonService.eliminarPago(
                  venta.id_venta_carbon,
                  cmp.id_comprobante_venta_carbon,
                  p.id_pago_venta_carbon,
                );
                if (res.success && res.data) {
                  notifySuccess(res.message || "Pago eliminado");
                  updateVentaLocal(res.data);
                } else {
                  notifyError(res.message || "No se pudo eliminar el pago");
                }
              },
            })
          }
        />
      )}

      {/* Registro de venta */}
      <ModalEstandar
        opened={openRegistro}
        close={() => setOpenRegistro(false)}
        validateClose
        title="Nueva Venta de Carbon"
        size="62rem"
      >
        <RegistroVentaCarbon
          onCancel={() => setOpenRegistro(false)}
          onCreated={(nuevaVenta) => {
            insertVenta(nuevaVenta);
            setDesplegadas([nuevaVenta.id_venta_carbon]);
            setOpenRegistro(false);
          }}
        />
      </ModalEstandar>

      {/* Despachar cargas adicionales */}
      <ModalEstandar
        opened={Boolean(ventaDespachar)}
        close={() => setVentaDespachar(null)}
        validateClose
        title={
          ventaDespachar
            ? `Despachar cargas · ${ventaDespachar.correlativo}`
            : "Despachar cargas"
        }
        size="62rem"
      >
        {ventaDespachar && (
          <ModalDespacharCargas
            venta={ventaDespachar}
            onClose={() => setVentaDespachar(null)}
            onDispatched={(venta) => {
              // El modal devuelve la venta ya actualizada: no hace falta
              // volver a consultar ni la lista ni el detalle.
              updateVentaLocal(venta);
              setVentaDespachar(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Confirmar llegada */}
      <ModalEstandar
        opened={Boolean(llegada)}
        close={() => setLlegada(null)}
        validateClose
        title={
          llegada
            ? `Confirmar llegada · ${llegada.venta.correlativo}`
            : "Confirmar llegada"
        }
        rightSection={
          <Badge variant="light" color="yellow" radius="xl" size="sm">
            En camino
          </Badge>
        }
        size="65rem"
      >
        {llegada && (
          <ModalConfirmarLlegada
            venta={llegada.venta}
            carga={llegada.carga}
            onClose={() => setLlegada(null)}
            onConfirmed={(venta) => {
              // El modal devuelve la venta ya actualizada: no hace falta
              // volver a consultar ni la lista ni el detalle.
              updateVentaLocal(venta);
              setLlegada(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Liquidacion */}
      <ModalEstandar
        opened={Boolean(liquidacion)}
        close={() => setLiquidacion(null)}
        validateClose
        title={
          liquidacion?.liquidacion
            ? `Editar liquidacion · ${liquidacion.venta.correlativo}`
            : liquidacion
              ? `Nueva liquidacion · ${liquidacion.venta.correlativo}`
              : "Liquidacion"
        }
        size="62rem"
      >
        {liquidacion && (
          <ModalLiquidacion
            venta={liquidacion.venta}
            liquidacion={liquidacion.liquidacion}
            tipoInicial={liquidacion.tipoInicial}
            cargasIniciales={liquidacion.cargasIniciales}
            onClose={() => setLiquidacion(null)}
            onSaved={() => {
              const id = liquidacion.venta.id_venta_carbon;
              setLiquidacion(null);
              void refrescar(id);
            }}
          />
        )}
      </ModalEstandar>

      {/* Comprobante */}
      <ModalEstandar
        opened={Boolean(comprobante)}
        close={() => setComprobante(null)}
        validateClose
        title={
          comprobante
            ? `Registrar comprobante · ${comprobante.venta.correlativo}`
            : "Comprobante"
        }
        size="48rem"
      >
        {comprobante && (
          <ModalComprobante
            venta={comprobante.venta}
            liquidacion={comprobante.liquidacion}
            onClose={() => setComprobante(null)}
            onSaved={() => {
              const id = comprobante.venta.id_venta_carbon;
              setComprobante(null);
              void refrescar(id);
            }}
          />
        )}
      </ModalEstandar>

      {/* Pago */}
      <ModalEstandar
        opened={Boolean(pago)}
        close={() => setPago(null)}
        validateClose
        title={
          pago
            ? `Registrar pago · ${pago.comprobante.codigo_comprobante}`
            : "Pago"
        }
        size="48rem"
      >
        {pago && (
          <ModalPago
            venta={pago.venta}
            comprobante={pago.comprobante}
            onClose={() => setPago(null)}
            onSaved={() => {
              const id = pago.venta.id_venta_carbon;
              setPago(null);
              void refrescar(id);
            }}
          />
        )}
      </ModalEstandar>

      {/* Editar venta */}
      <ModalEstandar
        opened={Boolean(ventaAEditar)}
        close={() => setVentaAEditar(null)}
        title={
          ventaAEditar
            ? `Editar venta · ${ventaAEditar.correlativo}`
            : "Editar venta"
        }
        size="42rem"
      >
        {ventaAEditar && (
          <ModalEditarVenta
            venta={ventaAEditar}
            onClose={() => setVentaAEditar(null)}
            onSaved={(ventaActualizada) => {
              updateVentaLocal(ventaActualizada);
              setVentaAEditar(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Editar carga */}
      <ModalEstandar
        opened={Boolean(cargaAEditar)}
        close={() => setCargaAEditar(null)}
        title={
          cargaAEditar
            ? `Editar carga · ${cargaAEditar.venta.correlativo}`
            : "Editar carga"
        }
        size="42rem"
      >
        {cargaAEditar && (
          <ModalEditarCargaVenta
            venta={cargaAEditar.venta}
            carga={cargaAEditar.carga}
            onClose={() => setCargaAEditar(null)}
            onSaved={(ventaActualizada) => {
              updateVentaLocal(ventaActualizada);
              setCargaAEditar(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Editar comprobante */}
      <ModalEstandar
        opened={Boolean(comprobanteAEditar)}
        close={() => setComprobanteAEditar(null)}
        title={
          comprobanteAEditar
            ? `Editar comprobante · ${comprobanteAEditar.comprobante.codigo_comprobante}`
            : "Editar comprobante"
        }
        size="md"
      >
        {comprobanteAEditar && (
          <ModalEditarComprobanteVenta
            venta={comprobanteAEditar.venta}
            comprobante={comprobanteAEditar.comprobante}
            onClose={() => setComprobanteAEditar(null)}
            onSaved={(ventaActualizada) => {
              updateVentaLocal(ventaActualizada);
              setComprobanteAEditar(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Editar pago */}
      <ModalEstandar
        opened={Boolean(pagoAEditar)}
        close={() => setPagoAEditar(null)}
        title={
          pagoAEditar
            ? `Editar pago · ${pagoAEditar.comprobante.codigo_comprobante}`
            : "Editar pago"
        }
        size="md"
      >
        {pagoAEditar && (
          <ModalEditarPagoVenta
            venta={pagoAEditar.venta}
            comprobante={pagoAEditar.comprobante}
            pago={pagoAEditar.pago}
            onClose={() => setPagoAEditar(null)}
            onSaved={(ventaActualizada) => {
              updateVentaLocal(ventaActualizada);
              setPagoAEditar(null);
            }}
          />
        )}
      </ModalEstandar>

      {/* Confirmación de eliminación */}
      <Modal
        opened={itemAEliminar !== null}
        onClose={() => !eliminando && setItemAEliminar(null)}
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
            {itemAEliminar?.titulo}
          </Text>
          <Text size="sm" c="zinc.4" ta="center">
            {itemAEliminar?.descripcion}
          </Text>
          <Group justify="center" gap="sm" mt="xs" w="100%">
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              onClick={() => setItemAEliminar(null)}
              disabled={eliminando}
              fullWidth
            >
              Cancelar
            </Button>
            <Button
              variant="filled"
              color="red"
              radius="xl"
              loading={eliminando}
              onClick={async () => {
                if (!itemAEliminar) return;
                setEliminando(true);
                try {
                  await itemAEliminar.ejecutar();
                  setItemAEliminar(null);
                } catch (err: unknown) {
                  notifyError(
                    err instanceof Error
                      ? err.message
                      : "Error al eliminar el registro",
                  );
                } finally {
                  setEliminando(false);
                }
              }}
              fullWidth
              leftSection={<TrashIcon className="w-4 h-4" />}
            >
              Sí, eliminar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </div>
  );
};
