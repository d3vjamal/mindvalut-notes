export function Logo({ size = 32, className = "" }) {
  return <img src="/favicon.svg" alt="" width={size} height={size} className={className} />;
}

export function LogoWithText({ size = 32, className = "" }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Logo size={size} />
      <span
        style={{ fontSize: size * 0.6 }}
        className="whitespace-nowrap font-bold tracking-tight text-foreground"
      >
        MindVault
      </span>
    </div>
  );
}
