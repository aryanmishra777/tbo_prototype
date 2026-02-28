/**
 * Adaptive Dual-State Risk Intelligence Engine
 * Core simulation engine for the B2B Travel Risk prototype.
 *
 * Two independent axes:
 *   Credit Health (CH): Financial stability & repayment reliability (0.0 – 1.0)
 *   Identity Integrity (II): Authenticity of the actor (0.0 – 1.0)
 *
 * Global states derived from the CH × II matrix:
 *   TRUSTED      – CH High, II High
 *   VULNERABLE   – CH Low,  II High
 *   COMPROMISED  – CH High, II Low
 *   QUARANTINE   – CH Low,  II Low
 */

// ─── Constants ───────────────────────────────────────────────────────────────

export const STATES = {
  TRUSTED: 'TRUSTED',
  VULNERABLE: 'VULNERABLE',
  COMPROMISED: 'COMPROMISED',
  QUARANTINE: 'QUARANTINE',
};

export const STATE_META = {
  [STATES.TRUSTED]: { label: 'Good Standing', color: '#10b981', bg: '#ecfdf5' },
  [STATES.VULNERABLE]: { label: 'Capacity Limited', color: '#f59e0b', bg: '#fffbeb' },
  [STATES.COMPROMISED]: { label: 'Action Required – Verify ID', color: '#3b82f6', bg: '#eff6ff' },
  [STATES.QUARANTINE]: { label: 'Account Suspended', color: '#ef4444', bg: '#fef2f2' },
};

// Tier multipliers (M_tier) applied to the active limit
const TIER_MULTIPLIERS = {
  [STATES.TRUSTED]: 1.00,
  [STATES.VULNERABLE]: 0.50,
  [STATES.COMPROMISED]: 1.00,   // limit intact but gate locked until verification
  [STATES.QUARANTINE]: 0.00,
};

// Proving window: k = 3 consecutive settlement cycles
const K_CYCLES = 3;

// Variance spike freeze: > 3σ
const SIGMA_MULTIPLIER = 3;

// ─── Signal Domain Generators ────────────────────────────────────────────────
// Layer 1: 5 signal domains that feed CH and II

