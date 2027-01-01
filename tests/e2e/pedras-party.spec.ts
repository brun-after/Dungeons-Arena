import { expect, test } from '@playwright/test';
import { build } from 'esbuild';

test('a party, o mapa e as pedras identificam o aliado e o chamado pede aceite', async ({ page }) => {
  const script = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { criarPedrasParty } from './src/ui/pedras-party';
    import { abrirRetorno } from './src/ui/mundo-paineis';
    import { criarPainelParty } from './src/ui/painel-party';
    import { atlasDoReino } from './src/ui/mapa-reino';
    import { BALANCE_PADRAO } from './src/core/contexto';
    const reino = { largura:1, altura:1, perigos:{ normal:{elitePct:0} }, regioes:[
      {id:'sul', gx:0, gy:0, nome:'Praia do Sul', perigo:'normal', nivel:[5,10], estruturas:[]} ] };
    const lugar = 'regiao:sul';
    const m = { nome:'Lia', lugar, personagemId:'pers-lia', nivel:8, atual:{id:'p2',hp:8,hpMax:10,x:2,y:1,lugar} };
    const eu = { id:'p1', bolsa:{mochila:[{itemId:'pedra_chamado',qtd:1},{itemId:'pergaminho_retorno',qtd:1}]} };
    const dado = document.body.dataset;
    const viajar = destino => { dado.viagem = destino; };
    const enviar = a => { if (a.a === 'chamadoParty') dado.pedido = JSON.stringify(a); };
    const pedras = criarPedrasParty({ reino, jogador:()=>eu, enviar, viajar, agora:Date.now, avisar:()=>{}, parar:()=>{} });
    const party = criarPainelParty({ ctx:{balance:BALANCE_PADRAO,conteudo:{presets:new Map()}}, reino,
      enviar, euAgora:()=>eu, lugarAgora:()=>lugar, abrirAliado:pedras.abrir });
    party.receber({tipo:'grupo',id:'g',membros:[{...m,eu:true,nome:'Meu',atual:{...m.atual,id:'p1'}},m]});
    const aliado = {id:m.personagemId,nome:m.nome,lugar};
    const criar = (nome, onclick) => Object.assign(document.createElement('button'), {textContent:nome, onclick});
    document.body.replaceChildren(party.botao, criar('Usar retorno',()=>abrirRetorno({central:'sul',salva:'sul',
      acampamentos:[],aliados:[aliado]}, reino, viajar)),
      criar('Usar chamado',()=>pedras.receber({tipo:'destinosChamado',aliados:[aliado]})),
      criar('Receber chamado',()=>pedras.receber({tipo:'chamadoParty',nome:'Lia',lugar,numero:12,ate:Date.now()+30000})),
      atlasDoReino(reino,lugar,[lugar],()=>{},[],[m],pedras.abrir));
    party.botao.click();
  ` }, bundle:true, format:'iife', platform:'browser', write:false,
    loader:{ '.css':'empty', '.webp':'empty' }, define:{'import.meta.glob':'miniaturasVazias'},
    banner:{js:'const miniaturasVazias = () => ({});'} });
  await page.setContent('<html><body></body></html>');
  await page.addStyleTag({ path: 'src/ui/painel-party.css' });
  await page.addScriptTag({ content: script.outputFiles[0]?.text ?? '' });
  const botao = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const corpo = page.locator('body');
  await botao('Ir até ou convocar Lia').click();
  await expect(corpo).not.toHaveAttribute('data-pedido');
  await botao(/Ir até Lia · 1 Pedra de retorno/).click();
  await expect(corpo).toHaveAttribute('data-viagem', 'aliado:pers-lia');
  await botao('Lia').click();
  await botao(/Convocar Lia · 1 Pedra do Chamado/).click();
  await expect(corpo).toHaveAttribute('data-pedido', /"alvo":"pers-lia"/);
  await botao('Usar retorno').click();
  await botao(/Ir até Lia · Praia do Sul/).click();
  await botao('Usar chamado').click();
  await botao(/Convocar Lia · Praia do Sul/).click();
  await botao('Receber chamado').click();
  await expect(page.getByRole('dialog')).toContainText('Praia do Sul');
  await botao('Recusar').click();
  await expect(corpo).toHaveAttribute('data-pedido', /"aceitar":false/);
  await botao('Receber chamado').click();
  await botao('Aceitar e viajar').click();
  await expect(corpo).toHaveAttribute('data-pedido', /"numero":12,"aceitar":true/);
});
