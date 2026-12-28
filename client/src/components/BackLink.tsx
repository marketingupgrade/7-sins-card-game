/**
 * BackLink — the way back, the same on every page: an arrow and where it
 * leads, top left, level with the menu. Forty-four pixels tall, so a thumb hits it.
 */
import { Link } from "wouter";
import Icon from "./Icon";

interface BackLinkProps {
  to?: string;
  label?: string;
  /** Inside a header bar instead of on the page's corner. */
  inline?: boolean;
  onClick?: () => void;
  className?: string;
}

export default function BackLink({ to = "/", label = "Home", inline, onClick, className = "" }: BackLinkProps) {
  return (
    <Link
      href={to}
      onClick={onClick}
      aria-label={`Back to ${label}`}
      data-back-link
      className={`${inline ? "-ml-2" : "absolute top-3 left-2 sm:left-4 z-40"} inline-flex shrink-0 items-center gap-2 h-11 px-2 rounded-lg text-[14px] font-bold text-foreground/70 hover:text-foreground transition-colors ${className}`}
      style={{ fontFamily: "var(--font-heading)" }}
    >
      <Icon name="back" size={18} />
      {label}
    </Link>
  );
}
