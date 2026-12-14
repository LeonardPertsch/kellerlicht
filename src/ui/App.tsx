import { LITE } from '../lite';
import { RemoteClient, sessionFromUrl } from '../remote/client';
import { RemoteBar, useRemoteHost } from './Remote';
import { useStore } from '../state/store';
import { Effects } from './Effects';
import { Looks } from './Looks';
import { Panel } from './Panel';
import { Preview } from './Preview';
import { TopBar } from './TopBar';

/** Website mit ?s=… im Link: als Fernbedienung der Laptop-App starten. */
const remoteSession = LITE ? sessionFromUrl() : null;
const remoteClient = remoteSession ? new RemoteClient(location.origin + location.pathname, remoteSession) : null;
remoteClient?.start();

export function App() {
  useRemoteHost();
  const toast = useStore((s) => s.toast);
  const preview3d = useStore((s) => s.preview3d);
  return (
    <div className={`app ${LITE ? 'lite' : preview3d ? '' : 'no3d'}`}>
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
