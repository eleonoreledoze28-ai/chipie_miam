/** Leçons du Dessin guidé : chaque étape est une liste de tracés SVG (repère 200 × 270). */

export interface Step { label: string; desc: string; emoji: string; paths: string[] }
export interface Lesson {
  id: string
  title: string
  emoji: string
  level: 1 | 2 | 3
  /** nombre de leçons à terminer pour la débloquer */
  need: number
  blurb: string
  steps: Step[]
}

export const VIEW_W = 200
export const VIEW_H = 270

const r1 = (n: number) => Math.round(n * 10) / 10

/** Ellipse (éventuellement inclinée de `deg` degrés) sous forme de tracé fermé. */
function ell(cx: number, cy: number, rx: number, ry: number, deg = 0): string {
  const a = (deg * Math.PI) / 180
  const s = Math.sin(a)
  const c = Math.cos(a)
  const tx = r1(cx + ry * s), ty = r1(cy - ry * c)
  const bx = r1(cx - ry * s), by = r1(cy + ry * c)
  return `M${tx},${ty} A${rx},${ry} ${deg} 1 1 ${bx},${by} A${rx},${ry} ${deg} 1 1 ${tx},${ty}`
}
const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1} L${x2},${y2}`

/** 6 pétales autour d'un centre */
function petals(cx: number, cy: number, dist: number, rx: number, ry: number): string[] {
  return [0, 60, 120, 180, 240, 300].map(deg => {
    const a = (deg * Math.PI) / 180
    return ell(r1(cx + dist * Math.sin(a)), r1(cy - dist * Math.cos(a)), rx, ry, deg)
  })
}

export const LESSONS: Lesson[] = [
  {
    id: 'face', title: 'Chipie de face', emoji: '🐰', level: 1, need: 0, blurb: 'Le portrait de Chipie',
    steps: [
      { label: 'La tête', desc: 'Trace un grand cercle au centre', emoji: '⭕', paths: [ell(100, 128, 58, 58)] },
      { label: 'Les oreilles', desc: 'Deux longs ovales vers le haut de la tête', emoji: '👂', paths: [ell(68, 52, 24, 48), ell(132, 52, 24, 48)] },
      { label: 'Le corps', desc: 'Un grand ovale arrondi en bas', emoji: '🥚', paths: [ell(100, 212, 58, 54)] },
      { label: 'Les yeux', desc: 'Deux petits cercles sur la tête', emoji: '👁️', paths: [ell(80, 118, 13, 13), ell(120, 118, 13, 13)] },
      { label: 'Le nez et la bouche', desc: 'Un petit ovale et deux courbes souriantes', emoji: '🐽', paths: [ell(100, 146, 8, 5.5), 'M100,152 Q92,160 88,164', 'M100,152 Q108,160 112,164'] },
      { label: 'Les moustaches', desc: 'Deux lignes fines de chaque côté du nez', emoji: '〰️', paths: [line(48, 144, 86, 147), line(48, 151, 86, 150), line(152, 144, 114, 147), line(152, 151, 114, 150)] },
      { label: 'La queue', desc: 'Un petit cercle duveteux sur le côté du corps', emoji: '🌸', paths: [ell(153, 197, 20, 20)] },
    ],
  },
  {
    id: 'carotte', title: 'La carotte', emoji: '🥕', level: 1, need: 0, blurb: 'Le plat préféré de Chipie',
    steps: [
      { label: 'Le corps', desc: 'Un long triangle aux coins arrondis', emoji: '🔻', paths: ['M100,70 Q150,80 128,150 Q112,215 100,250 Q88,215 72,150 Q50,80 100,70 Z'] },
      { label: 'Les feuilles', desc: 'Trois feuilles en gouttes sur le dessus', emoji: '🌿', paths: ['M100,70 Q88,40 100,8 Q112,40 100,70 Z', 'M96,70 Q64,50 58,20 Q90,32 96,70 Z', 'M104,70 Q136,50 142,20 Q110,32 104,70 Z'] },
      { label: 'Le visage', desc: 'Deux yeux ronds et un grand sourire', emoji: '😊', paths: [ell(87, 100, 5, 5), ell(113, 100, 5, 5), 'M91,112 Q100,121 109,112'] },
      { label: 'Les joues', desc: 'Deux petites joues bien rondes', emoji: '🌸', paths: [ell(76, 114, 7, 4), ell(124, 114, 7, 4)] },
      { label: 'Les rayures', desc: 'Trois petites courbes en travers', emoji: '〰️', paths: ['M72,150 Q100,158 128,150', 'M82,188 Q100,195 118,188', 'M90,222 Q100,227 110,222'] },
    ],
  },
  {
    id: 'fleur', title: 'La fleur', emoji: '🌼', level: 1, need: 0, blurb: 'Une jolie fleur du jardin',
    steps: [
      { label: 'Le cœur', desc: 'Un petit cercle au milieu', emoji: '🟡', paths: [ell(100, 95, 16, 16)] },
      { label: 'Les pétales', desc: 'Six pétales ovales tout autour', emoji: '🌸', paths: petals(100, 95, 44, 17, 24) },
      { label: 'La tige', desc: 'Deux lignes courbes vers le bas', emoji: '🌱', paths: ['M96,163 Q92,212 96,260', 'M104,163 Q108,212 104,260'] },
      { label: 'Les feuilles', desc: 'Une feuille de chaque côté de la tige', emoji: '🍃', paths: ['M96,205 Q58,178 46,208 Q68,232 96,205 Z', 'M104,225 Q142,198 154,228 Q132,252 104,225 Z'] },
      { label: 'Le sourire', desc: 'Deux petits yeux et un sourire', emoji: '😊', paths: [ell(94, 91, 2.5, 2.5), ell(106, 91, 2.5, 2.5), 'M93,99 Q100,106 107,99'] },
    ],
  },
  {
    id: 'chou', title: 'Le chou', emoji: '🥬', level: 1, need: 0, blurb: 'Bien croquant !',
    steps: [
      { label: 'La boule', desc: 'Un grand ovale bien rond', emoji: '🟢', paths: [ell(100, 150, 70, 64)] },
      { label: 'Les feuilles', desc: 'Deux grandes feuilles qui se rejoignent', emoji: '🍃', paths: ['M100,214 Q38,196 42,130 Q70,150 100,150', 'M100,214 Q162,196 158,130 Q130,150 100,150'] },
      { label: 'Les nervures', desc: 'Une ligne au milieu et deux petites branches', emoji: '🌿', paths: ['M100,150 Q100,120 100,86', 'M100,120 Q88,112 82,100', 'M100,120 Q112,112 118,100'] },
      { label: 'Les yeux', desc: 'Deux petits cercles', emoji: '👁️', paths: [ell(80, 172, 6, 6), ell(120, 172, 6, 6)] },
      { label: 'Le sourire', desc: 'Un sourire et deux joues rondes', emoji: '😊', paths: ['M90,188 Q100,198 110,188', ell(66, 182, 8, 5), ell(134, 182, 8, 5)] },
    ],
  },
  {
    id: 'patte', title: 'La patte', emoji: '🐾', level: 2, need: 2, blurb: 'Une empreinte de lapin',
    steps: [
      { label: 'Le coussinet', desc: 'Un gros coussinet arrondi', emoji: '🟤', paths: ['M100,150 Q60,150 56,190 Q54,225 100,225 Q146,225 144,190 Q140,150 100,150 Z'] },
      { label: 'Les doigts du milieu', desc: 'Deux ovales au-dessus', emoji: '☝️', paths: [ell(82, 96, 15, 22, -8), ell(118, 96, 15, 22, 8)] },
      { label: 'Les doigts du côté', desc: 'Un ovale penché de chaque côté', emoji: '🤚', paths: [ell(50, 130, 15, 22, -28), ell(150, 130, 15, 22, 28)] },
      { label: 'Le petit cœur', desc: 'Un cœur sur le coussinet', emoji: '❤️', paths: ['M100,207 C78,190 84,168 100,180 C116,168 122,190 100,207 Z'] },
    ],
  },
  {
    id: 'profil', title: 'Chipie assise', emoji: '🪑', level: 2, need: 3, blurb: 'Chipie de profil',
    steps: [
      { label: 'Le corps', desc: 'Un grand ovale couché', emoji: '🥚', paths: [ell(90, 190, 60, 48)] },
      { label: 'La tête', desc: 'Un cercle en haut à droite', emoji: '⭕', paths: [ell(142, 130, 32, 30)] },
      { label: 'Les oreilles', desc: 'Deux longs ovales un peu penchés', emoji: '👂', paths: [ell(130, 68, 12, 38, -15), ell(152, 64, 12, 38, -5)] },
      { label: 'Les pattes', desc: 'Une cuisse, un pied et une patte avant', emoji: '🦶', paths: [ell(72, 196, 30, 34), ell(62, 236, 30, 10), ell(124, 238, 24, 9)] },
      { label: 'La queue', desc: 'Une petite boule à l’arrière', emoji: '🌸', paths: [ell(28, 184, 14, 14)] },
      { label: 'Le visage', desc: 'Un œil, un nez, une bouche et des moustaches', emoji: '😊', paths: [ell(153, 124, 4, 4), ell(173, 135, 4, 3), 'M170,142 Q164,148 158,144', line(160, 138, 192, 132), line(160, 142, 192, 144)] },
    ],
  },
  {
    id: 'dort', title: 'Chipie dort', emoji: '😴', level: 3, need: 4, blurb: 'Roulée en boule sous la lune',
    steps: [
      { label: 'Le corps rond', desc: 'Un très grand ovale couché', emoji: '🥚', paths: [ell(100, 190, 84, 52)] },
      { label: 'La tête', desc: 'Un ovale à gauche, posé sur le corps', emoji: '⭕', paths: [ell(66, 168, 40, 34)] },
      { label: 'Les oreilles couchées', desc: 'Deux ovales presque à plat', emoji: '👂', paths: [ell(112, 136, 12, 38, 70), ell(122, 152, 12, 36, 72)] },
      { label: 'Les yeux fermés', desc: 'Deux petites courbes, puis le nez', emoji: '😌', paths: ['M48,162 Q55,170 62,162', 'M70,162 Q77,170 84,162', ell(66, 180, 5, 3.5)] },
      { label: 'La queue', desc: 'Une petite boule au bout du corps', emoji: '🌸', paths: [ell(182, 206, 14, 14)] },
      { label: 'Les Zzz', desc: 'Deux Z qui montent, un petit puis un grand', emoji: '💤', paths: ['M120,66 L140,66 L120,90 L140,90', 'M150,30 L180,30 L150,66 L180,66'] },
      { label: 'La lune', desc: 'Un croissant en haut à gauche', emoji: '🌙', paths: ['M60,40 A24,24 0 1 0 60,88 A19,19 0 1 1 60,40 Z'] },
    ],
  },
  {
    id: 'mange', title: 'Chipie mange', emoji: '😋', level: 3, need: 5, blurb: 'Miam, une carotte !',
    steps: [
      { label: 'La tête', desc: 'Un grand ovale', emoji: '⭕', paths: [ell(100, 120, 50, 46)] },
      { label: 'Les oreilles', desc: 'Deux longs ovales', emoji: '👂', paths: [ell(72, 50, 20, 40), ell(128, 50, 20, 40)] },
      { label: 'Le corps', desc: 'Un ovale sous la tête', emoji: '🥚', paths: [ell(100, 205, 52, 50)] },
      { label: 'Le visage', desc: 'Deux yeux, un nez et un sourire', emoji: '😊', paths: [ell(82, 110, 8, 8), ell(118, 110, 8, 8), ell(100, 128, 7, 5), 'M100,133 L100,138', 'M100,138 Q94,144 90,140', 'M100,138 Q106,144 110,140'] },
      { label: 'La carotte', desc: 'Un triangle pointu avec deux feuilles', emoji: '🥕', paths: ['M84,162 Q100,152 116,162 L100,240 Z', 'M100,158 Q88,138 90,128 Q102,142 100,158 Z', 'M100,158 Q112,138 110,128 Q98,142 100,158 Z'] },
      { label: 'Les pattes', desc: 'Deux petits ovales qui tiennent la carotte', emoji: '🐾', paths: [ell(80, 190, 10, 8), ell(120, 190, 10, 8)] },
      { label: 'Les joues rondes', desc: 'Deux ovales de chaque côté, la bouche est pleine', emoji: '🌸', paths: [ell(60, 130, 9, 7), ell(140, 130, 9, 7)] },
    ],
  },
]

export const lessonOf = (id: string) => LESSONS.find(l => l.id === id)
