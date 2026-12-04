import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function CandlesIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M7 3v3M7 16v5M17 3v6M17 17v4'/>
            <rect x='4.5' y='6' width='5' height='10' rx='1.2'/>
            <rect x='14.5' y='9' width='5' height='8' rx='1.2'/>
        </SvgIconComponent>
    );
}

export default CandlesIcon;
