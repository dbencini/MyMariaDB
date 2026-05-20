import { useState, useRef, useEffect } from 'react'
import ConnectionDialog from '../ConnectionDialog/ConnectionDialog'
import { useTabStore } from '../../stores/useTabStore'
import { clearAllCaches } from '../../utils/sqlCompletions'

function AppMenu({ label, items }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          background: open ? 'var(--bg-hover)' : 'none',
          border: 'none', color: 'var(--text-primary)',
          padding: '3px 8px', borderRadius: 3,
          fontSize: 12, cursor: 'pointer'
        }}
      >{label}</button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, zIndex: 9999,
          background: 'var(--bg-sidebar)', border: '1px solid var(--border)',
          borderRadius: 4, boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          minWidth: 200, paddingBlock: 4, fontSize: 12
        }}>
          {items.map((item, i) =>
            item === 'sep'
              ? <div key={i} style={{ borderTop: '1px solid var(--border)', margin: '3px 0' }} />
              : (
                <div
                  key={i}
                  onClick={() => { item.action(); setOpen(false) }}
                  title={item.title || ''}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '5px 14px', cursor: 'pointer', color: 'var(--text-primary)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                >
                  <span>{item.label}</span>
                  {item.shortcut && (
                    <span style={{ color: 'var(--text-secondary)', fontSize: 11, marginLeft: 24 }}>
                      {item.shortcut}
                    </span>
                  )}
                </div>
              )
          )}
        </div>
      )}
    </div>
  )
}

export default function TitleBar() {
  const [showDialog, setShowDialog] = useState(false)
  const { saveTab, saveTabAs, openFile, openRecentFile, recentFiles } = useTabStore()

  const recentItems = recentFiles.length > 0
    ? ['sep', ...recentFiles.map((fp, i) => ({
        label: `${i + 1}  ${fp.replace(/.*[\\/]/, '')}`,
        title: fp,
        action: () => openRecentFile(fp)
      }))]
    : []

  const fileItems = [
    { label: 'Open…',    shortcut: 'Ctrl+O', action: openFile },
    ...recentItems,
    'sep',
    { label: 'Save',     shortcut: 'Ctrl+S', action: saveTab },
    { label: 'Save As…',                     action: saveTabAs }
  ]

  const viewItems = [
    { label: 'Refresh IntelliSense', action: () => { clearAllCaches(); } }
  ]

  return (
    <div style={{
      gridArea: 'titlebar',
      background: 'var(--bg-sidebar)',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 12px',
      userSelect: 'none'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ color: 'var(--text-primary)', fontWeight: 500, marginRight: 8 }}>MyMariaDB</span>
        <AppMenu label="File" items={fileItems} />
        <AppMenu label="View" items={viewItems} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={() => window.open('https://paypal.me/firmfoundation', '_blank')}
          style={{
            background: '#0070ba',
            color: '#fff',
            padding: '3px 10px',
            borderRadius: '3px',
            fontSize: '12px'
          }}
        >
          ☕ Buy me a coffee
        </button>
        <button
          onClick={() => setShowDialog(true)}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            padding: '3px 10px',
            borderRadius: '3px',
            fontSize: '12px'
          }}
        >
          + New Connection
        </button>
      </div>
      {showDialog && <ConnectionDialog onClose={() => setShowDialog(false)} />}
    </div>
  )
}
