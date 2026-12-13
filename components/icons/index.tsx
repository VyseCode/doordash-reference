import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
  };
}

export function SearchIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>);
}
export function CartIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="9" cy="20" r="1.6" /><circle cx="17" cy="20" r="1.6" /><path d="M2 3h3l2.6 12.4a1.5 1.5 0 0 0 1.5 1.1h7.9a1.5 1.5 0 0 0 1.5-1.2L20.5 7H6" /></svg>);
}
export function HeartIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (<svg {...base(props)} fill={filled ? "currentColor" : "none"}><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4Z" /></svg>);
}
export function StarIcon({ filled, ...props }: IconProps & { filled?: boolean }) {
  return (<svg {...base(props)} fill={filled ? "currentColor" : "none"}><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9L6.6 19.6l1.1-6L3.2 9.4l6.1-.8L12 3Z" /></svg>);
}
export function ChevronDownIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="m6 9 6 6 6-6" /></svg>);
}
export function ChevronRightIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="m9 6 6 6-6 6" /></svg>);
}
export function ChevronLeftIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="m15 6-6 6 6 6" /></svg>);
}
export function XIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M18 6 6 18M6 6l12 12" /></svg>);
}
export function PlusIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M12 5v14M5 12h14" /></svg>);
}
export function MinusIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M5 12h14" /></svg>);
}
export function MapPinIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>);
}
export function ClockIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
}
export function CheckIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M20 6 9 17l-5-5" /></svg>);
}
export function MenuIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M4 6h16M4 12h16M4 18h16" /></svg>);
}
export function UserIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>);
}
export function BellIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M13.7 20a2 2 0 0 1-3.4 0" /></svg>);
}
export function HomeIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V10Z" /></svg>);
}
export function TagIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M12.6 2.9 21 11.3a2 2 0 0 1 0 2.8l-7.2 7.2a2 2 0 0 1-2.8 0L2.9 13.2A2 2 0 0 1 2.3 11.8V4a1 1 0 0 1 1-1h7.8c.5 0 1 .2 1.5-.1Z" /><circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" /></svg>);
}
export function BikeIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><path d="M5.5 17.5 9 10h6l3.5 7.5M9 10 12 17.5M15 10l-2-4h-3" /></svg>);
}
export function StoreIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M4 7 5.5 3h13L20 7M4 7h16M4 7v13h16V7M9 20v-6h6v6" /></svg>);
}
export function TrashIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M3 6h18M8 6V4h8v2M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14M10 11v6M14 11v6" /></svg>);
}
export function EditIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3Z" /></svg>);
}
export function PhoneIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.5 2.9.7a2 2 0 0 1 1.6 1.9Z" /></svg>);
}
export function CardIcon(props: IconProps) {
  return (<svg {...base(props)}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>);
}
export function CalendarIcon(props: IconProps) {
  return (<svg {...base(props)}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>);
}
export function UsersIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.3 2.9-5 6.5-5s6.5 1.7 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.8M17.5 15.3c2.3.6 4 2.1 4 4.7" /></svg>);
}
export function LeafIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 12-9 1 0 2 .1 3 .3C19 12 15 20 11 20Z" /><path d="M4 21c4-6 8-9 12-11" /></svg>);
}
export function FlameIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M12 22c4.4 0 7-2.8 7-6.5 0-3-2-5.5-3.5-7C14 7 13 5.5 13 2c-3 2-5 4.5-5 7-1-.5-1.8-1.3-2.3-2.5C5.2 8 5 9.7 5 11.5 5 18 7.6 22 12 22Z" /></svg>);
}
export function ShieldIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z" /><path d="m9 11.5 2 2 4-4" /></svg>);
}
export function SparkleIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" /></svg>);
}
export function LogoutIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>);
}
export function ArrowRightIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
}
export function InfoIcon(props: IconProps) {
  return (<svg {...base(props)}><circle cx="12" cy="12" r="9" /><path d="M12 16v-5M12 8h.01" /></svg>);
}
export function AlertIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></svg>);
}
export function WalletIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" /></svg>);
}
export function ChartIcon(props: IconProps) {
  return (<svg {...base(props)}><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></svg>);
}
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path d="M9 8h6.5a8 8 0 0 1 0 16H9V8Zm3.4 3.2v9.6h3a4.8 4.8 0 0 0 0-9.6h-3Z" fill="#fff" />
      <path d="M21.5 8h3v16h-3z" fill="#fff" opacity="0.85" />
    </svg>
  );
}
