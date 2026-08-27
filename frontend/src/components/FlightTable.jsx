import { useState } from 'react'
import AircraftTable from './AircraftTable.jsx'
import FlightPagination from './FlightPagination.jsx'
import { useAircraftStream } from './useAircraftStream.js'

function FlightTable({ onSnapshot, onRowsChange, onError }) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const payload = useAircraftStream({ page, pageSize, onSnapshot, onRowsChange, onError })

  const currentPage = payload?.page || page
  const totalPages = payload?.total_pages || 1
  function changePageSize(event) {
    setPageSize(Number(event.target.value))
    setPage(1)
  }

  return (
    <>
      <AircraftTable payload={payload} />
      {payload && <FlightPagination
        currentPage={currentPage}
        pageSize={pageSize}
        totalPages={totalPages}
        totalGroups={payload.total_groups}
        onPageChange={setPage}
        onPageSizeChange={changePageSize}
      />}
    </>
  )
}

export default FlightTable
