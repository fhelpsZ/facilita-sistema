import { Plus } from 'lucide-react';
import EmergencyWorkspace from './components/EmergencyWorkspace';
import './triage.css';

export default function App() {
  return (
    <div className="triage-shell">
      <a href="#main" className="skip-link">Ir para triagem</a>
      <header className="triage-topbar">
        <div className="triage-topbar-inner">
          <div className="triage-brand">
            <span className="triage-brand-icon"><Plus size={20} strokeWidth={3} aria-hidden="true" /></span>
            <span>facilita<span className="triage-brand-dot">.</span></span>
          </div>
          <span className="triage-mode">Ambiente demonstrativo</span>
        </div>
      </header>
      <main id="main" className="triage-main">
        <EmergencyWorkspace />
      </main>
    </div>
  );
}
