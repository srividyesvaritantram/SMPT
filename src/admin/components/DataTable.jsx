import EmptyState from './EmptyState.jsx';

export default function DataTable({ columns, rows, emptyTitle, emptyText, minWidth }) {
  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} text={emptyText} />;
  }

  // A column that only supplies `renderActions` is not a data column: the
  // table renders its output in the dedicated Actions cell instead.
  const actionColumn = columns.find((col) => col.renderActions);
  const bodyColumns = columns.filter((col) => !col.renderActions);

  return (
    <div className="admin-table-wrap" style={minWidth ? { minWidth } : undefined}>
      <table className="admin-table" style={minWidth ? { minWidth } : undefined}>
        <thead>
          <tr>
            {bodyColumns.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
            {actionColumn && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.id || idx}>
              {bodyColumns.map((col) => (
                <td key={col.key}>
                  {col.render ? col.render(row) : (row[col.key] ?? '—')}
                </td>
              ))}
              {actionColumn && (
                <td>
                  <div className="admin-table__actions">
                    {actionColumn.renderActions(row)}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
