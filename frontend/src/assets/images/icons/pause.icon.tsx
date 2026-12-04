import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function PauseIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M8 5v14'/>
            <path d='M16 5v14'/>
        </SvgIconComponent>
    );
}

export default PauseIcon;
