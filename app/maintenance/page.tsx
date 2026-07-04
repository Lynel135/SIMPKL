'use client';

export default function MaintenancePage() {
  return (
    <div className="relative min-h-screen bg-[#0a0e27] flex items-center justify-center overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,150,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,150,255,0.03)_1px,transparent_1px)] bg-[size:60px_60px]" />
      
      {/* Floating particles */}
      <div className="absolute inset-0">
        {[...Array(15)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-cyan-400 rounded-full animate-float opacity-0"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 5}s`,
              animationDuration: `${3 + Math.random() * 4}s`,
              boxShadow: '0 0 10px #00d4ff, 0 0 20px #0066ff'
            }}
          />
        ))}
      </div>

      {/* Main content */}
      <div className="relative z-10 text-center px-6">
        {/* Gear icon */}
        <div className="mb-8 mx-auto w-24 h-24 rounded-full border-2 border-transparent border-t-cyan-400 border-r-blue-600 animate-spin"
          style={{ boxShadow: '0 0 20px rgba(0,212,255,0.3), 0 0 40px rgba(0,102,255,0.2)' }}
        >
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-4xl animate-pulse">🔧</span>
          </div>
        </div>

        {/* Title */}
        <h1 className="text-3xl md:text-5xl font-bold mb-4 text-white tracking-wider"
          style={{ textShadow: '0 0 10px #00d4ff, 0 0 20px #00d4ff, 0 0 40px #0066ff, 0 0 80px #0066ff' }}>
          UNDER MAINTENANCE
        </h1>

        {/* Subtitle */}
        <p className="text-base md:text-lg text-blue-300 mb-8 max-w-md mx-auto">
          Kami sedang melakukan pemeliharaan sistem. Silakan kembali beberapa saat lagi.
        </p>

        {/* Loading dots */}
        <div className="flex items-center justify-center gap-1 text-blue-400 mb-8">
          <span>Mohon tunggu</span>
          <span className="flex gap-1 ml-1">
            <span className="animate-bounce [animation-delay:0s]">.</span>
            <span className="animate-bounce [animation-delay:0.2s]">.</span>
            <span className="animate-bounce [animation-delay:0.4s]">.</span>
          </span>
        </div>

        {/* Progress bar */}
        <div className="max-w-sm mx-auto">
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden border border-cyan-400/20">
            <div className="h-full w-2/3 rounded-full animate-shimmer"
              style={{
                background: 'linear-gradient(90deg, #0066ff, #00d4ff, #0066ff)',
                backgroundSize: '200% 100%',
                boxShadow: '0 0 10px #00d4ff'
              }}
            />
          </div>
        </div>
      </div>

      {/* Tailwind custom animations */}
      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(0); opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { transform: translateY(-100vh) scale(1); opacity: 0; }
        }
        
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        
        .animate-float {
          animation: float linear infinite;
        }
        
        .animate-shimmer {
          animation: shimmer 2s linear infinite;
        }
      `}</style>
    </div>
  );
}