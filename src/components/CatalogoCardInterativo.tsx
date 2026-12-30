'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

type Props = {
  id: string;
  nome: string;
  face: ReactNode;
  children: ReactNode;
};

export function CatalogoCardInterativo({ id, nome, face, children }: Props) {
  const [aberto, setAberto] = useState(false);
  const [montado, setMontado] = useState(false);
  const ancora = `produto-${id}`;

  useEffect(() => {
    setMontado(true);
    const verificarHash = () => {
      if (window.location.hash === `#${ancora}`) setAberto(true);
    };
    verificarHash();
    window.addEventListener('hashchange', verificarHash);
    return () => window.removeEventListener('hashchange', verificarHash);
  }, [ancora]);

  useEffect(() => {
    if (!aberto) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAberto(false);
    };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  function fechar() {
    setAberto(false);
    if (window.location.hash === `#${ancora}`) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  return (
    <article id={ancora} className="h-full scroll-mt-24">
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={`Ver detalhes de ${nome}`}
        className="group/card block h-full w-full text-left"
      >
        {face}
      </button>
      {montado && aberto
        ? createPortal(
            <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F2A22]/55 sm:items-center sm:p-6" onClick={fechar}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label={nome}
                onClick={event => event.stopPropagation()}
                className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_24px_60px_rgba(15,42,34,0.35)] sm:rounded-2xl"
              >
                <button
                  type="button"
                  onClick={fechar}
                  aria-label="Fechar"
                  className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#155C47] shadow-[0_4px_14px_rgba(15,42,34,0.18)] hover:bg-[#EEF6F1]"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="overflow-y-auto overscroll-contain">{children}</div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </article>
  );
}
