import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useAvisos } from '../../lib/avisos';
import { ehToque } from '../../lib/tela';

/**
 * Janela de formulário do sistema.
 *
 * Além de aparecer, ela cuida do atrito de quem usa o dia inteiro:
 *  - **Enter envia** (passe `onEnviar`) — no balcão a mão não larga o teclado;
 *  - **ESC fecha**; o **Tab não escapa** da janela;
 *  - **o primeiro campo já vem focado**, então dá para sair digitando
 *    (no computador; no celular isso abriria o teclado cobrindo a janela);
 *  - **a página de trás não rola** junto;
 *  - **clicar fora não joga trabalho fora**: se já houve digitação, pergunta
 *    antes de descartar. Perder um orçamento montado pela metade por um clique
 *    torto era o erro mais caro da tela.
 */
export function Modal({
  title,
  onClose,
  children,
  footer,
  size = 'md',
  onEnviar,
  semConfirmarDescarte,
  semFocoInicial,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg' | 'xl';
  /** Quando informado, o conteúdo vira <form> e Enter dispara esta função. */
  onEnviar?: () => void;
  /** Janelas só de leitura: fechar nunca pergunta. */
  semConfirmarDescarte?: boolean;
  /** Janela de consulta: não põe o cursor no primeiro campo (abriria uma busca sem ninguém pedir). */
  semFocoInicial?: boolean;
}) {
  const largura = size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-md';
  // Janela grande (OS, orçamento) no celular ocupa a tela inteira: no meio da
  // tela sobra pouco espaço e a borda cortava. A pequena (confirmação) segue no meio.
  const telaCheiaNoCelular = size !== 'md';
  const avisos = useAvisos();
  const caixa = useRef<HTMLDivElement>(null);
  const alterado = useRef(false);
  const tituloId = useId();

  // Foco no primeiro campo + trava da rolagem de trás, enquanto a janela existe.
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focoAntes = document.activeElement as HTMLElement | null;

    if (semFocoInicial || ehToque()) {
      caixa.current?.focus();
    } else {
      const primeiro = caixa.current?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled])',
      );
      primeiro?.focus();
      if (primeiro instanceof HTMLInputElement && primeiro.type !== 'checkbox') primeiro.select();
    }

    return () => {
      document.body.style.overflow = anterior;
      focoAntes?.focus?.();
    };
    // Só na abertura da janela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Só pergunta se houve digitação — confirmar à toa também irrita. */
  const fecharComCuidado = useCallback(async () => {
    if (!alterado.current || semConfirmarDescarte) return onClose();
    const ok = await avisos.confirmar({
      titulo: 'Descartar o que você preencheu?',
      mensagem: 'Você digitou algo nesta janela. Fechar agora perde o que não foi salvo.',
      botao: 'Descartar',
      perigo: true,
    });
    if (ok) onClose();
  }, [avisos, onClose, semConfirmarDescarte]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      // Uma janela por cima desta (confirmação) está com o foco e cuida do próprio ESC.
      const focoAqui = document.activeElement === document.body || !!caixa.current?.contains(document.activeElement);
      if (e.key === 'Escape' && focoAqui) void fecharComCuidado();
      // Prende o Tab dentro da janela.
      if (e.key === 'Tab' && caixa.current) {
        const focaveis = caixa.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focaveis.length === 0) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [fecharComCuidado]);

  const corpo = (
    <>
      <div className="p-5 sm:p-6 max-sm:px-4 space-y-3.5">{children}</div>
      {/* Rodapé grudado embaixo: o botão de salvar (ou "Concluir serviço") fica
          à vista mesmo com o conteúdo rolando, no celular principalmente. */}
      {/* No celular os botões soltos do rodapé (Cancelar | Salvar) dividem a
          largura, e o rodapé respeita a barra de gestos do iPhone. */}
      {footer && (
        <div className="sticky bottom-0 bg-white flex flex-wrap justify-end gap-2.5 px-5 sm:px-6 py-4 max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:flex-1 max-sm:[&>a]:flex-1 border-t border-linha">
          {footer}
        </div>
      )}
    </>
  );

  // Portal no <body>: uma janela aberta de dentro de outra (cadastrar o cliente
  // sem sair da OS) fica por cima, e o ESC fecha só a de cima.
  return createPortal(
    <div
      className={`nao-imprimir fixed inset-0 bg-petroleo/50 grid place-items-center z-50 ${telaCheiaNoCelular ? 'p-0 sm:p-5' : 'p-3 sm:p-5'}`}
      onMouseDown={() => void fecharComCuidado()}
    >
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className={`bg-white w-full ${largura} overflow-y-auto shadow-2xl outline-none ${
          telaCheiaNoCelular ? 'h-[100dvh] rounded-none sm:h-auto sm:max-h-[92vh] sm:rounded-2xl' : 'max-h-[92dvh] rounded-2xl'
        }`}
        onMouseDown={(e) => e.stopPropagation()}
        // Qualquer digitação marca a janela como suja, sem cada formulário
        // ter que avisar — um `onInput` que sobe é mais confiável que 20 flags.
        onInput={() => {
          alterado.current = true;
        }}
      >
        <div
          className={`sticky top-0 z-10 bg-white flex items-center gap-3 px-5 sm:px-6 max-sm:pl-4 max-sm:pr-2 py-4 max-sm:py-2.5 border-b border-linha ${
            telaCheiaNoCelular ? 'max-sm:pt-[max(0.625rem,env(safe-area-inset-top))]' : ''
          }`}
        >
          <h3 id={tituloId} className="text-lg font-extrabold text-petroleo min-w-0 flex-1">
            {title}
          </h3>
          <button
            type="button"
            onClick={() => void fecharComCuidado()}
            aria-label="Fechar"
            className="text-grafite/40 hover:text-grafite w-8 h-8 max-sm:w-11 max-sm:h-11 grid place-items-center rounded-lg hover:bg-fundo shrink-0"
          >
            <X size={22} />
          </button>
        </div>

        {onEnviar ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onEnviar();
            }}
          >
            {/* Os botões visíveis são type="button"; sem um submit o Enter não
                dispararia o envio implícito do formulário. Este existe só p/ isso. */}
            <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
            {corpo}
          </form>
        ) : (
          corpo
        )}
      </div>
    </div>,
    document.body,
  );
}
