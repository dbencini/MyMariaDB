import { ipcMain, dialog } from 'electron'
import { readFile, writeFile } from 'fs/promises'
import { existsSync } from 'fs'

export function registerFilesIpc() {
  ipcMain.handle('file:open', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      filters: [
        { name: 'SQL Files', extensions: ['sql', 'txt'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['openFile']
    })
    if (canceled || !filePaths.length) return null
    const filePath = filePaths[0]
    const content = await readFile(filePath, 'utf-8')
    return { filePath, content }
  })

  ipcMain.handle('file:openPath', async (_, filePath) => {
    if (!filePath || !existsSync(filePath)) return null
    const content = await readFile(filePath, 'utf-8')
    return { filePath, content }
  })

  ipcMain.handle('file:save', async (_, { filePath, content }) => {
    let targetPath = filePath
    if (!targetPath) {
      const { canceled, filePath: chosen } = await dialog.showSaveDialog({
        defaultPath: 'query.sql',
        filters: [
          { name: 'SQL Files', extensions: ['sql'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      })
      if (canceled || !chosen) return null
      targetPath = chosen
    }
    await writeFile(targetPath, content, 'utf-8')
    return targetPath
  })
}
