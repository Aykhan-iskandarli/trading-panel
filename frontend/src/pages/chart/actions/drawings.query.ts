import {useQuery} from 'react-query';
import {IDrawing} from '../helpers/drawings/drawings';
import {getDrawings} from './drawings.service';

export const drawingsKey = (instrument: string) => ['drawings', instrument];

// Loaded once per instrument; after that the cache is the source of truth (edits write through).
export const useGetDrawings = (instrument: string) => {
    return useQuery<IDrawing[], Error>(drawingsKey(instrument), () => {
        return getDrawings(instrument);
    }, {
        enabled: !!instrument,
        staleTime: Infinity,
        cacheTime: Infinity,
        retry: 2,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};
