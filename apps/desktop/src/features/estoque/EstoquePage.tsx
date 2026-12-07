import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ClipboardCheck, History, Pencil, Plus, ScanBarcode, Trash2 } from 'lucide-react';
import { brl, formatarQtd, type PecaDTO } from '@hermes/shared';
import { ApiError, http, mensagemDeErro } from '../../api/http';
import { useAcao } from '../../api/acoes';
import { buscarTodas, useListaPaginada, useParametroDeTela } from '../../api/lista';
import { useAvisos } from '../../lib/avisos';
import { baixarCSV } from '../../lib/csv';
import { useSessao } from '../acesso/sessao';
import { CatalogoInicial } from '../configuracoes/CatalogoInicial';
import {
  AcaoEditar,
  AcaoExcluir,
  BarraFiltros,
  BtnGhost,
  BtnIcone,
  BtnPrimary,
  CampoBusca,
  CartaoItem,
  EstadoTabela,
  Folha,
  ItemFolha,
  ListaCelular,
  Marcador,
  PageHeader,
  Paginacao,
  Painel,
  Selecao,
  linhaCls,
  tdCls,
  thCls,
} from '../../components/ui';
import { FormPeca } from './FormPeca';
import { AjustePeca, EntradaPeca, KardexPeca } from './Movimentos';

type Janela = { tipo: 'form'; peca: PecaDTO | null; codigo?: string } | { tipo: 'entrada' | 'ajuste' | 'kardex'; peca: PecaDTO } | null;

/** Opção do filtro para achar o que ainda não foi organizado. */
const SEM_CATEGORIA = '__sem__';

