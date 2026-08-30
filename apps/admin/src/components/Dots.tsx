const VARIANTS = {
  onLight: ["bg-[var(--color-navy)]", "bg-[var(--color-amber)]", "bg-[var(--color-navy)]"],
  onDark: ["bg-[var(--color-amber)]", "bg-white", "bg-[var(--color-amber)]"],
  onAmber: ["bg-[var(--color-navy)]", "bg-white", "bg-[var(--color-navy)]"],
};

export function Dots({
  variant = "onLight",
  size = 6,
}: {
  variant?: keyof typeof VARIANTS;
  size?: number;
}) {
  const colors = VARIANTS[variant];
  return (
    <span className="inline-flex items-center gap-1.5" role="status" aria-label="Loading">
      {colors.map((color, i) => (
        <span
          key={i}
          className={`inline-block rounded-full ${color}`}
          style={{
            width: size,
            height: size,
            animation: `runnr-dot 1.1s ease-in-out ${i * 0.15}s infinite`,
          }}
        />
      ))}
    </span>
  );
}
