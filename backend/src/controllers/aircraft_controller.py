# aircraft_controller.py
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from src.services import aircraft_service
from src.services import aircraft_stream

router = APIRouter()


@router.websocket("/ws/aircraft")
async def aircraft_websocket(websocket: WebSocket):
    await websocket.accept()
    aircraft_stream.register_client(websocket)
    try:
        try:
            await aircraft_stream.send_client_page(websocket)
        except Exception as error:
            message = getattr(error, "detail", str(error))
            await websocket.send_json({"type": "error", "message": message})
            return
        while True:
            message = await websocket.receive_json()
            page = max(1, int(message.get("page", 1)))
            page_size = min(100, max(1, int(message.get("page_size", 20))))
            aircraft_stream.update_client(websocket, page, page_size)
            try:
                await aircraft_stream.send_client_page(websocket)
            except Exception as error:
                message = getattr(error, "detail", str(error))
                await websocket.send_json({"type": "error", "message": message})
    except (WebSocketDisconnect, ValueError, TypeError):
        pass
    finally:
        aircraft_stream.remove_client(websocket)

@router.get("/aircrafts/grouped")
def get_grouped_aircrafts(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    return aircraft_service.group_aircrafts_by_origin(page, page_size)


@router.get("/airports")
def get_airports(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    search: str | None = Query(None, min_length=1),
):
    return aircraft_service.list_airports(page, page_size, search)

@router.get("/aircrafts/count/{country}")
def get_count(country: str):
    return {"country": country, "count": aircraft_service.count_aircrafts_in_air(country)}

@router.get("/departures/{airport_code}")
def get_departures(airport_code: str):
    return aircraft_service.departures_next_20min(airport_code)

@router.get("/aircraft/location/{icao24}")
def get_location(icao24: str):
    return aircraft_service.get_aircraft_location(icao24)
