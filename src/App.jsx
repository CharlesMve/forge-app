import { VexelErrorBoundary } from './components/ErrorBoundary.jsx';
import { VexelAppInner } from './VexelApp.jsx';
import { Gate } from './app/Gate.jsx';
import { gateNow } from './lib/device.js';

const gate = gateNow(); // in a browser, or not on an iPhone

// ============================================================================
// DEFAULT EXPORT WRAPPED IN ERROR BOUNDARY
// ============================================================================
export default function App() {
  return (
    <VexelErrorBoundary>
      {gate ? <Gate gate={gate} /> : <VexelAppInner />}
    </VexelErrorBoundary>
  );
}
