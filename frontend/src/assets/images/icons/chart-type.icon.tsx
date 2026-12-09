import {IChartType} from 'store/store';
import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// TradingView-like icons of the chart types (top bar).
function ChartTypeIconComponent({type, ...props}: IIcon & {type: IChartType}) {
    const body = (() => {
        switch (type) {
            case 'bars':
                return <path d='M7 4v15M4 7h3M7 16h3M16 6v14M13 10h3M16 17h3'/>;
            case 'hollow':
                return <><path d='M8 3v3M8 17v4M16 5v4M16 16v3'/><rect x={5.5} y={6} width={5} height={11} rx={0.5}/>
                    <rect x={13.5} y={9} width={5} height={7} rx={0.5} fill='currentColor'/></>;
            case 'line':
                return <path d='M3 17l5-6 4 3 5-8 4 4'/>;
            case 'area':
                return <><path d='M3 17l5-6 4 3 5-8 4 4'/><path d='M3 17l5-6 4 3 5-8 4 4v10H3z' fill='currentColor' opacity={0.25} stroke='none'/></>;
            case 'baseline':
                return <><path d='M3 12h18' strokeDasharray='2 2'/><path d='M3 15l4-6 4 4 4-8 3 9 3-3'/></>;
            case 'heikin':
                return <><path d='M8 3v3M8 17v4M16 5v4M16 16v3'/><rect x={5.5} y={6} width={5} height={11} rx={0.5} fill='currentColor'/>
                    <rect x={13.5} y={9} width={5} height={7} rx={0.5}/><path d='M5.5 11.5h5' stroke='#000' strokeWidth={0.8}/></>;
            default:
                return <><path d='M8 3v3M8 17v4M16 5v4M16 16v3'/><rect x={5.5} y={6} width={5} height={11} rx={0.5} fill='currentColor'/>
                    <rect x={13.5} y={9} width={5} height={7} rx={0.5} fill='currentColor'/></>;
        }
    })();
    return <SvgIconComponent {...props}>{body}</SvgIconComponent>;
}

export default ChartTypeIconComponent;
