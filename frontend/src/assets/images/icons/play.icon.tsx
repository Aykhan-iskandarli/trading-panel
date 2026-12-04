import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function PlayIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M7 4.5v15l12-7.5z'/>
        </SvgIconComponent>
    );
}

export default PlayIcon;
