import { useState, type ChangeEvent } from 'react';
import { IconDownload, IconUpload } from '../components/Icons';
import { TWIN_CONFIG_LIST } from '../engine/config';
import { parseHealthJson, parseLogsCsv } from '../engine/importers';
import { useTwinStore } from '../store/useTwinStore';

export function SettingsScreen() {
  const logs = useTwinStore((s) => s.logs);
  const preferences = useTwinStore((s) => s.preferences);
  const calibration = useTwinStore((s) => s.calibration);
  const aiStatus = useTwinStore((s) => s.aiStatus);
  const setTheme = useTwinStore((s) => s.setTheme);
  const setUnits = useTwinStore((s) => s.setUnits);
  const loadSeededDemo = useTwinStore((s) => s.loadSeededDemo);
  const importLogs = useTwinStore((s) => s.importLogs);
  const deleteAllData = useTwinStore((s) => s.deleteAllData);
  const startTour = useTwinStore((s) => s.startTour);
  const reopenOnboarding = useTwinStore((s) => s.reopenOnboarding);
  const refreshAiStatus = useTwinStore((s) => s.refreshAiStatus);

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportStatus(null);
    try {
      const text = await file.text();
      const result = file.name.toLowerCase().endsWith('.csv')
        ? parseLogsCsv(text)
        : parseHealthJson(text);
      await importLogs(result.logs, 'merge');
      const warnText = result.warnings.length > 0 ? ` (${result.warnings.join(' ')})` : '';
      setImportStatus(`Imported ${result.logs.length} day(s) from ${file.name}${warnText}.`);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Could not import file. Verify CSV headers or JSON structure.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      units: preferences.units,
      logs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bodyverse-twin-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <section className="panel-section">
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Settings, Data &amp; Model Transparency</h1>
        <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
          All logs stay local in your browser&apos;s IndexedDB storage. Nothing is uploaded to external servers.
        </p>

        <div className="field-grid">
          <div className="field-label">
            <span>Theme</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className={preferences.theme === 'light' ? 'btn-primary' : 'icon-btn'}
                onClick={() => void setTheme('light')}
              >
                Light plate
              </button>
              <button
                type="button"
                className={preferences.theme === 'dark' ? 'btn-primary' : 'icon-btn'}
                onClick={() => void setTheme('dark')}
              >
                Night plate
              </button>
            </div>
          </div>

          <div className="field-label">
            <span>Units</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className={preferences.units === 'metric' ? 'btn-primary' : 'icon-btn'}
                onClick={() => void setUnits('metric')}
              >
                Metric (kg, L)
              </button>
              <button
                type="button"
                className={preferences.units === 'imperial' ? 'btn-primary' : 'icon-btn'}
                onClick={() => void setUnits('imperial')}
              >
                Imperial (lb, oz)
              </button>
            </div>
          </div>
        </div>

        {/* Data Import / Export / Demo / Delete */}
        <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap', paddingTop: '0.25rem' }}>
          <button type="button" className="btn-primary" onClick={() => void loadSeededDemo()}>
            Load 30-day exam-season demo
          </button>

          <button type="button" className="icon-btn" onClick={startTour}>
            Replay 90s judge tour
          </button>

          <button type="button" className="icon-btn" onClick={reopenOnboarding}>
            Replay quick setup
          </button>

          <label className="icon-btn" style={{ cursor: 'pointer' }}>
            <IconUpload size={16} />
            <span>Import CSV / Apple Health JSON</span>
            <input
              type="file"
              accept=".csv,.json,application/json,text/csv"
              className="sr-only"
              onChange={(e) => void handleFileUpload(e)}
            />
          </label>

          <button type="button" className="icon-btn" onClick={handleExportJson} disabled={logs.length === 0}>
            <IconDownload size={16} />
            Export JSON ({logs.length} days)
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn-danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete all local data
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  void deleteAllData();
                  setConfirmDelete(false);
                }}
              >
                Confirm erase all
              </button>
              <button type="button" className="icon-btn" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>

        {importStatus ? (
          <div
            role="status"
            style={{
              padding: '0.65rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--signal-teal-soft)',
              color: 'var(--signal-teal-ink)',
              fontSize: '0.88rem',
            }}
          >
            {importStatus}
          </div>
        ) : null}

        {importError ? (
          <div
            role="alert"
            style={{
              padding: '0.65rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--signal-red-soft)',
              color: 'var(--signal-red-ink)',
              fontSize: '0.88rem',
            }}
          >
            {importError}
          </div>
        ) : null}
      </section>

      {/* Personal Calibration & Local AI Status */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
        <section className="panel-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Personal Calibration</h2>
            <span className="estimate-tag">{calibration.confidence} confidence</span>
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>{calibration.summary}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem', fontSize: '0.85rem' }}>
            {[
              ['Sleep sensitivity', calibration.sleepSensitivity],
              ['Caffeine sensitivity', calibration.caffeineSensitivity],
              ['Stress sensitivity', calibration.stressSensitivity],
              ['Training strain', calibration.trainingStrainSensitivity],
            ].map(([label, val]) => (
              <div key={String(label)} style={{ padding: '0.55rem', background: 'var(--bg-paper)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ color: 'var(--ink-subtle)', fontSize: '0.76rem' }}>{label}</div>
                <div className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {Number(val).toFixed(2)}x
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Optional Local Model Status</h2>
            <button type="button" className="icon-btn" onClick={() => void refreshAiStatus()}>
              Re-check
            </button>
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            The pure TypeScript engine is the single source of truth; optional local models only assist with text parsing and grounded Q&amp;A.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.86rem' }}>
            <div>
              <strong>Active adapter:</strong>{' '}
              {aiStatus.activeAdapter === 'ollama'
                ? `Ollama (${aiStatus.ollamaModel})`
                : 'Deterministic Templates (no model required)'}
            </div>
            <div>
              <strong>Local Ollama (localhost:11434):</strong>{' '}
              {aiStatus.ollamaAvailable ? `Connected (${aiStatus.ollamaModel})` : 'Not detected'}
            </div>
            <div>
              <strong>In-browser WebGPU (WebLLM):</strong>{' '}
              {aiStatus.webgpuSupported ? 'WebGPU available (on-demand)' : 'Not supported in this browser'}
            </div>
          </div>
        </section>
      </div>

      {/* How the twin thinks */}
      <section className="panel-section">
        <div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>How the twin thinks</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
            Every coefficient and time constant (&tau;) used by the state-space engine, with its
            physiological rationale.
          </p>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.86rem',
              textAlign: 'left',
            }}
          >
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-strong)' }}>
                <th style={{ padding: '0.5rem 0.6rem' }}>Parameter</th>
                <th style={{ padding: '0.5rem 0.6rem' }}>Value</th>
                <th style={{ padding: '0.5rem 0.6rem' }}>Time constant</th>
                <th style={{ padding: '0.5rem 0.6rem' }}>Physiological rationale</th>
              </tr>
            </thead>
            <tbody>
              {TWIN_CONFIG_LIST.map((spec) => (
                <tr key={spec.key} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                  <td style={{ padding: '0.55rem 0.6rem', fontWeight: 600 }}>{spec.label}</td>
                  <td className="numeral" style={{ padding: '0.55rem 0.6rem', whiteSpace: 'nowrap' }}>
                    {spec.value} <span style={{ color: 'var(--ink-subtle)' }}>{spec.unit}</span>
                  </td>
                  <td className="numeral" style={{ padding: '0.55rem 0.6rem', whiteSpace: 'nowrap' }}>
                    {spec.timeConstantDays ? `${spec.timeConstantDays} d` : 'Instant'}
                  </td>
                  <td style={{ padding: '0.55rem 0.6rem', color: 'var(--ink-muted)' }}>
                    {spec.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
