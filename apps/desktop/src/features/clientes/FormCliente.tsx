import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Car, ChevronDown } from 'lucide-react';
import { LABEL_TIPO_PESSOA, type CarroDTO, type ClienteDTO, type ClienteResumoDTO } from '@hermes/shared';
import { ApiError, http, mensagemDeErro } from '../../api/http';
import { useAvisos } from '../../lib/avisos';
import { mascaraCpfCnpj, mascaraPlaca, mascaraTelefone, textoParaNumero } from '../../lib/mascaras';
import { useCelular } from '../../lib/tela';
import { AreaTexto, BtnGhost, BtnPrimary, Campo, ErroFormulario, Modal, Selecao, inputCls } from '../../components/ui';
import { MARCAS } from '../veiculos/marcas';

type ClienteEditavel = Pick<ClienteDTO, 'id' | 'nome' | 'tipo' | 'cpfCnpj' | 'telefone' | 'whatsapp' | 'email'> &
  Partial<Pick<ClienteDTO, 'endereco' | 'observacoes' | 'versao'>>;

/**
 * Cadastro/edição de cliente. Abre também de dentro da OS e do orçamento.
 *
 * No celular a ordem é a do balcão de verdade: nome, telefone (que já vale
 * como WhatsApp) e o carro — tudo numa tela só. CPF, e-mail e endereço ficam
 * em "Mais dados", fechado: quase nunca se pede isso na hora.
 */
