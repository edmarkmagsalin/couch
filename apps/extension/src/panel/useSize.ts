import { useEffect, useState } from 'react';
import { parseSize, type PanelSize, type Screen } from './size';

const KEY = 'couch-panel-size';

const readScreen = (): Screen => ({ width: window.innerWidth, height: window.innerHeight });

/** The saved size (one for every website) and the screen it has to fit. `null` while being read. */
export function useSize() {
  const [size, setSize] = useState<PanelSize | null>(null);
  const [screen, setScreen] = useState(readScreen);

  useEffect(() => {
    const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (KEY in changes) setSize(parseSize(changes[KEY]!.newValue));
    };
    const measure = () => setScreen(readScreen());
    chrome.storage.local.onChanged.addListener(follow);
    window.addEventListener('resize', measure);
    void chrome.storage.local.get(KEY).then((stored) => setSize(parseSize(stored[KEY])));
    return () => {
      chrome.storage.local.onChanged.removeListener(follow);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const save = (next: PanelSize) => {
    setSize(next);
    void chrome.storage.local.set({ [KEY]: next });
  };

  return { size, screen, preview: setSize, save };
}
