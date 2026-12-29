// Um canal confiável e ordenado. O primeiro estado pode exceder o limite de uma mensagem SCTP.
export function canalLan(canal: RTCDataChannel, receber: (texto: string) => void, limite = 4_000_000) {
  let parcial = '';
  canal.onmessage = (e: MessageEvent<unknown>) => {
    if (typeof e.data !== 'string' || !/^[.+]/.test(e.data) || parcial.length + e.data.length > limite + 1) {
      canal.close();
      return;
    }
    parcial += e.data.slice(1);
    if (e.data[0] === '.') {
      const texto = parcial;
      parcial = '';
      receber(texto);
    }
  };
  return (texto: string) => {
    if (canal.readyState !== 'open') return;
    if (canal.bufferedAmount > 8_000_000) { canal.close(); return; }
    let i = 0;
    while (texto.length - i > 12000) {
      const n = i + (/^[\uD800-\uDBFF]$/.test(texto.charAt(i + 11999)) ? 11999 : 12000);
      canal.send('+' + texto.slice(i,n));
      i = n;
    }
    canal.send('.' + texto.slice(i));
  };
}
