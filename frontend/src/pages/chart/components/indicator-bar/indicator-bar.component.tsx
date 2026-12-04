import {MouseEvent, useCallback, useMemo} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {IIndicatorModuleKey} from 'store/store';
import PillGroupComponent from 'core/shared/pill-group/pill-group.component';
import {IPillOption} from 'core/shared/pill-group/pill-group';
import {TF_SECONDS} from 'core/configs/chart.config';
import useLocalization from 'assets/lang';
import {useIndicatorBarStyles} from './indicator-bar.style';
import {IIndicatorBar} from './indicator-bar';

const SD_TFS = ['chart', 'H1', 'H4', 'D'];
const SMTF_MIN_SECONDS = 900;   // Pine smtHideSub15

function IndicatorBarComponent({
    modules, sdTf, chartTf, partners, partnersOff, onToggleModule, onSdTfChange, onTogglePartner,
}: IIndicatorBar) {

    const translate = useLocalization();
    const classes = useIndicatorBarStyles();
    const sdOn = modules.includes('sd');
    const smtOn = modules.includes('smt_fill');

    const sdTfOptions = useMemo<IPillOption[]>(
        () => SD_TFS.map((tf) => ({value: tf, label: tf === 'chart' ? translate('ind_tf_chart') : tf})),
        [translate],
    );

    const handleModuleClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {module} = event.currentTarget.dataset;
            if (module) {
                onToggleModule(module as IIndicatorModuleKey);
            }
        },
        [onToggleModule],
    );

    const handlePartnerClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {instrument} = event.currentTarget.dataset;
            if (instrument) {
                onTogglePartner(instrument);
            }
        },
        [onTogglePartner],
    );

    return (
        <motion.div
            className={classes.bar}
            initial={{opacity: 0, y: -6}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.3, delay: 0.05}}
        >
            <span className={classes.title}>{translate('indicators')}</span>

            <button type='button' className={classNames(classes.chip, {[classes.chipOn]: sdOn})}
                    aria-pressed={sdOn} data-module='sd' onClick={handleModuleClick}>
                <span className={classNames(classes.dot, {[classes.sdDot]: sdOn})}/>
                SD
            </button>
            <AnimatePresence initial={false}>
                {sdOn
                    ? (
                        <motion.span
                            key='sd-tf'
                            initial={{opacity: 0, width: 0}}
                            animate={{opacity: 1, width: 'auto'}}
                            exit={{opacity: 0, width: 0}}
                            style={{overflow: 'hidden', display: 'inline-flex'}}
                        >
                            <PillGroupComponent options={sdTfOptions} value={sdTf} onChange={onSdTfChange}
                                                layoutId='indicator-sd-tf' ariaLabel={translate('ind_sd_tf')} mono/>
                        </motion.span>
                    )
                    : null}
            </AnimatePresence>

            <button type='button' className={classNames(classes.chip, {[classes.chipOn]: smtOn})}
                    aria-pressed={smtOn} data-module='smt_fill' onClick={handleModuleClick}>
                <span className={classNames(classes.dot, {[classes.smtDot]: smtOn})}/>
                SMT-F
            </button>
            {smtOn && (TF_SECONDS[chartTf] ?? 0) < SMTF_MIN_SECONDS
                ? <span className={classes.hint}>{translate('ind_smtf_sub15')}</span>
                : null}

            <span className={classes.divider} aria-hidden='true'/>
            <span className={classes.title}>{translate('ind_partners')}</span>
            {partners.map((p) => {
                const on = !!p.instrument && !partnersOff.includes(p.instrument);
                return (
                    <button key={p.instrument} type='button' className={classNames(classes.chip, {[classes.chipOn]: on})}
                            aria-pressed={on} data-instrument={p.instrument ?? ''} onClick={handlePartnerClick}>
                        <span className={classNames(classes.dot, {[classes.partnerDot]: on})}/>
                        {p.name ?? p.instrument}
                    </button>
                );
            })}
        </motion.div>
    );
}

export default IndicatorBarComponent;