export default function EstoquePage() {
  const { pode } = useSessao();
  const avisos = useAvisos();
  const [baixo, setBaixo] = useState(false);
  const [categoria, setCategoria] = useState('');
  const categorias = useQuery({ queryKey: ['pecas', 'categorias'], queryFn: () => http.get<string[]>('/pecas/categorias') });
  const filtros = {
    baixo: baixo || undefined,
    categoria: categoria && categoria !== SEM_CATEGORIA ? categoria : undefined,
    semCategoria: categoria === SEM_CATEGORIA || undefined,
  };
  const lista = useListaPaginada<PecaDTO>('pecas', '/pecas', filtros);
  const itens = lista.dados?.itens ?? [];
  const [janela, setJanela] = useState<Janela>(null);
  /** Celular: a peça tocada, com as ações dela numa folha. */
  const [acoesDe, setAcoesDe] = useState<PecaDTO | null>(null);
  const verCusto = pode('verCusto');

  // /estoque?baixo=1 (vindo do alerta do painel).
  const [baixoParam, limparBaixo] = useParametroDeTela('baixo');
  useEffect(() => {
    if (baixoParam) {
      setBaixo(true);
      limparBaixo();
    }
  }, [baixoParam, limparBaixo]);

  const excluir = useAcao((p: PecaDTO) => http.delete(`/pecas/${p.id}`), {
    invalidar: [['pecas'], ['alertas']],
    sucesso: 'Peça retirada do catálogo. O histórico continua guardado.',
  });

  async function confirmarExclusao(p: PecaDTO) {
    const ok = await avisos.confirmar({
      titulo: `Tirar ${p.nome} do catálogo?`,
      mensagem: 'Ela some das buscas. As OS, vendas e a movimentação antigas continuam guardadas.',
      botao: 'Tirar do catálogo',
      perigo: true,
    });
    if (ok) excluir.mutate(p);
  }

  async function exportar() {
    const todas = await buscarTodas<PecaDTO>('/pecas', { ...filtros, busca: lista.busca });
    baixarCSV(
      `estoque-${new Date().toISOString().slice(0, 10)}`,
      [
        { titulo: 'Peça', valor: (p) => p.nome },
        { titulo: 'Categoria', valor: (p) => p.categoria },
        { titulo: 'Código de barras', valor: (p) => p.codigoBarras },
        { titulo: 'SKU', valor: (p) => p.sku },
        { titulo: 'Local', valor: (p) => p.localizacao },
        { titulo: 'Estoque', valor: (p) => p.estoqueAtual },
        { titulo: 'Unidade', valor: (p) => p.unidade },
        { titulo: 'Mínimo', valor: (p) => p.estoqueMinimo },
        { titulo: 'Preço de venda', valor: (p) => p.precoVenda },
        ...(verCusto ? [{ titulo: 'Custo médio', valor: (p: PecaDTO) => p.precoCusto }] : []),
      ],
      todas,
    );
  }

  return (
    <div>
      <PageHeader
        title="Estoque"
        subtitle={`${lista.dados?.total ?? 0} item(ns)${baixo ? ' com estoque baixo' : ''}`}
        acao={
          pode('alterarPrecoCusto') && (
            <BtnPrimary icone={Plus} onClick={() => setJanela({ tipo: 'form', peca: null })}>
              Nova peça
            </BtnPrimary>
          )
        }
      >
        {/* No celular a busca desce para o lado do botão Filtros. */}
        <div className="max-md:hidden">
          <CampoBusca valor={lista.busca} onBuscar={lista.setBusca} placeholder="Nome, código ou prateleira..." autoFocus />
        </div>
      </PageHeader>

      <BarraFiltros
        ativos={(categoria ? 1 : 0) + (baixo ? 1 : 0)}
        noCelular={<CampoBusca valor={lista.busca} onBuscar={lista.setBusca} placeholder="Nome, código, prateleira..." />}
        extra={
          <BtnGhost onClick={() => void exportar()} className="text-sm">
            Exportar planilha
          </BtnGhost>
        }
      >
        {/* O leitor de código de barras é do balcão (computador): no celular não aparece. */}
        {pode('movimentarEstoque') && (
          <div className="max-md:hidden">
            <LeitorEntrada
              onAchou={(p) => setJanela({ tipo: 'entrada', peca: p })}
              onNaoAchou={(codigo) => {
                if (pode('alterarPrecoCusto')) setJanela({ tipo: 'form', peca: null, codigo });
                else avisos.erro(`Nenhuma peça com o código ${codigo}. Peça ao Dono para cadastrá-la.`);
              }}
            />
          </div>
        )}
        <div className="w-56">
          <Selecao value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {(categorias.data ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value={SEM_CATEGORIA}>Sem categoria</option>
          </Selecao>
        </div>
        <div className="w-60">
          <Marcador checked={baixo} onChange={setBaixo}>
            Só o que precisa repor
          </Marcador>
        </div>
      </BarraFiltros>

      {pode('configurarOficina') && !lista.busca && !baixo && !categoria && lista.dados?.total === 0 && <CatalogoInicial />}

      <Painel>
        <table className="w-full max-md:hidden">
          <thead>
            <tr className="border-b border-linha">
              <th className={thCls}>Peça</th>
              <th className={thCls}>Local</th>
              <th className={`${thCls} text-right`}>Estoque</th>
              <th className={`${thCls} text-right`}>Venda</th>
              {verCusto && <th className={`${thCls} text-right`}>Custo</th>}
              {verCusto && <th className={`${thCls} text-right`}>Margem</th>}
              <th className={`${thCls} text-right`}>Ações</th>
            </tr>
          </thead>
          <tbody>
            <EstadoTabela
              carregando={lista.consulta.isPending}
              erro={lista.consulta.error}
              vazio={itens.length === 0}
              colSpan={verCusto ? 7 : 5}
              textoVazio={baixo ? 'Nada abaixo do mínimo. Estoque em dia!' : 'Nenhuma peça encontrada.'}
              onTentar={() => void lista.consulta.refetch()}
            />
            {itens.map((p) => (
              <tr key={p.id} className={linhaCls}>
                <td className={tdCls}>
                  <div className="font-bold">{p.nome}</div>
                  <div className="text-xs text-grafite/45">
                    {p.categoria && <span className="font-semibold text-grafite/60">{p.categoria}</span>}
                    {p.categoria && (p.codigoBarras || p.sku) && ' · '}
                    <span className="font-mono">{[p.codigoBarras, p.sku].filter(Boolean).join(' · ') || (p.categoria ? '' : '—')}</span>
                  </div>
                </td>
                <td className={`${tdCls} text-grafite/60`}>{p.localizacao ?? '—'}</td>
                <td className={`${tdCls} text-right whitespace-nowrap`}>
                  <span className={`font-extrabold tabular-nums ${p.estoqueAtual <= 0 ? 'text-vermelho' : p.estoqueBaixo ? 'text-amarelo' : ''}`}>
                    {formatarQtd(p.estoqueAtual, p.unidade)}
                  </span>
                  <div className="text-[11px] text-grafite/40">mín. {formatarQtd(p.estoqueMinimo)}</div>
                </td>
                <td className={`${tdCls} text-right tabular-nums font-semibold`}>
                  {p.precoADefinir ? (
                    <span className="text-amarelo font-bold text-xs" title="Cadastrada pelo balcão só com o nome: defina custo e preço de venda">
                      a definir
                    </span>
                  ) : (
                    brl(p.precoVenda)
                  )}
                </td>
                {verCusto && <td className={`${tdCls} text-right tabular-nums text-grafite/60`}>{p.precoCusto != null ? brl(p.precoCusto) : '—'}</td>}
                {verCusto && (
                  <td className={`${tdCls} text-right tabular-nums ${p.margemPct != null && p.margemPct < 0 ? 'text-vermelho font-bold' : 'text-grafite/60'}`}>
                    {p.margemPct != null ? `${p.margemPct.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%` : '—'}
                  </td>
                )}
                <td className={`${tdCls} text-right whitespace-nowrap`}>
                  {pode('movimentarEstoque') && <BtnIcone icone={ArrowDownToLine} titulo="Dar entrada" onClick={() => setJanela({ tipo: 'entrada', peca: p })} />}
                  {pode('ajustarEstoque') && <BtnIcone icone={ClipboardCheck} titulo="Inventário (acertar contagem)" onClick={() => setJanela({ tipo: 'ajuste', peca: p })} />}
                  <BtnIcone icone={History} titulo="Movimentação (kardex)" onClick={() => setJanela({ tipo: 'kardex', peca: p })} />
                  {pode('alterarPrecoCusto') && <AcaoEditar onClick={() => setJanela({ tipo: 'form', peca: p })} />}
                  {pode('apagarRegistros') && <AcaoExcluir onClick={() => void confirmarExclusao(p)} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListaCelular
          carregando={lista.consulta.isPending}
          erro={lista.consulta.error}
          vazio={itens.length === 0}
          textoVazio={baixo ? 'Nada abaixo do mínimo. Estoque em dia!' : 'Nenhuma peça encontrada.'}
          onTentar={() => void lista.consulta.refetch()}
        >
          {itens.map((p) => (
            <CartaoItem
              key={p.id}
              onClick={() => setAcoesDe(p)}
              titulo={p.nome}
              sub={[p.categoria, p.localizacao && `prateleira ${p.localizacao}`].filter(Boolean).join(' · ') || undefined}
              extra={
                p.precoADefinir ? (
                  <span className="text-sm font-bold text-amarelo">preço a definir</span>
                ) : (
                  <span className="text-sm font-semibold text-grafite/70 tabular-nums">venda {brl(p.precoVenda)}</span>
                )
              }
              direita={
                <>
                  <div className={`text-lg font-extrabold tabular-nums leading-tight ${p.estoqueAtual <= 0 ? 'text-vermelho' : p.estoqueBaixo ? 'text-amarelo' : ''}`}>
                    {formatarQtd(p.estoqueAtual, p.unidade)}
                  </div>
                  <div className="text-xs text-grafite/45">mín. {formatarQtd(p.estoqueMinimo)}</div>
                </>
              }
            />
          ))}
        </ListaCelular>
        <Paginacao pagina={lista.pagina} porPagina={lista.porPagina} total={lista.dados?.total ?? 0} onPagina={lista.setPagina} />
      </Painel>

      {acoesDe && (
        <Folha
          titulo={
            <>
              {acoesDe.nome}
              <span className="block text-sm font-semibold text-grafite/55">
                {formatarQtd(acoesDe.estoqueAtual, acoesDe.unidade)} em estoque
                {acoesDe.precoADefinir ? ' · preço a definir' : ` · venda ${brl(acoesDe.precoVenda)}`}
                {verCusto && acoesDe.precoCusto != null && ` · custo ${brl(acoesDe.precoCusto)}`}
              </span>
            </>
          }
          onFechar={() => setAcoesDe(null)}
        >
          {(() => {
            const p = acoesDe;
            const fazer = (j: Janela) => () => {
              setAcoesDe(null);
              setJanela(j);
            };
            return (
              <>
                {pode('movimentarEstoque') && (
                  <ItemFolha icone={ArrowDownToLine} rotulo="Dar entrada" detalhe="Chegou peça: soma no estoque" destaque onClick={fazer({ tipo: 'entrada', peca: p })} />
                )}
                {pode('ajustarEstoque') && (
                  <ItemFolha icone={ClipboardCheck} rotulo="Acertar a contagem" detalhe="Inventário: o que tem de verdade na prateleira" onClick={fazer({ tipo: 'ajuste', peca: p })} />
                )}
                <ItemFolha icone={History} rotulo="Ver movimentação" detalhe="Entradas e saídas desta peça" onClick={fazer({ tipo: 'kardex', peca: p })} />
                {pode('alterarPrecoCusto') && <ItemFolha icone={Pencil} rotulo="Editar peça" detalhe="Nome, preço, mínimo, prateleira" onClick={fazer({ tipo: 'form', peca: p })} />}
                {pode('apagarRegistros') && (
                  <ItemFolha
                    icone={Trash2}
                    rotulo="Tirar do catálogo"
                    perigo
                    onClick={() => {
                      setAcoesDe(null);
                      void confirmarExclusao(p);
                    }}
                  />
                )}
              </>
            );
          })()}
        </Folha>
      )}
      {janela?.tipo === 'form' && <FormPeca peca={janela.peca} codigoInicial={janela.codigo} onFechar={() => setJanela(null)} />}
      {janela?.tipo === 'entrada' && <EntradaPeca peca={janela.peca} onFechar={() => setJanela(null)} />}
      {janela?.tipo === 'ajuste' && <AjustePeca peca={janela.peca} onFechar={() => setJanela(null)} />}
      {janela?.tipo === 'kardex' && <KardexPeca peca={janela.peca} onFechar={() => setJanela(null)} />}
    </div>
  );
}

/**
 * Entrada pelo leitor: o leitor de código de barras "digita" o código e
 * aperta Enter. Achou a peça, abre a entrada; não achou, oferece cadastrar.
 */
function LeitorEntrada({ onAchou, onNaoAchou }: { onAchou: (p: PecaDTO) => void; onNaoAchou: (codigo: string) => void }) {
  const [codigo, setCodigo] = useState('');
  const [buscando, setBuscando] = useState(false);
  const avisos = useAvisos();

  async function buscar() {
    const c = codigo.trim();
    if (!c) return;
    setBuscando(true);
    try {
      onAchou(await http.get<PecaDTO>(`/pecas/codigo/${encodeURIComponent(c)}`));
      setCodigo('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        onNaoAchou(c);
        setCodigo('');
      } else avisos.erro(mensagemDeErro(e));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void buscar();
      }}
      className="flex items-center gap-2 bg-white border border-linha rounded-xl px-3 py-2 w-full sm:w-80 focus-within:border-laranja"
    >
      <ScanBarcode size={18} className="text-grafite/40 shrink-0" />
      <input
        value={codigo}
        disabled={buscando}
        onChange={(e) => setCodigo(e.target.value)}
        placeholder="Entrada rápida: bipe o código de barras"
        aria-label="Código de barras para entrada rápida"
        className="flex-1 min-w-0 outline-none text-sm bg-transparent font-mono"
      />
    </form>
  );
}
