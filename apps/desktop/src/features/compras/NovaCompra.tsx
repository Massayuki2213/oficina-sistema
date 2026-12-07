import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, PackagePlus, PackageSearch, Plus, Square, X } from 'lucide-react';
import {
  FORMAS_SAIDA,
  LABEL_FORMA_PAGAMENTO,
  brl,
  formatarQtd,
  multiplicar,
  somar,
  somarQtd,
  type CompraDTO,
  type EncomendaPendenteDTO,
  type FormaSaida,
  type FornecedorDTO,
  type PecaDTO,
} from '@hermes/shared';
import { ApiError, http, mensagemDeErro } from '../../api/http';
import { buscarPecas } from '../../api/catalogo';
import { useAvisos } from '../../lib/avisos';
import { daquiDias, hojeISO } from '../../lib/format';
import { mascaraPlaca, numeroParaTexto, textoParaNumero } from '../../lib/mascaras';
import { AreaTexto, BtnGhost, BtnPrimary, BuscaSelect, Campo, ErroFormulario, InputDinheiro, InputQuantidade, Modal, Selecao, inputCls } from '../../components/ui';
import { FormFornecedor } from '../distribuidores/FormFornecedor';

interface Linha {
  chave: number;
  peca: PecaDTO | null;
  /** Peça que ainda não existe no estoque: cadastrada junto com a compra. */
  nova: { nome: string; precoVenda: string; unidade: string; codigoBarras: string } | null;
  quantidade: string;
  custo: string;
}

let proximaChave = 1;
const linhaVazia = (nova = false): Linha => ({
  chave: proximaChave++,
  peca: null,
  nova: nova ? { nome: '', precoVenda: '', unidade: 'un', codigoBarras: '' } : null,
  quantidade: '1',
  custo: '',
});

