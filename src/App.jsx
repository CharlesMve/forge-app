import { ForgeErrorBoundary } from './components/ErrorBoundary.jsx';
import { ForgeAppInner } from './ForgeApp.jsx';

// ============================================================================
// DEFAULT EXPORT WRAPPED IN ERROR BOUNDARY
// ============================================================================
export default function App() {
  return (
    <ForgeErrorBoundary>
      <ForgeAppInner />
    </ForgeErrorBoundary>
  );
}
