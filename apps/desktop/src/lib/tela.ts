import { useSyncExternalStore } from 'react';

// ============================================================
// Em que tela o sistema está aberto.
//
// O balcão usa o computador (teclado, mouse); o Dono e a equipe usam
// o celular. Algumas coisas mudam de comportamento — não só de visual —
// conforme o aparelho: pôr o cursor sozinho num campo, por exemplo,
// ajuda no teclado e atrapalha no celular (abre o teclado na cara da
// pessoa, cobrindo metade da tela).
// ============================================================

/** Abaixo disto é celular (o `md` do Tailwind). O computador mantém o visual de sempre. */
export const LARGURA_CELULAR = 767;

const consultaCelular = `(max-width: ${LARGURA_CELULAR}px)`;

function ouvir(consulta: string) {
  return (avisar: () => void) => {
    const mq = window.matchMedia?.(consulta);
    mq?.addEventListener('change', avisar);
    return () => mq?.removeEventListener('change', avisar);
  };
}

const ouvirCelular = ouvir(consultaCelular);

/** Tela de celular (até 767px). Muda junto se a pessoa girar o aparelho. */
export function useCelular() {
  return useSyncExternalStore(
    ouvirCelular,
    () => !!window.matchMedia?.(consultaCelular).matches,
    () => false,
  );
}

/**
 * Aparelho de toque (dedo, não mouse). Aqui não se põe o cursor num campo
 * sem a pessoa pedir: o teclado virtual abriria sozinho.
 */
export function ehToque() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}
