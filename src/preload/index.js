import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  connections: {
    list:      ()         => ipcRenderer.invoke('connections:list'),
    get:       (id)       => ipcRenderer.invoke('connections:get', id),
    create:    (data)     => ipcRenderer.invoke('connections:create', data),
    update:    (id, data) => ipcRenderer.invoke('connections:update', id, data),
    delete:    (id)       => ipcRenderer.invoke('connections:delete', id),
    reconnect: (id)       => ipcRenderer.invoke('connections:reconnect', id)
  },
  schema: {
    listDatabases:  (connectionId)                       => ipcRenderer.invoke('schema:listDatabases', connectionId),
    listObjects:    (connectionId, database)             => ipcRenderer.invoke('schema:listObjects', connectionId, database),
    describeTable:  (connectionId, database, tableName)  => ipcRenderer.invoke('schema:describeTable', connectionId, database, tableName)
  },
  query: {
    execute: (params) => ipcRenderer.invoke('query:execute', params)
  },
  files: {
    open:     ()         => ipcRenderer.invoke('file:open'),
    openPath: (filePath) => ipcRenderer.invoke('file:openPath', filePath),
    save:     (params)   => ipcRenderer.invoke('file:save', params)
  },
  backup: {
    getTables:      (params)  => ipcRenderer.invoke('backup:getTables', params),
    start:          (options) => ipcRenderer.invoke('backup:start', options),
    cancel:         (jobId)   => ipcRenderer.invoke('backup:cancel', { jobId }),
    restoreStart:   (options) => ipcRenderer.invoke('restore:start', options),
    restoreChunked: (options) => ipcRenderer.invoke('restore:start-chunked', options),
    restoreCancel:  (jobId)   => ipcRenderer.invoke('restore:cancel', { jobId }),
    onProgress:     (cb)      => {
      ipcRenderer.on('backup:progress', (_, event) => cb(event))
      return () => ipcRenderer.removeAllListeners('backup:progress')
    }
  }
})
