import {Button} from 'antd';
import classNames from 'classnames';
import {IButton} from './button.d';
import './button.style.scss';

function ButtonComponent({type = 'default', outline, gradient, children, className, ...rest}: IButton) {
    const buttonClasses = classNames({
        'app-button': true,
        'app-button--gradient': !!gradient,
        'app-button--outline': !!outline,
        [`${className}`]: !!className,
    });

    return (
        <Button type={type} className={buttonClasses} {...rest}>
            {children}
        </Button>
    );
}

export default ButtonComponent;
