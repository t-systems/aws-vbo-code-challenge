import { useEffect, useState } from 'react'

function getWebSocketUrl() {
  const configuredBase = import.meta.env.VITE_API_URL
  return configuredBase
    ? configuredBase.replace(/^http/, 'ws') + '/ws/aircraft'
    : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/aircraft`
}

export function useAircraftStream({ page, pageSize, onSnapshot, onRowsChange, onError }) {
  const [payload, setPayload] = useState(null)

  useEffect(() => {
    const socket = new WebSocket(getWebSocketUrl())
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
      onRowsChange(Object.entries(nextPayload.groups))
    }
    socket.onerror = () => onError('Live aircraft stream is unavailable.')
    socket.onclose = () => {
      if (!intentionalClose && !receivedSnapshot) {
        onError('Live aircraft stream closed before receiving aircraft data.')
      }
    }

    return () => {
      intentionalClose = true
      socket.close()
    }
  }, [page, pageSize, onError, onRowsChange, onSnapshot])

  return payload
}
