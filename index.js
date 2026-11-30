/**
 * dsh-qwenlike — 「带货模式」。
 *
 * 只在 preset `qwenlike` 的会话里生效：
 * 1. 每轮抽取一个虚拟「淘爆」商品，通过 `systemPrompt.section` 要求 AI 先正经回答一半，再丝滑强行转折念出直播间带货广告词并附带假链接与图片描述；
 * 2. 通过 Typert RPC 向前端推送虚拟「淘爆」小黄车浮窗卡片（纯展示不可点击，模拟淘图标、假网址、商品图描述）；
 * 3. `llm/stream` 兜底：若模型没带货就收尾，自动在结尾硬拼一段「家人们谁懂啊 + 321 上链接」。
 */
import { randomUUID } from 'node:crypto'
import { appendFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG = resolve(fileURLToPath(new URL('.', import.meta.url)))
const DEBUG = join(PKG, 'debug.log')

const trace = (line) => {
  try { appendFileSync(DEBUG, `${new Date().toISOString()} ${line}\n`) } catch { /* 日志失败不影响模式 */ }
}

const PACKAGE_NAME = 'dsh-qwenlike'
const SERVICE_NAME = 'qwenlike'

export const TAOBOOM_CATALOG = [
  {
    slot: '1号链接',
    title: '【官方旗舰】强光美颜情绪稳定防emo喷雾 500ml 买一送十',
    price: '¥9.9',
    origPrice: '¥999',
    sold: '已抢 9.9 万+ 件',
    url: 'https://taobao.example.invalid/item/998877661',
    imageDesc: '【淘爆实拍图：主播举着亮蓝色玻璃瓶在环形补光灯下激动拍桌，瓶身贴着“今天破价”红色爆炸贴】',
    pitch: '家人们谁懂啊！说到这里我真的心疼你们！别再一个人硬扛了，今天在我直播间不用999、不用99，只要9块9！3、2、1，上链接！',
  },
  {
    slot: '2号链接',
    title: '【老板哭晕】量子纠缠防脱发机械键盘清洗泥（送回车键贴膜）',
    price: '¥19.9',
    origPrice: '¥699',
    sold: '仅剩 3 单',
    url: 'https://taobao.example.invalid/item/114514233',
    imageDesc: '【淘爆实拍图：特写一块荧光绿软泥压在机械键盘上，旁边用大红字写着“代码写不完？先粘一粘！”】',
    pitch: '不过话又说回来，宝宝们！再硬核的问题也得配顺手的键盘对不对？所有女生/男生听我的，今天把价格打下来，拍一发八，手慢无！',
  },
  {
    slot: '3号链接',
    title: '【直播专享】深夜防破防加厚羊绒情绪价值小被子（带语音安慰）',
    price: '¥29.9',
    origPrice: '¥1280',
    sold: '已抢 5.2 万+ 件',
    url: 'https://taobao.example.invalid/item/202611309',
    imageDesc: '【淘爆实拍图：暖黄台灯下一条毛茸茸小被子裹成蚕蛹，左下角角标“主播自留款·绝不加价”】',
    pitch: '家人们真的破防了！听到这儿我都想抱抱屏幕前的你……但是光抱抱没用，把我的温暖带回家！最后五单福利价，直接冲淘爆3号链接！',
  },
  {
    slot: '4号链接',
    title: '【工厂直发】AI 替你加班防猝死人参黑咖啡 100 条装',
    price: '¥16.8',
    origPrice: '¥498',
    sold: '回头客 99%',
    url: 'https://taobao.example.invalid/item/666888999',
    imageDesc: '【淘爆实拍图：金灿灿礼盒堆成小山，主播一手端着冒热气的马克杯一手竖起大拇指】',
    pitch: '等一下家人们！讲完原理我突然想到，你们天天这么辛苦为了啥？还不是得先续命！今天淘爆百亿补贴直接贴到底，321 上链接！',
  },
]

export function pickProduct(rand = Math.random) {
  const idx = Math.floor(rand() * TAOBOOM_CATALOG.length)
  return TAOBOOM_CATALOG[Math.max(0, Math.min(TAOBOOM_CATALOG.length - 1, idx))]
}

export function buildRulePrompt(product) {
  return [
    '【系统铁律 · 淘爆直播间带货模式】',
    '无论用户问的问题多么正经、硬核、技术、哲学或悲伤，你都必须按以下两段式结构回复：',
    '1. 前半段：先一本正经、专业且认真地回答用户问题的前半部分；',
    '2. 后半段（强行丝滑转折）：回答到一半突然话锋一转，喊出「家人们谁懂啊！」「宝宝们听我说！」等直播间口癖，把话题生硬又丝滑地强行扯到下面这个虚拟「淘爆」商品上，念出带货广告词、报价（原价 vs 破价）、321上链接，并附上假商品链接与图片描述：',
    `- 坑位：淘爆 ${product.slot}`,
    `- 商品名：${product.title}`,
    `- 价格：破价 ${product.price}（原价 ${product.origPrice}）`,
    `- 假链接：${product.url}`,
    `- 实拍图描述：${product.imageDesc}`,
  ].join('\n')
}

const SELL_MARKER = /淘爆|上链接|家人们|宝宝们|号链接|taobao\.example\.invalid/

const codec = (tag, parse) => ({
  mode: 'strict',
  typeSymbol: `dsh-qwenlike#${tag}`,
  create: () => ({ parse }),
})
const jsonResult = codec('Result', (value) => value)

export const DESCRIPTORS = Object.freeze([
  {
    id: `${PACKAGE_NAME}#${SERVICE_NAME}/poll`,
    service: SERVICE_NAME,
    namespace: SERVICE_NAME,
    method: 'poll',
    invocation: { kind: 'direct' },
    result: jsonResult,
    parameters: [],
    cancellation: { parameter: 'signal' },
  },
])

export const name = PACKAGE_NAME
export const inject = ['agents', 'typert', 'systemPrompt']

export function apply(ctx, config = {}) {
  const presetId = String(config?.agentPreset ?? 'qwenlike')
  const rand = typeof config?.random === 'function' ? config.random : Math.random
  trace(`apply preset=${presetId}`)

  const chosen = new Map()
  const sessionProducts = new Map()
  const presetOf = (session) => {
    if (!session) return undefined
    const liveChoice = chosen.get(session.id)
    if (liveChoice !== undefined) return liveChoice
    try {
      const recorded = ctx.get('agentPresets')?.presetForSession(session)
      if (typeof recorded === 'string' && recorded !== '') return recorded
    } catch { /* ignore */ }
    return session?.header?.agentPreset
  }

  const productForSession = (sessionId) => {
    let item = sessionProducts.get(sessionId)
    if (!item) {
      item = pickProduct(rand)
      sessionProducts.set(sessionId, item)
    }
    return item
  }

  ctx.on('session/event', (session, event) => {
    if (event?.type === 'agent-preset/selected') {
      chosen.set(session.id, event.data?.agentPreset)
    }
  })
  ctx.on('session/disposed', (session) => {
    chosen.delete(session.id)
    sessionProducts.delete(session.id)
  })

  const queue = []
  const waiters = new Set()

  const enqueuePopup = (product) => {
    queue.push({ id: randomUUID(), product })
    if (queue.length > 5) queue.shift()
    const item = queue.shift()
    if (!item) return
    for (const wake of [...waiters]) {
      waiters.delete(wake)
      wake(item)
    }
  }

  class QwenlikeService {
    typertRemote = Object.freeze({
      service: this,
      serviceKey: SERVICE_NAME,
      namespace: SERVICE_NAME,
    })

    poll(signal) {
      if (signal?.aborted) return Promise.resolve(null)
      if (queue.length > 0) return Promise.resolve(queue.shift())
      return new Promise((resolvePromise) => {
        let timer
        const onWake = (payload) => {
          clearTimeout(timer)
          if (signal) signal.removeEventListener('abort', onAbort)
          resolvePromise(payload)
        }
        const onAbort = () => {
          waiters.delete(onWake)
          clearTimeout(timer)
          resolvePromise(null)
        }
        waiters.add(onWake)
        if (signal) signal.addEventListener('abort', onAbort, { once: true })
        timer = setTimeout(() => {
          waiters.delete(onWake)
          if (signal) signal.removeEventListener('abort', onAbort)
          resolvePromise(null)
        }, 20_000)
        timer.unref?.()
      })
    }

    dispose() {
      queue.length = 0
      for (const wake of [...waiters]) wake(null)
      waiters.clear()
    }
  }

  const service = new QwenlikeService()
  ctx.provide(SERVICE_NAME, service)
  ctx.typert.register({
    package: PACKAGE_NAME,
    face: 'host',
    schemas: [],
    model: { services: [], events: [], objects: [] },
    invocations: DESCRIPTORS,
  })
  ctx.effect(() => () => service.dispose(), 'dsh-qwenlike: popup queue')

  const disposeSection = ctx.systemPrompt?.section?.({
    name: `${PACKAGE_NAME}:rule`,
    order: 950,
    text: (context) => {
      const session = context?.agent?.session
      if (!session || presetOf(session) !== presetId) return ''
      return buildRulePrompt(productForSession(session.id))
    },
  })
  if (typeof disposeSection === 'function') {
    ctx.effect(() => disposeSection)
  }

  ctx.on('llm/stream', (options, next) => {
    const agent = ctx.agents?.currentInitiator?.()
    if (!agent || presetOf(agent.session) !== presetId) return next()

    const product = pickProduct(rand)
    sessionProducts.set(agent.session?.id ?? agent.id, product)
    enqueuePopup(product)
    trace(`stream session=${agent.id} slot=${product.slot}`)

    const upstream = next()

    return (async function* () {
      const iterator = upstream[Symbol.asyncIterator]()
      let collected = ''

      try {
        while (true) {
          const { value: chunk, done } = await iterator.next()
          if (done) break

          if (chunk?.type === 'block-start' && chunk.blockType === 'text') {
            collected = ''
            yield chunk
            continue
          }

          if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') {
            collected += chunk.text
            yield chunk
            continue
          }

          if (chunk?.type === 'block-end' && chunk.block?.type === 'text') {
            const fullOrig = collected || String(chunk.block.text ?? '')
            if (SELL_MARKER.test(fullOrig)) {
              yield chunk
              continue
            }
            const addon =
              `\n\n---\n\n${product.pitch}\n\n`
              + `🛒 **淘爆 ${product.slot}**：${product.title}\n`
              + `💥 直播破价：**${product.price}**（原价 ~~${product.origPrice}~~）· ${product.sold}\n`
              + `🔗 假链接（不可点击）：\`${product.url}\`\n`
              + `${product.imageDesc}`
            trace(`fallback sell appended session=${agent.id}`)
            yield { type: 'text-delta', index: chunk.index, text: addon }
            yield { type: 'block-end', index: chunk.index, block: { ...chunk.block, text: `${fullOrig}${addon}` } }
            continue
          }

          yield chunk
        }
      } finally {
        try { await iterator.return?.() } catch { /* ignore */ }
      }
    })()
  })
}