export function NovaCompra({ onFechar, onCriada }: { onFechar: () => void; onCriada: (c: CompraDTO) => void }) {
  const qc = useQueryClient();
  const avisos = useAvisos();
  const fornecedores = useQuery({ queryKey: ['fornecedores'], queryFn: () => http.get<FornecedorDTO[]>('/fornecedores') });
  const [fornecedorId, setFornecedorId] = useState('');
  const [data, setData] = useState(hojeISO());
  const [nota, setNota] = useState('');
  const [pago, setPago] = useState(false);
  const [forma, setForma] = useState<FormaSaida>('PIX');
  const [vencimento, setVencimento] = useState(daquiDias(28));
  const [observacoes, setObservacoes] = useState('');
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [novoFornecedor, setNovoFornecedor] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const subtotal = (l: Linha) => multiplicar(Number(l.custo || 0), textoParaNumero(l.quantidade) ?? 0);
  const total = somar(...linhas.map(subtotal));
  const mudar = (chave: number, parte: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...parte } : l)));

  async function salvar() {
    if (!fornecedorId) return setErro('Escolha o distribuidor.');
    if (linhas.length === 0) return setErro('Adicione ao menos um item.');
    if (linhas.some((l) => l.nova && !l.nova.nome.trim())) return setErro('Dê um nome à peça nova.');
    if (linhas.some((l) => !l.peca && !l.nova)) return setErro('Há uma linha sem peça escolhida.');

    const corpo = {
      fornecedorId,
      data,
      numeroNota: nota.trim() || null,
      observacoes: observacoes.trim() || null,
      pago,
      formaPagamento: pago ? forma : null,
      vencimento: pago ? null : vencimento || null,
      itens: linhas.map((l) => ({
        pecaId: l.peca?.id ?? null,
        pecaNova: l.nova
          ? { nome: l.nova.nome.trim(), precoVenda: Number(l.nova.precoVenda || 0), unidade: l.nova.unidade || 'un', codigoBarras: l.nova.codigoBarras.trim() || null }
          : null,
        quantidade: textoParaNumero(l.quantidade) ?? 0,
        custoUnit: Number(l.custo || 0),
      })),
    };

    setEnviando(true);
    setErro('');
    try {
      const c = await http.post<CompraDTO>('/compras', corpo);
      await Promise.all([['compras'], ['pecas'], ['fornecedores'], ['alertas'], ['caixa'], ['relatorios']].map((queryKey) => qc.invalidateQueries({ queryKey })));
      avisos.sucesso(`Compra #${c.numero} registrada: ${c.qtdItens} item(ns) entraram no estoque.`);
      onCriada(c);
    } catch (e) {
      setErro(e instanceof ApiError && e.erros ? Object.values(e.erros).map((v) => v[0]).join(' ') : mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Modal
        title="Nova compra"
        size="xl"
        onClose={onFechar}
        onEnviar={() => void salvar()}
        footer={
          <>
            <span className="mr-auto self-center text-sm text-grafite/55 max-sm:w-full max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:text-base">
              Total <strong className="text-lg max-sm:text-xl text-petroleo tabular-nums ml-1">{brl(total)}</strong>
            </span>
            <BtnGhost onClick={onFechar}>Cancelar</BtnGhost>
            <BtnPrimary type="submit" icone={PackagePlus} disabled={enviando}>
              {enviando ? 'Registrando...' : 'Registrar compra'}
            </BtnPrimary>
          </>
        }
      >
        <div className="grid sm:grid-cols-[1fr_10rem_10rem] gap-3">
          <Campo label="Distribuidor">
            <div className="flex gap-2">
              <Selecao value={fornecedorId} onChange={(e) => setFornecedorId(e.target.value)}>
                <option value="">— escolha —</option>
                {(fornecedores.data ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </Selecao>
              <BtnGhost onClick={() => setNovoFornecedor(true)} titulo="Cadastrar distribuidor" className="!px-3">
                <Plus size={16} />
              </BtnGhost>
            </div>
          </Campo>
          <Campo label="Data da compra">
            <input type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} className={inputCls} />
          </Campo>
          <Campo label="Nº da nota">
            <input value={nota} onChange={(e) => setNota(e.target.value)} className={inputCls} maxLength={60} />
          </Campo>
        </div>

        <div className="space-y-2">
          <EncomendasDasOS
            fornecedorId={fornecedorId}
            onAdicionar={(escolhidas) =>
              setLinhas((ls) => {
                // A mesma peça encomendada por várias OS vira uma linha só: a nota traz o total.
                const novas = [...ls];
                for (const e of escolhidas) {
                  const i = novas.findIndex((l) => l.peca?.id === e.peca.id);
                  if (i >= 0) {
                    novas[i] = { ...novas[i], quantidade: numeroParaTexto(somarQtd(textoParaNumero(novas[i].quantidade) ?? 0, e.quantidade)) };
                  } else {
                    const custo = e.peca.precoCusto ? e.peca.precoCusto.toFixed(2) : '';
                    novas.push({ ...linhaVazia(), peca: e.peca, quantidade: numeroParaTexto(e.quantidade), custo });
                  }
                }
                return novas;
              })
            }
          />
          <div className="text-xs font-bold text-grafite/55">Itens</div>
          {linhas.map((l) => (
            <div key={l.chave} className="border border-linha rounded-xl p-2.5 space-y-2">
              <div className="flex items-start gap-2 flex-wrap sm:flex-nowrap">
                <div className="flex-1 min-w-[14rem]">
                  {l.nova ? (
                    <input
                      value={l.nova.nome}
                      onChange={(e) => mudar(l.chave, { nova: { ...l.nova!, nome: e.target.value } })}
                      placeholder="Nome da peça nova"
                      className={inputCls}
                      autoFocus
                    />
                  ) : (
                    <BuscaSelect<PecaDTO>
                      valor={l.peca}
                      onChange={(p) => mudar(l.chave, { peca: p, custo: p?.precoCusto != null ? p.precoCusto.toFixed(2) : l.custo })}
                      chave="pecas"
                      buscar={buscarPecas}
                      id={(p) => p.id}
                      rotulo={(p) => p.nome}
                      detalhe={(p) => `estoque ${p.estoqueAtual} ${p.unidade}${p.precoCusto != null ? ` · custo médio ${brl(p.precoCusto)}` : ''}`}
                      placeholder="Peça (nome ou código)"
                      autoFocus
                    />
                  )}
                </div>
                <div className="w-24">
                  <InputQuantidade value={l.quantidade} onChange={(v) => mudar(l.chave, { quantidade: v })} ariaLabel="Quantidade" />
                </div>
                <div className="w-36">
                  <InputDinheiro value={l.custo} onChange={(v) => mudar(l.chave, { custo: v })} />
                </div>
                <div className="w-24 text-right font-bold tabular-nums text-sm pt-3">{brl(subtotal(l))}</div>
                <button type="button" onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))} className="text-grafite/30 hover:text-vermelho p-1 pt-3" aria-label="Tirar item">
                  <X size={16} />
                </button>
              </div>
              {l.nova && (
                <div className="grid sm:grid-cols-3 gap-2">
                  <Campo label="Preço de venda">
                    <InputDinheiro value={l.nova.precoVenda} onChange={(v) => mudar(l.chave, { nova: { ...l.nova!, precoVenda: v } })} />
                  </Campo>
                  <Campo label="Unidade">
                    <input value={l.nova.unidade} onChange={(e) => mudar(l.chave, { nova: { ...l.nova!, unidade: e.target.value } })} className={inputCls} maxLength={10} />
                  </Campo>
                  <Campo label="Código de barras">
                    <input
                      value={l.nova.codigoBarras}
                      onChange={(e) => mudar(l.chave, { nova: { ...l.nova!, codigoBarras: e.target.value } })}
                      className={`${inputCls} font-mono`}
                      maxLength={50}
                    />
                  </Campo>
                </div>
              )}
            </div>
          ))}
          <div className="flex gap-3 flex-wrap">
            <button type="button" onClick={() => setLinhas((ls) => [...ls, linhaVazia()])} className="text-sm font-bold text-laranja hover:underline inline-flex items-center gap-1">
              <Plus size={14} /> Peça do estoque
            </button>
            <button type="button" onClick={() => setLinhas((ls) => [...ls, linhaVazia(true)])} className="text-sm font-bold text-laranja hover:underline inline-flex items-center gap-1">
              <Plus size={14} /> Peça nova (cadastra junto)
            </button>
          </div>
          {linhas.length > 0 && <p className="text-xs text-grafite/45">Quantidade e custo por unidade, como na nota.</p>}
        </div>

        <div className="grid sm:grid-cols-2 gap-3 items-start">
          <div className="space-y-2">
            <div className="grid grid-cols-2 bg-fundo rounded-lg p-1 gap-1" role="radiogroup" aria-label="Pagamento">
              {[
                { v: false, r: 'A prazo (boleto)' },
                { v: true, r: 'Paga agora' },
              ].map((o) => (
                <button
                  key={o.r}
                  type="button"
                  role="radio"
                  aria-checked={pago === o.v}
                  onClick={() => setPago(o.v)}
                  className={`px-3 py-2 rounded-md text-sm font-bold transition ${pago === o.v ? 'bg-white text-petroleo shadow-sm' : 'text-grafite/55'}`}
                >
                  {o.r}
                </button>
              ))}
            </div>
            {pago ? (
              <Campo label="Forma">
                <Selecao value={forma} onChange={(e) => setForma(e.target.value as FormaSaida)}>
                  {FORMAS_SAIDA.map((f) => (
                    <option key={f} value={f}>
                      {LABEL_FORMA_PAGAMENTO[f]}
                    </option>
                  ))}
                </Selecao>
              </Campo>
            ) : (
              <Campo label="Vencimento do boleto">
                <input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} className={inputCls} />
              </Campo>
            )}
          </div>
          <Campo label="Observações">
            <AreaTexto value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} maxLength={500} />
          </Campo>
        </div>
        <ErroFormulario>{erro}</ErroFormulario>
      </Modal>
      {novoFornecedor && <FormFornecedor fornecedor={null} onFechar={() => setNovoFornecedor(false)} onSalvo={(f) => setFornecedorId(f.id)} />}
    </>
  );
}

