import asyncio
import os

from fastapi import WebSocket

from src.services import aircraft_service

STREAM_INTERVAL_SECONDS = int(os.getenv("WS_BROADCAST_INTERVAL_SECONDS", "10"))
websocket_clients = {}


def register_client(websocket: WebSocket, page=1, page_size=20):
    websocket_clients[websocket] = (page, page_size)


def update_client(websocket: WebSocket, page, page_size):
    websocket_clients[websocket] = (page, page_size)


def remove_client(websocket: WebSocket):
    websocket_clients.pop(websocket, None)


async def send_client_page(websocket: WebSocket):
    page, page_size = websocket_clients[websocket]
    payload = await asyncio.to_thread(
        aircraft_service.group_aircrafts_by_origin,
        page,
        page_size,
    )
    await websocket.send_json(payload)


async def broadcast_aircraft_pages():
    for websocket in list(websocket_clients):
        try:
            await send_client_page(websocket)
        except Exception:
            remove_client(websocket)


async def aircraft_stream_loop():
    try:
        await asyncio.to_thread(aircraft_service.refresh_aircraft_snapshot)
    except Exception:
        pass

    last_snapshot_refresh = asyncio.get_running_loop().time()
    while True:
        await asyncio.sleep(STREAM_INTERVAL_SECONDS)
        if asyncio.get_running_loop().time() - last_snapshot_refresh >= 300:
            try:
                await asyncio.to_thread(aircraft_service.refresh_aircraft_snapshot)
                last_snapshot_refresh = asyncio.get_running_loop().time()
            except Exception:
                pass
        await broadcast_aircraft_pages()
