import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// TradingView's "Go to" button under the chart: a calendar with an arrow.
function CalendarIconComponent(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <rect x={3} y={5} width={18} height={15} rx={2}/>
            <path d='M3 10h18M8 3v4M16 3v4M10 15h6M14 13l2 2-2 2'/>
        </SvgIconComponent>
    );
}

export default CalendarIconComponent;
