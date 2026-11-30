import { useState, type ReactNode } from "react";
import { Text } from "@mantine/core";
import {
  IconPackage,
  IconReceipt,
  IconTool,
  IconWallet,
} from "@tabler/icons-react";

import { TONOS, type ITonoDashboard } from "../dashboard-paleta";
import { formatearMonto, variacion } from "../dashboard-calculos";
import type { RES_Dashboard } from "../../service/dashboard.responses";

interface Props {
  datos: RES_Dashboard;
  loading?: boolean;
}

/**
 * Ficha de un dato clave.
 *
 * Compacta a proposito: cuatro lineas (que es, el numero, el desglose y la
 * tendencia). El dashboard se lee de un vistazo, sin desplazamiento.
 */
const Ficha = ({
  tono,
  icono,
  titulo,
  valor,
  detalle,
  pie,
 extra,
}: {
  tono: ITonoDashboard;
  icono: ReactNode;
  titulo: string;
  valor: string;
  detalle?: string;
  pie?: ReactNode;
 extra?: ReactNode;
}) => {
  const textoClaro = tono.textoSobre === "claro";

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl bg-linear-to-br ${tono.degradado} px-3 py-2.5 shadow-md shadow-black/20`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
              textoClaro ? "bg-white/15 text-white" : "bg-black/10 text-zinc-900"
            }`}
          >
            {icono}
          </span>
          <Text
            size="9px"
            fw={700}
            className={`truncate uppercase tracking-[0.14em] ${
              textoClaro ? "text-white/75" : "text-zinc-900/70"
            }`}
          >
            {titulo}
          </Text>
        </div>

        {extra}
      </div>

      <Text
        size="24px"
        fw={800}
        className={`mt-1.5 leading-none tabular-nums tracking-tight ${
          textoClaro ? "text-white" : "text-zinc-900"
        }`}
      >
        {valor}
      </Text>

      {detalle && (
        <Text
          size="10px"
          className={`mt-1 truncate ${textoClaro ? "text-white/70" : "text-zinc-900/70"}`}
        >
          {detalle}
        </Text>
      )}

      {pie && (
        <div
          className={`mt-1 text-[10px] ${
            textoClaro ? "text-white/70" : "text-zinc-900/70"
          }`}
        >
          {pie}
        </div>
      )}
    </div>
  );
};

/**
 * Variacion contra el periodo anterior.
 *
 * El color depende de si el movimiento FAVORECE o PERJUDICA al balance:
 * mas ingreso es bueno, mas egreso no lo es. Cuando no hay base de
 * comparacion no se muestra nada: un "+inf%" seria mentir.
 */
const Variacion = ({
  actual,
  anterior,
  favorableSiSube,
}: {
  actual: number;
  anterior: number;
  favorableSiSube: boolean;
}) => {
  const pct = variacion(actual, anterior);
  if (pct === null) return <span className="opacity-60">Sin base</span>;

  const sube = pct > 0;
  const favorable = favorableSiSube ? sube : !sube;

  return (
    <span
      className={`font-bold tabular-nums ${
        pct === 0
          ? "opacity-70"
          : favorable
            ? "text-lime-200"
            : "text-red-200"
      }`}
    >
      {sube ? "+" : ""}
      {pct.toFixed(1)}%
    </span>
  );
};

/**
 * Cifras clave del dashboard.
 *
 * SON CUATRO, no cinco: el balance de soles y el de dolares son el mismo
 * dato en dos monedas, asi que viven en una sola ficha que cambia de
 * moneda. Un dashboard gerencial se lee en un vistazo: lo que se repite es
 * ruido.
 */
