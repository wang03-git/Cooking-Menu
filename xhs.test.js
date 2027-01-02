import test from 'node:test'
import assert from 'node:assert/strict'
import {
  extractInitialState,
  parseXhsNoteHtml,
  resolveXhsNote,
  proxyMediaRequest,
  proxyDishMedia
} from './xhs.js'
import {parseDrafts,imageType} from './imports.js'

test('parseXhsNoteHtml extracts __INITIAL_STATE__ images, video, livePhoto and cleans undefined literals', () => {
  const html = `<!doctype html><html><head><title>番茄滑蛋 - 小红书</title></head><body><script>
    window.__INITIAL_STATE__={
      "note":{
        "currentNoteId":"66a1b2c3d4e5f60718293a4b",
        "noteDetailMap":{
          undefined:{"note":undefined},
          "66a1b2c3d4e5f60718293a4b":{
            "note":{
              "title":"番茄滑蛋",
              "desc":"食材：番茄 2 个、鸡蛋 3 个\\n1. 番茄切块炒出汁\\n2. 倒入蛋液滑熟 #家常菜[话题]#",
              "imageList":[
                {"urlPre":"http://sns-webpic-qc.xhscdn.com/pre.jpg","infoList":[{"imageScene":"WB_PRV","url":"http://sns-webpic-qc.xhscdn.com/prv.jpg"},{"imageScene":"WB_DFT","url":"http://sns-webpic-qc.xhscdn.com/dft.jpg"}]},
                {"traceId":"1040g0083123456"}
              ],
              "video":{
                "media":{"stream":{"h264":[{"masterUrl":"http://sns-video-bd.xhscdn.com/stream/test.mp4?sign=1&t=2"}]}},
                "consumer":{"originVideoKey":"spectrum/fallback.mp4"}
              }
            }
          }
        }
      }
    }
  </script></body></html>`

  assert.ok(extractInitialState(html))
  const parsed = parseXhsNoteHtml(html, 'https://www.xiaohongshu.com/explore/66a1b2c3d4e5f60718293a4b')
  assert.deepEqual(parsed.images, [
    'https://sns-webpic-qc.xhscdn.com/dft.jpg',
    'https://sns-webpic-qc.xhscdn.com/1040g0083123456'
  ])
  assert.equal(parsed.video, 'https://sns-video-bd.xhscdn.com/stream/test.mp4?sign=1&t=2')
  assert.match(parsed.text, /菜名：番茄滑蛋/)
  assert.doesNotMatch(parsed.text, /#家常菜/)
})

test('parseDrafts extracts images and video directly from Xiaohongshu link even without Gemini', async t => {
  const link = 'https://www.xiaohongshu.com/explore/66a1b2c3d4e5f60718293a4b?xsec_token=tok'
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, link)
    return new Response(`<!doctype html><script>
      window.__INITIAL_STATE__={"note":{"noteDetailMap":{"66a1b2c3d4e5f60718293a4b":{"note":{
        "title":"脆皮五花肉",
        "desc":"食材：五花肉 500 克\\n1. 煮 20 分钟\\n2. 空气炸锅烤脆",
        "imageList":[
          {"urlDefault":"http://sns-img-bd.xhscdn.com/p1.webp"},
          {"urlDefault":"http://sns-img-bd.xhscdn.com/p2.jpg"}
        ],
        "video":{"consumer":{"originVideoKey":"spectrum/pork.mp4"}}
      }}}}}
    </script>`, { status: 200 })
  })

  const { drafts, warning } = await parseDrafts({}, { link, text: '', images: [], ai: false }, true)
  assert.equal(drafts.length, 1)
  assert.equal(drafts[0].name, '脆皮五花肉')
  assert.equal(drafts[0].recipeStatus, 'complete')
  assert.deepEqual(drafts[0].images, [
    'https://sns-img-bd.xhscdn.com/p1.webp',
    'https://sns-img-bd.xhscdn.com/p2.jpg'
  ])
  assert.equal(drafts[0].videoUrl, 'https://sns-video-bd.xhscdn.com/spectrum/pork.mp4')
  assert.match(warning, /图片或视频/)
})

test('resolveXhsNote carries Set-Cookie across redirects and retries mobile/explore view on block', async () => {
  const seen = []
  const mockFetch = async (url, opts) => {
    seen.push({ url, headers: opts.headers })
    if (url.startsWith('https://xhslink.com/')) {
      return new Response('', {
        status: 302,
        headers: {
          location: 'https://www.xiaohongshu.com/discovery/item/66a1b2c3d4e5f60718293a4b?xsec_token=tok',
          'set-cookie': 'abRequestId=xyz; Path=/'
        }
      })
    }
    if (url.includes('/discovery/item/')) {
      return new Response('<meta property="og:title" content="登录后查看">', { status: 200 })
    }
    return new Response(
      `<script>window.__INITIAL_STATE__={"note":{"noteDetailMap":{"66a1b2c3d4e5f60718293a4b":{"note":{"title":"可乐鸡翅","desc":"鸡翅 8 个\\n1. 煎金黄","imageList":[{"urlDefault":"https://sns-webpic-qc.xhscdn.com/wings.jpg"}]}}}}}</script>`,
      { status: 200 }
    )
  }

  const note = await resolveXhsNote('https://xhslink.com/o/abc', { XHS_COOKIE: 'web_session=123' }, mockFetch)
  assert.match(note.text, /可乐鸡翅/)
  assert.deepEqual(note.images, ['https://sns-webpic-qc.xhscdn.com/wings.jpg'])
  assert.match(seen[1].headers.Cookie, /web_session=123/)
  assert.match(seen[1].headers.Cookie, /abRequestId=xyz/)
  assert.match(seen[2].url, /\/explore\/66a1b2c3d4e5f60718293a4b\?xsec_token=tok/)
})

