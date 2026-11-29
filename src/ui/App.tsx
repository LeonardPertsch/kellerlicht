import { useStore } from '../state/store';
import { Effects } from './Effects';
import { Looks } from './Looks';
import { Panel } from './Panel';
import { Preview } from './Preview';
import { TopBar } from './TopBar';

export function App() {
  const toast = useStore((s) => s.toast);
  const preview3d = useStore((s) => s.preview3d);
  return (
    <div className={`app ${preview3d ? '' : 'no3d'}`}>
      <TopBar />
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
