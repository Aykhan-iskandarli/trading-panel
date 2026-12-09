import {useStore} from 'journal/store/store.config';
import LoaderComponent from 'journal/core/shared/loader/loader.component';

// The journal's own full-page loader (its store's `loader` flag).
function JournalLoaderComponent() {
    const loader = useStore('loader');
    return loader ? <LoaderComponent/> : null;
}

export default JournalLoaderComponent;
