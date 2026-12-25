import { menosMovimento } from '../nucleo/util.ts'

const vertices = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

// RNCWEB · papel de seda amassado de verdade: cada célula inclina pra um lado, em três escalas, com o vinco claro no encontro
const fragmentos = `
precision highp float;
uniform vec2 tela;uniform vec3 de,para;uniform float avanco,vinco;uniform vec2 luz;
vec2 sorteio(vec2 c){c=vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)));return fract(sin(c)*43758.5453);}
vec3 facetas(vec2 p,float maciez){
  vec2 c=floor(p),f=fract(p),soma=vec2(0.);float peso=0.,a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 v=vec2(float(x),float(y));vec2 r=v+sorteio(c+v)-f;float d=dot(r,r);
    if(d<a){b=a;a=d;}else if(d<b)b=d;
    float w=exp(-maciez*d);soma+=w*(sorteio(c+v+7.3)-.5);peso+=w;
  }
  return vec3(soma/peso,sqrt(b)-sqrt(a));
}
vec3 papel(vec2 p,vec3 cor,float s){
  p+=s*17.;
  p+=.3*vec2(sin(p.y*1.3+s),sin(p.x*1.1-s))+.05*vec2(sin(p.y*7.),sin(p.x*6.));
  vec3 g=facetas(p*vec2(.9,1.2),13.),m=facetas(p*2.6+4.,24.),n=facetas(p*6.5+9.,26.);
  vec2 inclina=g.xy*.85+m.xy*.6+n.xy*.34;
  float brilho=dot(inclina,normalize(luz+vec2(.001)))*.2;
  float dobra=(1.-smoothstep(0.,.03,g.z))*.085+(1.-smoothstep(0.,.035,m.z))*.06*(.5+m.x);
  return cor*(1.+brilho)+dobra*(1.12-cor);
}
void main(){
  vec2 uv=gl_FragCoord.xy/tela,p=(gl_FragCoord.xy-.5*tela)/min(tela.x,tela.y)*1.7;
  vec3 cor=papel(p,de,vinco);
  if(avanco>0.){
    float torto=facetas(p*1.5+3.,8.).x*.05+sin(uv.y*5.+vinco)*.018;
    float d=uv.x*.86+uv.y*.42+torto,frente=mix(-.12,1.5,avanco),k=frente-d;
    if(k>0.){
      cor=papel(p,para,vinco+1.);
      float rolo=smoothstep(.085,0.,k);
      cor=mix(cor,para*(1.08-.42*pow(rolo,3.)),rolo*.85);
    }else cor*=1.-.3*exp(k*22.);
  }
  gl_FragColor=vec4(cor,1.);
}`

export interface Seda {
  embrulhar(): void
}

const corDoPapel = () => {
  const hex = getComputedStyle(document.body).getPropertyValue('--papel').trim().slice(1)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
}

// só desenha quando algo muda. Shader rodando à toa em celular é aquecedor de mão
export function iniciarSeda(tela: HTMLCanvasElement): Seda | null {
  const gl = tela.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null

  const programa = gl.createProgram()!
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, fragmentos]] as const) {
    const s = gl.createShader(tipo)!
    gl.shaderSource(s, fonte)
    gl.compileShader(s)
    gl.attachShader(programa, s)
  }
  gl.linkProgram(programa)
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null
  gl.useProgram(programa)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const ponto = gl.getAttribLocation(programa, 'p')
  gl.enableVertexAttribArray(ponto)
  gl.vertexAttribPointer(ponto, 2, gl.FLOAT, false, 0, 0)

  const u = (nome: string) => gl.getUniformLocation(programa, nome)
  const uniformes = { tela: u('tela'), de: u('de'), para: u('para'), avanco: u('avanco'), vinco: u('vinco'), luz: u('luz') }
  const luz = { x: 0.6, y: 0.8, alvoX: 0.6, alvoY: 0.8 }
  let de = corDoPapel()
  let para = de
  let vinco = 0
  let inicio = 0
  let quadro = 0
  let visivel = true
  const duracao = 1500

  function desenhar(agora: number) {
    quadro = 0
    let avanco = inicio ? Math.min(1, (agora - inicio) / duracao) : 0
    if (avanco === 1) {
      de = para
      vinco += 1
      inicio = 0
      avanco = 0
    }
    luz.x += (luz.alvoX - luz.x) * 0.07
    luz.y += (luz.alvoY - luz.y) * 0.07
    gl!.uniform2f(uniformes.tela, tela.width, tela.height)
    gl!.uniform3fv(uniformes.de, de)
    gl!.uniform3fv(uniformes.para, para)
    gl!.uniform1f(uniformes.avanco, avanco * avanco * (3 - 2 * avanco))
    gl!.uniform1f(uniformes.vinco, vinco)
    gl!.uniform2f(uniformes.luz, luz.x, luz.y)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    if (inicio || Math.abs(luz.alvoX - luz.x) + Math.abs(luz.alvoY - luz.y) > 0.01) pedir()
  }

  const pedir = () => {
    if (!quadro && visivel) quadro = requestAnimationFrame(desenhar)
  }

  new ResizeObserver(() => {
    // papel é macio: meia resolução a mais que o CSS já sobra, retina cheia só gasta bateria
    const escala = Math.min(devicePixelRatio, 1.5) * (tela.clientWidth > 1600 ? 0.7 : 0.9)
    tela.width = Math.round(tela.clientWidth * escala)
    tela.height = Math.round(tela.clientHeight * escala)
    gl.viewport(0, 0, tela.width, tela.height)
    pedir()
  }).observe(tela)

  new IntersectionObserver(([entrada]) => {
    visivel = !!entrada?.isIntersecting
    pedir()
  }).observe(tela)

  tela.addEventListener('webglcontextlost', () => tela.remove())

  if (!menosMovimento() && matchMedia('(hover: hover)').matches) {
    tela.parentElement!.addEventListener('pointermove', (evento) => {
      luz.alvoX = (evento.clientX / innerWidth - 0.5) * 2.4
      luz.alvoY = (0.5 - evento.clientY / innerHeight) * 2.4 + 0.3
      pedir()
    })
  }

  return {
    embrulhar() {
      // trocou no meio do embrulho: fecha o papel anterior e já puxa o próximo
      if (inicio) {
        de = para
        vinco += 1
      }
      para = corDoPapel()
      if (menosMovimento()) de = para
      else inicio = performance.now()
      pedir()
    },
  }
}
