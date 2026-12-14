import { LITE } from '../lite';
import { RemoteClient } from '../remote/client';
import { RemoteBar, useRemoteHost } from './Remote';
import { useStore } from '../state/store';
import { Effects } from './Effects';
import { Looks } from './Looks';
import { Panel } from './Panel';
import { Preview } from './Preview';
import { TopBar } from './TopBar';

/** Die Webseite /kellerlicht ist immer die Fernbedienung der laufenden Laptop-App. */
const remoteClient = LITE ? new RemoteClient(location.origin + location.pathname) : null;
remoteClient?.start();

export function App() {
  useRemoteHost();
  const toast = useStore((s) => s.toast);
  const preview3d = useStore((s) => s.preview3d);
  return (
    <div className={`app ${LITE ? 'lite' : preview3d ? '' : 'no3d'} ${remoteClient ? 'remote' : ''}`}>
      <TopBar />
      {remoteClient && <RemoteBar client={remoteClient} />}
      <main className="body">
        <div className="main-col">
          <Preview />
          <Looks />
          <Effects />
        </div>
        <Panel />
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
