import type { SVGProps } from "react";

export function D20Icon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M12 2 21 7 21 17 12 22 3 17 3 7Z" />
      <path d="M12 6 17 15 7 15Z" />
      <path d="M12 2v4" />
      <path d="M7 15 3 17" />
      <path d="M17 15 21 17" />
      <path d="M12 15v7" />
    </svg>
  );
}
