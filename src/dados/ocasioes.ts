import type { Ocasiao, Tipo } from '../nucleo/tipos.ts'

export const ocasioes: Ocasiao[] = [
  {
    id: 'amor',
    nome: 'Amor',
    titulo: 'Flores para o seu amor',
    recados: [
      'Não é data nenhuma. É só saudade em forma de flor.',
      'Casa comigo de novo hoje?',
      'Você continua sendo a melhor parte do meu dia.',
    ],
  },
  {
    id: 'aniversario',
    nome: 'Aniversário',
    titulo: 'Flores de aniversário',
    recados: [
      'Mais um ano seu, e a sorte é toda nossa. Parabéns!',
      'Bolo todo mundo traz. Eu trouxe flor. Feliz aniversário!',
      'Que esse ano floresça igual a você.',
    ],
  },
  {
    id: 'mae',
    nome: 'Mãe',
    titulo: 'Flores para sua mãe',
    recados: [
      'Mãe, obrigada por tudo. Não cabe num cartão, então vão as flores.',
      'Pra quem me deu a vida, um pedacinho de jardim.',
      'Cheguei antes do almoço de domingo. Te amo, mãe.',
    ],
  },
  {
    id: 'agradecer',
    nome: 'Agradecer',
    titulo: 'Flores para agradecer',
    recados: [
      'Você fez mais do que precisava. Eu vi. Obrigado.',
      'Obrigado pela força. Essas flores são metade do que você merece.',
      'Gente como você merece flor sem motivo. Mas hoje tem motivo.',
    ],
  },
  {
    id: 'casa',
    nome: 'Casa',
    titulo: 'Flores para a casa',
    recados: [
      'Pra casa nova já começar florida.',
      'De mim, pra mim. Eu mereço.',
      'Coloca na mesa e chama a gente pro café.',
    ],
  },
  {
    id: 'homenagem',
    nome: 'Condolências',
    titulo: 'Flores de condolências',
    recados: [
      'Com todo o nosso carinho, neste momento e nos próximos.',
      'A saudade fica. O amor também. Estamos com vocês.',
      'Nossos sentimentos e um abraço demorado.',
    ],
  },
]

// RNCWEB · recado pronto bom é o que a pessoa teria coragem de assinar

export const tipos: Tipo[] = [
  { id: 'buques', nome: 'Buquês', foto: 'jardim-rosado', encaixe: [112, 0, 0] },
  { id: 'rosas', nome: 'Rosas', foto: 'bracada-de-rosas', encaixe: [112, 4, 0] },
  { id: 'girassois', nome: 'Girassóis', foto: 'punhado-de-sol', encaixe: [118, 0, 12] },
  { id: 'arranjos', nome: 'Arranjos', foto: 'caixa-pessego', encaixe: [128, 14, 0] },
  { id: 'orquideas', nome: 'Orquídeas', foto: 'orquidea-no-vaso', encaixe: [118, 2, 0] },
  { id: 'secas', nome: 'Flores secas', foto: 'seca-que-dura', encaixe: [122, 6, 0] },
]

export const faixas = [150, 250, 350]
