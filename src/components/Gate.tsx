import { Logo } from "./Logo";
export const Gate = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <main className="grid min-h-dvh place-items-center px-4 py-10" style={{ background: "radial-gradient(70vmax 50vmax at 50% 112%, #E8481F, transparent 70%), radial-gradient(60vmax 50vmax at 85% 0%, #5A2414, transparent 70%), #120C09" }}><div className="w-full max-w-sm rounded-3xl bg-card p-7 shadow-2xl"><Logo sub="" /><h1 className="mb-2 mt-6 text-[28px]">{title}</h1>{hint && <p className="mb-4 text-muted">{hint}</p>}<div className="mt-4">{children}</div></div></main>
);
