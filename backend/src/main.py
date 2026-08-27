# main.py
import asyncio

from fastapi import FastAPI
from .controllers import aircraft_controller
from .services import aircraft_stream

app = FastAPI()
app.include_router(aircraft_controller.router)

##Activating the background Task 
@app.on_event("startup")
async def start_aircraft_stream():
	app.state.aircraft_stream_task = asyncio.create_task(aircraft_stream.aircraft_stream_loop())


@app.on_event("shutdown")
async def stop_aircraft_stream():
	app.state.aircraft_stream_task.cancel()
	await asyncio.gather(app.state.aircraft_stream_task, return_exceptions=True)