export function generateSignals(agency) {
  const ch = agency.creditHealth;
  const ii = agency.identityIntegrity;
  const util = agency.utilization / 100;

  return {
    financial: {
      domain: 'Financial',
      icon: '💰',
      signals: [
        { name: 'Settlement Timeliness', value: clamp(ch * 0.95 + jitter(0.05)), status: ch > 0.7 ? 'normal' : 'warning' },
        { name: 'Exposure Growth Rate', value: clamp(1 - util * 0.8 + jitter(0.1)), status: util > 0.75 ? 'critical' : util > 0.5 ? 'warning' : 'normal' },
        { name: 'Outstanding Exposure', value: `$${(agency.eOpen + agency.eClosed + agency.ePendingSettlement).toLocaleString()}`, status: util > 0.8 ? 'warning' : 'normal', raw: true },
        { name: 'Chargeback Frequency', value: clamp(ch * 0.9 + jitter(0.08)), status: ch < 0.5 ? 'critical' : 'normal' },
        { name: 'ADM History', value: ch > 0.7 ? 'Clean' : ch > 0.5 ? '2 pending' : '5 unresolved', status: ch > 0.7 ? 'normal' : 'warning', raw: true },
      ],
    },
    identity: {
      domain: 'Identity',
      icon: '🛡️',
      signals: [
        { name: 'Device Fingerprint', value: ii > 0.7 ? 'Consistent' : 'Novel device detected', status: ii > 0.7 ? 'normal' : 'critical', raw: true },
        { name: 'Login Consistency', value: clamp(ii * 0.95 + jitter(0.05)), status: ii > 0.7 ? 'normal' : 'warning' },
        { name: 'Session Entropy', value: clamp(1 - (1 - ii) * 1.5 + jitter(0.08)), status: ii < 0.5 ? 'critical' : ii < 0.7 ? 'warning' : 'normal' },
        { name: 'Behavioral Biometrics', value: clamp(ii * 0.92 + jitter(0.06)), status: ii > 0.7 ? 'normal' : 'warning' },
        { name: 'IP/ASN Consistency', value: ii > 0.8 ? 'Stable (AS15169)' : ii > 0.5 ? 'ASN shift detected' : 'Foreign ASN', status: ii > 0.7 ? 'normal' : 'critical', raw: true },
      ],
    },
    behavioral: {
      domain: 'Behavioral',
      icon: '📊',
      signals: [
        { name: 'Booking Timing Entropy', value: clamp((ch + ii) / 2 * 0.9 + jitter(0.08)), status: (ch + ii) / 2 > 0.7 ? 'normal' : 'warning' },
        { name: 'Destination Diversity', value: clamp(ii * 0.85 + jitter(0.1)), status: ii > 0.6 ? 'normal' : 'warning' },
        { name: 'Cancellation Velocity', value: clamp(ch * 0.9 + jitter(0.06)), status: ch < 0.5 ? 'critical' : 'normal' },
        { name: 'Behavioral Randomness', value: clamp(ii * 0.88 + jitter(0.07)), status: ii < 0.5 ? 'critical' : 'normal' },
      ],
    },
    counterparty: {
      domain: 'Counterparty',
      icon: '🔗',
      signals: [
        { name: 'Customer Dispute Correlation', value: clamp(ch * 0.85 + jitter(0.1)), status: ch < 0.6 ? 'warning' : 'normal' },
        { name: 'Refund Loop Index', value: clamp((ch + ii) / 2 * 0.9 + jitter(0.08)), status: ch < 0.5 ? 'critical' : 'normal' },
        { name: 'Supplier Overlap Score', value: clamp(ii * 0.92 + jitter(0.05)), status: ii < 0.5 ? 'warning' : 'normal' },
      ],
    },
    graph: {
      domain: 'Graph / Network',
      icon: '🕸️',
      signals: [
        { name: 'Network Centrality', value: clamp((ch + ii) / 2 * 0.88 + jitter(0.1)), status: 'normal' },
        { name: 'Shared Infrastructure', value: ii > 0.7 ? 'No overlaps' : ii > 0.5 ? '1 shared IP cluster' : '3 shared fingerprints', status: ii > 0.7 ? 'normal' : 'critical', raw: true },
        { name: 'Coordinated Anomaly', value: clamp(ii * 0.9 + jitter(0.07)), status: ii < 0.5 ? 'critical' : 'normal' },
      ],
    },
  };
}

function jitter(magnitude) {
  return (Math.random() - 0.5) * 2 * magnitude;
}

function clamp(v) {
  return parseFloat(Math.max(0, Math.min(1, v)).toFixed(2));
}

// ─── Early Warning Indicators ────────────────────────────────────────────────

export function computeEarlyWarnings(agency) {
  const warnings = [];
  const util = (agency.eOpen + agency.eClosed + agency.ePendingSettlement) / agency.totalLimit;
  const { mean, stdDev } = computeStats(agency.dailyHistory);

  // Velocity Skew
  const velocityRatio = agency.eOpen / Math.max(1, agency.ePendingSettlement + agency.eSettled);
  if (velocityRatio > 1.5) {
    warnings.push({
      id: 'velocity-skew',
      severity: velocityRatio > 3 ? 'critical' : 'warning',
      title: 'Velocity Skew Detected',
      detail: `Booking velocity (${velocityRatio.toFixed(1)}x) outpacing settlement rate. ΔE_OPEN > ΔE_SETTLED.`,
      icon: '⚡',
    });
  }

  // Limit Maxing
  if (util > 0.85) {
    warnings.push({
      id: 'limit-maxing',
      severity: util > 0.95 ? 'critical' : 'warning',
      title: 'Limit Maxing Alert',
      detail: `Utilization at ${(util * 100).toFixed(0)}%. Approaching 100% within billing cycle signals desperate liquidity extraction.`,
      icon: '📈',
    });
  }

  // Trust Grooming Signature
  if (agency.creditHealth > 0.9 && stdDev < mean * 0.1 && agency.v30 > agency.tMax * 0.7) {
    warnings.push({
      id: 'trust-grooming',
      severity: 'warning',
      title: 'Trust Grooming Pattern',
      detail: `Artificially consistent booking pattern (σ/μ = ${(stdDev / mean).toFixed(3)}). Possible trust grooming ahead of bust-out.`,
      icon: '🎭',
    });
  }

  // Throughput Pressure
  const throughputUtil = agency.v30 / agency.tMax;
  if (throughputUtil > 0.75) {
    warnings.push({
      id: 'throughput-pressure',
      severity: throughputUtil > 0.9 ? 'critical' : 'warning',
      title: 'Throughput Cap Pressure',
      detail: `30-day volume at ${(throughputUtil * 100).toFixed(0)}% of T_max ($${agency.tMax.toLocaleString()}). Approaching structural ceiling.`,
      icon: '🚧',
    });
  }

  return warnings;
}

