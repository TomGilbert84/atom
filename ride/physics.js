const G = 9.81, RHO = 1.225, CDA = 0.32, CRR = 0.004, EFF = 0.975;

// Returns the new speed (m/s) after dt seconds.
export function stepSpeed(v, power, gradePct, massKg, dt) {
  const steps = Math.max(1, Math.ceil(dt / 0.1));
  const h = dt / steps, theta = Math.atan(gradePct / 100);
  for (let i = 0; i < steps; i++) {
    const resist = massKg * G * (CRR * Math.cos(theta) + Math.sin(theta)) + 0.5 * RHO * CDA * v * v;
    const drive = power * EFF / Math.max(v, 1);
    v = Math.max(0, v + (drive - resist) / massKg * h);
  }
  return v;
}
