"use client"

import { useRef, useMemo } from "react"
import { Sphere } from "@react-three/drei"
import * as THREE from "three"

interface EarthquakeEvent {
  id: string
  properties: {
    mag: number
    place: string
    time: number
  }
  geometry: {
    coordinates: [number, number, number] // [lng, lat, depth]
  }
}

interface GlobeProps {
  earthquakes: EarthquakeEvent[]
  densityMode: boolean
  reducedMotion: boolean
  onHover: (event: EarthquakeEvent | null) => void
  selectedEvent: EarthquakeEvent | null
  onSelect: (event: EarthquakeEvent | null) => void
  timeRange: number
}

export function Globe({
  earthquakes,
  densityMode,
  reducedMotion,
  onHover,
  selectedEvent,
  onSelect,
  timeRange,
}: GlobeProps) {
  const globeRef = useRef<THREE.Mesh>(null)

  // Convert lat/lng to 3D coordinates on sphere
  const latLngToVector3 = (lat: number, lng: number, radius = 1.005) => {
    const phi = (90 - lat) * (Math.PI / 180)
    const theta = (lng + 180) * (Math.PI / 180)

    return [
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    ] as [number, number, number]
  }

  const earthTexture = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const texture = loader.load("/earth-satellite-view.png")
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  }, [])

  const earthMaterial = useMemo(() => {
    const material = new THREE.MeshPhongMaterial({
      map: earthTexture,
      transparent: densityMode,
      opacity: densityMode ? 0.6 : 1.0,
      wireframe: densityMode,
      shininess: 30,
      specular: new THREE.Color(0x111111),
    })

    material.color.setScalar(3.5)

    return material
  }, [earthTexture, densityMode])

  const earthquakeMarkers = useMemo(() => {
    if (!earthquakes || !Array.isArray(earthquakes)) return []

    const now = Date.now()

    return earthquakes
      .map((eq) => {
        // Comprehensive validation
        if (!eq || typeof eq !== "object") return null
        if (!eq.geometry || typeof eq.geometry !== "object") return null
        if (!eq.geometry.coordinates || !Array.isArray(eq.geometry.coordinates)) return null
        if (eq.geometry.coordinates.length < 3) return null
        if (!eq.properties || typeof eq.properties !== "object") return null

        const [lng, lat, depth] = eq.geometry.coordinates

        // Validate coordinate values
        if (typeof lng !== "number" || isNaN(lng)) return null
        if (typeof lat !== "number" || isNaN(lat)) return null
        if (typeof depth !== "number" || isNaN(depth)) return null
        if (typeof eq.properties.mag !== "number" || isNaN(eq.properties.mag)) return null
        if (typeof eq.properties.time !== "number" || isNaN(eq.properties.time)) return null

        const position = latLngToVector3(lat, lng)
        const age = (now - eq.properties.time) / (1000 * 60 * 60) // hours
        const magnitude = eq.properties.mag

        const baseSize = Math.max(0.02, Math.min(0.15, magnitude * 0.025))

        // Opacity decays with age (1.0 to 0.1 over 24 hours)
        const opacity = Math.max(0.1, 1 - age / 24)

        // Color based on magnitude (colorblind-safe: blue to orange to red)
        let color = "#3b82f6" // blue for low magnitude
        if (magnitude >= 3) color = "#f59e0b" // orange for medium
        if (magnitude >= 5) color = "#ef4444" // red for high
        if (magnitude >= 7) color = "#dc2626" // dark red for very high

        const isSelected = selectedEvent?.id === eq.id

        return {
          id: eq.id || `eq-${Math.random()}`,
          position,
          size: baseSize,
          opacity,
          color,
          magnitude,
          event: eq,
          isSelected,
        }
      })
      .filter((marker): marker is NonNullable<typeof marker> => marker !== null)
  }, [earthquakes, selectedEvent])

  return (
    <group>
      {/* Earth Globe */}
      <Sphere ref={globeRef} args={[1, 64, 64]}>
        <primitive object={earthMaterial} attach="material" />
      </Sphere>

      <group>
        {earthquakeMarkers.map((marker) => {
          if (!marker) return null

          const showExpandingCircles = false // removed expanding circles for all time ranges including 1hr

          return (
            <group
              key={marker.id}
              position={marker.position}
              onPointerEnter={() => onHover(marker.event)}
              onPointerLeave={() => onHover(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSelect(marker.event)
              }}
              style={{ cursor: "pointer" }}
            >
              {/* Central circle */}
              <Sphere args={[marker.size, 16, 16]}>
                <meshBasicMaterial
                  color={marker.isSelected ? "#ffffff" : marker.color}
                  transparent
                  opacity={marker.opacity * (marker.isSelected ? 1.5 : 1)}
                />
              </Sphere>
            </group>
          )
        })}
      </group>

      {/* Density visualization overlay */}
      {densityMode && (
        <Sphere args={[1.02, 32, 32]}>
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} wireframe />
        </Sphere>
      )}
    </group>
  )
}

// removed ExpandingRing function as it is no longer needed
