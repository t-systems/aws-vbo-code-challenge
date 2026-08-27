# ACME Flight Operations Solution Architecture

The diagram below describes the implemented frontend and backend flow. It distinguishes the live aircraft stream from the request/response API operations and shows where external data is cached.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontSize": "18px"}}}%%
flowchart TB
    %% Users and presentation tier
    operator(("ACME operations user"))

    subgraph frontend[Frontend: React + Vite]
        app["Airspace Pulse dashboard"]
        table["Live aircraft table<br/>Grouped by origin country"]
        tools["Operations tools<br/>Country count / departure window"]
        locator["Aircraft locator<br/>Coordinate API link"]
        apiClient["Aircraft API client<br/>Axios REST calls"]
        wsClient["WebSocket client<br/>/ws/aircraft"]
    end

    subgraph backend[Backend: FastAPI + Uvicorn]
        router["Aircraft controller<br/>REST routes + WebSocket route"]
        service["Aircraft service<br/>Grouping / counts / departures / location"]
        stream["Background stream task<br/>Started on application startup"]
        clients["Connected WebSocket clients<br/>Page and page size per client"]
        repository["Aircraft repository<br/>OpenSky and airport data access"]

        subgraph cache[In-process cache / storage]
            statesCache[("Aircraft states cache<br/>5 minute TTL")]
            airportsCache[("Airport CSV cache<br/>1 hour TTL")]
            rateLimit["OpenSky rate-limit cooldown<br/>5 minutes"]
        end
    end

    subgraph external[External services]
        openSky["OpenSky REST API<br/>/states/all<br/>/flights/arrival"]
        airportsSource["OurAirports CSV<br/>airports.csv"]
        maps["Map or location consumer<br/>Optional external map link"]
    end

    operator --> app
    app --> table
    app --> tools
    app --> locator
    table --> wsClient
    tools --> apiClient
    locator --> apiClient

    wsClient <-->|WebSocket JSON<br/>initial page + updates every 10 sec| router
    apiClient -->|HTTP REST| router

    router --> service
    service --> repository
    repository -->|Read-through / refresh| statesCache
    repository -->|Read-through / refresh| airportsCache
    repository -->|GET aircraft states<br/>GET arrival flights| openSky
    repository -->|GET airport CSV| airportsSource
    repository -.->|429 protection| rateLimit

    stream -->|Initial refresh| repository
    stream -->|Refresh snapshot every 5 min| repository
    stream -->|Broadcast current pages every 10 sec| clients
    clients -->|Uses current page settings| service
    clients -->|Push JSON snapshots| router

    router -->|REST JSON response| apiClient
    router -->|WebSocket JSON response| wsClient
    apiClient -->|GET aircraft location by ICAO24| router
    locator -.->|Coordinates can be opened in a map| maps

    classDef frontendStyle fill:#e7f5f2,stroke:#087f73,color:#073b36,stroke-width:1.5px;
    classDef backendStyle fill:#eef1fb,stroke:#4055a8,color:#1d285d,stroke-width:1.5px;
    classDef cacheStyle fill:#fff4d6,stroke:#b7791f,color:#593b08,stroke-width:1.5px;
    classDef externalStyle fill:#f8e9e5,stroke:#b6533c,color:#54251c,stroke-width:1.5px;

    class app,table,tools,locator,apiClient,wsClient frontendStyle;
    class router,service,stream,clients,repository backendStyle;
    class statesCache,airportsCache,rateLimit cacheStyle;
    class openSky,airportsSource,maps externalStyle;
```

## Runtime flows

- **Live traffic:** the frontend opens `/ws/aircraft`; the backend sends the selected page immediately and broadcasts refreshed pages every 10 seconds. The stream task refreshes the aircraft snapshot every 5 minutes.
- **Country traffic:** the frontend calls `GET /aircrafts/count/{country}`. The service reads the aircraft states cache and counts matching origin countries.
- **Departure window:** the airport search calls `GET /airports`, using the cached OurAirports CSV. Selecting an airport calls `GET /departures/{airport_code}`, which queries OpenSky for arrivals in the next 20 minutes.
- **Aircraft location:** the frontend calls `GET /aircraft/location/{icao24}` to resolve the latest cached latitude and longitude.

## Current deployment characteristics

- The background stream, WebSocket client registry, and caches are local to one FastAPI process.
- No database or distributed cache is currently used; restarting the backend clears cached data and connected clients.
- For multiple backend instances, move aircraft and airport caches to Redis or another shared store, and use a pub/sub channel for WebSocket broadcasts. Add a shared scheduler or worker so only one process refreshes OpenSky.