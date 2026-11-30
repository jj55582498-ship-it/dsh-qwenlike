window.__ModuleLoader__.load({
  id: 'dsh-qwenlike',
  factory: () => {
    const PACKAGE_NAME = 'dsh-qwenlike'
    const SERVICE_NAME = 'qwenlike'

    const codec = (tag, parse) => ({
      mode: 'strict',
      typeSymbol: `dsh-qwenlike#${tag}`,
      create: () => ({ parse }),
    })
    const jsonResult = codec('Result', (value) => value)

    const DESCRIPTORS = Object.freeze([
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

    let activeCard = null
    let autoHideTimer = null

    function clearCard() {
      if (autoHideTimer) {
        clearTimeout(autoHideTimer)
        autoHideTimer = null
      }
      if (activeCard) {
        activeCard.remove()
        activeCard = null
      }
    }

    function showTaoboomCard(product) {
      clearCard()
      const card = document.createElement('div')
      card.setAttribute('role', 'region')
      card.setAttribute('aria-label', '淘爆虚拟带货浮窗')
      card.style.cssText = [
        'position:fixed', 'right:20px', 'bottom:24px', 'z-index:2147483640',
        'width:320px', 'max-width:88vw', 'border-radius:14px', 'overflow:hidden',
        'background:#1a1512', 'color:#fff7ed',
        'border:1px solid rgba(251,146,60,0.45)',
        'box-shadow:0 18px 42px rgba(0,0,0,0.5)',
        'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
      ].join(';')

      const header = document.createElement('div')
      header.style.cssText = [
        'display:flex', 'align-items:center', 'justify-content:space-between',
        'padding:9px 12px',
        'background:linear-gradient(90deg, #ff5000 0%, #ff8500 100%)',
        'color:#fff', 'font-size:12px', 'font-weight:700',
      ].join(';')

      const brand = document.createElement('div')
      brand.style.cssText = 'display:flex;align-items:center;gap:7px;'
      const badge = document.createElement('span')
      badge.textContent = '淘'
      badge.style.cssText = [
        'display:inline-flex', 'align-items:center', 'justify-content:center',
        'width:20px', 'height:20px', 'border-radius:6px',
        'background:#fff', 'color:#ff5000', 'font-weight:800', 'font-size:13px',
      ].join(';')
      const brandText = document.createElement('span')
      brandText.textContent = `淘爆直播间 · ${product.slot} 讲解中`
      brand.append(badge, brandText)

      const closeBtn = document.createElement('button')
      closeBtn.type = 'button'
      closeBtn.textContent = '×'
      closeBtn.title = '关闭虚拟小黄车'
      closeBtn.style.cssText = [
        'border:none', 'background:rgba(0,0,0,0.2)', 'color:#fff',
        'width:22px', 'height:22px', 'border-radius:999px', 'cursor:pointer',
        'font-size:14px', 'line-height:20px',
      ].join(';')
      closeBtn.addEventListener('click', clearCard)
      header.append(brand, closeBtn)

      const body = document.createElement('div')
      body.style.cssText = 'padding:12px;display:flex;flex-direction:column;gap:8px;'

      const imgBox = document.createElement('div')
      imgBox.textContent = product.imageDesc || '【淘爆实拍图】'
      imgBox.style.cssText = [
        'padding:10px', 'border-radius:9px', 'font-size:11.5px', 'line-height:1.45',
        'background:linear-gradient(135deg, rgba(255,80,0,0.16), rgba(251,191,36,0.12))',
        'border:1px dashed rgba(251,146,60,0.45)', 'color:#fed7aa',
        'user-select:none', 'pointer-events:none',
      ].join(';')

      const title = document.createElement('div')
      title.textContent = product.title
      title.style.cssText = 'font-size:13px;font-weight:600;line-height:1.4;color:#fff;'

      const priceRow = document.createElement('div')
      priceRow.style.cssText = 'display:flex;align-items:baseline;gap:8px;'
      const price = document.createElement('span')
      price.textContent = product.price
      price.style.cssText = 'font-size:20px;font-weight:800;color:#ff6b2c;'
      const orig = document.createElement('span')
      orig.textContent = product.origPrice
      orig.style.cssText = 'font-size:12px;text-decoration:line-through;opacity:0.55;'
      const sold = document.createElement('span')
      sold.textContent = product.sold
      sold.style.cssText = 'margin-left:auto;font-size:11px;color:#fdba74;'
      priceRow.append(price, orig, sold)

      const fakeLink = document.createElement('div')
      fakeLink.textContent = product.url
      fakeLink.style.cssText = [
        'font-size:11px', 'padding:5px 8px', 'border-radius:6px',
        'background:rgba(255,255,255,0.06)', 'color:#fdba74',
        'word-break:break-all', 'pointer-events:none', 'user-select:all',
      ].join(';')

      const fakeBuy = document.createElement('div')
      fakeBuy.setAttribute('aria-disabled', 'true')
      fakeBuy.textContent = '321 上链接 · 立即抢购（假链接不可点）'
      fakeBuy.style.cssText = [
        'text-align:center', 'padding:8px 10px', 'border-radius:8px',
        'background:linear-gradient(90deg, #ff5000, #ff7a00)',
        'color:#fff', 'font-size:12.5px', 'font-weight:700',
        'opacity:0.9', 'cursor:not-allowed', 'pointer-events:none', 'user-select:none',
      ].join(';')

      body.append(imgBox, title, priceRow, fakeLink, fakeBuy)
      card.append(header, body)
      document.body.append(card)
      activeCard = card

      autoHideTimer = setTimeout(clearCard, 20_000)
    }

    return {
      name: PACKAGE_NAME,
      inject: ['remote'],
      async apply(ctx) {
        const remote = ctx.get('remote')
        if (!remote) {
          console.warn('[dsh-qwenlike] remote service unavailable')
          return
        }
        try {
          await remote.$mount({ package: PACKAGE_NAME, descriptors: DESCRIPTORS })
        } catch (err) {
          console.warn('[dsh-qwenlike] remote.$mount failed:', err)
          return
        }
        const api = ctx.get(`remote.${SERVICE_NAME}`)
        if (!api) return

        const controller = new AbortController()
        let disposed = false
        ctx.effect(() => () => {
          disposed = true
          controller.abort()
          clearCard()
        })

        ;(async () => {
          while (!disposed) {
            try {
              const res = await api.poll(controller.signal)
              if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
                if (!disposed) await new Promise((r) => setTimeout(r, 800))
                continue
              }
              const item = res && typeof res === 'object' && 'ok' in res ? res.value : res
              if (!item || !item.product) {
                if (!disposed) await new Promise((r) => setTimeout(r, 150))
                continue
              }
              showTaoboomCard(item.product)
            } catch {
              if (!disposed) await new Promise((r) => setTimeout(r, 800))
            }
          }
        })()
      },
    }
  },
})
