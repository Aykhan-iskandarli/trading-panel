import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function PulseIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M3 12h4l3-8 4 16 3-8h4'/>
        </SvgIconComponent>
    );
}

export default PulseIcon;
