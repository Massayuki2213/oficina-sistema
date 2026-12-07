import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, X, type LucideIcon } from 'lucide-react';

// ============================================================
// Folha que sobe de baixo — o jeito do celular de mostrar opções.
//
// Usada no "Mais" e no "+ Novo" da barra de baixo, nos filtros das
// listas e nas ações de um item (dar entrada, editar, excluir...).
// Fica perto do polegar, com linhas grandes, e fecha tocando fora,
// arrastando o dedo para fora ou no X.
// ============================================================

export function Folha({
  titulo,
  onFechar,
  children,
  rodape,
}: {
  titulo: ReactNode;
  onFechar: () => void;
  children: ReactNode;
  /** Botão fixo no pé (ex.: "Ver resultados"). */
  rodape?: ReactNode;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focoAntes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && caixa.current?.contains(document.activeElement)) {
        e.stopPropagation();
        onFechar();
      }
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener('keydown', aoTeclar, true);
      focoAntes?.focus?.();
    };
    // Só na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div
      className="nao-imprimir fixed inset-0 z-[55] flex flex-col justify-end md:justify-center md:p-5 bg-petroleo/50 animate-[esmaecer_.15s_ease-out]"
      onMouseDown={onFechar}
    >
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white w-full max-h-[88dvh] flex flex-col rounded-t-3xl md:rounded-3xl md:max-w-md md:mx-auto shadow-2xl outline-none animate-[subir_.2s_ease-out] md:animate-none"
      >
        <div className="pt-2.5 grid place-items-center md:hidden" aria-hidden="true">
          <span className="w-10 h-1.5 rounded-full bg-linha" />
        </div>
        <div className="flex items-center gap-3 pl-5 pr-3 pt-2 pb-2">
          <h3 id={tituloId} className="text-lg font-extrabold text-petroleo flex-1 min-w-0">
            {titulo}
          </h3>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="w-11 h-11 grid place-items-center rounded-xl text-grafite/45 hover:text-grafite hover:bg-fundo shrink-0"
          >
            <X size={22} />
          </button>
        </div>
        <div className={`overflow-y-auto px-3 ${rodape ? 'pb-3' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`}>{children}</div>
        {rodape && <div className="border-t border-linha px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">{rodape}</div>}
      </div>
    </div>,
    document.body,
  );
}

export interface AcaoFolha {
  rotulo: string;
  icone: LucideIcon;
  onClick: () => void;
  detalhe?: ReactNode;
  perigo?: boolean;
  destaque?: boolean;
  /** Some da lista quando falso. */
  visivel?: boolean;
}

/** As ações de um item da lista no celular (o que no computador são os ícones da linha). */
export function FolhaAcoes({ titulo, acoes, onFechar }: { titulo: ReactNode; acoes: AcaoFolha[]; onFechar: () => void }) {
  return (
    <Folha titulo={titulo} onFechar={onFechar}>
      {acoes
        .filter((a) => a.visivel !== false)
        .map((a) => (
          <ItemFolha
            key={a.rotulo}
            icone={a.icone}
            rotulo={a.rotulo}
            detalhe={a.detalhe}
            perigo={a.perigo}
            destaque={a.destaque}
            onClick={() => {
              onFechar();
              a.onClick();
            }}
          />
        ))}
    </Folha>
  );
}

/** Uma linha grande da folha: ícone, o que faz e, se precisar, uma explicação curta. */
export function ItemFolha({
  icone: Icone,
  rotulo,
  detalhe,
  onClick,
  perigo,
  destaque,
}: {
  icone: LucideIcon;
  rotulo: ReactNode;
  detalhe?: ReactNode;
  onClick: () => void;
  perigo?: boolean;
  destaque?: boolean;
}) {
  const corIcone = perigo ? 'bg-vermelho-bg text-vermelho' : destaque ? 'bg-laranja text-white' : 'bg-fundo text-petroleo';
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3.5 px-2.5 py-2.5 rounded-2xl text-left hover:bg-fundo active:bg-fundo transition"
    >
      <span className={`w-11 h-11 rounded-xl grid place-items-center shrink-0 ${corIcone}`}>
        <Icone size={21} />
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block text-base font-bold leading-snug ${perigo ? 'text-vermelho' : 'text-grafite'}`}>{rotulo}</span>
        {detalhe && <span className="block text-sm text-grafite/55 leading-snug">{detalhe}</span>}
      </span>
      <ChevronRight size={18} className="text-grafite/25 shrink-0" />
    </button>
  );
}
