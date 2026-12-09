import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// The top bar's "Indicators" icon: a curve over bars, as TradingView draws it.
function IndicatorsIconComponent(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M3 20h18M6 20v-5M10 20v-8M14 20v-4M18 20v-9'/>
            <path d='M3 10c3-5 6-6 9-3s6 2 9-3'/>
        </SvgIconComponent>
    );
}

export default IndicatorsIconComponent;
