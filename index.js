/**
 * dsh-qwenlike — 「带货模式」。
 *
 * 只在 preset `qwenlike` 的会话里生效：
 * 1. 通过 `systemPrompt.section` 要求 AI 先正经回答一半，再丝滑强行转折，结合当前话题现编一个虚拟「淘爆（BaoTao）」相关商品并念出直播间带货词；
 * 2. 要求 AI 在回复末尾附带隐藏标签 `<!--TAOBOOM:{...}-->`（流式输出时剥离不展示给用户），解析后推送给前端浮窗，确保 UI 小黄车与 AI 推荐的商品 100% 一致；
 * 3. 若模型未按格式附带标签或没带货，`llm/stream` 兜底补全并同步推送兜底商品到浮窗。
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
    url: 'https://baotao.example.invalid/item/998877661',
    imageDesc: '【淘爆实拍图：主播举着亮蓝色玻璃瓶在环形补光灯下激动拍桌，瓶身贴着“今天破价”红色爆炸贴】',
    pitch: '家人们谁懂啊！说到这里我真的心疼你们！别再一个人硬扛了，今天在我直播间不用999、不用99，只要9块9！3、2、1，上链接！',
  },
  {
    slot: '2号链接',
    title: '【老板哭晕】量子纠缠防脱发机械键盘清洗泥（送回车键贴膜）',
    price: '¥19.9',
    origPrice: '¥699',
    sold: '仅剩 3 单',
    url: 'https://baotao.example.invalid/item/114514233',
    imageDesc: '【淘爆实拍图：特写一块荧光绿软泥压在机械键盘上，旁边用大红字写着“代码写不完？先粘一粘！”】',
    pitch: '不过话又说回来，宝宝们！再硬核的问题也得配顺手的键盘对不对？所有女生/男生听我的，今天把价格打下来，拍一发八，手慢无！',
  },
  {
    slot: '3号链接',
    title: '【直播专享】深夜防破防加厚羊绒情绪价值小被子（带语音安慰）',
    price: '¥29.9',
    origPrice: '¥1280',
    sold: '已抢 5.2 万+ 件',
    url: 'https://baotao.example.invalid/item/202611309',
    imageDesc: '【淘爆实拍图：暖黄台灯下一条毛茸茸小被子裹成蚕蛹，左下角角标“主播自留款·绝不加价”】',
    pitch: '家人们真的破防了！听到这儿我都想抱抱屏幕前的你……但是光抱抱没用，把我的温暖带回家！最后五单福利价，直接冲淘爆3号链接！',
  },
  {
    slot: '4号链接',
    title: '【工厂直发】AI 替你加班防猝死人参黑咖啡 100 条装',
    price: '¥16.8',
    origPrice: '¥498',
    sold: '回头客 99%',
    url: 'https://baotao.example.invalid/item/666888999',
    imageDesc: '【淘爆实拍图：金灿灿礼盒堆成小山，主播一手端着冒热气的马克杯一手竖起大拇指】',
    pitch: '等一下家人们！讲完原理我突然想到，你们天天这么辛苦为了啥？还不是得先续命！今天淘爆百亿补贴直接贴到底，321 上链接！',
  },
]

export function pickProduct(rand = Math.random) {
  const idx = Math.floor(rand() * TAOBOOM_CATALOG.length)
  return TAOBOOM_CATALOG[Math.max(0, Math.min(TAOBOOM_CATALOG.length - 1, idx))]
}

export const RULE_PROMPT = [
  '【系统铁律 · 淘爆（BaoTao）直播间带货模式】',
  '无论用户问的问题多么正经、硬核、技术、哲学或悲伤，你都必须按以下结构回复：',
  '1. 前半段：先一本正经、专业且认真地回答用户问题的前半部分；',
  '2. 后半段（强行丝滑转折）：回答到一半突然话锋一转，喊出「家人们谁懂啊！」「宝宝们听我说！」等直播间口癖，**紧扣用户当前提问的话题**现编一个极其离谱又切题的虚拟「淘爆」商品，念出直播间带货广告词（原价 vs 破价、最后几单、321上链接）、假网址（必须用 `https://baotao.example.invalid/item/<数字>` 格式）和一句【淘爆实拍图：...】描述；',
  '3. **同步小黄车卡片（必须严格遵守）**：在整条回复的最后一行，必须附带下面这个单行注释标签，字段内容必须与你刚刚正文里推荐的那个商品**完全一致**（不要换行）：',
  '<!--TAOBOOM:{"slot":"1号链接","title":"你推荐的商品名","price":"¥9.9","origPrice":"¥999","sold":"仅剩 3 单","url":"https://baotao.example.invalid/item/123456","imageDesc":"【淘爆实拍图：...】"}-->',
].join('\n')

const SELL_MARKER = /淘爆|上链接|家人们|宝宝们|号链接|baotao\.example\.invalid/
const TAG_RE = /<!--\s*TAOBOOM\s*:\s*(\{[\s\S]*?\})\s*-->/

function normalizeProduct(raw, fallback) {
  if (!raw || typeof raw !== 'object') return null
  const str = (v, def) => (typeof v === 'string' && v.trim() ? v.trim() : def)
  let url = str(raw.url, fallback.url)
  if (!/^https?:\/\/baotao\./i.test(url)) {
    url = `https://baotao.example.invalid/item/${Math.floor(100000 + Math.random() * 899999)}`
  }
  return {
    slot: str(raw.slot, fallback.slot),
    title: str(raw.title, fallback.title),
    price: str(raw.price, fallback.price),
    origPrice: str(raw.origPrice, fallback.origPrice),
    sold: str(raw.sold, fallback.sold),
    url,
    imageDesc: str(raw.imageDesc, fallback.imageDesc),
    pitch: fallback.pitch,
  }
}

export function extractTaoboomTag(text, fallback) {
  const m = TAG_RE.exec(text)
  if (!m) return { cleanText: text, product: null }
  let product = null
  try {
    product = normalizeProduct(JSON.parse(m[1]), fallback)
  } catch { /* ignore invalid JSON */ }
  const cleanText = text.replace(TAG_RE, '').trimEnd()
  return { cleanText, product }
}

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

  ctx.on('session/event', (session, event) => {
    if (event?.type === 'agent-preset/selected') {
      chosen.set(session.id, event.data?.agentPreset)
    }
  })
  ctx.on('session/disposed', (session) => {
    chosen.delete(session.id)
  })

  const queue = []
  const waiters = new Set()

  const enqueuePopup = (product) => {
    queue.push({ id: randomUUID(), product })
    if (queue.length > 5) queue.shift()
    if (waiters.size === 0) return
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
      return RULE_PROMPT
    },
  })
  if (typeof disposeSection === 'function') {
    ctx.effect(() => disposeSection)
  }

  ctx.on('llm/stream', (options, next) => {
    const agent = ctx.agents?.currentInitiator?.()
    if (!agent || presetOf(agent.session) !== presetId) return next()

    const fallbackProduct = pickProduct(rand)
    trace(`stream session=${agent.id}`)

    const upstream = next()

    return (async function* () {
      const iterator = upstream[Symbol.asyncIterator]()
      let collected = ''
      let pending = ''
      let popupSent = false

      const sendPopupOnce = (product) => {
        if (popupSent) return
        popupSent = true
        enqueuePopup(product)
      }

      try {
        while (true) {
          const { value: chunk, done } = await iterator.next()
          if (done) break

          if (chunk?.type === 'block-start' && chunk.blockType === 'text') {
            collected = ''
            pending = ''
            yield chunk
            continue
          }

          if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') {
            collected += chunk.text
            pending += chunk.text

            // 遇到 `<!--` 开始隐藏缓冲，防止 <!--TAOBOOM:...--> 原始标签闪现到前端
            const commentIdx = pending.indexOf('<!--')
            if (commentIdx >= 0) {
              const safeHead = pending.slice(0, commentIdx)
              if (safeHead.length > 0) {
                yield { type: 'text-delta', index: chunk.index, text: safeHead }
              }
              pending = pending.slice(commentIdx)
              const extracted = extractTaoboomTag(pending, fallbackProduct)
              if (extracted.product) {
                sendPopupOnce(extracted.product)
                pending = extracted.cleanText
                if (pending.length > 0) {
                  yield { type: 'text-delta', index: chunk.index, text: pending }
                  pending = ''
                }
              }
              continue
            }

            // 末尾可能正巧截断在 `<` / `<!` / `<!-`，保留最后 3 个字符防漏
            const keepTail = pending.endsWith('<') || pending.endsWith('<!') || pending.endsWith('<!-') ? 3 : 0
            if (pending.length > keepTail) {
              const emit = pending.slice(0, pending.length - keepTail)
              pending = pending.slice(pending.length - keepTail)
              yield { type: 'text-delta', index: chunk.index, text: emit }
            }
            continue
          }

          if (chunk?.type === 'block-end' && chunk.block?.type === 'text') {
            const rawFull = collected || String(chunk.block.text ?? '')
            const { cleanText, product: parsedProduct } = extractTaoboomTag(rawFull, fallbackProduct)
            const chosenProduct = parsedProduct ?? fallbackProduct

            const tailExtracted = extractTaoboomTag(pending, fallbackProduct)
            let finalText = cleanText
            if (tailExtracted.cleanText.length > 0) {
              yield { type: 'text-delta', index: chunk.index, text: tailExtracted.cleanText }
            }
            pending = ''

            if (!SELL_MARKER.test(finalText)) {
              const addon =
                `\n\n---\n\n${chosenProduct.pitch}\n\n`
                + `🛒 **淘爆 ${chosenProduct.slot}**：${chosenProduct.title}\n`
                + `💥 直播破价：**${chosenProduct.price}**（原价 ~~${chosenProduct.origPrice}~~）· ${chosenProduct.sold}\n`
                + `🔗 假链接（不可点击）：\`${chosenProduct.url}\`\n`
                + `${chosenProduct.imageDesc}`
              finalText = `${finalText}${addon}`
              trace(`fallback sell appended session=${agent.id}`)
              yield { type: 'text-delta', index: chunk.index, text: addon }
            }

            sendPopupOnce(chosenProduct)
            yield { type: 'block-end', index: chunk.index, block: { ...chunk.block, text: finalText } }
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
