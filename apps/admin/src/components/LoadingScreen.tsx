import { Dots } from "./Dots";

export function LoadingScreen() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-navy-light)]">
      <Dots variant="onDark" size={14} />
    </main>
  );
}
