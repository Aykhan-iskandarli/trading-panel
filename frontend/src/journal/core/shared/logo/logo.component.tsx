import classNames from 'classnames';
import logo from 'journal/assets/images/statics/logo-round.png';
import {ILogo} from './logo.d';
import './logo.style.scss';

function LogoComponent({size = 38, className}: ILogo) {
    const rootClasses = classNames({
        logo: true,
        [`${className}`]: !!className,
    });

    return (
        <span className={rootClasses} style={{width: size, height: size}}>
            <img className='logo__image' src={logo} alt=''/>
        </span>
    );
}

export default LogoComponent;
