import { useEffect, useState } from 'react'

function FlightTable({ onSnapshot, onRowsChange, onError }) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [payload, setPayload] = useState(null)

  useEffect(() => {
    const configuredBase = import.meta.env.VITE_API_URL
    const websocketUrl = configuredBase
      ? configuredBase.replace(/^http/, 'ws') + '/ws/aircraft'
      : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/aircraft`
    const socket = new WebSocket(websocketUrl)
    let intentionalClose = false
    let receivedSnapshot = false

    socket.onopen = () => socket.send(JSON.stringify({ page, page_size: pageSize }))
    socket.onmessage = (event) => {
      const nextPayload = JSON.parse(event.data)
      if (nextPayload.type === 'error') {
        onError(nextPayload.message || 'Live aircraft stream is unavailable.')
        return
      }
      if (!nextPayload.groups) return
      receivedSnapshot = true
      setPayload(nextPayload)
      onSnapshot(nextPayload)
      onRowsChange(Object.entries(nextPayload.groups || {}))
    }
    socket.onerror = () => onError('Live aircraft stream is unavailable.')
    socket.onclose = () => {
      if (!intentionalClose && !receivedSnapshot) onError('Live aircraft stream closed before receiving aircraft data.')
    }
    return () => {
      intentionalClose = true
      socket.close()
    }
  }, [page, pageSize, onError, onRowsChange, onSnapshot])

  const currentPage = payload?.page || page
  const totalPages = payload?.total_pages || 1
  const visibleRows = Object.entries(payload?.groups || {})

  function changePageSize(event) {
    setPageSize(Number(event.target.value))
    setPage(1)
  }

  return (
    <>
      <div className="table-wrap">
        <table>
        <thead>
          <tr>
            <th>ORIGIN COUNTRY</th>
            <th>ACTIVE AIRCRAFT</th>
            <th>SHARE</th>
            <th>STATUS</th>
          </tr>
        </thead>
          <tbody>
            {!payload && <tr><td colSpan="4">Connecting to live traffic stream...</td></tr>}
            {payload && visibleRows.map(([name, aircraft]) => (
            <tr key={name}>
              <td>{name || 'Unknown'}</td>
              <td className="number">{aircraft.length.toLocaleString()}</td>
              <td><div className="bar"><i style={{ width: `${Math.max(3, (aircraft.length / payload.total_aircraft) * 100)}%` }} /></div></td>
              <td><span className="status">TRACKING</span></td>
            </tr>
          ))}
            {payload && visibleRows.length === 0 && <tr><td colSpan="4">No aircraft data available.</td></tr>}
          </tbody>
        </table>
      </div>
      {payload && <div className="pagination">
        <span>Showing {(currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, payload.total_groups)} of {payload.total_groups} countries</span>
        <div className="pagination-controls">
          <label htmlFor="page-size">Rows
            <select id="page-size" value={pageSize} onChange={changePageSize}>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </label>
          <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}>PREV</button>
          <strong>PAGE {currentPage} / {totalPages}</strong>
          <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages}>NEXT</button>
        </div>
      </div>}
    </>
  )
}

export default FlightTable
