import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Search, Lock, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight, X, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { PERIODOS, type PeriodoKey } from '../../lib/periodo';
import { mascaraPlaca } from '../../lib/mascaras';
import { ehToque } from '../../lib/tela';
import { mensagemDeErro } from '../../api/http';
import { Folha } from './folha';
import { BtnPrimary } from './botoes';

export const thCls = 'px-4 py-3 font-bold text-left text-[11px] uppercase tracking-wide text-grafite/50 whitespace-nowrap';
export const tdCls = 'px-4 py-3 text-sm';
export const linhaCls = 'border-b border-fundo last:border-0 hover:bg-fundo/40 transition';

/**
 * Título da tela + busca e botões.
 *
 * `acao` é o botão principal ("Novo cliente"). No computador fica tudo numa
 * linha, como sempre foi; no celular o botão sobe para o lado do título e a
 * busca desce para a linha de baixo, na largura toda.
 */
export function PageHeader({
  title,
  subtitle,
  acao,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  acao?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 mb-4 md:mb-5 flex-wrap">
      <div className="min-w-0 flex-1 md:flex-none">
        <h1 className="text-[1.4rem] leading-tight md:text-2xl font-extrabold text-petroleo">{title}</h1>
        {subtitle && <p className="text-grafite/55 text-sm mt-0.5">{subtitle}</p>}
      </div>
      <div className="hidden md:block md:flex-1" />
      {children && <div className="flex items-center gap-2.5 flex-wrap max-md:order-last max-md:w-full">{children}</div>}
      {acao && <div className="flex items-center gap-2.5 shrink-0">{acao}</div>}
    </div>
  );
}

/**
 * Busca que filtra enquanto digita (espera a pessoa parar 300 ms para não
 * disparar uma consulta por letra).
 */
