/**
 * Paleta semantica del dashboard.
 *
 * El dashboard usa una escala corta de color para que los indicadores se
 * lean como una sola pantalla y no como ocho widgets distintos:
 *
 * - `lime`   verde claro: lo que sale bien. Ingresos, mineral, resultado
 *            positivo. Se evita el verde jade (`teal`): el jade en fondo
 *            oscuro se confunde con el cian de la informacion general.
 * - `red`    rojo: lo que sale mal. Egresos, vencido, sin stock, resultado
 *            negativo.
 * - `yellow` ambar: la atencion del momento. Critico, proximo a caer.
 * - `cyan`   celeste: informacion general, movimientos y tendencias.
 * - `indigo` azul: la accion del usuario (controles, filtros, enlaces).
 * - `violet` morado: las categorias y visualizaciones comparativas.
 * - `pink`   rosado: la cartera por cobrar.
 * - `gray`   neutro: contexto sin juicio (comparativos, estados inactivos).
 *
 * Los nombres de chip son de la paleta de Mantine v8 (`violet`, no `purple`).
 * Los de texto y relleno son de Tailwind.
 *
 * IMPORTANTE: las clases de Tailwind van ESCRITAS una por una, no
 * construidas con plantillas. Tailwind v4 escanea el codigo fuente en
 * busca de clases literales: un `text-${color}-300` no genera nada y el
 * texto se queda invisible. Por eso cada tono declara sus clases
 * completas.
 *
 * Las tarjetas hero llevan fondo DEGRADADO y por eso su texto no siempre es
 * blanco: sobre verde claro y amarillo el texto oscuro contrasta mas y se
 * lee mejor. `textoSobre` dice cual usar en cada caso.
 */

export interface ITonoDashboard {
  /** Color de Mantine para `Badge` y `color`. */
  chip:
    | "teal"
    | "red"
    | "yellow"
    | "indigo"
    | "violet"
    | "pink"
    | "lime"
    | "cyan"
    | "gray"
    | `violet.${number}`;
  /** Clase de Tailwind para el texto. */
  texto: string;
  /** Clase de Tailwind para un punto solido. */
  punto: string;
  /** Clase de Tailwind para una barra con relleno translucido. */
  barra: string;
  /** Clase de Tailwind para el fondo suave del chip. */
  suave: string;
  /** Degradado de fondo para una tarjeta hero. */
  degradado: string;
  /**
   * Color del texto sobre el degradado.
   *
   * "claro" para fondos oscuros (blanco), "oscuro" para los degradados
   * claros (verde claro y amarillo), donde el blanco no llegaria a 4.5:1.
   */
  textoSobre: "claro" | "oscuro";
}

export const TONOS = {
  lime: {
    chip: "lime",
    texto: "text-lime-300",
    punto: "bg-lime-500",
    barra: "bg-lime-500/70",
    suave: "bg-lime-500/10",
    degradado: "from-lime-400 to-lime-600",
    textoSobre: "oscuro",
  },
  red: {
    chip: "red",
    texto: "text-red-300",
    punto: "bg-red-500",
    barra: "bg-red-500/70",
    suave: "bg-red-500/10",
    degradado: "from-red-700 to-red-900",
    textoSobre: "claro",
  },
  yellow: {
    chip: "yellow",
    texto: "text-yellow-300",
    punto: "bg-yellow-500",
    barra: "bg-yellow-500/70",
    suave: "bg-yellow-500/10",
    degradado: "from-yellow-300 to-yellow-500",
    textoSobre: "oscuro",
  },
  cyan: {
    chip: "cyan",
    texto: "text-cyan-300",
    punto: "bg-cyan-500",
    barra: "bg-cyan-500/70",
    suave: "bg-cyan-500/10",
    degradado: "from-cyan-700 to-cyan-900",
    textoSobre: "claro",
  },
  indigo: {
    chip: "indigo",
    texto: "text-indigo-300",
    punto: "bg-indigo-500",
    barra: "bg-indigo-500/70",
    suave: "bg-indigo-500/10",
    degradado: "from-indigo-600 to-indigo-900",
    textoSobre: "claro",
  },
  violet: {
    chip: "violet",
    texto: "text-violet-300",
    punto: "bg-violet-500",
    barra: "bg-violet-500/70",
    suave: "bg-violet-500/10",
    degradado: "from-violet-600 to-violet-900",
    textoSobre: "claro",
  },
  pink: {
    chip: "pink",
    texto: "text-pink-300",
    punto: "bg-pink-500",
    barra: "bg-pink-500/70",
    suave: "bg-pink-500/10",
    degradado: "from-pink-600 to-pink-900",
    textoSobre: "claro",
  },
  teal: {
    chip: "teal",
    texto: "text-teal-300",
    punto: "bg-teal-500",
    barra: "bg-teal-500/70",
    suave: "bg-teal-500/10",
    degradado: "from-teal-600 to-teal-900",
    textoSobre: "claro",
  },
  gray: {
    chip: "gray",
    texto: "text-zinc-300",
    punto: "bg-zinc-500",
    barra: "bg-zinc-500/70",
    suave: "bg-zinc-500/10",
    degradado: "from-zinc-700 to-zinc-900",
    textoSobre: "claro",
  },
} satisfies Record<string, ITonoDashboard>;

