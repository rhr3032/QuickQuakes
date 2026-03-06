"use client"

import { Canvas } from "@react-three/fiber"
import { OrbitControls, Environment } from "@react-three/drei"
import { Suspense, useState, useEffect, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Eye, EyeOff, Settings, ExternalLink, ZoomIn, ZoomOut, Clock, Activity } from "lucide-react"
import { Globe } from "./globe"
import { useEarthquakeData } from "@/hooks/use-earthquake-data"

function GlobeLoadingSpinner() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-blue-50/80 backdrop-blur-sm z-30">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="w-20 h-20 relative">
            {/* Outer rotating ring */}
            <div className="absolute inset-0 border-4 border-transparent border-t-orange-500 border-r-orange-400 rounded-full animate-spin"></div>
            {/* Inner globe wireframe */}
            <div className="absolute inset-2 border-2 border-orange-300 rounded-full">
              {/* Horizontal lines */}
              <div className="absolute top-1/4 left-0 right-0 h-0.5 bg-orange-300 rounded-full"></div>
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-orange-400 rounded-full"></div>
              <div className="absolute top-3/4 left-0 right-0 h-0.5 bg-orange-300 rounded-full"></div>
              {/* Vertical line */}
              <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-orange-300 rounded-full transform -translate-x-1/2"></div>
            </div>
            {/* Center pulse */}
            <div className="absolute top-1/2 left-1/2 w-2 h-2 bg-orange-600 rounded-full transform -translate-x-1/2 -translate-y-1/2 animate-pulse"></div>
          </div>
        </div>
        <p className="text-sm text-slate-600 font-medium">Loading Earth</p>
      </div>
    </div>
  )
}

