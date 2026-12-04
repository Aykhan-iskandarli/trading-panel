import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function CloseIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M6 6l12 12'/>
            <path d='M18 6 6 18'/>
        </SvgIconComponent>
    );
}

export default CloseIcon;