export function CampoBusca({
  valor,
  onBuscar,
  placeholder,
  autoFocus,
}: {
  valor: string;
  onBuscar: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [texto, setTexto] = useState(valor);
  // No celular o cursor não entra sozinho: abriria o teclado cobrindo a lista.
  const [focar] = useState(() => !!autoFocus && !ehToque());
  useEffect(() => setTexto(valor), [valor]);
  useEffect(() => {
    if (texto === valor) return;
    const t = setTimeout(() => onBuscar(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto, valor, onBuscar]);

  return (
    <div className="flex items-center gap-2 bg-white border border-linha rounded-xl px-3.5 py-2.5 max-md:py-2 max-md:min-h-[48px] w-full sm:w-72 focus-within:border-laranja">
      <Search size={17} className="text-grafite/40 shrink-0" />
      <input
        type="search"
        enterKeyHint="search"
        value={texto}
        autoFocus={focar}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          onBuscar(texto.trim());
          // No celular, buscar fecha o teclado para mostrar o resultado.
          if (ehToque()) e.currentTarget.blur();
        }}
        placeholder={placeholder}
        aria-label={placeholder ?? 'Buscar'}
        className="flex-1 min-w-0 outline-none text-sm bg-transparent [&::-webkit-search-cancel-button]:hidden"
      />
      {texto && (
        <button
          type="button"
          onClick={() => {
            setTexto('');
            onBuscar('');
          }}
          aria-label="Limpar busca"
          className="text-grafite/40 hover:text-grafite max-md:w-9 max-md:h-9 max-md:-mr-2 grid place-items-center shrink-0"
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}

export function Painel({
  children,
  className = '',
  cabeNoCelular = false,
}: {
  children: ReactNode;
  className?: string;
  /**
   * A tabela já esconde colunas no celular e cabe na tela: sem a largura mínima
   * de 640px (que faria rolar para o lado e esconder a última coluna visível).
   */
  cabeNoCelular?: boolean;
}) {
  // O wrapper interno rola na horizontal quando a tabela não cabe, em vez de cortar.
  return (
    <div className={`bg-white rounded-2xl border border-linha shadow-sm overflow-hidden ${className}`}>
      <div className={`overflow-x-auto ${cabeNoCelular ? 'md:[&>table]:min-w-[640px]' : '[&>table]:min-w-[640px]'}`}>{children}</div>
    </div>
  );
}

/** Linha de estado dentro do <tbody>: carregando, erro ou vazio. */
export function EstadoTabela({
  carregando,
  erro,
  vazio,
  colSpan,
  textoVazio = 'Nada encontrado.',
  onTentar,
}: {
  carregando: boolean;
  erro?: unknown;
  vazio: boolean;
  colSpan: number;
  textoVazio?: ReactNode;
  onTentar?: () => void;
}) {
  if (!carregando && !erro && !vazio) return null;
  return (
    <tr>
      <td colSpan={colSpan} className="text-center py-10 text-sm">
        {carregando ? (
          <span className="text-grafite/40">Carregando...</span>
        ) : erro ? (
          <span className="text-vermelho font-semibold">
            {mensagemDeErro(erro)}{' '}
            {onTentar && (
              <button onClick={onTentar} className="underline font-bold ml-1">
                Tentar de novo
              </button>
            )}
          </span>
        ) : (
          <span className="text-grafite/40">{textoVazio}</span>
        )}
      </td>
    </tr>
  );
}

// ---- Lista no celular -----------------------------------------------------------
// No computador a lista é uma tabela; no celular cada linha vira um cartão:
// o nome em cima, o detalhe embaixo, o valor (ou a situação) à direita.
// Nada de arrastar a tela para o lado. Tocar no cartão abre o item — as ações
// (editar, excluir...) moram lá dentro, não em ícones pequenos na linha.

/** Os cartões da lista no celular (somem do computador, onde fica a tabela). */
export function ListaCelular({
  carregando,
  erro,
  vazio,
  textoVazio = 'Nada encontrado.',
  onTentar,
  children,
}: {
  carregando: boolean;
  erro?: unknown;
  vazio: boolean;
  textoVazio?: ReactNode;
  onTentar?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="md:hidden">
      {carregando ? (
        <div className="text-center py-10 text-base text-grafite/40">Carregando...</div>
      ) : erro ? (
        <div className="text-center py-8 px-4 text-base text-vermelho font-semibold">
          {mensagemDeErro(erro)}
          {onTentar && (
            <button type="button" onClick={onTentar} className="block mx-auto mt-2 underline font-bold min-h-[44px]">
              Tentar de novo
            </button>
          )}
        </div>
      ) : vazio ? (
        <div className="text-center py-10 px-4 text-base text-grafite/45">{textoVazio}</div>
      ) : (
        <div className="divide-y divide-linha">{children}</div>
      )}
    </div>
  );
}

/** Um cartão da lista no celular. */
export function CartaoItem({
  onClick,
  inicio,
  titulo,
  sub,
  extra,
  direita,
  destaque,
}: {
  onClick?: () => void;
  /** À esquerda: placa, avatar, número. */
  inicio?: ReactNode;
  titulo: ReactNode;
  sub?: ReactNode;
  /** Etiquetas embaixo (situação, avisos). */
  extra?: ReactNode;
  /** À direita: valor, quantidade, situação. */
  direita?: ReactNode;
  /** Fundo levemente marcado (ex.: estoque zerado). */
  destaque?: boolean;
}) {
  const abrir = onClick
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick,
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        },
      }
    : {};
  return (
    <div
      {...abrir}
      className={`flex items-start gap-3 px-4 py-3.5 ${onClick ? 'cursor-pointer active:bg-fundo transition' : ''} ${destaque ? 'bg-vermelho-bg/30' : ''}`}
    >
      {inicio && <div className="shrink-0 pt-0.5">{inicio}</div>}
      <div className="flex-1 min-w-0">
        <div className="text-base font-bold leading-snug break-words">{titulo}</div>
        {sub && <div className="text-sm text-grafite/60 mt-0.5 leading-snug break-words">{sub}</div>}
        {extra && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{extra}</div>}
      </div>
      {direita && <div className="shrink-0 text-right max-w-[45%]">{direita}</div>}
      {onClick && <ChevronRight size={18} className="self-center text-grafite/25 shrink-0 -mr-1" />}
    </div>
  );
}

/**
 * Filtros da lista. No computador ficam à vista, numa linha (como sempre);
 * no celular viram um botão "Filtros" que abre uma folha — a lista aparece
 * logo abaixo da busca, sem meia tela de filtros na frente.
 */
export function BarraFiltros({
  ativos,
  children,
  extra,
  noCelular,
  semMargem,
}: {
  /** Quantos filtros estão ligados (mostra no botão do celular). */
  ativos: number;
  /** Os controles de filtro. */
  children: ReactNode;
  /** Só no computador (ex.: "Exportar planilha"). */
  extra?: ReactNode;
  /** Sempre à vista no celular, ao lado do botão (ex.: as abas de situação). */
  noCelular?: ReactNode;
  /** Dentro de um `space-y-*` a margem de baixo sobra. */
  semMargem?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <div className={`hidden md:flex items-center gap-3 flex-wrap ${semMargem ? '' : 'mb-4'}`}>
        {children}
        <div className="flex-1" />
        {extra}
      </div>
      <div className={`md:hidden flex items-center gap-2 ${semMargem ? '' : 'mb-3'}`}>
        <div className="flex-1 min-w-0">{noCelular}</div>
        <button
          type="button"
          onClick={() => setAberto(true)}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border font-bold text-[15px] shrink-0 ${
            ativos > 0 ? 'border-laranja text-laranja bg-laranja/5' : 'border-linha text-petroleo bg-white'
          }`}
        >
          <SlidersHorizontal size={17} />
          Filtros
          {ativos > 0 && <span className="min-w-[1.35rem] h-[1.35rem] px-1 rounded-full bg-laranja text-white text-xs grid place-items-center">{ativos}</span>}
        </button>
      </div>
      {aberto && (
        <Folha
          titulo="Filtros"
          onFechar={() => setAberto(false)}
          rodape={
            <BtnPrimary onClick={() => setAberto(false)} className="w-full min-h-[48px] text-base">
              Ver resultados
            </BtnPrimary>
          }
        >
          {/* Cada filtro na largura toda, um embaixo do outro. */}
          <div className="space-y-3 px-2 pt-1 pb-2 [&>*]:!w-full [&_select]:!w-full">{children}</div>
        </Folha>
      )}
    </>
  );
}

export function Paginacao({
  pagina,
  porPagina,
  total,
  onPagina,
}: {
  pagina: number;
  porPagina: number;
  total: number;
  onPagina: (p: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  const de = (pagina - 1) * porPagina + 1;
  const ate = Math.min(total, pagina * porPagina);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-linha text-sm max-md:text-[15px]">
      <span className="text-grafite/50 tabular-nums">
        {de}–{ate} de {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPagina(pagina - 1)}
          disabled={pagina <= 1}
          aria-label="Página anterior"
          className="p-1.5 max-md:p-2.5 rounded-lg border border-linha disabled:opacity-40 hover:bg-fundo"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="px-2 font-semibold tabular-nums">
          {pagina} / {paginas}
        </span>
        <button
          onClick={() => onPagina(pagina + 1)}
          disabled={pagina >= paginas}
          aria-label="Próxima página"
          className="p-1.5 max-md:p-2.5 rounded-lg border border-linha disabled:opacity-40 hover:bg-fundo"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export function Badge({ children, cor = 'bg-linha text-grafite/60' }: { children: ReactNode; cor?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] max-md:text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${cor}`}>{children}</span>
  );
}

/** A placa como aparece no carro: fundo escuro, letra de forma. Nunca quebra em duas linhas. */
export function Placa({ placa, grande }: { placa: string; grande?: boolean }) {
  return (
    <span
      className={`inline-block font-mono font-bold tracking-wider bg-grafite text-white rounded whitespace-nowrap ${
        grande ? 'text-lg px-2 py-0.5' : 'text-xs max-md:text-[13px] px-1.5 py-0.5'
      }`}
    >
      {mascaraPlaca(placa)}
    </span>
  );
}

// Cartão de indicador (painel e telas financeiras).
export function Kpi({
  label,
  valor,
  sub,
  icon: Icon,
  cor = 'bg-fundo text-grafite/50',
}: {
  label: string;
  valor: ReactNode;
  sub?: ReactNode;
  icon?: LucideIcon;
  cor?: string;
}) {
  // No celular o cartão é estreito (metade da tela): ícone menor e o valor numa
  // letra que cabe — "R$ 2.000,94" encostava no ícone e passava da borda.
  return (
    <div className="bg-white rounded-2xl p-5 max-md:p-3.5 border border-linha shadow-sm relative min-w-0 h-full">
      {Icon && (
        <div className={`absolute top-4 right-4 w-11 h-11 max-md:top-3 max-md:right-3 max-md:w-8 max-md:h-8 max-md:rounded-lg rounded-xl grid place-items-center ${cor}`}>
          <Icon className="w-[22px] h-[22px] max-md:w-[17px] max-md:h-[17px]" strokeWidth={2.2} />
        </div>
      )}
      <div className="text-[13px] max-md:text-sm leading-snug text-grafite/55 font-semibold pr-12 max-md:pr-9">{label}</div>
      <div className="text-2xl xl:text-3xl max-md:text-[1.3rem] font-extrabold mt-2 leading-none tabular-nums break-words">{valor}</div>
      {sub && <div className="text-xs max-md:text-[13px] mt-2 font-semibold text-grafite/50 leading-snug">{sub}</div>}
    </div>
  );
}

// Seletor de período (Hoje / 7 dias / Este mês / Mês passado / Tudo).
// No celular é uma lista de escolha: os 5 botões lado a lado não cabiam e
// era preciso arrastar para o lado para achar o último.
export function Periodo({ value, onChange }: { value: PeriodoKey; onChange: (k: PeriodoKey) => void }) {
  return (
    <>
      <label className="md:hidden flex items-center gap-2 bg-white border border-linha rounded-xl pl-3.5 pr-2 min-h-[44px] w-full">
        <span className="text-sm font-bold text-grafite/55 shrink-0">Período</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value as PeriodoKey)}
          className="flex-1 min-w-0 bg-transparent outline-none font-bold text-petroleo py-2"
        >
          {PERIODOS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <PeriodoBotoes value={value} onChange={onChange} />
    </>
  );
}