// ─── Agent Swarm Simulation ──────────────────────────────────────────────────
// Layer 4: Contextual Swarm for Slow Path reasoning

const AGENTS = [
  { id: 'financial', name: 'Financial Agent', icon: '💰', focus: 'Settlement velocity, exposure derivative, liquidity strain' },
  { id: 'behavioral', name: 'Behavioral Agent', icon: '🧠', focus: 'Booking patterns, timing entropy, destination diversity' },
  { id: 'network', name: 'Network Agent', icon: '🕸️', focus: 'IP clustering, ASN analysis, shared infrastructure' },
  { id: 'counterparty', name: 'Counterparty Agent', icon: '🔗', focus: 'Refund linkages, dispute correlation, supplier overlap' },
  { id: 'benchmark', name: 'Benchmark Agent', icon: '📊', focus: 'Peer-cohort deviation, sector baselines, Z-score' },
  { id: 'critic', name: 'Critic Agent', icon: '⚔️', focus: 'Adversarial challenge — probes for hallucination, bias, optimistic assumptions' },
];

export function simulateAgentSwarm(agency, bookingAmount) {
  const ch = agency.creditHealth;
  const ii = agency.identityIntegrity;
  const util = (agency.eOpen + agency.eClosed + agency.ePendingSettlement) / agency.totalLimit;
  const { mean, stdDev } = computeStats(agency.dailyHistory);
  const sigmaDeviation = stdDev > 0 ? (bookingAmount - mean) / stdDev : 0;

  const agentResults = [];

  // Financial Agent
  const finConf = clamp(ch * 0.8 + (1 - util) * 0.2 + jitter(0.05));
  agentResults.push({
    ...AGENTS[0],
    confidence: finConf,
    verdict: finConf > 0.7 ? 'APPROVE' : finConf > 0.4 ? 'CAP' : 'FREEZE',
    reasoning: ch > 0.7
      ? `Settlement velocity stable. Exposure derivative within bounds (${(util * 100).toFixed(0)}% utilization). No liquidity strain detected.`
      : `Velocity skew detected: ΔE_OPEN outpacing ΔE_SETTLED. Utilization at ${(util * 100).toFixed(0)}%. Recommend exposure cap.`,
    latency: Math.round(30 + Math.random() * 40),
  });

  // Behavioral Agent
  const behConf = clamp(ii * 0.7 + (1 - Math.abs(sigmaDeviation) / 5) * 0.3 + jitter(0.05));
  agentResults.push({
    ...AGENTS[1],
    confidence: behConf,
    verdict: behConf > 0.7 ? 'APPROVE' : behConf > 0.4 ? 'VERIFY' : 'FREEZE',
    reasoning: ii > 0.7
      ? `Booking cadence matches historical baseline. Timing entropy within expected variance. Destination diversity: normal.`
      : `Behavioral entropy detected (σ-deviation: ${sigmaDeviation.toFixed(1)}). Session patterns deviate from 90-day baseline. Recommend step-up verification.`,
    latency: Math.round(45 + Math.random() * 55),
  });

  // Network Agent
  const netConf = clamp(ii * 0.85 + jitter(0.1));
  agentResults.push({
    ...AGENTS[2],
    confidence: netConf,
    verdict: netConf > 0.7 ? 'CLEAR' : netConf > 0.4 ? 'FLAG' : 'BLOCK',
    reasoning: ii > 0.7
      ? `No shared infrastructure with known bad actors. ASN consistent with historical baseline. IP geolocation: stable.`
      : `ASN shift detected (AS15169 → AS9498). IP distance: ${Math.round(50 + Math.random() * 2000)}mi from 90-day baseline. Possible ATO vector.`,
    latency: Math.round(60 + Math.random() * 80),
  });

  // Counterparty Agent
  const cpConf = clamp(ch * 0.6 + ii * 0.4 + jitter(0.08));
  agentResults.push({
    ...AGENTS[3],
    confidence: cpConf,
    verdict: cpConf > 0.7 ? 'CLEAR' : cpConf > 0.4 ? 'MONITOR' : 'FLAG',
    reasoning: ch > 0.6 && ii > 0.6
      ? `No circular refund linkages. Customer-level dispute correlation: 0.02 (baseline). Supplier overlap: clean.`
      : `Elevated refund loop index (${(1 - cpConf).toFixed(2)}). ${ch < 0.5 ? 'High dispute frequency with 3 downstream customers.' : 'Monitoring supplier concentration.'}`,
    latency: Math.round(55 + Math.random() * 65),
  });

  // Benchmark Agent
  const bmConf = clamp(ch * 0.75 + (1 - Math.max(0, sigmaDeviation) / 4) * 0.25 + jitter(0.06));
  agentResults.push({
    ...AGENTS[4],
    confidence: bmConf,
    verdict: bmConf > 0.7 ? 'WITHIN_NORM' : bmConf > 0.4 ? 'DEVIANT' : 'OUTLIER',
    reasoning: ch > 0.6
      ? `Z_cohort = ${(Math.random() * 1.5).toFixed(2)}σ. Exposure derivative within peer cohort (${agency.name} vs. similar-size agencies). No peer-relative anomaly.`
      : `Z_cohort = ${(2 + Math.random() * 2).toFixed(2)}σ. Agency exposure growth ${((1 - ch) * 200).toFixed(0)}% above cohort median. Peer-relative deviation flagged.`,
    latency: Math.round(40 + Math.random() * 50),
  });

  // Critic Agent (adversarial)
  const criticConf = clamp((finConf + behConf + netConf + cpConf + bmConf) / 5 - 0.1 + jitter(0.1));
  const domainAgentAvg = (finConf + behConf + netConf + cpConf + bmConf) / 5;
  agentResults.push({
    ...AGENTS[5],
    confidence: criticConf,
    verdict: criticConf > 0.65 ? 'CONCUR' : criticConf > 0.4 ? 'CHALLENGE' : 'VETO',
    reasoning: criticConf > 0.65
      ? `Adversarial probe complete. No hallucination detected in domain agent outputs. Consensus confidence (${(domainAgentAvg * 100).toFixed(0)}%) exceeds challenge threshold. Concurring with swarm decision.`
      : `CHALLENGE: Domain agents show optimistic assumptions. Financial Agent confidence (${(finConf * 100).toFixed(0)}%) diverges from Network Agent (${(netConf * 100).toFixed(0)}%). Probing for bias — ${ii < 0.6 ? 'Identity signals weak but financial signals strong: possible ATO with groomed history.' : 'Velocity and peer metrics show conflicting signals.'}`,
    latency: Math.round(70 + Math.random() * 90),
  });

  // Compute swarm consensus
  const approveVotes = agentResults.filter(a => ['APPROVE', 'CLEAR', 'WITHIN_NORM', 'CONCUR'].includes(a.verdict)).length;
  const totalLatency = Math.max(...agentResults.map(a => a.latency));
  const avgConfidence = domainAgentAvg;

  return {
    agents: agentResults,
    consensus: approveVotes >= 4 ? 'APPROVE' : approveVotes >= 2 ? 'ESCALATE' : 'DENY',
    consensusConfidence: clamp(avgConfidence),
    totalLatency,
    approveVotes,
    denyVotes: 6 - approveVotes,
  };
}

