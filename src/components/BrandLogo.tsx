interface BrandLogoProps {
  size?: number;
  variant?: "ink" | "cobalt";
}

export default function BrandLogo({ size = 24, variant = "ink" }: BrandLogoProps) {
  const stroke = variant === "cobalt" ? "#1b489e" : "#111111";
  const accent = "#1b489e";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer Architectural Bastion Shield Frame */}
      <path
        d="M14 2.5L23.5 6.2V13.6C23.5 19.3 19.4 23.8 14 25.5C8.6 23.8 4.5 19.3 4.5 13.6V6.2L14 2.5Z"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Twin Vertical Guardrail Pillars */}
      <path
        d="M10.2 9.5V17.2M17.8 9.5V17.2"
        stroke={stroke}
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      {/* Top Arch Threshold */}
      <path
        d="M10.2 10.2C11.2 8.7 12.5 8 14 8C15.5 8 16.8 8.7 17.8 10.2"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Cobalt-Blue Core Diamond */}
      <path
        d="M14 11.4L16.4 13.8L14 16.2L11.6 13.8L14 11.4Z"
        fill={accent}
      />
    </svg>
  );
}
