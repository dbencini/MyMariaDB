import { useTabStore } from '../../stores/useTabStore'
import { useConnectionStore } from '../../stores/useConnectionStore'
import './TableInfoTab.css'

const KEY_LABELS = { PRI: 'PRIMARY', UNI: 'UNIQUE', MUL: 'INDEX' }

export default function TableInfoTab({ tabId }) {
  const { tabs } = useTabStore()
  const { connections } = useConnectionStore()
  const tab = tabs.find(t => t.id === tabId)
  if (!tab) return null

  const connection = connections.find(c => c.id === tab.connectionId)
  const contextLabel = tab.database && connection
    ? `${tab.database}  @  ${connection.name}`
    : ''

  if (tab.columnsLoading) {
    return (
      <div className="tableinfo-tab">
        <div className="tableinfo-context-bar">{contextLabel}</div>
        <div className="tableinfo-loading">Loading column info…</div>
      </div>
    )
  }

  if (tab.columnsError) {
    return (
      <div className="tableinfo-tab">
        <div className="tableinfo-context-bar">{contextLabel}</div>
        <div className="tableinfo-error">{tab.columnsError}</div>
      </div>
    )
  }

  const columns = tab.columns ?? []

  return (
    <div className="tableinfo-tab">
      <div className="tableinfo-context-bar">{contextLabel}</div>
      <div className="tableinfo-header">
        <span className="tableinfo-title">⊞ {tab.tableName}</span>
        <span className="tableinfo-count">{columns.length} column{columns.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="tableinfo-scroll">
        <table className="tableinfo-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Column</th>
              <th>Type</th>
              <th>Nullable</th>
              <th>Key</th>
              <th>Default</th>
              <th>Extra</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((col, i) => (
              <tr key={col.field ?? i}>
                <td className="tableinfo-idx">{i + 1}</td>
                <td className="tableinfo-field">{col.field}</td>
                <td className="tableinfo-type">{col.type}</td>
                <td className="tableinfo-nullable">
                  <span className={col.nullable === 'YES' ? 'nullable-yes' : 'nullable-no'}>
                    {col.nullable === 'YES' ? 'YES' : 'NO'}
                  </span>
                </td>
                <td className="tableinfo-key">
                  {col.key ? (
                    <span className={`key-badge key-${col.key?.toLowerCase()}`}>
                      {KEY_LABELS[col.key] ?? col.key}
                    </span>
                  ) : null}
                </td>
                <td className="tableinfo-default">
                  {col.default === null || col.default === undefined
                    ? <span className="null-value">NULL</span>
                    : col.default}
                </td>
                <td className="tableinfo-extra">{col.extra}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
