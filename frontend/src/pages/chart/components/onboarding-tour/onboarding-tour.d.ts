export interface IOnboardingTour {
    open: boolean;
    onClose: () => void;               // finished or skipped: the tour is not shown again by itself
}

export interface ITourStep {
    key: string;                       // translation keys tour_<key>_title / tour_<key>_text
    target: string | null;             // [data-tour="..."] element; null = a card in the middle
    color: string;                     // the light around the element and the card's accent
}

export interface ITourRect {
    x: number;
    y: number;
    w: number;
    h: number;
}
