import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 20000,
})

export async function getGroupedAircrafts(page = 1, pageSize = 100) {
  const response = await api.get('/aircrafts/grouped', { params: { page, page_size: pageSize } })
  return response.data
}

export async function getAllGroupedAircrafts() {
  const firstPage = await getGroupedAircrafts()
  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.total_pages - 1 }, (_, index) => getGroupedAircrafts(index + 2)),
  )
  return remainingPages.reduce((groups, page) => ({ ...groups, ...page.groups }), { ...firstPage.groups })
}

export async function getAircraftCount(country) {
  const response = await api.get(`/aircrafts/count/${encodeURIComponent(country)}`)
  return response.data
}

export async function getAirports(search = '') {
  const params = { page_size: 100 }
  if (search.trim()) params.search = search.trim()
  const response = await api.get('/airports', { params })
  return response.data.airports
}

export async function getDepartures(airportCode) {
  const response = await api.get(`/departures/${encodeURIComponent(airportCode)}`)
  return response.data
}

export function getAircraftLocationUrl(icao24) {
  const baseUrl = import.meta.env.VITE_API_URL || ''
  return `${baseUrl}/aircraft/location/${encodeURIComponent(icao24)}`
}
