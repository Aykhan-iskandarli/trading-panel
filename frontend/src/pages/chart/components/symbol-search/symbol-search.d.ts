import InstrumentModel from '../../models/instrument.model';
import QuoteModel from '../../models/quote.model';

export interface ISymbolSearch {
    open: boolean;
    instruments: InstrumentModel[];     // what can be opened as the main chart
    currentId: string | null;
    quotes: QuoteModel[] | undefined;
    favorites: string[];
    initialQuery?: string;              // letters typed on the chart that opened it (TradingView)
    onSelect: (id: string) => void;
    onToggleFavorite: (id: string) => void;
    onClose: () => void;
}

export type ISymbolCategory = 'all' | 'favorites' | 'metal' | 'futures' | 'index' | 'forex' | 'crypto';

export interface ISymbolRow {
    key: string;                        // group + id: a favourite is listed twice in "all"
    group: ISymbolCategory;
    instrument: InstrumentModel;
    quote: QuoteModel | null;
}
