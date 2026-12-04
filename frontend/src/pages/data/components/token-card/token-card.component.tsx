import {ChangeEvent, useCallback, useMemo, useState} from 'react';
import {Button, Input} from 'antd';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import GlassCardComponent from 'core/shared/glass-card/glass-card.component';
import PillGroupComponent from 'core/shared/pill-group/pill-group.component';
import {IPillOption} from 'core/shared/pill-group/pill-group';
import useLocalization from 'assets/lang';
import PlugIcon from 'assets/images/icons/plug.icon';
import {IOandaEnvironment} from '../../data';
import {useTokenCardStyles} from './token-card.style';
import {ITokenCard} from './token-card';

function TokenCardComponent({configured, unreachable, environment, saving, onSave}: ITokenCard) {

    const translate = useLocalization();
    const classes = useTokenCardStyles();
    const [editing, setEditing] = useState(false);
    const [token, setToken] = useState('');
    const [env, setEnv] = useState<IOandaEnvironment>(environment);
    const showForm = !unreachable && (!configured || editing);

    const envOptions = useMemo<IPillOption[]>(
        () => [
            {value: 'practice', label: translate('data_env_practice')},
            {value: 'live', label: translate('data_env_live')},
        ],
        [translate],
    );

    const handleTokenChange = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            setToken(event.target.value);
        },
        [],
    );

    const handleEnvChange = useCallback(
        (value: string) => {
            setEnv(value as IOandaEnvironment);
        },
        [],
    );

    const handleEdit = useCallback(
        () => {
            setEditing((v) => !v);
        },
        [],
    );

    const handleSave = useCallback(
        () => {
            onSave({token: token.trim(), environment: env});
            setToken('');
            setEditing(false);
        },
        [onSave, token, env],
    );

    const status = unreachable
        ? (
            <span className={classNames(classes.status, classes.offline)} role='status'>
                <span className={classes.dot}/>
                {translate('data_api_unreachable')}
            </span>
        )
        : (
            <span className={classNames(classes.status, configured ? classes.ok : classes.missing)}>
                <span className={classes.dot}/>
                {configured
                    ? translate('data_token_ok', {env: translate(environment === 'live' ? 'data_env_live' : 'data_env_practice')})
                    : translate('data_token_missing')}
            </span>
        );

    return (
        <GlassCardComponent
            title={translate('data_token_title')}
            icon={<PlugIcon size={16}/>}
            extra={configured && !unreachable ? <Button size='small' onClick={handleEdit}>{translate('data_token_change')}</Button> : null}
        >
            {status}
            <AnimatePresence initial={false}>
                {showForm
                    ? (
                        <motion.div
                            key='token-form'
                            initial={{opacity: 0, height: 0}}
                            animate={{opacity: 1, height: 'auto'}}
                            exit={{opacity: 0, height: 0}}
                            style={{overflow: 'hidden'}}
                        >
                            <div className={classes.form}>
                                <div className={classes.field}>
                                    <label htmlFor='oanda-token'>{translate('data_token_label')}</label>
                                    <Input.Password
                                        id='oanda-token'
                                        value={token}
                                        onChange={handleTokenChange}
                                        placeholder={translate('data_token_placeholder')}
                                        autoComplete='off'
                                    />
                                </div>
                                <PillGroupComponent options={envOptions} value={env} onChange={handleEnvChange}
                                                    layoutId='token-env' ariaLabel={translate('data_token_env')}/>
                                <Button type='primary' loading={saving} disabled={token.trim().length < 8}
                                        onClick={handleSave}>
                                    {translate('data_token_save')}
                                </Button>
                            </div>
                            <p className={classes.note}>{translate('data_token_note')}</p>
                        </motion.div>
                    )
                    : null}
            </AnimatePresence>
        </GlassCardComponent>
    );
}

export default TokenCardComponent;
