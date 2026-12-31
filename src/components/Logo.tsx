export function Logo({ name = "Gacë", sub }: { name?: string; sub?: string }) {
  return (
    <span className="logo">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><path d="M51 18A25 25 0 1 0 57 35H40" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M33 13c2 8 10 11 7 20a8.500 8.500 0 0 1-16 0c-2-6 2-8 3-12 3 2 3 4 4 6 3-4 3-9 2-14z" fill="#ff6a2b"/></svg>
      <span>{name} {sub && <small>{sub}</small>}</span>
    </span>
  );
}
