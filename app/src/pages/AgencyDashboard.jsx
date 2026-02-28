import { useApp } from '../App'
import {
    STATE_META,
    STATES,
    degradeCreditHealth,
    degradeIdentityIntegrity,
    simulateSettlement,
    deriveState,
    generateSignals,
    computeEarlyWarnings,
} from '../engine/RiskEngine'

export default function AgencyDashboard() {
    const { agency, setAgency } = useApp()
    const meta = STATE_META[agency.state]

    const totalExposure = agency.eOpen + agency.eClosed + agency.ePendingSettlement
    const pipelinePercents = {
        open: totalExposure > 0 ? (agency.eOpen / totalExposure) * 100 : 0,
        closed: totalExposure > 0 ? (agency.eClosed / totalExposure) * 100 : 0,
        pending: totalExposure > 0 ? (agency.ePendingSettlement / totalExposure) * 100 : 0,
    }

    const signals = generateSignals(agency)
    const warnings = computeEarlyWarnings(agency)

    function reset(ch, ii) {
        setAgency(prev => {
            const state = deriveState(ch, ii)
            const isVuln = state === STATES.VULNERABLE
            const updated = {
                ...prev,
                creditHealth: ch,
                identityIntegrity: ii,
                eOpen: isVuln ? 5000 : 20000,
                eClosed: isVuln ? 3000 : 10000,
                ePendingSettlement: isVuln ? 2000 : 7500,
                eSettled: 0,
                v30: isVuln ? 40000 : 85000,
                activeLimit: 50000,
                totalLimit: 50000,
            }
            updated.state = state
            updated.tierMultiplier = updated.state === STATES.TRUSTED ? 1 : updated.state === STATES.VULNERABLE ? 0.5 : updated.state === STATES.COMPROMISED ? 1 : 0
            updated.activeLimitEffective = Math.round(updated.activeLimit * updated.tierMultiplier)
            updated.availableToBook = Math.max(0, updated.activeLimitEffective - (updated.eOpen + updated.eClosed + updated.ePendingSettlement))
            updated.utilization = Math.round(((updated.eOpen + updated.eClosed + updated.ePendingSettlement) / updated.totalLimit) * 100)
            updated.events = [
                { timestamp: new Date().toISOString(), type: 'RESET', detail: `Demo reset → CH ${ch}, II ${ii}. State: ${updated.state}.` },
                ...prev.events,
            ]
            return updated
        })
    }

    return (
        <main className="page">
            {/* ── System Header ── */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div>
                    <h1 className="page-title" style={{ marginBottom: 4 }}>Agency Risk Dashboard</h1>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        Adaptive Dual-State Risk Intelligence System — Real-time monitoring
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                    <span className="feature-tag realtime">⚡ Real-Time</span>
                    <span className="feature-tag engine">🔄 Dual-State</span>
                    <span className="feature-tag ai">🧠 Adaptive</span>
                </div>
            </div>

            {/* ── Hero Metric Card ── */}
            <div className="hero-card" style={{ borderLeft: `3px solid ${meta.color}` }}>
                <div className="hero-left">
                    <div className="hero-label">Available to Book</div>
                    <div className="hero-value">${agency.availableToBook.toLocaleString()}</div>
                    <div className="hero-sub">
                        Active Limit: ${agency.activeLimitEffective.toLocaleString()} / ${agency.totalLimit.toLocaleString()}
                        {agency.tierMultiplier < 1 ? ` · M_tier: ${agency.tierMultiplier}` : ''}
                    </div>
                </div>
                <div className="hero-right">
                    <div className="status-badge" style={{ background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}30` }}>
                        <span className="pulse" style={{ background: meta.color }} />
                        {meta.label}
                    </div>
                    <div className="hero-scores">
                        <span>CH: <strong style={{ color: agency.creditHealth > 0.7 ? 'var(--accent-green)' : 'var(--accent-amber)' }}>{agency.creditHealth.toFixed(2)}</strong></span>
                        <span style={{ margin: '0 8px', color: 'var(--text-muted)' }}>|</span>
                        <span>II: <strong style={{ color: agency.identityIntegrity > 0.7 ? 'var(--accent-green)' : 'var(--accent-amber)' }}>{agency.identityIntegrity.toFixed(2)}</strong></span>
                    </div>
                </div>
            </div>

            {/* ── Two-column layout ── */}
            <div className="dashboard-grid">
                {/* Left Column */}
                <div className="dashboard-left">

                    {/* ── Early Warnings Panel ── */}
                    {warnings.length > 0 && (
                        <div className="card ewi-panel">
                            <div className="card-title">⚠️ Early Warning Indicators</div>
                            {warnings.map(w => (
                                <div key={w.id} className={`ewi-item ${w.severity}`}>
                                    <span className="ewi-icon">{w.icon}</span>
                                    <div className="ewi-content">
                                        <div className="ewi-title">{w.title}</div>
                                        <div className="ewi-detail">{w.detail}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ── Exposure Pipeline ── */}
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>Rolling Exposure Pipeline</div>
                            <span className="feature-tag engine">Layer 3</span>
                        </div>
                        <div className="pipeline-bar">
                            <div className="segment open" style={{ width: `${pipelinePercents.open}%` }} title="E_OPEN">
                                {pipelinePercents.open > 15 && `$${(agency.eOpen / 1000).toFixed(0)}k`}
                            </div>
                            <div className="segment closed" style={{ width: `${pipelinePercents.closed}%` }} title="E_CLOSED">
                                {pipelinePercents.closed > 15 && `$${(agency.eClosed / 1000).toFixed(0)}k`}
                            </div>
                            <div className="segment pending" style={{ width: `${pipelinePercents.pending}%` }} title="E_PENDING">
                                {pipelinePercents.pending > 15 && `$${(agency.ePendingSettlement / 1000).toFixed(0)}k`}
                            </div>
                        </div>
                        <div className="pipeline-legend">
                            <span><span className="dot open" /> E_OPEN ${agency.eOpen.toLocaleString()}</span>
                            <span><span className="dot closed" /> E_CLOSED ${agency.eClosed.toLocaleString()}</span>
                            <span><span className="dot pending" /> E_PENDING ${agency.ePendingSettlement.toLocaleString()}</span>
                        </div>
                    </div>

                    {/* ── Proving Window ── */}
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>Capacity Restoration — Proving Window</div>
                            <span className="feature-tag policy">k=3 Cycles</span>
                        </div>
                        <p className="card-desc">
                            Complete {agency.provingCycles.length} consecutive settlement cycles without disputes to restore full capacity.
                        </p>
                        <div className="proving-steps">
                            {agency.provingCycles.map(c => (
                                <div
                                    key={c.cycle}
                                    className={`proving-step ${c.status === 'settled' ? 'done' : c.status === 'in-progress' ? 'active' : 'pending'}`}
                                >
                                    <div className="step-circle">
                                        {c.status === 'settled' ? '✓' : c.status === 'in-progress' ? '↻' : c.cycle}
                                    </div>
                                    <div className="step-label">
                                        Cycle {c.cycle}{c.status === 'in-progress' && c.endsDate ? ` — ${c.endsDate}` : ''}
                                        <div className="step-sub">{c.status === 'settled' ? 'Settled ✓' : c.status === 'in-progress' ? 'In Progress' : 'Pending'}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ── 30-Day Volume ── */}
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>Throughput Cap (T_MAX)</div>
                            <span className="feature-tag engine">30-Day Rolling</span>
                        </div>
                        <div className="throughput-gauge">
                            <div className="throughput-fill" style={{ width: `${Math.min(100, (agency.v30 / agency.tMax) * 100)}%` }}>
                                {(agency.v30 / agency.tMax * 100).toFixed(0)}%
                            </div>
                        </div>
                        <div className="pipeline-legend">
                            <span>Used: ${agency.v30.toLocaleString()}</span>
                            <span>T_max: ${agency.tMax.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* Right Column */}
                <div className="dashboard-right">

                    {/* ── 5 Signal Domains ── */}
                    <div className="card signal-domains-panel">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>🛡️ Signal Ingestion Layer</div>
                            <span className="feature-tag ml">Layer 1</span>
                        </div>
                        <p className="card-desc">
                            Real-time signals across 5 domains driving CH and II scores.
                        </p>
                        {Object.values(signals).map(domain => (
                            <div key={domain.domain} className="signal-domain">
                                <div className="signal-domain-header">
                                    <span className="signal-domain-icon">{domain.icon}</span>
                                    <span className="signal-domain-name">{domain.domain}</span>
                                </div>
                                <div className="signal-list">
                                    {domain.signals.map(sig => (
                                        <div key={sig.name} className={`signal-item ${sig.status}`}>
                                            <span className="signal-name">{sig.name}</span>
                                            <span className={`signal-value ${sig.status}`}>
                                                {sig.raw ? sig.value : (sig.value * 100).toFixed(0) + '%'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* ── Recent Activity ── */}
                    <div className="card">
                        <div className="card-title">Recent Activity</div>
                        {agency.events.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No events yet. Try the scenario buttons below.</p>}
                        <div className="event-log">
                            {agency.events.slice(0, 8).map((ev, i) => (
                                <div key={i} className="event-item">
                                    <span className={`event-badge ${ev.type === 'STATE_CHANGE' ? 'orange' : ev.type === 'SETTLEMENT' ? 'green' : ev.type === 'BOOKING_APPROVED' ? 'blue' : 'gray'}`}>
                                        {ev.type.replace(/_/g, ' ')}
                                    </span>
                                    <span className="event-detail">{ev.detail}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Scenario Controls ── */}
            <div className="scenario-panel">
                <h3>🎮 Live Demo — State Transitions</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
                    Simulate Credit Health & Identity Integrity changes to see the Dual-State Risk Model respond in real time.
                </p>
                <div className="scenario-buttons">
                    <button className="scenario-btn" onClick={() => setAgency(prev => degradeCreditHealth(prev, 0.55))}>
                        📉 Degrade CH → 0.55
                    </button>
                    <button className="scenario-btn" onClick={() => setAgency(prev => degradeIdentityIntegrity(prev, 0.40))}>
                        🛡️ Compromise II → 0.40
                    </button>
                    <button className="scenario-btn" onClick={() => setAgency(prev => simulateSettlement(prev, 5000))}>
                        ✅ Settle $5,000
                    </button>
                    <button className="scenario-btn" onClick={() => reset(0.92, 0.95)}>🟢 TRUSTED</button>
                    <button className="scenario-btn" onClick={() => reset(0.55, 0.95)}>🟡 VULNERABLE</button>
                    <button className="scenario-btn" onClick={() => reset(0.92, 0.40)}>🔵 COMPROMISED</button>
                    <button className="scenario-btn" onClick={() => reset(0.40, 0.35)}>🔴 QUARANTINE</button>
                </div>
            </div>
        </main>
    )
}
