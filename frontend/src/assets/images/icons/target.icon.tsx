import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

function TargetIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <circle cx='12' cy='12' r='9'/>
            <circle cx='12' cy='12' r='5'/>
            <circle cx='12' cy='12' r='1.2'/>
        </SvgIconComponent>
    );
}

export default TargetIcon;
