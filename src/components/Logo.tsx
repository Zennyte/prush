export function Logo({ name = "Prush", sub }: { name?: string; sub?: string }) {
  return (
    <span className="logo">
      <svg width="34" height="34" viewBox="0 0 30 34" aria-hidden="true"><defs><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFC46B" /><stop offset=".55" stopColor="#FF7A3D" /><stop offset="1" stopColor="#D93A14" /></linearGradient></defs><path d="M15 2c2 6 9 9 9 18a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 1 5 3 6-1-6 0-11 2-15z" fill="url(#fl)" /><path d="M5 32h20" stroke="#FF7A3D" strokeWidth="2.4" strokeLinecap="round" /></svg>
      <span>{name} {sub && <small>{sub}</small>}</span>
    </span>
  );
}
