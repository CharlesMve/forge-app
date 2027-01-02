import { VexelErrorBoundary } from './components/ErrorBoundary.jsx';
import { VexelAppInner } from './VexelApp.jsx';
import { Gate } from './app/Gate.jsx';
import { Switching } from './app/Switching.jsx';
import { gateNow } from './lib/device.js';
import { moving } from './lib/google.js';

const gate = gateNow(); // in a browser, or not on an iPhone
const going = moving(); // halfway to another account

// ============================================================================
// DEFAULT EXPORT WRAPPED IN ERROR BOUNDARY
// ============================================================================
export default function App() {
  return (
    <VexelErrorBoundary>
      {gate ? <Gate gate={gate} /> : going ? <Switching /> : <VexelAppInner />}
    </VexelErrorBoundary>
  );
}
