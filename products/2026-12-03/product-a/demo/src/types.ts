export type WallColorId = 'clay' | 'brick' | 'cream' | 'navy'
export type RoofId = 'slate' | 'cinnabar' | 'moss'
export type PropId = 'plant' | 'lantern'

export interface ShopState {
  wallColor: WallColorId
  roof: RoofId
  signText: string
  props: Record<PropId, boolean>
  shopName: string
  tagline: string
}

export const WALL_COLORS: Record<WallColorId, { label: string; hex: string; shade: string }> = {
  clay: { label: '陶红', hex: '#c45c26', shade: '#9a4318' },
  brick: { label: '青砖', hex: '#5b7c6e', shade: '#3f5a4e' },
  cream: { label: '米白', hex: '#f0e6d2', shade: '#d4c4a8' },
  navy: { label: '午夜蓝', hex: '#2f3d55', shade: '#1e2838' },
}

export const ROOFS: Record<RoofId, { label: string; main: string; ridge: string }> = {
  slate: { label: '瓦灰', main: '#5a5f6a', ridge: '#3d414a' },
  cinnabar: { label: '朱红', main: '#b33a2b', ridge: '#7a2419' },
  moss: { label: '青苔', main: '#4a6b45', ridge: '#2f4630' },
}

export const PROP_OPTIONS: { id: PropId; label: string }[] = [
  { id: 'plant', label: '盆栽' },
  { id: 'lantern', label: '灯笼' },
]

export const DEFAULT_SHOP: ShopState = {
  wallColor: 'clay',
  roof: 'slate',
  signText: '欢迎光临',
  props: { plant: true, lantern: false },
  shopName: '午后小铺',
  tagline: '手作甜点 · 预约可取',
}
