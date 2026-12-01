import React from 'react';

export function MessagingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen w-full bg-slate-100 overflow-hidden select-none">
      {/* 4 coins décoratifs */}
      <img
        src="/images/coq-haut-gauche.png"
        alt=""
        className="absolute -top-4 -left-4 w-36 h-36 opacity-20 -rotate-12 pointer-events-none z-0 object-contain"
      />
      <img
        src="/images/coq-haut-droit.png"
        alt=""
        className="absolute -top-6 -right-6 w-48 h-48 opacity-25 rotate-12 pointer-events-none z-0 object-contain"
      />
      <img
        src="/images/coq-bas-gauche.png"
        alt=""
        className="absolute -bottom-6 -left-6 w-44 h-44 opacity-25 rotate-6 pointer-events-none z-0 object-contain"
      />
      <img
        src="/images/poule-bas-droite.png"
        alt=""
        className="absolute -bottom-8 -right-8 w-48 h-48 opacity-20 -rotate-6 pointer-events-none z-0 object-contain"
      />

      {/* Contenu principal */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
}
