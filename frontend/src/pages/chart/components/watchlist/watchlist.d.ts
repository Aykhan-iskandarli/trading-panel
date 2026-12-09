import InstrumentModel from '../../models/instrument.model';
import QuoteModel from '../../models/quote.model';

export interface IWatchlist {
    instruments: InstrumentModel[];     // the symbols a chart can open
    quotes: QuoteModel[] | undefined;
    current: string | null;             // the main chart's symbol
    onSelect: (id: string) => void;
}
