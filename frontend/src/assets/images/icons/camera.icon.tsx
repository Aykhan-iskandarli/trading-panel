import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function CameraIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'/>
            <circle cx='12' cy='13' r='3.5'/>
        </SvgIconComponent>
    );
}

export default CameraIcon;
