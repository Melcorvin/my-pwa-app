export default function Header() {
  return (
    <header className="py-4 px-4 bg-gradient-to-r from-[#0b0f1a] via-[#101227] to-[#081025] border-b border-white/5">
      <div className="container mx-auto flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          <span className="text-indigo-300">CINEMATIC</span> <span className="text-white">Flux</span>
        </h1>
        <div className="hidden sm:flex gap-3 items-center text-sm">
          <span className="text-gray-400">Mobile-focused</span>
          <span className="px-2 py-1 bg-white/5 rounded text-xs">PWA</span>
        </div>
      </div>
    </header>
  );
}
