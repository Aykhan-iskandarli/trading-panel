import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// TradingView's "Watchlist, details and news" button: a framed list.
function WatchlistIconComponent(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <rect x={4} y={3} width={16} height={18} rx={2}/>
            <path d='M8 8h8M8 12h8M8 16h5'/>
        </SvgIconComponent>
    );
}

export default WatchlistIconComponent;
