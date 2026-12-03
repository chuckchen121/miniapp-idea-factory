<script setup lang="ts">
interface ProductCard {
  rank: string
  route: string
  hashLabel: string
  name: string
  subtitle: string
  score: number
  direction: string
  directionLabel: string
  oneLiner: string
  highlights: string[]
  accent: string
  softBg: string
}

const products: ProductCard[] = [
  {
    rank: 'TOP 1',
    route: '/a',
    hashLabel: '#/a',
    name: '出门倒推时钟',
    subtitle: '视觉扇形分步计时',
    score: 82,
    direction: 'life_efficiency',
    directionLabel: '生活效率',
    oneLiner: '输入必须出门的截止时刻，用实时倒推算法与大面积视觉扇形消逝盘，帮你在洗漱台免盯屏推进、遇磨蹭一键压缩缓冲防迟到。',
    highlights: ['出门时刻实时倒推', 'Canvas2D 绿→黄→红扇形盘', '+3 分钟磨蹭一键压缩急救', '出门速查清单 & 本地持久化'],
    accent: '#0f766e',
    softBg: '#e6f5f3',
  },
  {
    rank: 'TOP 2',
    route: '/b',
    hashLabel: '#/b',
    name: '放得下吗',
    subtitle: '2D 户型试摆尺',
    score: 81,
    direction: 'life_efficiency',
    directionLabel: '生活效率',
    oneLiner: '按真实厘米尺寸试摆国标家具与 90° 开门扇，实时标出过道红橙绿净距、门扇碰撞告警，并内置门洞/电梯搬运验算器。',
    highlights: ['实时厘米净距与碰撞标红', '90° 开门扇形扫掠检测', '门洞/电梯平侧竖抬验算', 'A/B 双方案对比 & 导出标注图'],
    accent: '#1d4ed8',
    softBg: '#eaf1ff',
  },
  {
    rank: 'TOP 3',
    route: '/c',
    hashLabel: '#/c',
    name: '寸纸拼版',
    subtitle: '本地冲印与小卡混排器',
    score: 78,
    direction: 'creative_tools',
    directionLabel: '创意工具',
    oneLiner: '把 55×85mm 小卡、手账贴与寸照按真实毫米混排进 6 寸或 A4 纸，纯前端自动装箱分页、附 10cm 校准尺与无水印高分导图。',
    highlights: ['6 寸 / A4 二维装箱自动分页', 'Fit 留白 vs Fill 裁切所见即得', '一键填入 3 组原创示例图', '10cm 校准尺 & 300DPI 本地导图'],
    accent: '#c2410c',
    softBg: '#fff1e7',
  },
]
</script>

<template>
  <div class="home-page">
    <div class="home-wrap">
      <header class="hero">
        <div class="hero-pill">
          <span class="dot"></span>
          <span>Miniapp Idea Factory · 2026-12-03</span>
        </div>
        <h1>今日 TOP3 微信小程序创意 · 可交互 Demo 合集</h1>
        <p class="hero-desc">
          聚焦个人开发者可落地的纯本地实用工具，零登录、零订阅墙、零后端依赖。点击下方卡片进入对应核心流程直接试玩与验收。
        </p>
      </header>

      <section class="card-grid" aria-label="今日 TOP3 创意入口">
        <article
          v-for="item in products"
          :key="item.route"
          class="idea-card"
          :style="{ '--card-accent': item.accent, '--card-soft': item.softBg }"
        >
          <div class="card-top">
            <div class="badges">
              <span class="rank-badge">{{ item.rank }}</span>
              <span class="dir-badge">{{ item.directionLabel }}</span>
            </div>
            <div class="score-pill" title="综合评估得分">
              <span class="score-num">{{ item.score }}</span>
              <span class="score-unit">分</span>
            </div>
          </div>

          <div class="card-title-group">
            <h2>{{ item.name }}</h2>
            <span class="card-subtitle">{{ item.subtitle }}</span>
          </div>

          <p class="card-desc">{{ item.oneLiner }}</p>

          <ul class="feature-list">
            <li v-for="feat in item.highlights" :key="feat">{{ feat }}</li>
          </ul>

          <div class="card-footer">
            <code class="route-tag">{{ item.hashLabel }}</code>
            <RouterLink :to="item.route" class="enter-btn">
              <span>进入交互 Demo</span>
              <span class="arrow">→</span>
            </RouterLink>
          </div>
        </article>
      </section>

      <footer class="home-footer">
        <p>所有 Demo 数据均在浏览器本地运行与存储（localStorage / Canvas2D），不上传任何图片或隐私信息。</p>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.home-page {
  min-height: 100vh;
  background:
    radial-gradient(960px 480px at 5% -10%, #e4f3ef 0%, transparent 55%),
    radial-gradient(840px 440px at 95% 0%, #ffebd9 0%, transparent 50%),
    linear-gradient(180deg, #f7f4ed 0%, #f1ede4 100%);
  color: #1c1917;
}

.home-wrap {
  max-width: 1080px;
  margin: 0 auto;
  padding: 36px 18px 56px;
}

.hero {
  margin-bottom: 30px;
}

.hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid #e2dacb;
  font-size: 12px;
  font-weight: 600;
  color: #57534e;
  margin-bottom: 14px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #0f766e;
}

.hero h1 {
  margin: 0 0 12px;
  font-size: clamp(1.65rem, 3.6vw, 2.35rem);
  line-height: 1.2;
  letter-spacing: -0.025em;
  color: #18181b;
}

.hero-desc {
  margin: 0;
  max-width: 680px;
  font-size: 15px;
  line-height: 1.7;
  color: #57534e;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.idea-card {
  background: #ffffff;
  border: 1px solid #e6dfd2;
  border-radius: 20px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 10px 30px rgba(28, 25, 23, 0.045);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.idea-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 16px 36px rgba(28, 25, 23, 0.08);
  border-color: color-mix(in srgb, var(--card-accent) 40%, #e6dfd2);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.badges {
  display: flex;
  align-items: center;
  gap: 6px;
}

.rank-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--card-accent);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.dir-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--card-soft);
  color: var(--card-accent);
  font-size: 12px;
  font-weight: 600;
}

.score-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  padding: 4px 10px;
  border-radius: 10px;
  background: #faf8f4;
  border: 1px solid #eae4d8;
}

.score-num {
  font-size: 17px;
  font-weight: 800;
  color: #18181b;
  font-variant-numeric: tabular-nums;
}

.score-unit {
  font-size: 11px;
  color: #78716c;
}

.card-title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.card-title-group h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #18181b;
}

.card-subtitle {
  font-size: 13px;
  font-weight: 600;
  color: var(--card-accent);
}

.card-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: #52525b;
}

.feature-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.feature-list li {
  position: relative;
  padding-left: 16px;
  font-size: 13px;
  color: #3f3f46;
  line-height: 1.45;
}

.feature-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--card-accent);
  opacity: 0.85;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid #f1ece3;
}

.route-tag {
  font-size: 12px;
  color: #78716c;
  background: #f5f2ec;
  padding: 4px 8px;
  border-radius: 8px;
}

.enter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  border-radius: 12px;
  background: var(--card-accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  transition: opacity 0.16s ease, transform 0.14s ease;
}

.enter-btn:hover {
  opacity: 0.92;
  transform: translateX(2px);
}

.home-footer {
  margin-top: 28px;
  text-align: center;
  font-size: 12.5px;
  color: #78716c;
}

@media (max-width: 900px) {
  .card-grid {
    grid-template-columns: 1fr;
  }

  .home-wrap {
    padding: 24px 14px 40px;
  }
}
</style>
