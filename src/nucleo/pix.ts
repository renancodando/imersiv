// Pix copia e cola no padrão BR Code do Banco Central, sem gateway e sem mensalidade. RNCWEB
const campo = (id: string, valor: string) => id + String(valor.length).padStart(2, '0') + valor

const semAcento = (texto: string, limite: number) =>
  texto.normalize('NFD').replace(/[^\x20-\x7e]/g, '').trim().slice(0, limite)

export function crc16(texto: string) {
  let crc = 0xffff
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function pixCopiaECola(dados: { chave: string; titular: string; cidade: string; valor: number; pedido: string }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', dados.chave)
  const corpo =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', dados.valor.toFixed(2)) +
    campo('58', 'BR') +
    campo('59', semAcento(dados.titular, 25)) +
    campo('60', semAcento(dados.cidade, 15)) +
    campo('62', campo('05', dados.pedido.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) +
    '6304'
  return corpo + crc16(corpo)
}
