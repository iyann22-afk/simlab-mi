interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9 rounded-xl p-0.5',
  md: 'h-10 w-10 rounded-xl p-0.5',
  lg: 'h-16 w-16 rounded-2xl p-1.5',
} as const;

export function AppLogo({ size = 'md', className = '' }: AppLogoProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-700/80 bg-[#091326] shadow-sm shadow-black/30 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/logo-mi.png"
        alt="Logo D3 Manajemen Informatika Polinela"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
