import Image from "next/image";

type Props = { size?: number; wordmark?: boolean; className?: string };

export function Logo({ size = 42, wordmark = true, className = "" }: Props) {
  const width = Math.round(size * (287 / 480));
  return (
    <span className={`brand ${className}`}>
      <Image src="/mark-peque-shop.png" alt="Peque Shop" width={width} height={size} priority />
      {wordmark && (
        <span className="brand-word" aria-hidden="true">
          <span>Peque</span>
          <em>Shop</em>
        </span>
      )}
    </span>
  );
}
