import Link from "next/link";
/** Two posts and a wire that sags between them. */
export const Mark = ({ size = 34 }: { size?: number }) => <svg viewBox="0 0 44 32" width={size * 1.375} height={size} aria-hidden="true"><path d="M5 30V5M39 30V5" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><path d="M5 7C14 25 30 25 39 7" fill="none" stroke="var(--sun)" strokeWidth="5" strokeLinecap="round" /></svg>;
export const Brand = ({ href }: { href: string }) => <Link prefetch={false} className="brand" href={href}><Mark />SolarSag</Link>;