export const DashboardKpis = ({ datos, loading = false }: Props) => {
  const [monedaBalance, setMonedaBalance] = useState("Soles");

  const stock = datos.stock_critico.resumen;
  const mantenimiento = datos.mantenimiento_alertas.resumen;
  const cobros = datos.cobros_pendientes.resumen;

  const balance = datos.balance.monedas.find(
    (moneda) => moneda.moneda === monedaBalance,
  );
  const sinActividad =
    !balance || (balance.ingresos === 0 && balance.egresos === 0);

  const selectorMoneda = (
    <div
      className={`flex shrink-0 overflow-hidden rounded-md ${
        monedaBalance === "Soles"
          ? "bg-white/20"
          : "bg-white/10"
      }`}
    >
      {["Soles", "Dólares"].map((opcion) => (
        <button
          key={opcion}
          type="button"
          onClick={() => setMonedaBalance(opcion)}
          className={`px-2 py-0.5 text-[10px] font-bold transition-colors ${
            monedaBalance === opcion
              ? "bg-white/25 text-white"
              : "text-white/60 hover:text-white"
          }`}
        >
          {opcion === "Soles" ? "S/" : "$"}
        </button>
      ))}
    </div>
  );

  return (
    <div
      className={`grid grid-cols-2 gap-2.5 lg:grid-cols-4 ${
        loading ? "opacity-40" : ""
      } transition-opacity`}
    >
      {/* Balance: una ficha, dos monedas */}
      <Ficha
        tono={balance && balance.resultado < 0 ? TONOS.red : TONOS.lime}
        icono={<IconWallet className="h-3.5 w-3.5" />}
        titulo={`Balance · ${monedaBalance}`}
        extra={selectorMoneda}
        valor={
          sinActividad
            ? "—"
            : `${balance.resultado >= 0 ? "+" : "-"}${formatearMonto(monedaBalance, balance.resultado)}`
        }
        detalle={
          sinActividad
            ? `Sin actividad en ${monedaBalance.toLowerCase()}`
            : `Ingr ${formatearMonto(monedaBalance, balance.ingresos)} · Egr ${formatearMonto(monedaBalance, balance.egresos)}`
        }
        pie={
          sinActividad ? undefined : (
            <div className="flex items-center justify-between gap-2">
              <span className="opacity-70">vs anterior</span>
              <Variacion
                actual={balance.resultado}
                anterior={balance.comparativo.resultado}
                favorableSiSube
              />
            </div>
          )
        }
      />

      {/* Stock critico */}
      <Ficha
        tono={stock.sin_stock > 0 ? TONOS.yellow : TONOS.cyan}
        icono={<IconPackage className="h-3.5 w-3.5" />}
        titulo="Stock critico"
        valor={String(stock.total_items)}
        detalle={`${stock.sin_stock} sin stock · ${stock.criticos} criticos`}
        pie={
          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70">{stock.almacenes.length} almacenes</span>
            <span className="font-bold">
              {stock.total_items === 0 ? "En regla" : "Requiere compra"}
            </span>
          </div>
        }
      />

      {/* Alertas de mantenimiento */}
      <Ficha
        tono={mantenimiento.vencidos > 0 ? TONOS.red : TONOS.cyan}
        icono={<IconTool className="h-3.5 w-3.5" />}
        titulo="Mantenimiento"
        valor={String(mantenimiento.vencidos + mantenimiento.criticos)}
        detalle={`${mantenimiento.vencidos} vencidos · ${mantenimiento.criticos} criticos`}
        pie={
          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70">{mantenimiento.evaluados} evaluados</span>
            <span className="font-bold">
              {mantenimiento.vencidos > 0
                ? "Fuera de plazo"
                : mantenimiento.criticos > 0
                  ? "Requieren servicio"
                  : "Todo en plazo"}
            </span>
          </div>
        }
      />

      {/* Cartera por cobrar */}
      <Ficha
        tono={TONOS.pink}
        icono={<IconReceipt className="h-3.5 w-3.5" />}
        titulo="Por cobrar"
        valor={String(cobros.total_comprobantes)}
        detalle={
          cobros.por_moneda.length === 0
            ? "Sin comprobantes pendientes"
            : cobros.por_moneda
                .map(
                  (moneda) =>
                    `${moneda.moneda} ${formatearMonto(moneda.moneda, moneda.saldo)}`,
                )
                .join(" · ")
        }
        pie={
          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70">comprobantes emitidos</span>
            <span className="font-bold">
              {cobros.saldo_anticipos > 0
                ? `Anticipos ${formatearMonto("Soles", cobros.saldo_anticipos)}`
                : "Sin anticipos"}
            </span>
          </div>
        }
      />
    </div>
  );
};