/**
 * RN-03 — as peças que as OS encomendaram e ainda não chegaram. Começam
 * marcadas as que foram pedidas a este distribuidor; adicionadas à nota,
 * a compra atende as encomendas sozinha (a peça sai da lista da OS e fica
 * com o custo desta nota).
 */
function EncomendasDasOS({ fornecedorId, onAdicionar }: { fornecedorId: string; onAdicionar: (e: EncomendaPendenteDTO[]) => void }) {
  const consulta = useQuery({ queryKey: ['compras', 'encomendas'], queryFn: () => http.get<EncomendaPendenteDTO[]>('/compras/encomendas') });
  const [adicionadas, setAdicionadas] = useState<Set<string>>(new Set());
  const [marcadas, setMarcadas] = useState<Set<string> | null>(null);

  const pendentes = (consulta.data ?? []).filter((e) => !adicionadas.has(e.id));
  if (pendentes.length === 0) return null;

  // Sem escolha do usuário, vale o padrão: as pedidas a este distribuidor.
  const padrao = new Set(pendentes.filter((e) => e.pedido?.fornecedor.id === fornecedorId).map((e) => e.id));
  const atuais = marcadas ?? padrao;
  const escolhidas = pendentes.filter((e) => atuais.has(e.id));

  const alternar = (id: string) =>
    setMarcadas(() => {
      const n = new Set(atuais);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="border-[1.6px] border-amarelo/30 bg-amarelo-bg/40 rounded-xl p-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold text-petroleo inline-flex items-center gap-1.5">
          <PackageSearch size={15} /> Peças encomendadas pelas OS ({pendentes.length})
        </span>
        <button
          type="button"
          disabled={escolhidas.length === 0}
          onClick={() => {
            onAdicionar(escolhidas);
            setAdicionadas((a) => new Set([...a, ...escolhidas.map((e) => e.id)]));
            setMarcadas(null);
          }}
          className="ml-auto text-sm font-bold text-laranja hover:underline disabled:text-grafite/30 disabled:no-underline inline-flex items-center gap-1"
        >
          <Plus size={14} /> Adicionar à compra ({escolhidas.length})
        </button>
      </div>
      <div className="divide-y divide-linha/70 max-h-48 overflow-y-auto">
        {pendentes.map((e) => {
          const marcada = atuais.has(e.id);
          return (
            <button
              key={e.id}
              type="button"
              role="checkbox"
              aria-checked={marcada}
              onClick={() => alternar(e.id)}
              className="w-full flex items-start gap-2 py-1.5 text-left"
            >
              <span className={`mt-0.5 shrink-0 ${marcada ? 'text-laranja' : 'text-grafite/30'}`}>
                {marcada ? <CheckSquare size={16} /> : <Square size={16} />}
              </span>
              <span className="flex-1 min-w-0 text-sm">
                <span className="font-bold">
                  {formatarQtd(e.quantidade, e.peca.unidade)} — {e.peca.nome}
                </span>
                <span className="block text-xs text-grafite/55">
                  OS #{e.os.numero} · {e.os.modelo} {mascaraPlaca(e.os.placa)}
                  {e.pedido ? ` · pedida a ${e.pedido.fornecedor.nome}` : ' · ainda não pedida'}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-grafite/55">Marque o que veio nesta nota. A peça sai da lista da OS e fica com o custo desta compra.</p>
    </div>
  );
}