// ─── Helper: Derive state from CH & II ───────────────────────────────────────

export function deriveState(creditHealth, identityIntegrity) {
  const chHigh = creditHealth >= 0.70;
  const iiHigh = identityIntegrity >= 0.70;

  if (chHigh && iiHigh) return STATES.TRUSTED;
  if (!chHigh && iiHigh) return STATES.VULNERABLE;
  if (chHigh && !iiHigh) return STATES.COMPROMISED;
  return STATES.QUARANTINE;
}

// ─── Default Agency Factory ─────────────────────────────────────────────────

let _id = 0;

export function createAgency(overrides = {}) {
  _id += 1;
  const defaults = {
    id: `AG-${String(_id).padStart(4, '0')}`,
    name: `Agency ${_id}`,

    // Credit Health inputs
    creditHealth: 0.92,
    identityIntegrity: 0.95,

    // Exposure windows
    eOpen: 20000,
    eClosed: 10000,
    ePendingSettlement: 7500,
    eSettled: 0,

    // Limits
    totalLimit: 50000,
    activeLimit: 50000,

    // Throughput
    v30: 85000,
    tMax: 100000,

    // Proving window
    provingCycles: [
      { cycle: 1, status: 'settled' },
      { cycle: 2, status: 'in-progress', endsDate: 'Nov 30' },
      { cycle: 3, status: 'pending' },
    ],

    // Historical daily booking volumes (90-day window for variance calc)
    dailyHistory: generateDailyHistory(90, 5000, 1200),

    // Settlement history
    settlementHistory: [],

    // Event log
    events: [],
  };

  const agency = { ...defaults, ...overrides };
  agency.state = deriveState(agency.creditHealth, agency.identityIntegrity);
  agency.tierMultiplier = TIER_MULTIPLIERS[agency.state];
  agency.activeLimitEffective = Math.round(agency.activeLimit * agency.tierMultiplier);
  agency.availableToBook = Math.max(0, agency.activeLimitEffective - (agency.eOpen + agency.eClosed + agency.ePendingSettlement));
  agency.utilization = agency.totalLimit > 0
    ? Math.round(((agency.eOpen + agency.eClosed + agency.ePendingSettlement) / agency.totalLimit) * 100)
    : 0;

  return agency;
}

