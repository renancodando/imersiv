import type { Ocasiao } from '../nucleo/tipos.ts'

export const ocasioes: Ocasiao[] = [
  {
    id: 'amor',
    frase: 'meu amor',
    curto: 'Amor',
    seda: 'rosa',
    vitrine: 'bracada-de-rosas',
    recados: [
      'Não é data nenhuma. É só saudade em forma de flor.',
      'Casa comigo de novo hoje?',
      'Você continua sendo a melhor parte do meu dia.',
    ],
  },
  {
    id: 'aniversario',
    frase: 'um aniversário',
    curto: 'Aniversário',
    seda: 'manteiga',
    vitrine: 'caixa-pessego',
    recados: [
      'Mais um ano seu, e a sorte é toda nossa. Parabéns!',
      'Bolo todo mundo traz. Eu trouxe flor. Feliz aniversário!',
      'Que esse ano floresça igual a você.',
    ],
  },
  {
    id: 'mae',
    frase: 'minha mãe',
    curto: 'Mãe',
    seda: 'lilas',
    vitrine: 'jardim-rosado',
    recados: [
      'Mãe, obrigada por tudo. Não cabe num cartão, então vão as flores.',
      'Pra quem me deu a vida, um pedacinho de jardim.',
      'Cheguei antes do almoço de domingo. Te amo, mãe.',
    ],
  },
  {
    id: 'agradecer',
    frase: 'dizer obrigado',
    curto: 'Agradecer',
    seda: 'menta',
    vitrine: 'manha-amarela',
    recados: [
      'Você fez mais do que precisava. Eu vi. Obrigado.',
      'Obrigado pela força. Essas flores são metade do que você merece.',
      'Gente como você merece flor sem motivo. Mas hoje tem motivo.',
    ],
  },
  {
    id: 'casa',
    frase: 'alegrar a casa',
    curto: 'Pra casa',
    seda: 'pessego',
    vitrine: 'coral-no-vidro',
    recados: [
      'Pra casa nova já começar florida.',
      'De mim, pra mim. Eu mereço.',
      'Coloca na mesa e chama a gente pro café.',
    ],
  },
  {
    id: 'homenagem',
    frase: 'uma despedida',
    curto: 'Homenagem',
    seda: 'neve',
    vitrine: 'lisianto-com-laco',
    recados: [
      'Com todo o nosso carinho, neste momento e nos próximos.',
      'A saudade fica. O amor também. Estamos com vocês.',
      'Nossos sentimentos e um abraço demorado.',
    ],
  },
]

// RNCWEB · recado pronto bom é o que a pessoa teria coragem de assinar

export const faixas = [
  { valor: 0, frase: 'qualquer valor' },
  { valor: 150, frase: 'até R$ 150' },
  { valor: 250, frase: 'até R$ 250' },
  { valor: 350, frase: 'até R$ 350' },
]
