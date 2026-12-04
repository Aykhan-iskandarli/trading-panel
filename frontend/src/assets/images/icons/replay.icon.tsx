import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function ReplayIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M3 12a9 9 0 1 0 3-6.7'/>
            <path d='M3 4v5h5'/>
            <path d='M10 9.5v5l4-2.5z'/>
        </SvgIconComponent>
    );
}

export default ReplayIcon;