// ─── Generate synthetic daily history ────────────────────────────────────────

function generateDailyHistory(days, mean, stdDev) {
  const history = [];
  for (let i = 0; i < days; i++) {
    // Box-Muller transform for normal distribution
    const u1 = Math.random();
    const u2 = Math.random();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    history.push(Math.max(0, Math.round(mean + z * stdDev)));
  }
  return history;
}

// ─── Core Risk Evaluation Functions ─────────────────────────────────────────

/**
 * Evaluate whether a new booking should proceed.
 * Now also returns routing path (Fast/Slow), confidence, latency, and agent reasoning.
 */
export function evaluateBooking(agency, bookingAmount) {
  // ── Deterministic Overrides (always Fast Path, sub-50ms) ──

  // 1. Hard Freeze — QUARANTINE state
  if (agency.state === STATES.QUARANTINE) {
    return {
      approved: false,
      action: 'HARD_FREEZE',
      reason: 'Account is in QUARANTINE. All booking access suspended pending administrative review.',
      newState: STATES.QUARANTINE,
      path: 'FAST',
      pathReason: 'Deterministic override: Hard blacklist match (QUARANTINE state).',
      latency: 8,
      confidence: 0.99,
      agents: null,
    };
  }

  // 2. COMPROMISED state – step-up verification
  if (agency.state === STATES.COMPROMISED) {
    return {
      approved: false,
      action: 'STEP_UP_VERIFICATION',
      reason: 'Unusual login behavior detected. To protect your credit line, please verify your identity to complete this booking.',
      newState: STATES.COMPROMISED,
      path: 'FAST',
      pathReason: 'Deterministic override: Identity Integrity below threshold. Step-up required.',
      latency: 12,
      confidence: 0.97,
      agents: null,
    };
  }

  // 3. Absolute Throughput Cap (T_max)
  if (agency.v30 + bookingAmount > agency.tMax) {
    return {
      approved: false,
      action: 'THROUGHPUT_CAP',
      reason: `Monthly Volume Allowance reached. You have processed $${agency.v30.toLocaleString()} of your $${agency.tMax.toLocaleString()} 30-day allowance.`,
      newState: agency.state,
      path: 'FAST',
      pathReason: 'Deterministic override: Absolute throughput cap (T_max) breached.',
      latency: 6,
      confidence: 1.0,
      agents: null,
    };
  }

  // 4. Exposure Cap (booking exceeds available limit)
  const currentExposure = agency.eOpen + agency.eClosed + agency.ePendingSettlement;
  if (currentExposure + bookingAmount > agency.activeLimitEffective) {
    const overage = (currentExposure + bookingAmount) - agency.activeLimitEffective;
    return {
      approved: false,
      action: 'EXPOSURE_CAP',
      reason: `This booking exceeds your available credit capacity by $${overage.toLocaleString()}. Please allow pending transactions to settle, or cover the difference.`,
      newState: agency.state,
      path: 'FAST',
      pathReason: 'Deterministic override: EAD exceeds settlement-adjusted rolling window limit.',
      latency: 9,
      confidence: 1.0,
      agents: null,
    };
  }

  // 5. Variance Spike Freeze (>3σ)
  const { mean, stdDev } = computeStats(agency.dailyHistory);
  const threshold = mean + SIGMA_MULTIPLIER * stdDev;
  if (bookingAmount > threshold) {
    // This is borderline — route through Slow Path swarm
    const swarm = simulateAgentSwarm(agency, bookingAmount);
    return {
      approved: false,
      action: 'VARIANCE_SPIKE_FREEZE',
      reason: 'Exposure Paused. Your current booking volume is significantly higher than your typical daily patterns. This transaction is under brief administrative review.',
      newState: agency.state,
      path: 'SLOW',
      pathReason: `Variance spike detected (${((bookingAmount - mean) / stdDev).toFixed(1)}σ deviation). Routed to Contextual Swarm for multi-agent analysis.`,
      latency: swarm.totalLatency,
      confidence: swarm.consensusConfidence,
      agents: swarm,
    };
  }

  // ── Borderline / Medium risk — check if Slow Path needed ──
  const confidenceScore = clamp(agency.creditHealth * 0.5 + agency.identityIntegrity * 0.3 + (1 - currentExposure / agency.activeLimitEffective) * 0.2);
  const isBorderline = confidenceScore < 0.85 || agency.state === STATES.VULNERABLE;

  if (isBorderline) {
    // Slow Path — deploy agent swarm
    const swarm = simulateAgentSwarm(agency, bookingAmount);
    const swarmApproves = swarm.consensus === 'APPROVE';

    return {
      approved: swarmApproves,
      action: swarmApproves ? 'APPROVE' : 'EXPOSURE_CAP',
      reason: swarmApproves
        ? `Transaction approved via Slow Path. Contextual Swarm reached consensus (${swarm.approveVotes}/6 agents concur, confidence: ${(swarm.consensusConfidence * 100).toFixed(0)}%).`
        : `Swarm consensus: ESCALATE. ${swarm.denyVotes} of 6 agents flagged concerns. Exposure capped pending further settlement.`,
      newState: agency.state,
      path: 'SLOW',
      pathReason: `Confidence score ${(confidenceScore * 100).toFixed(0)}% below 85% threshold. Routed to Contextual Swarm for deep reasoning (${swarm.totalLatency}ms).`,
      latency: swarm.totalLatency,
      confidence: swarm.consensusConfidence,
      agents: swarm,
    };
  }

  // ── Fast Path — routine approval (sub-50ms, >95% confidence) ──
  return {
    approved: true,
    action: 'APPROVE',
    reason: 'Transaction approved via Fast Path. Precomputed rolling windows and lightweight ML model confirm routine behavior.',
    newState: agency.state,
    path: 'FAST',
    pathReason: `High confidence (${(confidenceScore * 100).toFixed(0)}%). CH: ${agency.creditHealth.toFixed(2)}, II: ${agency.identityIntegrity.toFixed(2)}. Matches historical baseline.`,
    latency: Math.round(8 + Math.random() * 15),
    confidence: confidenceScore,
    agents: null,
  };
}