export function SeismicGlobe() {
  const [timeWarp, setTimeWarp] = useState([12]) // hours from now, default 12h
  const [minMagnitude, setMinMagnitude] = useState([0])
  const [maxDepth, setMaxDepth] = useState([700])
  const [densityMode, setDensityMode] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [hoveredEvent, setHoveredEvent] = useState<any>(null)
  const [selectedEvent, setSelectedEvent] = useState<any>(null)
  const [zoomLevel, setZoomLevel] = useState(5)
  const [currentTime, setCurrentTime] = useState(new Date())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controlsRef = useRef<any>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false)

  const { earthquakes, loading, error, lastUpdated } = useEarthquakeData(timeWarp[0])

  const timeRangeOptions = [
    { value: 1, label: "1 hour" },
    { value: 12, label: "12 hours" },
    { value: 24, label: "1 day" }, // added space between "1" and "day"
    { value: 48, label: "2 days" },
    { value: 168, label: "1 week" },
  ]

  const getTimeRangeLabel = (hours: number) => {
    const option = timeRangeOptions.find((opt) => opt.value === hours)
    return option ? option.label : `${hours}h`
  }

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
    }

    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    setReducedMotion(mediaQuery.matches)

    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mediaQuery.addEventListener("change", handler)
    return () => mediaQuery.removeEventListener("change", handler)
  }, [])

  const handleZoomIn = () => {
    const newZoom = Math.max(2, zoomLevel - 1)
    setZoomLevel(newZoom)
    if (controlsRef.current && controlsRef.current.object) {
      const camera = controlsRef.current.object
      const direction = camera.position.clone().normalize()
      camera.position.copy(direction.multiplyScalar(newZoom))
      controlsRef.current.update()
    }
  }

  const handleZoomOut = () => {
    const newZoom = Math.min(10, zoomLevel + 1)
    setZoomLevel(newZoom)
    if (controlsRef.current && controlsRef.current.object) {
      const camera = controlsRef.current.object
      const direction = camera.position.clone().normalize()
      camera.position.copy(direction.multiplyScalar(newZoom))
      controlsRef.current.update()
    }
  }

  const filteredEarthquakes = useMemo(() => {
    if (!earthquakes || !Array.isArray(earthquakes)) return []

    return earthquakes.filter((eq) => {
      if (!eq || typeof eq !== "object") return false
      if (!eq.properties || typeof eq.properties !== "object") return false
      if (!eq.geometry || typeof eq.geometry !== "object") return false
      if (!eq.geometry.coordinates || !Array.isArray(eq.geometry.coordinates)) return false
      if (eq.geometry.coordinates.length < 3) return false

      const magnitude = eq.properties.mag
      const depth = eq.geometry.coordinates[2]

      if (typeof magnitude !== "number" || isNaN(magnitude)) return false
      if (typeof depth !== "number" || isNaN(depth)) return false

      return magnitude >= (minMagnitude?.[0] || 0) && depth <= (maxDepth?.[0] || 700)
    })
  }, [earthquakes, minMagnitude, maxDepth]) // Remove timeWarp from dependencies

  const formatUTCTime = (timestamp: number | string) => {
    const date = new Date(timestamp)
    return date
      .toISOString()
      .replace("T", " ")
      .replace(/\.\d{3}Z$/, " UTC")
  }

  return (
    <div className="relative w-full h-screen bg-blue-50 overflow-hidden">
      {loading && <GlobeLoadingSpinner />}

      <div className="absolute top-0 left-0 right-0 z-20 bg-white/80 backdrop-blur-md border-b border-slate-200/50">
        <div className="flex items-center justify-between px-3 md:px-6 py-3 md:py-4">
          <div className={`flex items-center gap-2 md:gap-3 ${!isMobile ? "flex-1 justify-center" : ""}`}>
            <div className="w-6 h-6 md:w-8 md:h-8 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg flex items-center justify-center">
              <Activity className="w-3 h-3 md:w-4 md:h-4 text-white" />
            </div>
            <div className="text-center">
              <h1 className="text-lg md:text-xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                QuickQuakes
              </h1>
              <p className="text-xs text-slate-600 hidden sm:block">Recent earthquakes visualized</p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2">
            <Button variant="ghost" size="sm" onClick={handleZoomIn} className="hover:bg-slate-100 p-2">
              <ZoomIn className="w-4 h-4" />
            </Button>

            <Button variant="ghost" size="sm" onClick={handleZoomOut} className="hover:bg-slate-100 p-2">
              <ZoomOut className="w-4 h-4" />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => (isMobile ? setMobileControlsOpen(!mobileControlsOpen) : setShowControls(!showControls))}
              className="hover:bg-slate-100 p-2"
            >
              {isMobile ? (
                <Settings className="w-4 h-4" />
              ) : showControls ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>

      <Canvas
        ref={canvasRef}
        camera={{ position: [0, 0, zoomLevel], fov: 45 }}
        className="w-full h-full mt-12 md:mt-16"
      >
        <Suspense fallback={null}>
          <Environment preset="night" />
          <ambientLight intensity={0.8} />
          <pointLight position={[10, 10, 10]} intensity={1.2} />
          <pointLight position={[-10, -10, -10]} intensity={0.6} />

          <Globe
            earthquakes={filteredEarthquakes || []}
            densityMode={densityMode}
            reducedMotion={reducedMotion}
            onHover={setHoveredEvent}
            selectedEvent={selectedEvent}
            onSelect={setSelectedEvent}
            timeRange={timeWarp[0]}
          />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            enableZoom={true}
            enableRotate={true}
            minDistance={2}
            maxDistance={10}
            autoRotate={!reducedMotion}
            autoRotateSpeed={0.5}
            enableDamping={true}
            dampingFactor={0.05}
          />
        </Suspense>
      </Canvas>

      {((isMobile && mobileControlsOpen) || (!isMobile && showControls)) && (
        <Card
          className={`absolute ${
            isMobile
              ? "bottom-0 left-0 right-0 rounded-t-lg rounded-b-none max-h-[60vh] overflow-y-auto"
              : "left-6 top-24 w-80"
          } bg-white/90 backdrop-blur-md border-slate-200/50 shadow-xl`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base md:text-lg text-slate-800">
              <Settings className="w-4 h-4 md:w-5 md:h-5" />
              Seismic Controls
              {isMobile && (
                <Button variant="ghost" size="sm" onClick={() => setMobileControlsOpen(false)} className="ml-auto p-1">
                  <EyeOff className="w-4 h-4" />
                </Button>
              )}
            </CardTitle>
            {lastUpdated && <p className="text-xs text-slate-600">Last updated: {formatUTCTime(lastUpdated)}</p>}
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Clock className="w-3 h-3" />
              <span>Current UTC: {formatUTCTime(currentTime.getTime())}</span>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 md:space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-slate-700">Time Range</label>
                <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                  {getTimeRangeLabel(timeWarp?.[0] || 12)}
                </Badge>
              </div>
              <Slider
                value={[timeRangeOptions.findIndex((opt) => opt.value === timeWarp[0])]}
                onValueChange={(value) => {
                  const selectedOption = timeRangeOptions[value[0]]
                  if (selectedOption) {
                    setTimeWarp([selectedOption.value])
                  }
                }}
                max={timeRangeOptions.length - 1}
                min={0}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>1hr</span>
                <span>12hr</span>
                <span>1 day</span> {/* Added space between 1 and day in gradation label */}
                <span>2 days</span>
                <span>1wk</span>
              </div>
            </div>

            <Separator className="bg-slate-200" />

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-slate-700">Min Magnitude</label>
                <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                  {minMagnitude?.[0] || 0}
                </Badge>
              </div>
              <Slider
                value={minMagnitude}
                onValueChange={setMinMagnitude}
                max={9}
                min={0}
                step={0.1}
                className="w-full"
              />
            </div>

            <Separator className="bg-slate-200" />

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-slate-700">Max Depth</label>
                <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                  {maxDepth?.[0] || 700}km
                </Badge>
              </div>
              <Slider value={maxDepth} onValueChange={setMaxDepth} max={700} min={0} step={10} className="w-full" />
            </div>

            <Separator className="bg-slate-200" />

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Density Lens Mode</label>
              <Switch checked={densityMode} onCheckedChange={setDensityMode} />
            </div>

            <div className="pt-2 text-xs text-slate-600">
              <p>Showing {filteredEarthquakes?.length || 0} events</p>
              {loading && <p className="text-orange-600">Loading new data...</p>}
              {error && <p className="text-red-600">Error loading data</p>}
            </div>
          </CardContent>
        </Card>
      )}

      {(hoveredEvent || selectedEvent) && (hoveredEvent?.properties || selectedEvent?.properties) && (
        <Card
          className={`absolute ${isMobile ? "bottom-20 right-2 left-2" : "top-24 right-6 w-80"} bg-white/95 backdrop-blur-md border-slate-200/50 shadow-xl`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm md:text-base flex items-center justify-between text-slate-800">
              <span className="break-words overflow-wrap-anywhere pr-2 leading-tight">
                {(selectedEvent || hoveredEvent).properties.place || "Unknown Location"}
              </span>
              {selectedEvent && (
                <Badge variant="outline" className="border-orange-500 text-orange-600 flex-shrink-0 ml-2">
                  Selected
                </Badge>
              )}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Magnitude:</span>
                <Badge
                  variant={(selectedEvent || hoveredEvent).properties.mag >= 5 ? "destructive" : "secondary"}
                  className={`text-xs ${
                    (selectedEvent || hoveredEvent).properties.mag >= 5 ? "text-black bg-red-500 hover:bg-red-600" : ""
                  }`}
                >
                  {(selectedEvent || hoveredEvent).properties.mag?.toFixed(1) || "N/A"}
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-600">Depth:</span>
                <span className="font-medium text-slate-800">
                  {(selectedEvent || hoveredEvent).geometry?.coordinates?.[2]?.toFixed(0) || "N/A"}km
                </span>
              </div>
            </div>

            <div className="text-sm">
              <span className="text-slate-600">Time:</span>
              <span className="ml-2 font-medium text-slate-800 text-xs md:text-sm break-words">
                {(selectedEvent || hoveredEvent).properties.time
                  ? formatUTCTime((selectedEvent || hoveredEvent).properties.time)
                  : "N/A"}
              </span>
            </div>

            <div className="flex gap-2 mt-4">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 bg-transparent hover:bg-slate-50 border-slate-300 text-xs md:text-sm"
                onClick={() => {
                  const event = selectedEvent || hoveredEvent
                  if (event?.id) {
                    const detailUrl = `https://earthquake.usgs.gov/earthquakes/eventpage/${event.id}/executive`
                    window.open(detailUrl, "_blank")
                  }
                }}
              >
                <ExternalLink className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
                View Details
              </Button>

              {selectedEvent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedEvent(null)}
                  className="hover:bg-slate-100 text-xs md:text-sm"
                >
                  Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="absolute bottom-0 left-0 right-0 z-10 bg-white/80 backdrop-blur-md border-t border-slate-200/50 px-3 md:px-6 py-2">
        <div
          className={`flex ${isMobile ? "flex-row justify-between items-center gap-2" : "flex-col items-center gap-1"} text-xs text-slate-600`}
        >
          <div className="flex items-center gap-4">
            <span>
              Data source:{" "}
              <a
                href="https://earthquake.usgs.gov/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-600 hover:underline"
              >
                USGS Earthquake Hazards Program
              </a>
            </span>
          </div>
          <div>
          </div>
        </div>
      </div>
    </div>
  )
}
