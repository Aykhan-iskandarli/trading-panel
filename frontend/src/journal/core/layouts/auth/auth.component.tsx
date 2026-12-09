import {Outlet} from 'react-router-dom';
import './auth.style.scss';

const AuthComponent = () => {
    return (
        <div className='auth'>
            <div className='auth__bg' aria-hidden='true'>
                <span className='auth__ring'/>
                <span className='auth__ring auth__ring--inner'/>
            </div>
            <main className='auth__content'>
                <Outlet/>
            </main>
        </div>
    );
};

export default AuthComponent;
