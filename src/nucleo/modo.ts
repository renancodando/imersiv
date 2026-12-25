declare const __SERVIDOR__: boolean | undefined

// o build liga isto quando existe banco. Fora do Vite (testes, servidor) a constante nem existe
export const comServidor = typeof __SERVIDOR__ !== 'undefined' && __SERVIDOR__

// RNCWEB