/**
 * Apply a booking to an agency (mutates the agency in-place and returns a new object).
 */
export function applyBooking(agency, bookingAmount) {
  return {
    ...agency,
    eOpen: agency.eOpen + bookingAmount,
    v30: agency.v30 + bookingAmount,
    availableToBook: Math.max(0, agency.availableToBook - bookingAmount),
    utilization: Math.round(
      ((agency.eOpen + bookingAmount + agency.eClosed + agency.ePendingSettlement) / agency.totalLimit) * 100
    ),
    events: [
      {
        timestamp: new Date().toISOString(),
        type: 'BOOKING_APPROVED',
        detail: `Booking of $${bookingAmount.toLocaleString()} approved via Fast Path.`,
      },
      ...agency.events,
    ],
  };
}

/**
 * Simulate settlement of a specific amount (moves money from ePendingSettlement → eSettled).
 */
export function simulateSettlement(agency, amount) {
  const settleAmt = Math.min(amount, agency.ePendingSettlement);
  const updated = {
    ...agency,
    ePendingSettlement: agency.ePendingSettlement - settleAmt,
    eSettled: agency.eSettled + settleAmt,
    events: [
      {
        timestamp: new Date().toISOString(),
        type: 'SETTLEMENT',
        detail: `Settlement of $${settleAmt.toLocaleString()} cleared. Exposure reduced.`,
      },
      ...agency.events,
    ],
  };
  updated.availableToBook = Math.max(0, updated.activeLimitEffective - (updated.eOpen + updated.eClosed + updated.ePendingSettlement));
  updated.utilization = Math.round(((updated.eOpen + updated.eClosed + updated.ePendingSettlement) / updated.totalLimit) * 100);
  return updated;
}

