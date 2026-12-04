import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useGlassCardStyles} from './glass-card.style';
import {IGlassCard} from './glass-card';

function GlassCardComponent({title, icon, extra, children, className, delay = 0}: IGlassCard) {

    const classes = useGlassCardStyles();

    return (
        <motion.section
            className={classNames(classes.card, className)}
            aria-label={title}
            initial={{opacity: 0, y: 14}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35, delay, ease: [0.22, 1, 0.36, 1]}}
        >
            <header className={classes.header}>
                {icon ? <span className={classes.icon} aria-hidden='true'>{icon}</span> : null}
                <h2>{title}</h2>
                {extra ? <div className={classes.extra}>{extra}</div> : null}
            </header>
            <div className={classes.body}>{children}</div>
        </motion.section>
    );
}

export default GlassCardComponent;
