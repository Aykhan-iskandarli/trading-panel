import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function StepForwardIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <path d='M5 5v14l10-7z'/>
            <path d='M19 5v14'/>
        </SvgIconComponent>
    );
}

export default StepForwardIcon;
