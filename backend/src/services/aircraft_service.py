# aircraft_service.py
from src.repositories import aircraft_repository
import time
from collections import defaultdict

def group_aircrafts_by_origin(page=1, page_size=50):
    data = aircraft_repository.get_all_aircrafts()
    grouped = defaultdict(list)
    for state in data.get("states", []):
        if not state or len(state) < 3:
            continue
        origin_country = state[2] or "Unknown"
        grouped[origin_country].append(state)

    countries = sorted(grouped)
    start = (page - 1) * page_size
    end = start + page_size

    return {
        "page": page,
        "page_size": page_size,
        "total_groups": len(countries),
        "total_aircraft": sum(len(aircraft) for aircraft in grouped.values()),
        "total_pages": (len(countries) + page_size - 1) // page_size,
        "groups": {country: grouped[country] for country in countries[start:end]},
    }


def refresh_aircraft_snapshot():
    return aircraft_repository.refresh_aircraft_cache()

def count_aircrafts_in_air(country):
    data = aircraft_repository.get_all_aircrafts()
    return sum(1 for state in data.get("states", []) if state and len(state) > 2 and state[2] == country)

def departures_next_20min(airport_code):
    now = int(time.time())
    end = now + 20*60
    return aircraft_repository.get_arrivals(airport_code, now, end)

def get_aircraft_location(icao24):
    data = aircraft_repository.get_all_aircrafts()
    for state in data.get("states", []):
        if state[0] == icao24:
            lat, lon = state[6], state[5]
            return {"lat": lat, "lon": lon}
    return None


def list_airports(page=1, page_size=50, search=None):
    airports = aircraft_repository.get_airports()
    if search:
        search_term = search.casefold()
        airports = [
            airport for airport in airports
            if search_term in airport.get("name", "").casefold()
            or search_term in airport.get("ident", "").casefold()
        ]

    start = (page - 1) * page_size
    end = start + page_size
    return {
        "page": page,
        "page_size": page_size,
        "total": len(airports),
        "airports": [
            {
                "ident": airport.get("ident"),
                "name": airport.get("name"),
                "country": airport.get("iso_country"),
                "latitude": airport.get("latitude_deg"),
                "longitude": airport.get("longitude_deg"),
            }
            for airport in airports[start:end]
        ],
    }