function PeriodoBotoes({ value, onChange }: { value: PeriodoKey; onChange: (k: PeriodoKey) => void }) {
  return (
    <div className="max-md:hidden flex items-center gap-1 bg-white border border-linha rounded-xl p-1 overflow-x-auto" role="group" aria-label="Período">
      {PERIODOS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          aria-pressed={value === p.key}
          className={`px-3 py-1.5 rounded-lg text-sm font-bold transition whitespace-nowrap ${
            value === p.key ? 'bg-petroleo text-white shadow-sm' : 'text-grafite/60 hover:bg-fundo'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

// Tela de bloqueio quando o perfil não tem acesso à área.
export function Restrito({ children }: { children?: ReactNode }) {
  return (
    <div className="grid place-items-center h-[60vh] text-center">
      <div>
        <div className="w-16 h-16 rounded-2xl bg-fundo grid place-items-center mx-auto mb-3 text-grafite/40">
          <Lock size={30} strokeWidth={2} />
        </div>
        <h2 className="text-xl font-extrabold text-petroleo">Acesso restrito</h2>
        <p className="text-grafite/50 mt-1 text-sm">{children ?? 'Seu perfil não tem acesso a esta área.'}</p>
      </div>
    </div>
  );
}

/**
 * Falha ao carregar, dita na cara do usuário e com saída.
 * Tela vazia sem explicação é o pior estado possível no balcão.
 */
export function ErroAoCarregar({ erro, onTentar }: { erro: unknown; onTentar: () => void }) {
  return (
    <div className="grid place-items-center py-14 text-center">
      <div>
        <div className="w-14 h-14 rounded-2xl bg-vermelho-bg text-vermelho grid place-items-center mx-auto mb-3">
          <AlertTriangle size={26} strokeWidth={2} />
        </div>
        <div className="font-extrabold text-petroleo">Não consegui carregar</div>
        <p className="text-sm text-grafite/50 mt-1 max-w-sm">{mensagemDeErro(erro)}</p>
        <button onClick={onTentar} className="inline-flex items-center gap-2 mt-4 bg-petroleo hover:bg-petroleo/90 text-white font-bold px-4 py-2.5 rounded-xl">
          <RefreshCw size={15} /> Tentar de novo
        </button>
      </div>
    </div>
  );
}

export function Secao({ titulo, acao, children }: { titulo: ReactNode; acao?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1.5">
        <div className="text-xs max-md:text-sm font-bold text-grafite/55">{titulo}</div>
        <div className="flex-1" />
        {acao}
      </div>
      {children}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="text-sm text-grafite/40 border border-dashed border-linha rounded-lg py-3 text-center">{children}</div>;
}

export function InfoLinha({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] max-md:text-xs font-bold text-grafite/45 uppercase tracking-wide">{rotulo}</div>
      <div className="font-semibold truncate">{valor || '—'}</div>
    </div>
  );
}
