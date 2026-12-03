import { ROOFS, WALL_COLORS, type ShopState } from '../types'

/** Logical pixel grid size for the facade scene */
export const SCENE_W = 160
export const SCENE_H = 120

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function drawChecker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  a: string,
  b: string,
  size = 4,
) {
  for (let row = 0; row < h; row += size) {
    for (let col = 0; col < w; col += size) {
      const odd = ((row / size) + (col / size)) % 2 === 0
      px(ctx, x + col, y + row, size, size, odd ? a : b)
    }
  }
}

function drawPlant(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  px(ctx, ox + 4, oy + 14, 12, 8, '#8b5a2b')
  px(ctx, ox + 2, oy + 12, 16, 3, '#a56c36')
  px(ctx, ox + 8, oy + 4, 4, 10, '#3d6b3a')
  px(ctx, ox + 4, oy + 2, 6, 6, '#4a8a45')
  px(ctx, ox + 10, oy + 0, 6, 6, '#5a9a50')
  px(ctx, ox + 12, oy + 4, 6, 5, '#3f7a3a')
}

function drawLantern(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  px(ctx, ox + 8, oy + 0, 2, 6, '#2a2118')
  px(ctx, ox + 3, oy + 6, 12, 3, '#7a2419')
  px(ctx, ox + 2, oy + 9, 14, 14, '#d94a32')
  px(ctx, ox + 4, oy + 11, 10, 10, '#f06a48')
  px(ctx, ox + 6, oy + 13, 6, 6, '#ffd28a')
  px(ctx, ox + 3, oy + 23, 12, 2, '#7a2419')
  px(ctx, ox + 8, oy + 25, 2, 5, '#c45c26')
}

/** Draw pixel shop facade into ctx at origin (0,0) in scene coords. */
export function drawShopFacade(
  ctx: CanvasRenderingContext2D,
  state: ShopState,
  scale = 1,
) {
  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (scale !== 1) ctx.scale(scale, scale)

  const wall = WALL_COLORS[state.wallColor]
  const roof = ROOFS[state.roof]

  // sky / ground
  px(ctx, 0, 0, SCENE_W, SCENE_H, '#cfe4f2')
  for (let i = 0; i < 6; i++) {
    px(ctx, 10 + i * 28, 18 + (i % 3) * 4, 10, 4, '#e8f2fa')
  }
  px(ctx, 0, 96, SCENE_W, 24, '#d8c4a0')
  drawChecker(ctx, 0, 104, SCENE_W, 16, '#cbb892', '#d8c4a0', 8)

  // roof triangle-ish blocks
  px(ctx, 18, 28, 124, 10, roof.ridge)
  px(ctx, 24, 22, 112, 8, roof.main)
  px(ctx, 32, 16, 96, 8, roof.main)
  px(ctx, 44, 10, 72, 8, roof.ridge)
  px(ctx, 68, 4, 24, 8, roof.ridge)
  // eaves
  px(ctx, 14, 36, 132, 6, roof.ridge)

  // building body
  px(ctx, 28, 42, 104, 56, wall.hex)
  px(ctx, 28, 42, 104, 4, wall.shade)
  px(ctx, 28, 42, 4, 56, wall.shade)
  px(ctx, 128, 42, 4, 56, wall.shade)

  // door
  px(ctx, 68, 62, 24, 36, '#5a3a22')
  px(ctx, 70, 64, 20, 32, '#7a5232')
  px(ctx, 78, 76, 4, 4, '#d4af37')
  px(ctx, 72, 68, 6, 10, '#cfe4f2')
  px(ctx, 82, 68, 6, 10, '#cfe4f2')

  // windows
  px(ctx, 40, 58, 18, 18, '#2a2118')
  px(ctx, 42, 60, 14, 14, '#9fd4ef')
  px(ctx, 48, 60, 2, 14, '#2a2118')
  px(ctx, 42, 66, 14, 2, '#2a2118')

  px(ctx, 102, 58, 18, 18, '#2a2118')
  px(ctx, 104, 60, 14, 14, '#9fd4ef')
  px(ctx, 110, 60, 2, 14, '#2a2118')
  px(ctx, 104, 66, 14, 2, '#2a2118')

  // wooden sign board
  px(ctx, 46, 44, 68, 14, '#8b5a2b')
  px(ctx, 48, 46, 64, 10, '#c9a06a')
  px(ctx, 50, 45, 2, 12, '#5a3a22')
  px(ctx, 108, 45, 2, 12, '#5a3a22')

  const sign = (state.signText || '欢迎光临').slice(0, 6)
  ctx.fillStyle = '#2a2118'
  ctx.font = 'bold 8px "Noto Sans SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(sign, 80, 51)

  // props
  if (state.props.plant) drawPlant(ctx, 18, 78)
  if (state.props.lantern) drawLantern(ctx, 124, 48)

  ctx.restore()
}

/** Compose a shareable business card onto a canvas. */
export function drawBusinessCard(
  canvas: HTMLCanvasElement,
  state: ShopState,
) {
  const W = 720
  const H = 960
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // paper background
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#fff8ec')
  grad.addColorStop(1, '#f3e8d4')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // decorative frame
  ctx.strokeStyle = '#d4c2a4'
  ctx.lineWidth = 4
  ctx.strokeRect(28, 28, W - 56, H - 56)
  ctx.strokeStyle = '#c45c26'
  ctx.lineWidth = 2
  ctx.strokeRect(40, 40, W - 80, H - 80)

  // brand eyebrow
  ctx.fillStyle = '#c45c26'
  ctx.font = '500 22px "Noto Sans SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('铺子名片', W / 2, 88)

  // facade scaled
  const scale = 4
  const facadeW = SCENE_W * scale
  const facadeH = SCENE_H * scale
  const fx = (W - facadeW) / 2
  const fy = 120

  ctx.save()
  ctx.translate(fx, fy)
  // soft panel behind facade
  ctx.fillStyle = '#e6d4b8'
  ctx.fillRect(-12, -12, facadeW + 24, facadeH + 24)
  drawShopFacade(ctx, state, scale)
  ctx.restore()

  // text block
  const name = state.shopName.trim() || '未命名铺子'
  const tagline = state.tagline.trim()

  ctx.fillStyle = '#2a2118'
  ctx.font = '700 48px "ZCOOL XiaoWei", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText(name.slice(0, 12), W / 2, fy + facadeH + 80)

  if (tagline) {
    ctx.fillStyle = '#6b5a48'
    ctx.font = '400 28px "Noto Sans SC", sans-serif'
    wrapText(ctx, tagline.slice(0, 40), W / 2, fy + facadeH + 130, W - 120, 36)
  }

  // footer
  ctx.fillStyle = '#a89070'
  ctx.font = '400 18px "Noto Sans SC", sans-serif'
  ctx.fillText('拼门面 · 生成名片', W / 2, H - 64)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const chars = [...text]
  let line = ''
  let cy = y
  for (const ch of chars) {
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy)
      line = ch
      cy += lineHeight
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, cy)
}
