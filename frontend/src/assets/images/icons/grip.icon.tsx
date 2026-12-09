import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

// Six dots: a drag handle.
function GripIcon(props: IIcon) {
    return (
        <SvgIconComponent {...props}>
            <circle cx='9' cy='6' r='1.2' fill='currentColor'/>
            <circle cx='15' cy='6' r='1.2' fill='currentColor'/>
            <circle cx='9' cy='12' r='1.2' fill='currentColor'/>
            <circle cx='15' cy='12' r='1.2' fill='currentColor'/>
            <circle cx='9' cy='18' r='1.2' fill='currentColor'/>
            <circle cx='15' cy='18' r='1.2' fill='currentColor'/>
        </SvgIconComponent>
    );
}

export default GripIcon;
