// Executado em um Chromium local sem páginas externas, sem credenciais, STUN ou TURN.
import { canalLan } from '../../src/plataforma/canal-lan';
import { Compensador } from './atraso';
declare function entregar(id: string, texto: string): Promise<void>;
const pares = new Map<string, { pc: RTCPeerConnection; enviar?: (t: string) => void }>();
async function aceitar(id: string, oferta: string) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  const par: { pc: RTCPeerConnection; enviar?: (t:string) => void } = { pc };
  pares.set(id, par);
  let ping = 0;
  let ultima = performance.now();
  let aguardando = '';
  let abriu = false;
  const encerrar = () => {
    if (!pares.delete(id)) return;
    clearInterval(ping);
    pc.close();
    void entregar(id,'sair');
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') encerrar(); };
  setTimeout(() => { if (!abriu) encerrar(); },30000);
  pc.ondatachannel = ({ channel }) => {
    if (abriu || channel.label !== 'mundo') { channel.close(); return; }
    abriu = true;
    const comp = new Compensador();
    const enviar = canalLan(channel, t => {
      if (t.startsWith('?')) {
        if (t === aguardando) {
          const agora = performance.now();
          comp.medir(agora - inicio);
          ultima = agora;
          aguardando = '';
        }
        return;
      }
      setTimeout(() => { if (pares.has(id)) void entregar(id,t); },comp.atrasar(0,performance.now()));
    }, 20000);
    par.enviar = t => { setTimeout(() => { enviar(t); },comp.atrasar(1,performance.now())); };
    channel.onclose = encerrar;
    let inicio = performance.now();
    const medir = () => {
      if (performance.now() - ultima > 15000) { encerrar(); return; }
      if (channel.readyState !== 'open') return;
      inicio = performance.now();
      aguardando = '?' + crypto.getRandomValues(new Uint32Array(4)).join('-');
      enviar(aguardando);
    };
    medir();
    ping = window.setInterval(medir,700);
  };
  try {
    // O PC não recebe do convidado uma lista de endereços para contatar.
    const sdp = oferta.split('\r\n').filter(l => !l.startsWith('a=candidate:') && !l.startsWith('a=end-of-candidates')).join('\r\n');
    await pc.setRemoteDescription({ type:'offer', sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await new Promise<void>(resolve => {
      if (pc.iceGatheringState === 'complete') { resolve(); return; }
      pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') resolve(); };
      setTimeout(resolve,2000);
    });
    const linhas = (pc.localDescription?.sdp ?? '').split('\r\n').filter(l => {
      if (!l.startsWith('a=candidate:')) return true;
      const partes = l.split(' ');
      return partes[2]?.toLowerCase() === 'udp' && partes[7] === 'host' &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(partes[4] ?? '');
    });
    if (!linhas.some(l => l.startsWith('a=candidate:'))) throw new Error('Sem endereço de rede local.');
    return linhas.join('\r\n');
  } catch (erro) { encerrar(); throw erro; }
}
Object.assign(window, { aceitar, enviar: (id: string, texto: string) => pares.get(id)?.enviar?.(texto) });
