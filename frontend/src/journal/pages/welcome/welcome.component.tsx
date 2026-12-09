import {useCallback, useState} from 'react';
import {Form, Input} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {setProfile} from 'journal/store/store.reducer';
import ButtonComponent from 'journal/core/shared/button/button.component';
import LogoComponent from 'journal/core/shared/logo/logo.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import MascotBubbleComponent from 'journal/core/shared/mascot/mascot-bubble.component';
import {IMascotGender, IMascotMood} from 'journal/core/shared/mascot/mascot';
import useLocalization from 'journal/assets/lang';
import ArrowRightIcon from 'journal/assets/images/icons/arrow-right.icon';
import {IWelcomeForm} from './welcome';
import './welcome.style.scss';

const genders: IMascotGender[] = ['male', 'female'];

const LEAVE_MS = 1600;

function WelcomeComponent() {

    const translate = useLocalization();
    const dispatch = useDispatch();
    const [form] = Form.useForm<IWelcomeForm>();

    const [gender, setGender] = useState<IMascotGender>('male');
    const [hovered, setHovered] = useState<IMascotGender | null>(null);
    const [typing, setTyping] = useState<boolean>(false);
    const [leaving, setLeaving] = useState<string | null>(null);

    const handleSelect = useCallback(
        (value: IMascotGender) => {
            setGender(value);
        },
        [],
    );

    const handleHoverEnd = useCallback(
        () => {
            setHovered(null);
        },
        [],
    );

    const handleNameFocus = useCallback(
        () => {
            setTyping(true);
        },
        [],
    );

    const handleNameBlur = useCallback(
        () => {
            setTyping(false);
        },
        [],
    );

    // Seçilmiş xarakter adı deyib əl yelləyir, sonra panelə keçilir.
    const handleFinish = useCallback(
        ({name}: IWelcomeForm) => {
            const trimmed = name.trim();
            setLeaving(trimmed);
            window.setTimeout(() => {
                dispatch(setProfile({name: trimmed, gender}));
            }, LEAVE_MS);
        },
        [dispatch, gender],
    );

    const moodOf = (value: IMascotGender): IMascotMood => {
        if (value !== gender) {
            return hovered === value ? 'greet' : 'idle';
        }
        if (leaving) {
            return 'excited';
        }
        return typing ? 'focus' : 'greet';
    };

    return (
        <motion.div
            className='welcome'
            initial={{opacity: 0, y: 30}}
            animate={leaving ? {opacity: 0, scale: 1.04, transition: {delay: LEAVE_MS / 1000 - 0.4, duration: 0.4}} : {opacity: 1, y: 0}}
            transition={{duration: 0.6, ease: [0.16, 1, 0.3, 1]}}
        >
            <div className='welcome__head'>
                <LogoComponent size={56} className='welcome__logo'/>
                <h1>{translate('welcome_title')}</h1>
                <p>{translate('welcome_subtitle')}</p>
            </div>

            <div className='welcome__label section-label'>{translate('welcome_choose')}</div>

            <div className='welcome__characters' role='radiogroup' aria-label={translate('welcome_choose')}>
                {genders.map((value, index) => {
                    const selected = value === gender;
                    const cardClasses = classNames({
                        'welcome__character': true,
                        'welcome__character--selected': selected,
                    });

                    return (
                        <motion.button
                            key={value}
                            type='button'
                            role='radio'
                            aria-checked={selected}
                            className={cardClasses}
                            onClick={() => handleSelect(value)}
                            onMouseEnter={() => setHovered(value)}
                            onMouseLeave={handleHoverEnd}
                            initial={{opacity: 0, y: 40}}
                            animate={{opacity: 1, y: 0}}
                            transition={{delay: 0.2 + index * 0.12, duration: 0.6, ease: [0.16, 1, 0.3, 1]}}
                            whileTap={{scale: 0.97}}
                        >
                            <div className='welcome__bubble'>
                                <MascotBubbleComponent
                                    text={selected
                                        ? (leaving ? translate('mascot_greet', {name: leaving}) : translate('welcome_hello_preview'))
                                        : null}
                                />
                            </div>
                            <MascotComponent gender={value} mood={moodOf(value)} size={190}/>
                            <span className='welcome__character-name'>
                                {translate(value === 'male' ? 'welcome_male' : 'welcome_female')}
                            </span>
                            {selected
                                ? <motion.span layoutId='welcome-selected' className='welcome__character-ring'/>
                                : null
                            }
                        </motion.button>
                    );
                })}
            </div>

            <Form<IWelcomeForm>
                form={form}
                layout='vertical'
                className='welcome__form'
                onFinish={handleFinish}
                requiredMark={false}
            >
                <Form.Item
                    name='name'
                    label={translate('welcome_name_label')}
                    rules={[{required: true, whitespace: true, message: translate('welcome_name_required')}]}
                >
                    <Input
                        size='large'
                        maxLength={30}
                        placeholder={translate('welcome_name_placeholder')}
                        onFocus={handleNameFocus}
                        onBlur={handleNameBlur}
                        autoComplete='given-name'
                    />
                </Form.Item>
                <ButtonComponent
                    type='primary'
                    gradient
                    htmlType='submit'
                    size='large'
                    block
                    loading={!!leaving}
                    icon={<ArrowRightIcon size={18}/>}
                    iconPosition='end'
                >
                    {translate('welcome_start')}
                </ButtonComponent>
            </Form>
        </motion.div>
    );
}

export default WelcomeComponent;
