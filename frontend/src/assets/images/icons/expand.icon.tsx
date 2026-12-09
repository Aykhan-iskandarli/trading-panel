import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function ExpandIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M4 9V4h5'/>
            <path d='M20 9V4h-5'/>
            <path d='M4 15v5h5'/>
            <path d='M20 15v5h-5'/>
        </SvgIconComponent>
    );
}

export default ExpandIcon;
