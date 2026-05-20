const SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN', 'EXISTS',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
  'CREATE', 'TABLE', 'VIEW', 'INDEX', 'DATABASE', 'DROP', 'ALTER', 'ADD', 'COLUMN', 'MODIFY',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON',
  'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'DISTINCT', 'ALL', 'AS',
  'UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'UNIQUE', 'DEFAULT', 'AUTO_INCREMENT', 'NOT NULL',
  'BEGIN', 'COMMIT', 'ROLLBACK', 'TRANSACTION',
  'SHOW', 'DATABASES', 'TABLES', 'COLUMNS', 'USE', 'DESCRIBE', 'EXPLAIN',
  'PROCEDURE', 'FUNCTION', 'TRIGGER', 'IF', 'WHILE', 'CALL',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'IFNULL', 'NULLIF', 'CAST', 'CONVERT',
  'NOW', 'CURDATE', 'CURTIME', 'DATE', 'YEAR', 'MONTH', 'DAY',
  'CONCAT', 'SUBSTRING', 'LENGTH', 'TRIM', 'UPPER', 'LOWER', 'REPLACE', 'LIKE',
  'ASC', 'DESC', 'TRUE', 'FALSE'
]

let _context = { connectionId: null, database: null }
const _tableCache = new Map()
const _columnCache = new Map()

export function setCompletionContext(connectionId, database) {
  _context = { connectionId, database }
}

export function clearColumnCache(connectionId, database) {
  for (const key of _columnCache.keys()) {
    if (key.startsWith(`${connectionId}:${database}:`)) _columnCache.delete(key)
  }
}

export function clearAllCaches() {
  _tableCache.clear()
  _columnCache.clear()
}

async function fetchTables(connectionId, database) {
  const key = `${connectionId}:${database}`
  if (_tableCache.has(key)) return _tableCache.get(key)
  try {
    const objects = await window.api.schema.listObjects(connectionId, database)
    const tables = objects.map(o => ({ name: o.name, type: o.object_type }))
    _tableCache.set(key, tables)
    return tables
  } catch {
    return []
  }
}

async function fetchColumns(connectionId, database, tableName) {
  const key = `${connectionId}:${database}:${tableName}`
  if (_columnCache.has(key)) return _columnCache.get(key)
  try {
    const cols = await window.api.schema.describeTable(connectionId, database, tableName)
    _columnCache.set(key, cols)
    return cols
  } catch {
    return []
  }
}

/**
 * Parse FROM / JOIN clauses and return [{ table, alias }].
 * Handles: FROM t, FROM t alias, FROM t AS alias, JOIN t, JOIN t AS alias
 */
function parseTableRefs(sql) {
  const pattern = /\b(?:FROM|JOIN)\s+`?(\w+)`?(?:\s+(?:AS\s+)?`?([a-zA-Z_]\w*)`?)?/gi
  const refs = []
  let match
  while ((match = pattern.exec(sql)) !== null) {
    const table = match[1]
    const alias = match[2] ?? table
    refs.push({ table, alias })
    // If an alias was given, also register the bare table name so `table.col` works too
    if (match[2] && match[2] !== table) {
      refs.push({ table, alias: table })
    }
  }
  return refs
}

export function registerSqlCompletions(monaco) {
  // ── General completions ──────────────────────────────────────────────────
  // Keywords + table names + columns for every table referenced in FROM/JOIN
  monaco.languages.registerCompletionItemProvider('sql', {
    provideCompletionItems: async (model, position) => {
      const word = model.getWordUntilPosition(position)
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn
      }

      const suggestions = SQL_KEYWORDS.map(kw => ({
        label: kw,
        kind: monaco.languages.CompletionItemKind.Keyword,
        insertText: kw,
        range
      }))

      const { connectionId, database } = _context
      if (!connectionId || !database) return { suggestions }

      const tables = await fetchTables(connectionId, database)
      for (const t of tables) {
        suggestions.push({
          label: t.name,
          detail: t.type === 'BASE TABLE' ? 'table' : t.type.toLowerCase(),
          kind: monaco.languages.CompletionItemKind.Class,
          insertText: t.name,
          range
        })
      }

      // Add columns for every table referenced in the document
      const fullText = model.getValue()
      const refs = parseTableRefs(fullText)
      const seenTables = new Set()
      for (const ref of refs) {
        if (seenTables.has(ref.table)) continue
        seenTables.add(ref.table)
        const cols = await fetchColumns(connectionId, database, ref.table)
        for (const col of cols) {
          suggestions.push({
            label: col.field,
            detail: `${ref.table} · ${col.type}`,
            kind: monaco.languages.CompletionItemKind.Field,
            insertText: col.field,
            sortText: `0_${col.field}`, // sort fields above keywords
            range
          })
        }
      }

      return { suggestions }
    }
  })

  // ── Dot-triggered completions: alias.column  ─────────────────────────────
  monaco.languages.registerCompletionItemProvider('sql', {
    triggerCharacters: ['.'],
    provideCompletionItems: async (model, position) => {
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: position.column,
        endColumn: position.column
      }

      // Grab the token just before the dot
      const lineUpToDot = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column - 1
      })
      const beforeDot = lineUpToDot.match(/`?(\w+)`?$/)
      if (!beforeDot) return { suggestions: [] }
      const prefix = beforeDot[1]

      const { connectionId, database } = _context
      if (!connectionId || !database) return { suggestions: [] }

      // Resolve prefix → table name via FROM/JOIN aliases in the document
      const fullText = model.getValue()
      const refs = parseTableRefs(fullText)
      const matchedTables = new Set(
        refs.filter(r => r.alias.toLowerCase() === prefix.toLowerCase()).map(r => r.table)
      )

      // Also allow direct table-name prefix even if not in a FROM clause yet
      const tables = await fetchTables(connectionId, database)
      const directMatch = tables.find(t => t.name.toLowerCase() === prefix.toLowerCase())
      if (directMatch) matchedTables.add(directMatch.name)

      const suggestions = []
      for (const tableName of matchedTables) {
        const cols = await fetchColumns(connectionId, database, tableName)
        for (const col of cols) {
          suggestions.push({
            label: col.field,
            detail: col.type,
            kind: monaco.languages.CompletionItemKind.Field,
            insertText: col.field,
            range
          })
        }
      }

      return { suggestions }
    }
  })
}
