import { useCallback, useEffect, useState } from "react";

import { DashboardService } from "../service/dashboard.service";
import type { RES_SerieDashboard } from "../service/dashboard.responses";

/**
 * Serie mensual del balance para el grafico de tendencia.
 *
 * Va en una llamada aparte a los indicadores: los indicadores miden un
 * periodo puntual y la tendencia necesita la ventana completa de meses.
 *
 * La serie NO se recalcula cuando el usuario interactua con un grafico o
 * cambia un filtro de almacen: es la evolucion de la empresa, no la foto
 * de un almacen. Solo se vuelve a pedir cuando cambia la ventana.
 */
export const useDashboardSerie = (
  fin: string | undefined,
  meses: number,
) => {
  const [serie, setSerie] = useState<RES_SerieDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);

    try {
      const result = await DashboardService.getSerie(meses, fin);

      if (result.success) {
        setSerie(result.data);
        setError(null);
      } else {
        setError(result.message);
      }
    } catch (e) {
      console.error(e);
      setError("No se pudo cargar la serie de tendencia");
    } finally {
      setLoading(false);
    }
  }, [meses, fin]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return { serie, loading, error, recargar: cargar };
};
