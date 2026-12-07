import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Car,
  ClipboardList,
  FileText,
  Home,
  LogOut,
  Menu,
  Package,
  Plus,
  ShoppingBag,
  UserPlus,
  Users,
  Wrench as Logo,
  type LucideIcon,
} from 'lucide-react';
import { LABEL_PERFIL, VERSAO } from '@hermes/shared';
import { useSessao } from '../features/acesso/sessao';
import { useOficina } from '../api/catalogo';
import { iniciais } from '../lib/format';
import { GRUPOS, ROTAS, podeAcessar } from '../rotas';
import { BuscaPlaca } from './BuscaPlaca';
import { Folha, ItemFolha } from './ui';

export default function Layout({ children }: { children: ReactNode }) {
  const { usuario, sair, pode } = useSessao();
  const oficina = useOficina();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const [mais, setMais] = useState(false);
  const [novo, setNovo] = useState(false);

  // Trocou de tela: fecha as folhas do celular.
  useEffect(() => {
    setMais(false);
    setNovo(false);
  }, [pathname]);

  const menu = (
    <aside className="bg-petroleo text-[#cfe0ea] flex flex-col h-full overflow-y-auto w-[238px]">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
        <div className="w-9 h-9 rounded-[10px] bg-laranja text-white grid place-items-center shadow-lg shadow-laranja/40 shrink-0">
          <Logo size={20} strokeWidth={2.4} />
        </div>
        <div className="min-w-0">
          <div className="text-xl font-extrabold text-white tracking-wide leading-none">HERMES</div>
          <div className="text-[10px] text-[#8fb0c4] truncate">{oficina.nome}</div>
        </div>
      </div>

      <nav className="py-2 flex-1" aria-label="Menu principal">
        {GRUPOS.map((grupo) => {
          const itens = ROTAS.filter((r) => r.grupo === grupo && podeAcessar(r, usuario));
          if (itens.length === 0) return null;
          return (
            <div key={grupo} className="px-3 pb-1 pt-3">
              {grupo !== 'Principal' && (
                <div className="text-[10px] uppercase tracking-widest text-[#6f95ab] font-bold px-2 pb-1.5">{grupo}</div>
              )}
              {itens.map((r) => {
                const Icone = r.icone;
                return (
                  <NavLink
                    key={r.caminho}
                    to={r.caminho}
                    end={r.caminho === '/'}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                        isActive ? 'bg-laranja text-white shadow-md shadow-laranja/30' : 'hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icone size={18} strokeWidth={2} className="shrink-0" />
                    <span>{r.rotulo}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="px-5 py-3 text-[10px] text-[#6f95ab] border-t border-white/10">Hermes {VERSAO}</div>
    </aside>
  );

  return (
    <div className="lg:grid lg:grid-cols-[238px_1fr] h-dvh">
      {/* Menu fixo em tela grande; no celular e no tablet, a barra de baixo. */}
      <div className="hidden lg:block h-dvh nao-imprimir">{menu}</div>

      <div className="flex flex-col h-dvh min-w-0">
        <header className="nao-imprimir shrink-0 bg-white border-b border-linha shadow-sm z-10 pt-[env(safe-area-inset-top)]">
          <div className="h-16 flex items-center gap-3 px-3 sm:px-6">
            <button
              type="button"
              onClick={() => navegar('/')}
              className="lg:hidden w-10 h-10 rounded-[10px] bg-laranja text-white grid place-items-center shadow-md shadow-laranja/30 shrink-0"
              aria-label="Início"
            >
              <Logo size={20} strokeWidth={2.4} />
            </button>

            <BuscaPlaca />

            {pode('atender') && (
              <div className="hidden lg:flex items-center gap-2">
                <button
                  onClick={() => navegar('/ordens?nova=1')}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-white bg-laranja hover:bg-laranja-deep px-3 py-2 rounded-lg shadow-sm"
                  title="Abrir uma OS direto, sem orçamento"
                >
                  <Plus size={16} /> OS
                </button>
                <button
                  onClick={() => navegar('/orcamentos?novo=1')}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-petroleo border border-linha hover:bg-fundo px-3 py-2 rounded-lg"
                >
                  <FileText size={15} /> Orçamento
                </button>
              </div>
            )}

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              {/* Celular: o avatar abre o menu (conta, todas as telas, Sair). */}
              <button
                type="button"
                onClick={() => setMais(true)}
                className="lg:hidden flex items-center gap-2.5 text-left"
                aria-label="Minha conta e todas as telas"
              >
                <div className="w-10 h-10 rounded-full bg-petroleo text-white grid place-items-center font-bold text-sm shrink-0">
                  {iniciais(usuario?.nome ?? '')}
                </div>
                <div className="leading-tight hidden sm:block">
                  <div className="font-bold text-[13px]">{usuario?.nome}</div>
                  <div className="text-[11px] text-grafite/50">{usuario ? LABEL_PERFIL[usuario.perfil] : ''}</div>
                </div>
              </button>
              <div className="hidden lg:flex items-center gap-2.5 pl-3 border-l border-linha">
                <div className="w-9 h-9 rounded-full bg-petroleo text-white grid place-items-center font-bold text-sm shrink-0">
                  {iniciais(usuario?.nome ?? '')}
                </div>
                <div className="leading-tight">
                  <div className="font-bold text-[13px]">{usuario?.nome}</div>
                  <div className="text-[11px] text-grafite/50">{usuario ? LABEL_PERFIL[usuario.perfil] : ''}</div>
                </div>
              </div>
              <button
                onClick={() => void sair()}
                title="Sair do sistema"
                className="hidden lg:inline-flex items-center gap-1.5 text-[13px] font-semibold text-grafite/60 hover:text-vermelho px-2.5 py-2 rounded-lg hover:bg-fundo transition"
              >
                <LogOut size={16} /> <span>Sair</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-7">{children}</main>

        <BarraDeBaixo abrirNovo={() => setNovo(true)} abrirMais={() => setMais(true)} maisAberto={mais} />
      </div>

      {novo && <FolhaNovo onFechar={() => setNovo(false)} />}
      {mais && <FolhaMais onFechar={() => setMais(false)} />}
    </div>
  );
}

// ---- Celular e tablet: a barra de baixo ------------------------------------------
// O que se usa o dia inteiro fica a um toque, perto do polegar; o resto do
// sistema mora no "Mais". O "+ Novo" junta tudo o que começa um atendimento.

function BarraDeBaixo({ abrirNovo, abrirMais, maisAberto }: { abrirNovo: () => void; abrirMais: () => void; maisAberto: boolean }) {
  const { usuario, pode } = useSessao();
  const { pathname } = useLocation();
  const acesso = (caminho: string) => {
    const r = ROTAS.find((x) => x.caminho === caminho);
    return !!r && podeAcessar(r, usuario);
  };
  // Quem cadastra cliente vê Clientes; o mecânico vê o Estoque (onde ele procura peça).
  const quarta = acesso('/clientes')
    ? { para: '/clientes', icone: Users, rotulo: 'Clientes' }
    : { para: '/estoque', icone: Package, rotulo: 'Estoque' };
  const abas = [
    { para: '/', icone: Home, rotulo: 'Início' },
    { para: '/ordens', icone: ClipboardList, rotulo: 'OS' },
    { para: '/agenda', icone: CalendarDays, rotulo: 'Agenda' },
    quarta,
  ];
  const comNovo = pode('atender') || pode('cadastrarClientes');
  // "Mais" fica aceso quando a tela aberta não tem aba própria.
  const foraDasAbas = !abas.some((a) => (a.para === '/' ? pathname === '/' : pathname.startsWith(a.para)));

  const aba = (a: (typeof abas)[number]) => (
    <NavLink
      key={a.para}
      to={a.para}
      end={a.para === '/'}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-0.5 min-w-0 text-xs font-bold transition ${isActive ? 'text-laranja' : 'text-grafite/55 active:text-grafite'}`
      }
    >
      <a.icone size={23} strokeWidth={2.1} />
      <span className="truncate max-w-full">{a.rotulo}</span>
    </NavLink>
  );

  return (
    <nav className="lg:hidden nao-imprimir shrink-0 bg-white border-t border-linha shadow-[0_-2px_10px_rgba(15,61,87,0.06)] pb-[env(safe-area-inset-bottom)]" aria-label="Atalhos">
      <div className={`h-16 grid ${comNovo ? 'grid-cols-6' : 'grid-cols-5'} px-1`}>
        {aba(abas[0])}
        {aba(abas[1])}
        {comNovo && (
          <button type="button" onClick={abrirNovo} className="flex flex-col items-center justify-center gap-0.5 text-xs font-bold text-laranja" aria-label="Novo: OS, orçamento, venda, horário ou cliente">
            <span className="w-11 h-9 rounded-xl bg-laranja text-white grid place-items-center shadow-md shadow-laranja/30">
              <Plus size={24} strokeWidth={2.6} />
            </span>
            Novo
          </button>
        )}
        {aba(abas[2])}
        {aba(abas[3])}
        <button
          type="button"
          onClick={abrirMais}
          className={`flex flex-col items-center justify-center gap-0.5 text-xs font-bold ${maisAberto || foraDasAbas ? 'text-laranja' : 'text-grafite/55'}`}
        >
          <Menu size={23} strokeWidth={2.1} />
          Mais
        </button>
      </div>
    </nav>
  );
}

/** "+ Novo": tudo o que começa um atendimento, com uma linha explicando cada um. */
function FolhaNovo({ onFechar }: { onFechar: () => void }) {
  const { pode } = useSessao();
  const navegar = useNavigate();
  const ir = (destino: string) => {
    onFechar();
    navegar(destino);
  };
  return (
    <Folha titulo="O que você quer fazer?" onFechar={onFechar}>
      {pode('atender') && (
        <>
          <ItemFolha icone={FileText} rotulo="Orçamento" detalhe="Passar um preço ao cliente e mandar no WhatsApp" destaque onClick={() => ir('/orcamentos?novo=1')} />
          <ItemFolha icone={ClipboardList} rotulo="Nova OS" detalhe="O carro já vai ficar na oficina" onClick={() => ir('/ordens?nova=1')} />
          {pode('receberPagamentos') && <ItemFolha icone={ShoppingBag} rotulo="Venda de balcão" detalhe="Peça vendida direto, sem OS" onClick={() => ir('/vendas?nova=1')} />}
          <ItemFolha icone={CalendarDays} rotulo="Marcar horário" detalhe="Agendar a vinda do cliente" onClick={() => ir('/agenda?nova=1')} />
        </>
      )}
      {pode('cadastrarClientes') && (
        <>
          <ItemFolha icone={UserPlus} rotulo="Novo cliente" detalhe="Nome, telefone e o carro dele" onClick={() => ir('/clientes?novo=1')} />
          <ItemFolha icone={Car} rotulo="Novo veículo" detalhe="Carro de um cliente que já existe" onClick={() => ir('/veiculos?novo=1')} />
        </>
      )}
    </Folha>
  );
}

/** "Mais": quem está usando, todas as telas do sistema e o Sair. */
function FolhaMais({ onFechar }: { onFechar: () => void }) {
  const { usuario, sair } = useSessao();
  const oficina = useOficina();
  const { pathname } = useLocation();
  return (
    <Folha titulo="Menu" onFechar={onFechar}>
      <div className="flex items-center gap-3 mx-2 mb-2 p-3 rounded-2xl bg-fundo">
        <div className="w-11 h-11 rounded-full bg-petroleo text-white grid place-items-center font-bold shrink-0">{iniciais(usuario?.nome ?? '')}</div>
        <div className="min-w-0 flex-1">
          <div className="font-extrabold text-base truncate">{usuario?.nome}</div>
          <div className="text-sm text-grafite/55 truncate">
            {usuario ? LABEL_PERFIL[usuario.perfil] : ''} · {oficina.nome}
          </div>
        </div>
      </div>

      {GRUPOS.filter((g) => g !== 'Principal').map((grupo) => {
        const itens = ROTAS.filter((r) => r.grupo === grupo && podeAcessar(r, usuario));
        if (itens.length === 0) return null;
        return (
          <section key={grupo} className="px-1 pt-3">
            <h4 className="text-xs uppercase tracking-widest text-grafite/45 font-bold px-2 pb-2">{grupo}</h4>
            <div className="grid grid-cols-3 gap-2">
              {itens.map((r) => (
                <Atalho key={r.caminho} para={r.caminho} icone={r.icone} rotulo={r.rotulo} ativo={pathname.startsWith(r.caminho)} />
              ))}
            </div>
          </section>
        );
      })}

      <div className="px-1 pt-4 pb-1">
        <button
          type="button"
          onClick={() => void sair()}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-[1.6px] border-vermelho/30 text-vermelho font-bold text-base"
        >
          <LogOut size={18} /> Sair do sistema
        </button>
        <div className="text-center text-xs text-grafite/40 mt-3">Hermes {VERSAO}</div>
      </div>
    </Folha>
  );
}

function Atalho({ para, icone: Icone, rotulo, ativo }: { para: string; icone: LucideIcon; rotulo: string; ativo: boolean }) {
  return (
    <NavLink
      to={para}
      className={`flex flex-col items-center justify-center gap-1.5 text-center rounded-2xl border px-1.5 py-3 min-h-[84px] text-[13px] font-bold leading-tight transition ${
        ativo ? 'border-laranja bg-laranja/5 text-laranja' : 'border-linha text-petroleo active:bg-fundo'
      }`}
    >
      <Icone size={24} strokeWidth={2} />
      <span>{rotulo}</span>
    </NavLink>
  );
}
