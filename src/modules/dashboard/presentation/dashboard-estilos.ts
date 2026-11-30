/**
 * Estilos compartidos de los controles del dashboard.
 *
 * Los selectores y los campos de fecha del dashboard tienen el mismo
 * aspecto: fondo oscuro, borde sutil y foco claro. Vive en un solo lugar
 * para que un control nuevo no se vea distinto de los que ya estan.
 */
export const CLASES_INPUT = {
  input:
    "bg-zinc-900/50 border-zinc-800 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-300 text-white transition-all h-8 text-xs",
  dropdown:
    "bg-zinc-950 border-zinc-800 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl",
  option:
    "text-zinc-300 hover:bg-zinc-800 hover:text-white data-[selected]:bg-indigo-600 data-[selected]:text-white font-medium transition-colors",
};
