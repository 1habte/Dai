import Image from "next/image";
import { Dots } from "./Dots";

export function LoadingScreen() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 bg-[var(--color-navy)]">
      <Image src="/runnr_mark_on_dark.png" alt="Runnr" width={200} height={200} priority />
      <Dots variant="onDark" size={20} />
    </main>
  );
}
