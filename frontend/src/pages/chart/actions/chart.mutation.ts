import {useMutation, useQueryClient} from 'react-query';
import IndicatorSourceModel from '../models/indicator-source.model';
import {refreshIndicatorSource} from './chart.service';

// The toolbar's refresh button: Jarvis is asked now, the answer replaces the cached state
// (a new version then flows through the same path as the minute poll).
export const useRefreshIndicatorSource = () => {
    const queryClient = useQueryClient();
    return useMutation<IndicatorSourceModel, unknown, void>(() => refreshIndicatorSource(), {
        onSuccess: (data) => {
            queryClient.setQueryData(['indicator-source'], data);
        },
    });
};
