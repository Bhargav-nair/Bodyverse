import { BodyPlate } from '../components/BodyPlate';
import { SystemDetailPanel } from '../components/SystemDetailPanel';
import { TimeScrubber } from '../components/TimeScrubber';
import { VitalsStrip } from '../components/VitalsStrip';
import { useTwinStore } from '../store/useTwinStore';

export function TwinScreen() {
  const logs = useTwinStore((s) => s.logs);
  const timeline = useTwinStore((s) => s.timeline);
  const selectedSystem = useTwinStore((s) => s.selectedSystem);
  const viewMode = useTwinStore((s) => s.viewMode);
  const selectedDayOffset = useTwinStore((s) => s.selectedDayOffset);
  const setSelectedSystem = useTwinStore((s) => s.setSelectedSystem);
  const setViewMode = useTwinStore((s) => s.setViewMode);
  const setDayOffset = useTwinStore((s) => s.setDayOffset);
  const setScreen = useTwinStore((s) => s.setScreen);
  const loadSeededDemo = useTwinStore((s) => s.loadSeededDemo);

  const latestIndex = Math.max(0, logs.length - 1);
  const activeIndex = Math.min(
    Math.max(0, latestIndex + selectedDayOffset),
    Math.max(0, timeline.length - 1),
  );
  const snapshot = timeline[activeIndex];
  const baselineSnapshot = timeline[latestIndex];

  if (!snapshot) {
    return (
      <section className="panel-section" aria-label="Empty twin state">
        <h1 style={{ fontSize: '1.35rem' }}>No daily logs yet</h1>
        <p style={{ color: 'var(--ink-muted)' }}>
          Load the 30-day exam-season demo persona to inspect how sleep debt and habits propagate
          through your systems, or log your first day manually.
        </p>
        <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-primary" onClick={() => void loadSeededDemo()}>
            Load 30-day demo persona
          </button>
          <button type="button" className="icon-btn" onClick={() => setScreen('today')}>
            Log today manually
          </button>
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <TimeScrubber
        timeline={timeline}
        loggedCount={logs.length}
        selectedOffset={selectedDayOffset}
        onChangeOffset={setDayOffset}
      />
      <VitalsStrip snapshot={snapshot} />
      <div className="twin-workspace">
        <BodyPlate
          snapshot={snapshot}
          baselineSnapshot={baselineSnapshot}
          selectedSystem={selectedSystem}
          viewMode={viewMode}
          onSelectSystem={setSelectedSystem}
          onChangeViewMode={setViewMode}
        />
        <SystemDetailPanel
          snapshot={snapshot}
          selectedSystem={selectedSystem}
          viewMode={viewMode}
          onJumpToToday={() => setScreen('today')}
          onJumpToWhy={() => setScreen('why')}
        />
      </div>
    </div>
  );
}
