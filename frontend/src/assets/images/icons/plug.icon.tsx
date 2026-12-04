import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function PlugIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M9 3v5M15 3v5'/>
            <path d='M6 8h12v3a6 6 0 0 1-12 0z'/>
            <path d='M12 17v4'/>
            <path d='M3 3l18 18'/>
        </SvgIconComponent>
    );
}

export default PlugIcon;