/**
 * Punto de color de un tono, para las leyendas propias.
 *
 * Mapa literal (no una plantilla): Tailwind v4 escanea el fuente en busca
 * de clases literales y no genera las que se arman en tiempo de ejecucion.
 */
export const PUNTO_TONO: Record<string, string> = {
  lime: "bg-lime-500",
  red: "bg-red-500",
  yellow: "bg-yellow-500",
  cyan: "bg-cyan-500",
  indigo: "bg-indigo-500",
  violet: "bg-violet-500",
  pink: "bg-pink-500",
  teal: "bg-teal-500",
  gray: "bg-zinc-500",
  "violet.9": "bg-violet-800",
  "violet.6": "bg-violet-600",
  "violet.3": "bg-violet-400",
};

/**
 * Tono de un item de stock critico.
 *
 * "Sin stock" es el peor estado posible (rojo); "Critico" es atencion pero
 * todavia hay cobertura (ambar).
 */
export const tonoStock = (estado: string): ITonoDashboard =>
  estado === "Sin stock" ? TONOS.red : TONOS.yellow;

/**
 * Tono de una alerta de mantenimiento.
 *
 * El bloque de mantenimiento es VIOLETA a proposito: si usara rojo y ambar
 * seria indistinguible del de Stock critico, que ya tiene esos dos colores.
 * La identidad del bloque va en el violeta y el nivel se sigue leyendo por
 * la rampa (mas oscuro = mas urgente) y por el texto de la cifra ("Vencio
 * hace 12 h" / "Faltan 8 h").
 */
export const tonoMantenimiento = (nivel: string): ITonoDashboard => {
  if (nivel === "Vencido") {
    return {
      ...TONOS.violet,
      chip: "violet.9",
      punto: "bg-violet-800",
      barra: "bg-violet-700",
      texto: "text-violet-200",
    };
  }

  if (nivel === "Crítico") {
    return {
      ...TONOS.violet,
      chip: "violet.6",
      punto: "bg-violet-600",
      barra: "bg-violet-500",
      texto: "text-violet-300",
    };
  }

  return {
    ...TONOS.violet,
    chip: "violet.3",
    punto: "bg-violet-400",
    barra: "bg-violet-300",
    texto: "text-violet-400",
  };
};

/**
 * Tono de un comprobante pendiente de cobro.
 */
export const tonoCobro = (estado: string): ITonoDashboard => {
  if (estado === "En proceso de Pago") return TONOS.cyan;
  return TONOS.yellow;
};

/**
 * Tono de un item de orden de compra segun su estado de recepcion.
 */
export const tonoRecepcion = (estado: string): ITonoDashboard => {
  if (estado === "Recepción Completa") return TONOS.lime;
  if (estado === "En Recepción") return TONOS.cyan;
  return TONOS.yellow;
};

/**
 * Tono de un estado del embudo logistico.
 */
export const tonoEtapa = (etapa: string): ITonoDashboard => {
  if (etapa === "Esperando Aprobación") return TONOS.yellow;
  if (etapa === "Consultando a Logística") return TONOS.cyan;
  if (etapa === "Aprobado por Logística") return TONOS.lime;
  if (etapa === "Solicitando Préstamo") return TONOS.violet;
  if (etapa === "En Despacho") return TONOS.pink;
  return TONOS.gray;
};

/**
 * Leyenda del embudo de pendientes: color, nombre y cifra por origen.
 *
 * Vive en la paleta porque el color de cada serie es el mismo que el de
 * las barras del grafico: si se definieran en dos lados, dejarian de
 * coincidir.
 *
 * @param porTipo Conteo por tipo de documento (REQUERIMIENTO / SOLICITUD).
 */
export const leyendaPendientes = (
  porTipo: { tipo: string; cantidad: number }[],
): { color: string; texto: string; valor: string }[] => [
  {
    color: "pink",
    texto: "Requerim.",
    valor: String(
      porTipo.find((tipo) => tipo.tipo === "REQUERIMIENTO")?.cantidad ?? 0,
    ),
  },
  {
    color: "lime",
    texto: "Solicitud",
    valor: String(
      porTipo.find((tipo) => tipo.tipo === "SOLICITUD")?.cantidad ?? 0,
    ),
  },
];
