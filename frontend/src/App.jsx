import { useCallback, useEffect, useState } from 'react'
import './App.css'
import FlightTable from './components/FlightTable.jsx'
import { getAircraftCount, getAircraftLocationUrl, getAirports, getDepartures } from './api/aircraftApi.js'

function App() {
  const [groups, setGroups] = useState([])
  const [trafficMeta, setTrafficMeta] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [country, setCountry] = useState('')
  const [countryCount, setCountryCount] = useState(null)
  const [airportSearch, setAirportSearch] = useState('')
  const [airports, setAirports] = useState([])
  const [selectedAirport, setSelectedAirport] = useState('')
  const [departures, setDepartures] = useState(null)
  const [selectedAircraft, setSelectedAircraft] = useState('')

  useEffect(() => {
    getAirports(airportSearch).then(setAirports).catch((requestError) => setError(requestError.message))
  }, [airportSearch])

  async function checkCountry() {
    if (country) setCountryCount((await getAircraftCount(country)).count)
  }

  async function checkDepartures() {
    if (selectedAirport) setDepartures(await getDepartures(selectedAirport))
  }

  const handleTrafficSnapshot = useCallback((snapshot) => {
    setTrafficMeta(snapshot)
    setLastUpdated(new Date())
    setLoading(false)
    setError('')
  }, [])

  const countryRows = groups
  const totalAircraft = trafficMeta?.total_aircraft || 0

  return (
    <main className="shell">
      <header className="topbar"><div><span className="eyebrow">ACME // FLIGHT OPERATIONS</span><h1>Airspace pulse</h1></div><div className="live"><span className="pulse" /> LIVE <small>{lastUpdated ? `synced ${lastUpdated.toLocaleTimeString()}` : 'connecting'}</small></div></header>
      {error && <div className="alert">{error}</div>}
      <section className="metrics"><div><span>TRACKED AIRCRAFT</span><strong>{loading ? '...' : totalAircraft.toLocaleString()}</strong></div><div><span>ORIGIN COUNTRIES</span><strong>{trafficMeta?.total_groups || '...'}</strong></div><div><span>REFRESH RATE</span><strong>10<span className="unit">SEC</span></strong></div></section>
      <section className="workspace"><div className="panel traffic-panel"><div className="panel-heading"><div><span className="label">01 / GLOBAL SNAPSHOT</span><h2>Aircraft by origin</h2></div><span className="live-tag">● AUTO REFRESH</span></div><FlightTable onSnapshot={handleTrafficSnapshot} onRowsChange={setGroups} onError={setError} /></div>
        <aside className="side-column"><div className="panel tool-panel"><span className="label">02 / COUNTRY TRAFFIC</span><h2>Check active fleet</h2><div className="form-row"><input value={country} onChange={(event) => setCountry(event.target.value)} placeholder="e.g. Germany" /><button type="button" onClick={checkCountry}>CHECK</button></div>{countryCount !== null && <div className="result"><strong>{countryCount.toLocaleString()}</strong><span>aircraft currently airborne</span></div>}</div><div className="panel tool-panel"><span className="label">03 / DEPARTURE WINDOW</span><h2>Next 20 minutes</h2><input className="wide-input" value={airportSearch} onChange={(event) => setAirportSearch(event.target.value)} placeholder="Search airport name or code" /><select value={selectedAirport} onChange={(event) => setSelectedAirport(event.target.value)}><option value="">Select airport</option>{airports.map((airport) => <option key={airport.ident} value={airport.ident}>{airport.name} ({airport.ident})</option>)}</select><button className="wide-button" type="button" onClick={checkDepartures}>VIEW FLIGHT WINDOW</button>{departures && <div className="result"><strong>{Array.isArray(departures) ? departures.length : 0}</strong><span>scheduled movements found</span></div>}</div></aside></section>
      <section className="panel locator"><div><span className="label">04 / AIRCRAFT LOCATOR</span><h2>Open a live position</h2><p>Select an aircraft from any country group to inspect its coordinates.</p></div><select value={selectedAircraft} onChange={(event) => setSelectedAircraft(event.target.value)}><option value="">Select aircraft</option>{countryRows.flatMap(([, aircraft]) => aircraft.slice(0, 100)).map((item) => <option key={item[0]} value={item[0]}>{item[1] || item[0]}</option>)}</select>{selectedAircraft && <a className="map-link" href={getAircraftLocationUrl(selectedAircraft)} target="_blank" rel="noreferrer">VIEW LOCATION API ↗</a>}</section>
      <footer>OPEN SKY DATA <span>•</span> LAST 10 SECOND SAMPLE <span>•</span> SYSTEM STATUS NOMINAL</footer>
    </main>
  )
}

export default App
