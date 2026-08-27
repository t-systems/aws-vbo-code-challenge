function FlightPagination({ currentPage, pageSize, totalPages, totalGroups, onPageChange, onPageSizeChange }) {
  const firstRow = (currentPage - 1) * pageSize + 1
  const lastRow = Math.min(currentPage * pageSize, totalGroups)

  return (
    <div className="pagination">
      <span>Showing {firstRow}-{lastRow} of {totalGroups} countries</span>
      <div className="pagination-controls">
        <label htmlFor="page-size">Rows
          <select id="page-size" value={pageSize} onChange={onPageSizeChange}>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
        </label>
        <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>PREV</button>
        <strong>PAGE {currentPage} / {totalPages}</strong>
        <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>NEXT</button>
      </div>
    </div>
  )
}

export default FlightPagination
