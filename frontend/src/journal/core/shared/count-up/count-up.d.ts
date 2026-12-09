export interface ICountUp {
    value: number;
    format: (value: number) => string;
    duration?: number;
    className?: string;
}