test('proxyMediaRequest supports Range 206, blocks untrusted URLs, and proxyDishMedia auto-refreshes expired 403', async () => {
  await assert.rejects(proxyMediaRequest('https://evil.com/a.mp4', {}, async () => new Response('')), e => e === 400)
  assert.equal(imageType(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])), 'image/png')

  const bytes = new TextEncoder().encode('0123456789abcdef')
  const part = await proxyMediaRequest(
    'https://sns-video-bd.xhscdn.com/video.mp4',
    { method: 'GET', range: 'bytes=0-3' },
    async (_url, opts) => {
      assert.equal(opts.headers.Referer, 'https://www.xiaohongshu.com/')
      assert.equal(opts.headers.Range, 'bytes=0-3')
      return new Response(bytes.slice(0, 4), {
        status: 206,
        headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 0-3/16', 'content-length': '4', 'accept-ranges': 'bytes' }
      })
    }
  )
  assert.equal(part.status, 206)
  assert.equal(part.headers.get('content-range'), 'bytes 0-3/16')
  assert.equal(await part.text(), '0123')

  let updated = null
  const refreshed = await proxyDishMedia(
    new URLSearchParams({ url: 'https://sns-video-bd.xhscdn.com/old.mp4', dish: '9', kind: 'video', idx: '0' }),
    {
      method: 'GET',
      getDish: id => ({
        id,
        sourceUrl: 'https://www.xiaohongshu.com/explore/66a1b2c3d4e5f60718293a4b?xsec_token=tok',
        images: ['https://sns-webpic-qc.xhscdn.com/old.jpg'],
        videoUrl: 'https://sns-video-bd.xhscdn.com/old.mp4'
      }),
      saveDish: (_dish, fresh) => { updated = fresh },
      fetchImpl: async url => {
        if (url.includes('old.mp4')) return new Response('expired', { status: 403 })
        if (url.includes('xiaohongshu.com/explore/')) {
          return new Response(
            `<script>window.__INITIAL_STATE__={"note":{"noteDetailMap":{"66a1b2c3d4e5f60718293a4b":{"note":{"title":"新视频","desc":"教程","imageList":[{"urlDefault":"https://sns-webpic-qc.xhscdn.com/new.jpg"}],"video":{"media":{"stream":{"h264":[{"masterUrl":"https://sns-video-bd.xhscdn.com/fresh.mp4"}]}}}}}}}}</script>`,
            { status: 200 }
          )
        }
        if (url.includes('fresh.mp4')) return new Response('fresh-bytes', { status: 200, headers: { 'content-type': 'video/mp4' } })
        return new Response('', { status: 404 })
      }
    }
  )
  assert.equal(refreshed.status, 200)
  assert.equal(await refreshed.text(), 'fresh-bytes')
  assert.equal(updated.video, 'https://sns-video-bd.xhscdn.com/fresh.mp4')
  assert.deepEqual(updated.images, ['https://sns-webpic-qc.xhscdn.com/new.jpg'])
})

test('only HTTPS media redirects, bounded public HTML and session-scoped previews',async()=>{
  const url='https://img.xhscdn.com/cover.jpg'
  for(const location of ['https://example.com/','http://img.xhscdn.com/test']){
    await assert.rejects(proxyMediaRequest(url,{},async()=>new Response('',{status:302,headers:{location}})),e=>e===403)
  }
  await assert.rejects(proxyDishMedia(new URLSearchParams({url}),{}),e=>e===403)
  await assert.rejects(resolveXhsNote('https://xhslink.com/a',{},async()=>new Response(new Uint8Array(3145729))),e=>e===413)
})

test('public note retries once and keeps parameters, emoji and sanitised reason codes',async t=>{
  const seen=[]
  const link='https://www.rednote.com/explore/demo?xsec_token=example&source=share'
  const result=await resolveXhsNote(link,{},async url=>{
    seen.push(url)
    return seen.length===1?new Response('',{status:403}):new Response('<meta property="og:title" content="&#127859;">')
  })
  assert.equal(result.text,'🍳')
  assert.equal(seen.length,2)
  assert.equal(new URL(seen[1]).search,new URL(link).search)
  const body={link,text:'',images:[]}
  for(const cookie of ['bad\nvalue','a'.repeat(8193)])await assert.rejects(parseDrafts({},{...body,cookie},true),e=>e===400)
  let kind
  t.mock.method(globalThis,'fetch',async()=>{
    if(kind==='timeout')throw new DOMException('timeout','TimeoutError')
    return new Response('')
  })
  for(const [path,reason] of [['/login','login_required'],['/404/sec_test','blocked_captcha'],['/explore/a','missing_token'],['/explore/a?xsec_token=abc','empty_state']]){
    const r=await parseDrafts({XHS_COOKIE:'private-value'},{...body,link:'https://www.rednote.com'+path},true)
    assert.equal(r.reason,reason)
    assert.ok(!JSON.stringify(r).includes('private-value'))
  }
  kind='timeout'
  assert.equal((await parseDrafts({},body,true)).reason,'fetch_timeout')
  assert.equal((await parseDrafts({},{...body,link:'oops'},true)).reason,'invalid_url')
})
