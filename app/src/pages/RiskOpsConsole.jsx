import { useMemo, useState } from 'react'
import { useApp } from '../App'
import {
    STATES, STATE_META,
    computePlatformMetrics,
    generatePortfolio,
} from '../engine/RiskEngine'

export default function RiskOpsConsole() {
    const { portfolio, setPortfolio } = useApp()
    const [hoveredDot, setHoveredDot] = useState(null)
    const [activeTab, setActiveTab] = useState('overview')

    const metrics = useMemo(() => computePlatformMetrics(portfolio), [portfolio])

    // Sorted by EL descending for Top 10
    const top10 = useMemo(() => {
        return [...portfolio]
            .map(a => {
                const ead = a.eOpen + a.eClosed + a.ePendingSettlement
                const pd = Math.max(0.005, 1 - a.creditHealth)
                const lgd = 0.40
                const el = pd * lgd * ead
                return { ...a, ead, el: Math.round(el) }
            })
            .sort((a, b) => b.el - a.el)
            .slice(0, 10)
    }, [portfolio])

    // Recent transitions (mock)
    const transitions = useMemo(() => {
        return portfolio
            .filter(a => a.state !== STATES.TRUSTED)
            .slice(0, 8)
            .map(a => ({
                name: a.name,
                state: a.state,
                detail: a.state === STATES.VULNERABLE
                    ? `Credit Health degraded to ${a.creditHealth.toFixed(2)}. Velocity skew detected.`
                    : a.state === STATES.COMPROMISED
                        ? `Identity Integrity dropped to ${a.identityIntegrity.toFixed(2)}. Behavioral entropy anomaly.`
                        : `CH: ${a.creditHealth.toFixed(2)}, II: ${a.identityIntegrity.toFixed(2)}. Hard freeze applied.`,
                time: new Date(Date.now() - Math.random() * 86400000).toLocaleString(),
            }))
    }, [portfolio])

    function refreshPortfolio() {
        setPortfolio(generatePortfolio(30))
    }

    // Gauge rendering
    const solvencyPct = Math.round(metrics.solvencyUtilization * 100)
    const gaugeColor = solvencyPct > 85 ? 'var(--accent-red)' : solvencyPct > 60 ? 'var(--accent-amber)' : 'var(--accent-green)'

    return (
        <main className="page">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h1 className="page-title" style={{ margin: 0, marginBottom: 4 }}>Risk Operations Console</h1>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Portfolio-level risk management — ES optimization & capital governance</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="feature-tag engine">Layer 5-6</span>
                    <span className="feature-tag ml">ES Optimization</span>
                    <button className="btn btn-secondary btn-sm" onClick={refreshPortfolio}>
                        🔄 Refresh
                    </button>
                </div>
            </div>

            {/* ── Tabs ──────────────────────────────────────────────────────── */}
            <div className="tabs">
                <button className={`tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
                    Platform Overview
                </button>
                <button className={`tab ${activeTab === 'portfolio' ? 'active' : ''}`} onClick={() => setActiveTab('portfolio')}>
                    Portfolio Dynamics
                </button>
                <button className={`tab ${activeTab === 'matrix' ? 'active' : ''}`} onClick={() => setActiveTab('matrix')}>
                    Decision Matrix
                </button>
            </div>

            {activeTab === 'overview' && (
                <>
                    {/* ── Macro Solvency Row ────────────────────────────────────── */}
                    <div className="ops-grid" style={{ marginBottom: 20 }}>
                        {/* Capital Peg Gauge */}
                        <div className="card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <div className="card-title" style={{ marginBottom: 0 }}>Capital Peg Utilization</div>
                                <span className="feature-tag policy">ES Ratio</span>
                            </div>
                            <div className="gauge-container">
                                <div className="gauge-ring">
                                    <svg width="160" height="160" viewBox="0 0 160 160">
                                        <circle cx="80" cy="80" r="70" fill="none" stroke="var(--border)" strokeWidth="12" />
                                        <circle
                                            cx="80" cy="80" r="70"
                                            fill="none"
                                            stroke={gaugeColor}
                                            strokeWidth="12"
                                            strokeLinecap="round"
                                            strokeDasharray={`${solvencyPct * 4.4} 440`}
                                            style={{ transition: 'stroke-dasharray .8s var(--ease)' }}
                                        />
                                    </svg>
                                    <div className="gauge-label">
                                        <div className="gauge-value" style={{ color: gaugeColor }}>{solvencyPct}%</div>
                                        <div className="gauge-sub">of Capital Limit</div>
                                    </div>
                                </div>
                                <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                                    EL: ${metrics.totalEL.toLocaleString()} / ${metrics.solvencyLimit.toLocaleString()} ({`λ = ${metrics.lambda}`})
                                </div>
                            </div>
                        </div>

                        {/* Platform Summary */}
                        <div className="card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <div className="card-title" style={{ marginBottom: 0 }}>Platform Summary</div>
                                <span className="feature-tag graph">HHI Monitoring</span>
                            </div>
                            <div className="card-grid cols-2" style={{ gap: 16 }}>
                                <div className="stat-mini">
                                    <span className="stat-mini-label">Total Exposure</span>
                                    <span className="stat-mini-value">${(metrics.totalExposure / 1000).toFixed(0)}K</span>
                                </div>
                                <div className="stat-mini">
                                    <span className="stat-mini-label">Active Agencies</span>
                                    <span className="stat-mini-value">{metrics.agencyCount}</span>
                                </div>
                                <div className="stat-mini">
                                    <span className="stat-mini-label">HHI Index</span>
                                    <span className="stat-mini-value" style={{
                                        color: metrics.hhi > 0.15 ? 'var(--accent-red)' :
                                            metrics.hhi > 0.08 ? 'var(--accent-amber)' : 'var(--accent-green)'
                                    }}>{metrics.hhi.toFixed(4)}</span>
                                </div>
                                <div className="stat-mini">
                                    <span className="stat-mini-label">Working Capital</span>
                                    <span className="stat-mini-value">${(metrics.cPlatform / 1000000).toFixed(1)}M</span>
                                </div>
                            </div>

                            {/* State Distribution Mini */}
                            <div style={{ marginTop: 16 }}>
                                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 8 }}>
                                    State Distribution
                                </div>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    {Object.entries(metrics.stateDistribution).map(([state, count]) => (
                                        <div key={state} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: STATE_META[state].color }} />
                                            <span style={{ fontWeight: 600 }}>{count}</span>
                                            <span style={{ color: 'var(--text-muted)' }}>{state.slice(0, 4)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Top 10 EL Contributors ────────────────────────────────── */}
                    <div className="card" style={{ marginBottom: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>Top 10 Expected Loss Contributors</div>
                            <span className="feature-tag ml">PD × LGD × EAD</span>
                        </div>
                        <table className="el-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Agency</th>
                                    <th>State</th>
                                    <th>EAD</th>
                                    <th>Expected Loss</th>
                                    <th>CH</th>
                                    <th>II</th>
                                </tr>
                            </thead>
                            <tbody>
                                {top10.map((a, i) => (
                                    <tr key={a.id}>
                                        <td style={{ fontWeight: 700, color: 'var(--text-muted)' }}>{i + 1}</td>
                                        <td style={{ fontWeight: 600 }}>{a.name}</td>
                                        <td>
                                            <span className="status-badge" style={{
                                                background: `${STATE_META[a.state].color}12`,
                                                color: STATE_META[a.state].color,
                                                border: `1px solid ${STATE_META[a.state].color}25`,
                                                fontSize: 11, padding: '3px 8px',
                                            }}>
                                                {a.state}
                                            </span>
                                        </td>
                                        <td>${a.ead.toLocaleString()}</td>
                                        <td style={{ fontWeight: 700, color: 'var(--accent-red)' }}>
                                            ${a.el.toLocaleString()}
                                        </td>
                                        <td>{a.creditHealth.toFixed(2)}</td>
                                        <td>{a.identityIntegrity.toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* ── Recent State Transitions ──────────────────────────────── */}
                    <div className="card">
                        <div className="card-title">Recent State Transitions</div>
                        <ul className="feed-list">
                            {transitions.map((t, i) => (
                                <li className="feed-item" key={i}>
                                    <div className="feed-dot" style={{ background: STATE_META[t.state].color }} />
                                    <div>
                                        <div className="feed-text">
                                            <strong>{t.name}</strong> → {t.state}. {t.detail}
                                        </div>
                                        <div className="feed-time">{t.time}</div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </>
            )}

            {activeTab === 'portfolio' && (
                <>
                    {/* ── Dual-State Scatter Plot ────────────────────────────────── */}
                    <div className="card" style={{ marginBottom: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <div className="card-title" style={{ marginBottom: 0 }}>Dual-State Portfolio Map (CH × II)</div>
                            <span className="feature-tag graph">Euler Principle</span>
                        </div>
                        <div className="scatter-container" style={{ height: 400 }}>
                            {/* Quadrant labels */}
                            <div className="scatter-quadrant-label" style={{ top: 20, right: 20, color: 'var(--accent-green)' }}>TRUSTED</div>
                            <div className="scatter-quadrant-label" style={{ top: 20, left: 20, color: 'var(--accent-blue)' }}>COMPROMISED</div>
                            <div className="scatter-quadrant-label" style={{ bottom: 30, right: 20, color: 'var(--accent-amber)' }}>VULNERABLE</div>
                            <div className="scatter-quadrant-label" style={{ bottom: 30, left: 20, color: 'var(--accent-red)' }}>QUARANTINE</div>

                            {/* Axis dividers */}
                            <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', borderLeft: '1px dashed var(--border)', opacity: .5 }} />
                            <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', borderTop: '1px dashed var(--border)', opacity: .5 }} />

                            {/* Axis labels */}
                            <div className="scatter-axis-label x">Identity Integrity →</div>
                            <div className="scatter-axis-label" style={{
                                position: 'absolute', top: '50%', left: 8,
                                transform: 'rotate(-90deg) translateX(-50%)',
                                transformOrigin: '0 0',
                            }}>Credit Health →</div>

                            {/* Dots */}
                            {portfolio.map((a, i) => {
                                const ead = a.eOpen + a.eClosed + a.ePendingSettlement
                                const size = Math.max(8, Math.min(30, ead / 2000))
                                // II on x-axis, CH on y-axis (inverted because CSS top is 0)
                                const x = `${a.identityIntegrity * 90 + 5}%`
                                const y = `${(1 - a.creditHealth) * 90 + 5}%`
                                return (
                                    <div
                                        key={a.id}
                                        className="scatter-dot"
                                        style={{
                                            left: x,
                                            top: y,
                                            width: size,
                                            height: size,
                                            background: STATE_META[a.state].color,
                                            opacity: 0.8,
                                        }}
                                        onMouseEnter={() => setHoveredDot(a)}
                                        onMouseLeave={() => setHoveredDot(null)}
                                    />
                                )
                            })}

                            {/* Tooltip */}
                            {hoveredDot && (
                                <div className="tooltip" style={{ top: 10, right: 10 }}>
                                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{hoveredDot.name}</div>
                                    <div>State: {hoveredDot.state}</div>
                                    <div>CH: {hoveredDot.creditHealth.toFixed(2)} | II: {hoveredDot.identityIntegrity.toFixed(2)}</div>
                                    <div>EAD: ${(hoveredDot.eOpen + hoveredDot.eClosed + hoveredDot.ePendingSettlement).toLocaleString()}</div>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'matrix' && (
                <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <div className="card-title" style={{ marginBottom: 0 }}>Decision Orchestration Matrix</div>
                        <span className="feature-tag ai">PCDM Engine</span>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                        This matrix governs the exact system posture for any transaction, intersecting
                        Credit Health with Identity Integrity.
                    </p>
                    <table className="matrix-table">
                        <thead>
                            <tr>
                                <th>Credit Health</th>
                                <th>Identity Integrity</th>
                                <th>Prescribed Action</th>
                                <th>Systemic Threat</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td>✅ Approve (Fast Path)</td>
                                <td>None. Standard baseline.</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td>🛡️ Step-Up Verification</td>
                                <td>Credential sharing / Anomalous infrastructure</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td>🔒 Freeze & Manual Review</td>
                                <td>Account Takeover / Mule operation</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td>📊 Exposure Cap</td>
                                <td>Economic stagnation / Liquidity strain</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td>📊🛡️ Exposure Cap + Verification</td>
                                <td>Multi-vector deterioration (trust grooming)</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td>🔒 Freeze & Manual Review</td>
                                <td>Hijacked distressed account</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td><span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>HIGH</span></td>
                                <td>📉 Credit Contraction</td>
                                <td>Insolvency / Cash-flow collapse</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td><span style={{ color: 'var(--accent-amber)', fontWeight: 700 }}>MEDIUM</span></td>
                                <td>📉👤 Contraction + Manual Review</td>
                                <td>Desperate liquidity extraction</td>
                            </tr>
                            <tr>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td><span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>LOW</span></td>
                                <td>🚫 Quarantine (Hard Freeze)</td>
                                <td>Active Bust-Out / Default cascade</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}
        </main>
    )
}
