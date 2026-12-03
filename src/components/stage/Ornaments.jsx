import { cn } from "@/lib/utils";

/**
 * Thin gold Art Nouveau flourishes. All ornaments inherit `currentColor`
 * so they can be tinted with text-[#C9A24B] etc.
 */

export function Flourish({ className }) {
  return (
    <svg
      viewBox="0 0 480 32"
      className={cn("h-6 w-full", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <g>
        <path d="M14 16h128" opacity="0.65" />
        <path d="M142 16c16 0 22-11 38-11 11 0 17 6 17 11s-6 11-17 11c-16 0-22-11-38-11" />
        <path d="M197 16c8-5 15-9 23-9-6 4-9 7-9 9s3 5 9 9c-8 0-15-4-23-9z" opacity="0.8" />
      </g>
      <g transform="translate(480,0) scale(-1,1)">
        <path d="M14 16h128" opacity="0.65" />
        <path d="M142 16c16 0 22-11 38-11 11 0 17 6 17 11s-6 11-17 11c-16 0-22-11-38-11" />
        <path d="M197 16c8-5 15-9 23-9-6 4-9 7-9 9s3 5 9 9c-8 0-15-4-23-9z" opacity="0.8" />
      </g>
      <path d="M240 9l7 7-7 7-7-7z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function VineOrnament({ className, flip = false }) {
  return (
    <svg
      viewBox="0 0 620 1080"
      className={cn(className, flip && "-scale-x-100")}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path d="M150 1080C150 902 330 872 330 704S140 578 140 430 322 206 306 34" />
      <path d="M330 704c74-14 128-78 116-152-64 12-112 68-116 152z" />
      <path d="M140 430c-58-26-96-84-84-146 54 22 90 74 84 146z" />
      <path d="M306 34c44-2 82-30 96-70" opacity="0.8" />
      <path d="M262 862c56-4 100-46 104-100-52 6-92 44-104 100z" opacity="0.75" />
      <path d="M186 586c-52-8-92-48-98-100 50 8 88 44 98 100z" opacity="0.75" />
      <path d="M228 250c48-14 82-56 84-106-46 14-76 52-84 106z" opacity="0.7" />
      <circle cx="330" cy="704" r="4" fill="currentColor" stroke="none" />
      <circle cx="140" cy="430" r="4" fill="currentColor" stroke="none" />
      <circle cx="306" cy="34" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DiamondRule({ className }) {
  return (
    <div className={cn("flex items-center justify-center gap-3 text-[#C9A24B]", className)} aria-hidden="true">
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-current opacity-70" />
      <span className="block h-1.5 w-1.5 rotate-45 border border-current" />
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-current opacity-70" />
    </div>
  );
}

export function CornerFiligree({ className }) {
  return (
    <svg
      viewBox="0 0 160 160"
      className={cn("h-32 w-32", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6h74" opacity="0.7" />
      <path d="M6 6v74" opacity="0.7" />
      <path d="M6 6c40 4 66 30 70 70-30-10-46-30-50-58" opacity="0.55" />
      <path d="M28 28c22 2 38 18 40 40" opacity="0.4" />
      <circle cx="70" cy="70" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}