import { create } from 'zustand'

let _counter = 0

const RECENT_KEY = 'mymariadb_recent_files'

function loadRecentFiles() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] }
}

function persistRecentFiles(list) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)) } catch { /* ignore */ }
}

function newTab(overrides = {}) {
  _counter++
  const id = window.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
  return {
    id,
    title: `Query ${_counter}`,
    sql: '',
    connectionId: null,
    database: null,
    results: null,
    running: false,
    limitRows: true,
    serverVersion: null,
    filePath: null,
    dirty: false,
    ...overrides
  }
}

export const useTabStore = create((set, get) => ({
  tabs: [],
  activeTabId: null,
  recentFiles: loadRecentFiles(),

  _addRecentFile: (filePath) => {
    if (!filePath) return
    set(s => {
      const list = [filePath, ...s.recentFiles.filter(f => f !== filePath)].slice(0, 8)
      persistRecentFiles(list)
      return { recentFiles: list }
    })
  },

  addTab: (overrides = {}) => {
    const tab = newTab(overrides)
    set(s => ({ tabs: [...s.tabs, tab], activeTabId: tab.id }))
    return tab.id
  },

  closeTab: (id) => {
    set(s => {
      const tabs = s.tabs.filter(t => t.id !== id)
      const activeTabId = s.activeTabId === id
        ? (tabs[tabs.length - 1]?.id ?? null)
        : s.activeTabId
      return { tabs, activeTabId }
    })
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  updateTabSql: (id, sql) => set(s => ({
    tabs: s.tabs.map(t => t.id === id
      ? { ...t, sql, dirty: t.filePath != null }
      : t)
  })),

  saveTab: async () => {
    const { tabs, activeTabId } = get()
    const tab = tabs.find(t => t.id === activeTabId)
    if (!tab || tab.type === 'tableInfo') return
    const saved = await window.api.files.save({ filePath: tab.filePath ?? null, content: tab.sql })
    if (!saved) return
    const title = saved.replace(/.*[\\/]/, '')
    get()._addRecentFile(saved)
    set(s => ({ tabs: s.tabs.map(t => t.id === activeTabId ? { ...t, filePath: saved, title, dirty: false } : t) }))
  },

  saveTabAs: async () => {
    const { tabs, activeTabId } = get()
    const tab = tabs.find(t => t.id === activeTabId)
    if (!tab || tab.type === 'tableInfo') return
    const saved = await window.api.files.save({ filePath: null, content: tab.sql })
    if (!saved) return
    const title = saved.replace(/.*[\\/]/, '')
    get()._addRecentFile(saved)
    set(s => ({ tabs: s.tabs.map(t => t.id === activeTabId ? { ...t, filePath: saved, title, dirty: false } : t) }))
  },

  openFile: async () => {
    const result = await window.api.files.open()
    if (!result) return
    const { filePath, content } = result
    const title = filePath.replace(/.*[\\/]/, '')
    get()._addRecentFile(filePath)
    const active = get().tabs.find(t => t.id === get().activeTabId)
    get().addTab({ sql: content, filePath, title, dirty: false,
      connectionId: active?.connectionId ?? null,
      database: active?.database ?? null })
  },

  openRecentFile: async (filePath) => {
    const result = await window.api.files.openPath(filePath)
    if (!result) return
    const { content } = result
    const title = filePath.replace(/.*[\/]/, '')
    get()._addRecentFile(filePath)
    const active = get().tabs.find(t => t.id === get().activeTabId)
    get().addTab({ sql: content, filePath, title, dirty: false,
      connectionId: active?.connectionId ?? null,
      database: active?.database ?? null })
  },

  updateTabTitle: (id, title) => set(s => ({
    tabs: s.tabs.map(t => t.id === id ? { ...t, title } : t)
  })),

  assignConnection: (connectionId, database) => {
    const { activeTabId } = get()
    if (!activeTabId) return
    set(s => ({
      tabs: s.tabs.map(t => t.id === activeTabId ? { ...t, connectionId, database } : t)
    }))
  },

  toggleTabLimit: (id) => set(s => ({
    tabs: s.tabs.map(t => t.id === id ? { ...t, limitRows: !t.limitRows } : t)
  })),

  runTab: async (id) => {
    const tab = get().tabs.find(t => t.id === id)
    if (!tab || !tab.connectionId || !tab.sql.trim()) return
    set(s => ({
      tabs: s.tabs.map(t => t.id === id ? { ...t, running: true, results: null } : t)
    }))
    const result = await window.api.query.execute({
      connectionId: tab.connectionId,
      database: tab.database,
      sql: tab.sql,
      limit: tab.limitRows ? 50 : 0
    })
    set(s => ({
      tabs: s.tabs.map(t => t.id === id ? {
        ...t,
        running: false,
        results: result,
        serverVersion: result.serverVersion ?? t.serverVersion
      } : t)
    }))
  },

  addAndRunTab: async (overrides = {}) => {
    const id = get().addTab(overrides)
    await get().runTab(id)
    return id
  },

  addTableInfoTab: async ({ connectionId, database, tableName }) => {
    // Reuse existing tab for the same table
    const existing = get().tabs.find(
      t => t.type === 'tableInfo' && t.connectionId === connectionId &&
           t.database === database && t.tableName === tableName
    )
    if (existing) {
      set({ activeTabId: existing.id })
      return existing.id
    }
    const id = get().addTab({
      type: 'tableInfo',
      title: `⊞ ${tableName}`,
      connectionId,
      database,
      tableName,
      columns: null,
      columnsError: null,
      columnsLoading: true
    })
    try {
      const columns = await window.api.schema.describeTable(connectionId, database, tableName)
      set(s => ({
        tabs: s.tabs.map(t => t.id === id ? { ...t, columns, columnsLoading: false } : t)
      }))
    } catch (err) {
      set(s => ({
        tabs: s.tabs.map(t => t.id === id
          ? { ...t, columnsLoading: false, columnsError: err?.message ?? String(err) }
          : t)
      }))
    }
    return id
  }
}))
