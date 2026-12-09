import useLocalization from 'assets/lang';
import {IIndicatorModuleKey} from 'store/store';
import {useIndicatorLegendStyles} from './indicator-legend.style';
import {IZenLegendRow} from './indicator-legend';
import LegendRowComponent from './legend-row.component';

// ZEN's modules; the eye of its line switches them all off and back on.
export const ZEN_MODULES: IIndicatorModuleKey[] = ['sd', 'smt_fill', 'ssmt', 'smt_swing'];

// ZEN as one indicator line (its modules live in its settings); the title's tooltip: version and sync.
function ZenLegendRowComponent({on, zen, refreshing, onToggle, onSettings, onRefresh, onRemove}: IZenLegendRow) {

    const translate = useLocalization();
    const classes = useIndicatorLegendStyles();
    const tip = zen?.configured
        ? (
            <div className={classes.tip}>
                <b>{zen.version ? translate('zen_version', {version: zen.version}) : translate('zen_none')}</b>
                {zen.syncedAt
                    ? <span>{translate('zen_synced', {time: new Date(zen.syncedAt * 1000).toLocaleTimeString([], {hour12: false})})}</span>
                    : null}
                {zen.error ? <span className={classes.warn}>{zen.error}</span> : null}
                {zen.outdated ? <span className={classes.warn}>{translate('zen_outdated')}</span> : null}
            </div>
        )
        : null;

    return (
        <LegendRowComponent title={zen?.version ? `ZEN v${zen.version}` : 'ZEN'} hidden={!on}
                            alert={!!zen && (zen.outdated || !!zen.error)} tip={tip} refreshing={refreshing} tour='zen'
                            onToggle={onToggle} onSettings={onSettings} onRefresh={zen?.configured ? onRefresh : undefined}
                            onRemove={onRemove}/>
    );
}

export default ZenLegendRowComponent;
