import { useEffect, useMemo, useSyncExternalStore } from 'react';

import type { createBufferSession } from './bufferSession';
import { createRadiusSearch } from './radiusSearch';

export function useRadiusSearch(location: ReturnType<typeof createBufferSession>) {
  const search = useMemo(() => createRadiusSearch(), []);
  const state = useSyncExternalStore(search.subscribe, search.getSnapshot, search.getSnapshot);

  useEffect(() => {
    function sync() {
      const { fix, radiusM, status } = location.getSnapshot();
      search.setArea(status === 'tracking' && fix ? {
        center: { latitude: fix.latitude, longitude: fix.longitude }, radiusM,
      } : null);
    }
    const unsubscribe = location.subscribe(sync);
    sync();
    return () => { unsubscribe(); search.setArea(null); };
  }, [location, search]);

  return { state, setFilter: search.setFilter, select: search.select, refresh: search.refresh };
}
