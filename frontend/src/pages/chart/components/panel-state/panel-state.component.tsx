import {Button} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DatabaseIcon from 'assets/images/icons/database.icon';
import PlugIcon from 'assets/images/icons/plug.icon';
import {usePanelStateStyles} from './panel-state.style';
import {IPanelState} from './panel-state';

const SYNC_COMMAND = 'py -3 -m market.sync';
const API_COMMAND = 'py -3 -m uvicorn api.main:app --port 8001';

// CME micro futures (Databento, ids like MGC1) have their own download command, which shows the cost first.
const syncCommand = (instrument: string): string => (/^(MGC|SIL|MHG)1$/.test(instrument)
    ? `py -3 -m market.futures --instruments ${instrument} --yes`
    : `${SYNC_COMMAND} --instruments ${instrument}`);

function PanelStateComponent({kind, instrument, onRetry}: IPanelState) {

    const translate = useLocalization();
    const classes = usePanelStateStyles();
    const isError = kind === 'error';

    return (
        <motion.div
            className={classes.state}
            role={isError ? 'alert' : 'status'}
            initial={{opacity: 0, scale: 0.97}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.25}}
        >
            <span className={classNames(classes.icon, {[classes.iconError]: isError})}>
                {isError ? <PlugIcon size={26}/> : <DatabaseIcon size={26}/>}
            </span>
            <h3>{translate(isError ? 'chart_error_title' : 'chart_no_data_title')}</h3>
            <p>{translate(isError ? 'chart_error_desc' : 'chart_no_data_desc', {instrument})}</p>
            <code className={classes.command}>{isError ? API_COMMAND : syncCommand(instrument)}</code>
            {onRetry ? <Button onClick={onRetry}>{translate('retry')}</Button> : null}
        </motion.div>
    );
}

export default PanelStateComponent;
