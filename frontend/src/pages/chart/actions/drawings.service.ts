import axiosInstance from 'core/configs/axios.config';
import axiosSilentConfig from 'core/configs/axios-silent.config';
import {API} from 'core/configs/api.config';
import DrawingModel from '../models/drawing.model';
import {IDrawing} from '../helpers/drawings/drawings';

// GET — the saved drawings of one instrument
export const getDrawings = (instrument: string): Promise<IDrawing[]> => {
    return axiosSilentConfig.get(API.drawings, {params: {instrument}})
        .then((res) => (res.data?.drawings ?? [])
            .map((item: any) => new DrawingModel(item))
            .filter((m: DrawingModel) => m.isValid())
            .map((m: DrawingModel) => m.toDrawing()));
};

// PUT — create or update one drawing
export const putDrawing = (drawing: IDrawing): Promise<void> => {
    return axiosInstance.put(`${API.drawings}/${drawing.id}`, drawing).then(() => undefined);
};

// Remove one drawing (the server only marks it, so undo can bring it back with the same id)
export const removeDrawing = (id: string): Promise<void> => {
    return axiosInstance.request({url: `${API.drawings}/${id}`, method: 'delete'}).then(() => undefined);
};
