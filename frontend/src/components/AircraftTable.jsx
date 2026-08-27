function AircraftTable({ payload }) {
  const visibleRows = Object.entries(payload?.groups || {})

  return (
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
  )
}

export default AircraftTable
