import { api } from "../../../service/_api";
import type { IRespuesta } from "../../../shared/interfaces/_response";

export interface RES_TransportistaMineral {
  id: number;
  ruc: string | null;
  razon_social: string;
}

export interface TransportistaMineralPayload {
  razon_social: string;
  ruc?: string | null;
}

const PATH = "/venta-mineral/catalogos/transportistas";

export const TransportistasMineralService = {
  getTransportistasMineral: async (): Promise<
    IRespuesta<RES_TransportistaMineral[]>
  > => {
    const { data } = await api.get<IRespuesta<RES_TransportistaMineral[]>>(PATH);
    return data;
  },

  crearTransportistaMineral: async (
    payload: TransportistaMineralPayload,
  ): Promise<IRespuesta<RES_TransportistaMineral>> => {
    const { data } = await api.post<IRespuesta<RES_TransportistaMineral>>(
      PATH,
      payload,
    );
    return data;
  },

  actualizarTransportistaMineral: async (
    id: number,
    payload: TransportistaMineralPayload,
  ): Promise<IRespuesta<RES_TransportistaMineral>> => {
    const { data } = await api.put<IRespuesta<RES_TransportistaMineral>>(
      `${PATH}/${id}`,
      payload,
    );
    return data;
  },

  eliminarTransportistaMineral: async (
    id: number,
  ): Promise<IRespuesta<null>> => {
    const { data } = await api.delete<IRespuesta<null>>(`${PATH}/${id}`);
    return data;
  },
};
