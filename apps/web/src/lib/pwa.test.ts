import { afterEach, expect, test, vi } from 'vitest'
import { registerServiceWorker } from './pwa'

type Listener = () => void
function fakeWorker(state = 'installing') {
  const listeners: Listener[] = []
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (_: string, l: Listener) => listeners.push(l),
    fire(next: string) {
      this.state = next
      listeners.forEach((l) => l())
    },
  }
}

function stubServiceWorker({ controller }: { controller: object | null }, installing: ReturnType<typeof fakeWorker> | null) {
  const registration = { installing, waiting: null, addEventListener: vi.fn() }
  const takeOver: Listener[] = []
  vi.stubGlobal('navigator', {
    serviceWorker: {
      controller,
      register: vi.fn().mockResolvedValue(registration),
      addEventListener: (_: string, l: Listener) => takeOver.push(l),
    },
  })
  return { takeOver: () => takeOver.forEach((l) => l()) }
}

/** What the page loaded, as the browser reports it: at once for the past, later for what was on its way. */
function stubPage() {
  const reload = vi.fn()
  const fetch = vi.fn().mockResolvedValue(undefined)
  let report: (list: { getEntries: () => { name: string; startTime: number }[] }) => void = () => {}
  vi.stubGlobal('location', { origin: 'https://host', reload })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('PerformanceObserver', class {
    constructor(callback: typeof report) {
      report = callback
    }
    observe() {}
  })
  const base = `https://host${import.meta.env.BASE_URL}`
  return {
    reload,
    asked: () => fetch.mock.calls.map(([url]) => (url as string).replace(base, '')),
    loaded: (...files: [string, number][]) =>
      report({ getEntries: () => files.map(([name, startTime]) => ({ name: name.startsWith('https:') ? name : base + name, startTime })) }),
  }
}

afterEach(() => vi.unstubAllGlobals())

test('an installed worker while another one controls the page is an update: onUpdate fires and applyUpdate asks it to skip waiting', async () => {
  const worker = fakeWorker()
  stubServiceWorker({ controller: {} }, worker)
  const onUpdate = vi.fn()
  const handle = registerServiceWorker(onUpdate)!
  await vi.waitFor(() => expect(worker.postMessage).not.toHaveBeenCalled())
  worker.fire('installed')
  expect(onUpdate).toHaveBeenCalledTimes(1)
  handle.applyUpdate()
  expect(worker.postMessage).toHaveBeenCalledWith('SKIP_WAITING')
})

test('the very first install (no controlling worker) is not announced as an update', async () => {
  const worker = fakeWorker()
  stubServiceWorker({ controller: null }, worker)
  const onUpdate = vi.fn()
  registerServiceWorker(onUpdate)
  await Promise.resolve()
  worker.fire('installed')
  expect(onUpdate).not.toHaveBeenCalled()
})

test('the first worker taking over does not reload the page: it saves what was already loaded, once each (3.109)', () => {
  const { takeOver } = stubServiceWorker({ controller: null }, null)
  const page = stubPage()
  registerServiceWorker(() => {})
  takeOver()
  page.loaded(['assets/index.js', 0], ['https://sprites.example/1.png', 0], ['later.json', 1e12])
  page.loaded(['data/v2/data.json', 0], ['assets/index.js', 0])
  expect(page.asked()).toEqual(['assets/index.js', 'data/v2/data.json'])
  expect(page.reload).not.toHaveBeenCalled()
  // A new version later in the same visit does reload, and only once.
  takeOver()
  takeOver()
  expect(page.reload).toHaveBeenCalledTimes(1)
})

test('a new version taking over reloads the page once', () => {
  const { takeOver } = stubServiceWorker({ controller: {} }, null)
  const page = stubPage()
  registerServiceWorker(() => {})
  takeOver()
  takeOver()
  expect(page.reload).toHaveBeenCalledTimes(1)
})

test('without service worker support it does nothing', () => {
  vi.stubGlobal('navigator', {})
  expect(registerServiceWorker(() => {})).toBeNull()
})
