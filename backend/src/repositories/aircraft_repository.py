# aircraft_repository.py
import csv
import json
import os
import random
import threading
import time
from pathlib import Path
from io import StringIO

from dotenv import load_dotenv
import requests
from fastapi import HTTPException

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

BASE_URL = os.getenv("OPENSKY_BASE_URL", "https://opensky-network.org/api")
AIRPORTS_URL = os.getenv("AIRPORTS_URL", "https://ourairports.com/data/airports.csv")
REQUEST_TIMEOUT_SECONDS = int(os.getenv("REQUEST_TIMEOUT_SECONDS", "15"))
STATES_CACHE_SECONDS = int(os.getenv("STATES_CACHE_SECONDS", "300"))
RATE_LIMIT_COOLDOWN_SECONDS = int(os.getenv("RATE_LIMIT_COOLDOWN_SECONDS", "300"))
AIRPORTS_CACHE_SECONDS = int(os.getenv("AIRPORTS_CACHE_SECONDS", "3600"))
_states_cache = None
_states_cache_time = 0
_states_retry_after = 0
_airports_cache = None
_airports_cache_time = 0
_cache_lock = threading.Lock()
FIXTURE_PATH = Path(__file__).resolve().parent.parent / "data" / "sample_states.json"


def _fixture_enabled():
    return os.getenv("USE_FIXTURE_DATA", "false").casefold() == "true"


def _get_fixture_states():
    with FIXTURE_PATH.open(encoding="utf-8") as fixture_file:
        fixture = json.load(fixture_file)

    states = fixture.get("states", [])
    countries = sorted({state[2] for state in states if state and len(state) > 2 and state[2]})
    if countries and states:
        for state in random.sample(states, k=min(2, len(states))):
            if state and len(state) > 2:
                current_country = state[2]
                alternatives = [country for country in countries if country != current_country]
                state[2] = random.choice(alternatives)

    fixture["time"] = int(time.time())
    return fixture


def _get_json(url):
    try:
        response = requests.get(url, timeout=REQUEST_TIMEOUT_SECONDS)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as error:
        status_code = 429 if isinstance(error, requests.HTTPError) and error.response is not None and error.response.status_code == 429 else 503
        raise HTTPException(status_code=status_code, detail="OpenSky is temporarily unavailable. Please try again shortly.") from error

def get_all_aircrafts():
    global _states_cache, _states_cache_time, _states_retry_after
    if _fixture_enabled():
        return _get_fixture_states()
    now = time.time()
    if _states_cache is not None and time.time() - _states_cache_time < STATES_CACHE_SECONDS:
        return _states_cache
    if now < _states_retry_after:
        retry_after = max(1, int(_states_retry_after - now))
        raise HTTPException(
            status_code=429,
            detail="OpenSky rate limit is active. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    with _cache_lock:
        now = time.time()
        if _states_cache is not None and now - _states_cache_time < STATES_CACHE_SECONDS:
            return _states_cache
        if now < _states_retry_after:
            retry_after = max(1, int(_states_retry_after - now))
            raise HTTPException(
                status_code=429,
                detail="OpenSky rate limit is active. Please try again later.",
                headers={"Retry-After": str(retry_after)},
            )
        try:
            _states_cache = _get_json(f"{BASE_URL}/states/all")
            _states_cache_time = time.time()
            _states_retry_after = 0
        except HTTPException as error:
            if error.status_code == 429:
                _states_retry_after = time.time() + RATE_LIMIT_COOLDOWN_SECONDS
            if _states_cache is None:
                if error.status_code == 429:
                    raise HTTPException(
                        status_code=429,
                        detail="OpenSky rate limit is active. Please try again later.",
                        headers={"Retry-After": str(RATE_LIMIT_COOLDOWN_SECONDS)},
                    ) from error
                raise
    return _states_cache


def refresh_aircraft_cache():
    global _states_cache, _states_cache_time, _states_retry_after
    if _fixture_enabled():
        _states_cache = _get_fixture_states()
        _states_cache_time = time.time()
        return _states_cache
    with _cache_lock:
        _states_cache = _get_json(f"{BASE_URL}/states/all")
        _states_cache_time = time.time()
        _states_retry_after = 0
    return _states_cache

def get_arrivals(airport, begin, end):
    url = f"{BASE_URL}/flights/arrival?airport={airport}&begin={begin}&end={end}"
    return _get_json(url)


def get_airports():
    global _airports_cache, _airports_cache_time
    if _airports_cache is not None and time.time() - _airports_cache_time < AIRPORTS_CACHE_SECONDS:
        return _airports_cache

    with _cache_lock:
        if _airports_cache is not None and time.time() - _airports_cache_time < AIRPORTS_CACHE_SECONDS:
            return _airports_cache
        try:
            response = requests.get(AIRPORTS_URL, timeout=REQUEST_TIMEOUT_SECONDS)
            response.raise_for_status()
            _airports_cache = list(csv.DictReader(StringIO(response.text)))
            _airports_cache_time = time.time()
        except requests.RequestException as error:
            if _airports_cache is None:
                raise HTTPException(status_code=503, detail="Airport data is temporarily unavailable. Please try again shortly.") from error
    return _airports_cache