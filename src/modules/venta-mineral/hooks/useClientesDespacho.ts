import { useCallback, useState } from "react";
import { ClientesService } from "../../clientes/service/clientes.service";
import type { ClienteResponse } from "../../clientes/service/clientes.responses";

/**
 * Clientes para las liquidaciones y los analisis asumidos por el cliente.
 *
 * Solo incluye clientes que NO son para carbon (`para_carbon = false`) y
 * estan activos.
 *
 * El catalogo NO se carga al entrar al modulo: se pide al abrir el modal
 * que lo necesita (analisis o liquidacion).
 */
export const useClientesDespacho = () => {
  const [clientes, setClientes] = useState<ClienteResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  /** Carga el catalogo de clientes. Se llama al abrir el modal que lo usa. */
  const cargar = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await ClientesService.getClientes({ para_carbon: false });
      setClientes(
        (data ?? []).filter(
          (c) =>
            !c.para_carbon &&
            c.estado !== "Inactivo" &&
            c.estado !== "Eliminado",
        ),
      );
    } catch (error) {
      console.error(error);
      setClientes([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const agregarCliente = useCallback((nuevo: ClienteResponse) => {
    setClientes((prev) =>
      prev.some((c) => c.id_cliente === nuevo.id_cliente)
        ? prev
        : [...prev, nuevo].sort((a, b) =>
            a.razon_social.localeCompare(b.razon_social),
          ),
    );
  }, []);

  return { clientes, isLoading, cargar, agregarCliente };
};
