import Image from "next/image";
import { cx } from "./ui/primitives";

/** The icebrkr "IB" mark from public/icon.jpeg (black on white with signal dots). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/icon.jpeg"
      alt="icebrkr"
      width={64}
      height={64}
      priority
      className={cx("size-9 rounded-lg bg-white object-contain ring-1 ring-black/10", className)}
    />
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-tight">
        <span className={cx("block text-[15px] font-bold tracking-tight", inverted ? "text-white" : "text-brand-900")}>icebrkr</span>
        <span className={cx("block text-[10px] font-medium uppercase tracking-[0.14em]", inverted ? "text-brand-300" : "text-brand-500")}>
          Client Portal
        </span>
      </span>
    </span>
  );
}
