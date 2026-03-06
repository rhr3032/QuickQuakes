"use client"

import { useState, useEffect, useCallback } from "react"

interface EarthquakeEvent {
  id: string
  properties: {
    mag: number
    place: string
    time: number
  }
  geometry: {
    coordinates: [number, number, number]
  }
}

interface EarthquakeResponse {
  features: EarthquakeEvent[]
}

export function useEarthquakeData(timeRangeHours = 24) {
  const [earthquakes, setEarthquakes] = useState<EarthquakeEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const fetchEarthquakes = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      let feedUrl: string
      if (timeRangeHours <= 1) {
        feedUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson"
      } else if (timeRangeHours <= 24) {
        feedUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
      } else if (timeRangeHours <= 168) {
        // 7 days
        feedUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson"
      } else {
        feedUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson"
      }

      let response: Response
      try {
        response = await fetch(feedUrl)
        if (!response.ok) throw new Error("Primary feed failed")
      } catch {
        const fallbackUrl =
          timeRangeHours > 24
            ? "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson"
            : "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
        response = await fetch(fallbackUrl)
        if (!response.ok) throw new Error("Fallback feed failed")
      }

      const data: EarthquakeResponse = await response.json()

      if (!data || !data.features || !Array.isArray(data.features)) {
        throw new Error("Invalid API response structure")
      }

      const now = Date.now()
      const timeRangeMs = timeRangeHours * 60 * 60 * 1000
      const cutoffTime = now - timeRangeMs

      // Filter out events without magnitude or coordinates and apply time filter
      const validEvents = data.features.filter((event) => {
        if (!event || !event.properties || !event.geometry) return false

        // Check if event is within time range
        if (event.properties.time < cutoffTime) return false

        return (
          event.properties.mag !== null &&
          event.properties.mag !== undefined &&
          typeof event.properties.mag === "number" &&
          event.geometry.coordinates &&
          Array.isArray(event.geometry.coordinates) &&
          event.geometry.coordinates.length === 3 &&
          !isNaN(event.geometry.coordinates[0]) &&
          !isNaN(event.geometry.coordinates[1]) &&
          !isNaN(event.geometry.coordinates[2])
        )
      })

      setEarthquakes(validEvents)
      setLastUpdated(Date.now())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch earthquake data")
      console.error("Earthquake data fetch error:", err)
      setEarthquakes([])
    } finally {
      setLoading(false)
    }
  }, [timeRangeHours]) // Add timeRangeHours as dependency

  // Initial fetch and periodic updates
  useEffect(() => {
    fetchEarthquakes()

    // Update every 5 minutes
    const interval = setInterval(fetchEarthquakes, 5 * 60 * 1000)

    return () => clearInterval(interval)
  }, [fetchEarthquakes])

  return {
    earthquakes,
    loading,
    error,
    lastUpdated,
    refetch: fetchEarthquakes,
  }
}
