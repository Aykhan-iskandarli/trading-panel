import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function ShuffleIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M16 3h5v5'/>
            <path d='M4 20 21 3'/>
            <path d='M21 16v5h-5'/>
            <path d='M15 15l6 6'/>
            <path d='M4 4l5 5'/>
        </SvgIconComponent>
    );
}

export default ShuffleIcon;