export default function FormCliente({
  cliente,
  nomeInicial = '',
  telefoneInicial = '',
  comCarro = false,
  onFechar,
  onSalvo,
}: {
  cliente: ClienteEditavel | null;
  nomeInicial?: string;
  telefoneInicial?: string;
  /** Cadastro novo pelo celular: oferece cadastrar o carro junto. */
  comCarro?: boolean;
  onFechar: () => void;
  onSalvo: (c: ClienteResumoDTO) => void;
}) {
  const qc = useQueryClient();
  const avisos = useAvisos();
  const celular = useCelular();
  const [form, setForm] = useState({
    nome: cliente?.nome ?? nomeInicial,
    tipo: cliente?.tipo ?? 'PF',
    cpfCnpj: mascaraCpfCnpj(cliente?.cpfCnpj),
    telefone: mascaraTelefone(cliente?.telefone ?? telefoneInicial),
    whatsapp: mascaraTelefone(cliente?.whatsapp),
    mesmoWhats: !cliente || !cliente.whatsapp || cliente.whatsapp === cliente.telefone,
    email: cliente?.email ?? '',
    endereco: cliente?.endereco ?? '',
    observacoes: cliente?.observacoes ?? '',
  });
  const [carro, setCarro] = useState({ placa: '', marca: '', modelo: '', ano: '' });
  const [erros, setErros] = useState<Record<string, string[]>>({});
  const [errosCarro, setErrosCarro] = useState<Record<string, string[]>>({});
  const [enviando, setEnviando] = useState(false);
  /** O cliente já foi gravado e só o carro deu erro: salvar de novo tenta só o carro. */
  const [salvo, setSalvo] = useState<ClienteDTO | null>(null);
  const temDadosExtras = !!(cliente?.cpfCnpj || cliente?.email || cliente?.endereco || cliente?.observacoes || cliente?.tipo === 'PJ');
  const [maisDados, setMaisDados] = useState(temDadosExtras);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setC = (k: keyof typeof carro, v: string) => setCarro((c) => ({ ...c, [k]: v }));

  const comCarroAqui = comCarro && !cliente && celular;
  const querCarro = comCarroAqui && !!(carro.placa || carro.modelo || carro.marca);

  async function enviar() {
    setErros({});
    setErrosCarro({});
    setEnviando(true);
    try {
      let c = salvo;
      if (!c) {
        const corpo = {
          nome: form.nome,
          tipo: form.tipo,
          cpfCnpj: form.cpfCnpj,
          telefone: form.telefone,
          whatsapp: form.mesmoWhats ? form.telefone : form.whatsapp,
          email: form.email,
          endereco: form.endereco,
          observacoes: form.observacoes,
        };
        try {
          c = cliente
            ? await http.put<ClienteDTO>(`/clientes/${cliente.id}`, { ...corpo, versao: cliente.versao })
            : await http.post<ClienteDTO>('/clientes', corpo);
        } catch (e) {
          const porCampo = e instanceof ApiError && e.erros ? e.erros : { _: [mensagemDeErro(e)] };
          setErros(porCampo);
          // O erro pode estar num campo escondido em "Mais dados": abre.
          if (porCampo.cpfCnpj || porCampo.email || porCampo.endereco || porCampo.observacoes) setMaisDados(true);
          return;
        }
        setSalvo(c);
      }

      let placa = '';
      if (querCarro) {
        try {
          const v = await http.post<CarroDTO>('/carros', {
            clienteId: c.id,
            placa: carro.placa,
            marca: carro.marca,
            modelo: carro.modelo,
            ano: textoParaNumero(carro.ano),
            combustivel: 'Flex',
          });
          placa = mascaraPlaca(v.placa);
        } catch (e) {
          // O cliente ficou salvo; o carro não. A pessoa corrige e salva de novo.
          setErrosCarro(e instanceof ApiError && e.erros ? e.erros : { _: [mensagemDeErro(e)] });
          await qc.invalidateQueries({ queryKey: ['clientes'] });
          return;
        }
      }

      await Promise.all([qc.invalidateQueries({ queryKey: ['clientes'] }), qc.invalidateQueries({ queryKey: ['carros'] })]);
      avisos.sucesso(
        cliente ? `Cliente "${c.nome}" atualizado.` : placa ? `Cliente "${c.nome}" e o carro ${placa} cadastrados.` : `Cliente "${c.nome}" cadastrado.`,
      );
      onSalvo(c);
    } finally {
      setEnviando(false);
    }
  }

  // ---- Campos (os mesmos no computador e no celular; muda a ordem) ----

  const campoNome = (
    <Campo label="Nome completo" erro={erros.nome?.[0]}>
      <input
        value={form.nome}
        onChange={(e) => set('nome', e.target.value)}
        placeholder="Ex: Carlos Andrade"
        className={inputCls}
        autoCapitalize="words"
        autoComplete="off"
        enterKeyHint="next"
        disabled={!!salvo}
      />
    </Campo>
  );
  const campoTipo = (
    <Campo label="Tipo">
      <Selecao value={form.tipo} onChange={(e) => set('tipo', e.target.value as 'PF' | 'PJ')} disabled={!!salvo}>
        <option value="PF">{LABEL_TIPO_PESSOA.PF}</option>
        <option value="PJ">{LABEL_TIPO_PESSOA.PJ}</option>
      </Selecao>
    </Campo>
  );
  const campoDocumento = (
    <Campo label={form.tipo === 'PJ' ? 'CNPJ' : 'CPF'} erro={erros.cpfCnpj?.[0]} ajuda="Opcional — mas é o que a nota fiscal vai pedir">
      <input
        value={form.cpfCnpj}
        onChange={(e) => set('cpfCnpj', mascaraCpfCnpj(e.target.value))}
        placeholder={form.tipo === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
        inputMode="numeric"
        className={inputCls}
        disabled={!!salvo}
      />
    </Campo>
  );
  const campoEmail = (
    <Campo label="E-mail" erro={erros.email?.[0]}>
      <input
        type="email"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        value={form.email}
        onChange={(e) => set('email', e.target.value)}
        className={inputCls}
        disabled={!!salvo}
      />
    </Campo>
  );
  const campoTelefone = (
    <Campo label={celular && form.mesmoWhats ? 'Telefone / WhatsApp' : 'Telefone'} erro={erros.telefone?.[0]}>
      <input
        type="tel"
        value={form.telefone}
        onChange={(e) => set('telefone', mascaraTelefone(e.target.value))}
        inputMode="tel"
        autoComplete="off"
        enterKeyHint="next"
        placeholder="(11) 98877-1234"
        className={inputCls}
        disabled={!!salvo}
      />
    </Campo>
  );
  const campoWhats = (
    <Campo label="WhatsApp" erro={erros.whatsapp?.[0]}>
      {form.mesmoWhats ? (
        <button type="button" onClick={() => set('mesmoWhats', false)} className={`${inputCls} text-left text-grafite/50`} disabled={!!salvo}>
          O mesmo do telefone <span className="text-azul font-bold">— trocar</span>
        </button>
      ) : (
        <input
          type="tel"
          value={form.whatsapp}
          onChange={(e) => set('whatsapp', mascaraTelefone(e.target.value))}
          inputMode="tel"
          placeholder="(11) 98877-1234"
          className={inputCls}
          disabled={!!salvo}
        />
      )}
    </Campo>
  );
  const campoEndereco = (
    <Campo label="Endereço" erro={erros.endereco?.[0]}>
      <input value={form.endereco} onChange={(e) => set('endereco', e.target.value)} className={inputCls} autoComplete="off" disabled={!!salvo} />
    </Campo>
  );
  const campoObs = (
    <Campo label="Observações" erro={erros.observacoes?.[0]}>
      <AreaTexto value={form.observacoes} onChange={(e) => set('observacoes', e.target.value)} rows={2} disabled={!!salvo} />
    </Campo>
  );

  const rodape = (
    <>
      <BtnGhost onClick={onFechar}>Cancelar</BtnGhost>
      <BtnPrimary type="submit" disabled={enviando}>
        {enviando ? 'Salvando...' : salvo ? 'Salvar o carro' : 'Salvar cliente'}
      </BtnPrimary>
    </>
  );

  return (
    <Modal title={cliente ? 'Editar cliente' : 'Novo cliente'} onClose={onFechar} onEnviar={() => void enviar()} size="lg" footer={rodape}>
      {celular ? (
        <>
          {campoNome}
          {campoTelefone}
          {form.mesmoWhats ? (
            <button type="button" onClick={() => set('mesmoWhats', false)} className="-mt-1.5 text-sm font-bold text-azul" disabled={!!salvo}>
              O WhatsApp é outro número
            </button>
          ) : (
            campoWhats
          )}

          {comCarroAqui && (
            <Bloco titulo="Carro do cliente" icone={<Car size={18} />} ajuda="Opcional. Dá para cadastrar depois, na ficha dele.">
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Placa" erro={errosCarro.placa?.[0]}>
                  <input
                    value={carro.placa}
                    onChange={(e) => setC('placa', mascaraPlaca(e.target.value))}
                    placeholder="ABC1D23"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    autoComplete="off"
                    className={`${inputCls} font-mono uppercase tracking-wider`}
                  />
                </Campo>
                <Campo label="Ano" erro={errosCarro.ano?.[0]}>
                  <input inputMode="numeric" value={carro.ano} onChange={(e) => setC('ano', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="2018" className={inputCls} />
                </Campo>
                <Campo label="Marca" erro={errosCarro.marca?.[0]}>
                  <input value={carro.marca} onChange={(e) => setC('marca', e.target.value)} list="marcas-cliente" autoCapitalize="words" placeholder="Fiat" className={inputCls} />
                </Campo>
                <Campo label="Modelo" erro={errosCarro.modelo?.[0]}>
                  <input value={carro.modelo} onChange={(e) => setC('modelo', e.target.value)} autoCapitalize="words" placeholder="Uno" className={inputCls} />
                </Campo>
              </div>
              <datalist id="marcas-cliente">
                {MARCAS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <ErroFormulario>{errosCarro._?.[0]}</ErroFormulario>
              {salvo && <p className="text-sm font-semibold text-verde">O cliente já foi salvo. Corrija o carro e toque em "Salvar o carro".</p>}
            </Bloco>
          )}

          <button
            type="button"
            onClick={() => setMaisDados((m) => !m)}
            className="w-full flex items-center justify-between min-h-[48px] px-3.5 rounded-xl bg-fundo font-bold text-petroleo"
            aria-expanded={maisDados}
          >
            <span>
              Mais dados <span className="font-semibold text-grafite/50 text-sm">— CPF, e-mail, endereço</span>
            </span>
            <ChevronDown size={18} className={`transition ${maisDados ? 'rotate-180' : ''}`} />
          </button>
          {maisDados && (
            <>
              {campoTipo}
              {campoDocumento}
              {campoEmail}
              {campoEndereco}
              {campoObs}
            </>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_12rem] gap-3">
            {campoNome}
            {campoTipo}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {campoDocumento}
            {campoEmail}
            {campoTelefone}
            {campoWhats}
          </div>
          {campoEndereco}
          {campoObs}
        </>
      )}
      <ErroFormulario>{erros._?.[0]}</ErroFormulario>
    </Modal>
  );
}

function Bloco({ titulo, icone, ajuda, children }: { titulo: string; icone: ReactNode; ajuda?: string; children: ReactNode }) {
  return (
    <section className="border border-linha rounded-2xl p-3.5 space-y-3">
      <div>
        <div className="flex items-center gap-2 font-extrabold text-petroleo">
          {icone} {titulo}
        </div>
        {ajuda && <p className="text-sm text-grafite/55 mt-0.5">{ajuda}</p>}
      </div>
      {children}
    </section>
  );
}