/**
 * Simulate a state degradation (e.g., for demo scenarios).
 */
export function degradeCreditHealth(agency, newCH) {
  const updated = { ...agency, creditHealth: newCH };
  updated.state = deriveState(updated.creditHealth, updated.identityIntegrity);
  updated.tierMultiplier = TIER_MULTIPLIERS[updated.state];
  updated.activeLimitEffective = Math.round(updated.activeLimit * updated.tierMultiplier);
  updated.availableToBook = Math.max(0, updated.activeLimitEffective - (updated.eOpen + updated.eClosed + updated.ePendingSettlement));
  updated.events = [
    {
      timestamp: new Date().toISOString(),
      type: 'STATE_CHANGE',
      detail: `Credit Health degraded to ${newCH.toFixed(2)}. State → ${updated.state}.`,
    },
    ...agency.events,
  ];
  return updated;
}

export function degradeIdentityIntegrity(agency, newII) {
  const updated = { ...agency, identityIntegrity: newII };
  updated.state = deriveState(updated.creditHealth, updated.identityIntegrity);
  updated.tierMultiplier = TIER_MULTIPLIERS[updated.state];
  updated.activeLimitEffective = Math.round(updated.activeLimit * updated.tierMultiplier);
  updated.availableToBook = Math.max(0, updated.activeLimitEffective - (updated.eOpen + updated.eClosed + updated.ePendingSettlement));
  updated.events = [
    {
      timestamp: new Date().toISOString(),
      type: 'STATE_CHANGE',
      detail: `Identity Integrity degraded to ${newII.toFixed(2)}. State → ${updated.state}.`,
    },
    ...agency.events,
  ];
  return updated;
}

