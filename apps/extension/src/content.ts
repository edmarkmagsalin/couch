import { PORT_NAME, type FromTab, type ToTab } from './messages';
import { watchVideo } from './video';

/** Added to the tab the person chose. It has no token: the service worker talks to Supabase. */
function start() {
  let port: chrome.runtime.Port | null = null;
  let stopped = false;
  const post = (message: FromTab) => port?.postMessage(message);

  // The video is found before the first connection, so its title waits.
  let title = '';
  const sendTitle = () => {
    if (!port || !title) return;
    post({ type: 'media', title });
    title = '';
  };

  const video = watchVideo({
    onAction: (action, timestamp) => post({ type: 'action', action, timestamp }),
    onVolume: (volume) => post({ type: 'volume', volume }),
    onMedia: (next) => {
      title = next;
      sendTitle();
    },
  });

  const onVisible = () => {
    if (!document.hidden) post({ type: 'resume' });
  };

  function stop() {
    stopped = true;
    video.stop();
    document.removeEventListener('visibilitychange', onVisible);
    port?.disconnect();
    delete window.couchSync;
  }

  function connect() {
    // `id` is gone once the extension is reloaded or removed.
    if (stopped || !chrome.runtime?.id) return stop();
    port = chrome.runtime.connect({ name: PORT_NAME });
    port.onMessage.addListener((message: ToTab) => {
      if (message.type === 'stop') stop();
      else if (message.type === 'apply') video.apply(message.state);
      else if (message.type === 'hello') post({ type: 'ready', state: video.getState() });
      else if (message.type === 'set-volume') video.setVolume(message.volume);
      else post({ type: 'report', id: message.id, state: video.getState(), volume: video.getVolume() });
    });
    // The service worker restarted: connect again.
    port.onDisconnect.addListener(() => {
      port = null;
      if (!stopped) setTimeout(connect, 1_000);
    });
    post({ type: 'ready', state: video.getState() });
    post({ type: 'volume', volume: video.getVolume() });
    sendTitle();
  }

  document.addEventListener('visibilitychange', onVisible);
  connect();
}

declare global {
  interface Window {
    couchSync?: boolean;
  }
}

if (!window.couchSync) {
  window.couchSync = true;
  start();
}
