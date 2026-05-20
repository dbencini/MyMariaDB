import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { openDb } from './db/sqlite.js'
import { registerConnectionsIpc } from './ipc/connections-ipc.js'
import { registerSchemaIpc } from './ipc/schema-ipc.js'
import { registerQueryIpc } from './ipc/query-ipc.js'
import { registerBackupIpc } from './ipc/backup-ipc.js'
import { registerFilesIpc } from './ipc/files-ipc.js'

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false
    }
  })

  win.on('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.mymariadb')
  app.on('browser-window-created', (_, win) => {
    win.webContents.on('before-input-event', (e, input) => {
      if (input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault() }
    })
  })

  const dbPath = join(app.getPath('userData'), 'mymariadb.db')
  openDb(dbPath)
  registerConnectionsIpc()
  registerSchemaIpc()
  registerQueryIpc()
  registerBackupIpc()
  registerFilesIpc()

  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