// ─── Stats helper ────────────────────────────────────────────────────────────

export function computeStats(arr) {
  const n = arr.length;
  if (n === 0) return { mean: 0, stdDev: 0 };
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const variance = arr.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  return { mean, stdDev: Math.sqrt(variance) };
}

// ─── Generate a portfolio of mock agencies for the Risk Ops Console ─────────

export function generatePortfolio(count = 30) {
  const names = [
    'Skyline Travel Co.', 'Meridian Voyages', 'Atlas Journeys', 'Pinnacle Tours',
    'Horizon Expeditions', 'Summit Travel Group', 'Zenith Booking Services', 'Oceanic Travel Ltd.',
    'Continental Wanderers', 'Vanguard Travel Partners', 'Nordic Adventures', 'Pacific Rim Tours',
    'Alpine Escapes', 'Equator Travel Hub', 'Tropic Line Bookings', 'Aurora Travel Solutions',
    'Nexus Business Travel', 'Polaris Corporate Travel', 'Eclipse Travel Agency', 'Cosmos Travel Int.',
    'Stellar Bookings', 'Orbit Travel Networks', 'Gateway Global', 'Quantum Journeys',
    'Fusion Travel Co.', 'Apex Tour Operators', 'Nova Travel Systems', 'Prism Holidays',
    'Vertex Business Travel', 'Beacon Travel Corp.',
  ];

  const agencies = [];
  for (let i = 0; i < count; i++) {
    const ch = Math.random() * 0.6 + 0.35;   // 0.35 – 0.95
    const ii = Math.random() * 0.6 + 0.35;   // 0.35 – 0.95
    const limit = Math.round((Math.random() * 180000 + 20000) / 1000) * 1000;
    const eOpen = Math.round(limit * (Math.random() * 0.4));
    agencies.push(createAgency({
      name: names[i] || `Agency ${i + 1}`,
      creditHealth: parseFloat(ch.toFixed(2)),
      identityIntegrity: parseFloat(ii.toFixed(2)),
      totalLimit: limit,
      activeLimit: limit,
      eOpen,
      eClosed: Math.round(limit * Math.random() * 0.2),
      ePendingSettlement: Math.round(limit * Math.random() * 0.15),
    }));
  }
  return agencies;
}

// ─── Platform-level metrics ─────────────────────────────────────────────────

export function computePlatformMetrics(agencies) {
  let totalExposure = 0;
  let totalEL = 0;
  const cPlatform = 5000000; // $5M working capital
  const lambda = 0.20;       // risk appetite factor

  agencies.forEach(a => {
    const ead = a.eOpen + a.eClosed + a.ePendingSettlement;
    totalExposure += ead;
    // Simplified EL = (1 - CH) * 0.40 * EAD (using CH as inverse proxy for PD, LGD ≈ 40%)
    const pd = Math.max(0.005, 1 - a.creditHealth);
    const lgd = 0.40;
    totalEL += pd * lgd * ead;
  });

  // HHI
  let hhi = 0;
  if (totalExposure > 0) {
    agencies.forEach(a => {
      const share = (a.eOpen + a.eClosed + a.ePendingSettlement) / totalExposure;
      hhi += share * share;
    });
  }

  const solvencyUtilization = totalEL / (cPlatform * lambda);

  return {
    totalExposure,
    totalEL: Math.round(totalEL),
    cPlatform,
    lambda,
    solvencyLimit: cPlatform * lambda,
    solvencyUtilization: Math.min(1, solvencyUtilization),
    hhi: parseFloat(hhi.toFixed(4)),
    agencyCount: agencies.length,
    stateDistribution: {
      [STATES.TRUSTED]: agencies.filter(a => a.state === STATES.TRUSTED).length,
      [STATES.VULNERABLE]: agencies.filter(a => a.state === STATES.VULNERABLE).length,
      [STATES.COMPROMISED]: agencies.filter(a => a.state === STATES.COMPROMISED).length,
      [STATES.QUARANTINE]: agencies.filter(a => a.state === STATES.QUARANTINE).length,
    },
  };
}
