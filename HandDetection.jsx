import { useEffect, useRef, useState } from 'react'
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'

function HandDetection({ onGesture, mode = 'presentation' }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const landmarkerRef = useRef(null)
  const streamRef = useRef(null)
  const animationRef = useRef(null)
  const mouseAreaRef = useRef(null)

  const lastGestureRef = useRef('')
  const lastGestureTimeRef = useRef(0)
  const lastPinchRef = useRef(false)

  const [cameraOn, setCameraOn] = useState(false)
  const [loading, setLoading] = useState(false)
  const [handDetected, setHandDetected] = useState(false)
  const [fingerPosition, setFingerPosition] = useState({ x: 50, y: 50 })
  const [isClicking, setIsClicking] = useState(false)
  const [pinchDistance, setPinchDistance] = useState('0')

  const [demoMessage, setDemoMessage] = useState(
    'Move your finger to control the cursor'
  )
  const [boxColor, setBoxColor] = useState('lightblue')

  const detect = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const landmarker = landmarkerRef.current

    if (!video || !canvas || !landmarker || !streamRef.current) return

    if (video.readyState >= 2) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      const ctx = canvas.getContext('2d')
      const result = landmarker.detectForVideo(video, performance.now())

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const detected = result.landmarks.length > 0
      setHandDetected(detected)

      if (detected) {
        const hand = result.landmarks[0]
        const thumbTip = hand[4]
        const indexFinger = hand[8]

        const dx = thumbTip.x - indexFinger.x
        const dy = thumbTip.y - indexFinger.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        const pinching = distance < 0.10

        setIsClicking(pinching)
        setPinchDistance(distance.toFixed(3))

        const clamp = (value) => Math.max(0, Math.min(100, value))

// Improved cursor mapping
const x = clamp(((0.85 - indexFinger.x) / 0.70) * 100)
const y = clamp(((indexFinger.y - 0.15) / 0.70) * 100)

setFingerPosition({ x, y })

        // Virtual Mouse Click
        if (mode === 'mouse' && pinching && !lastPinchRef.current) {
          const area = mouseAreaRef.current

          if (area) {
            const rect = area.getBoundingClientRect()

            const clientX = rect.left + (x / 100) * rect.width
            const clientY = rect.top + (y / 100) * rect.height

            const target = document.elementFromPoint(clientX, clientY)
            const button = target?.closest('[data-virtual-click]')

            if (button && area.contains(button)) {
              button.click()
            }
          }
        }

        lastPinchRef.current = pinching

        // Presentation Gestures
        if (mode === 'presentation') {
          const indexUp = hand[8].y < hand[6].y
          const middleUp = hand[12].y < hand[10].y
          const ringUp = hand[16].y < hand[14].y
          const pinkyUp = hand[20].y < hand[18].y

          const allFourDown =
            !indexUp && !middleUp && !ringUp && !pinkyUp

          const thumbUp = hand[4].y < hand[3].y - 0.04
          const thumbDown = hand[4].y > hand[3].y + 0.04

          const thumbToPalm = Math.hypot(
            hand[4].x - hand[5].x,
            hand[4].y - hand[5].y
          )

          let gesture = ''

          // Closed fist = Pause / Resume
          if (allFourDown && thumbToPalm < 0.12) {
            gesture = 'pause'
          }
          // Thumbs Up = Start
          else if (allFourDown && thumbUp) {
            gesture = 'start'
          }
          // Thumbs Down = Stop
          else if (allFourDown && thumbDown) {
            gesture = 'stop'
          }
          // Open Palm = Next Slide
          else if (indexUp && middleUp && ringUp && pinkyUp) {
            gesture = 'next'
          }
          // Two Fingers = Previous Slide
          else if (indexUp && middleUp && !ringUp && !pinkyUp) {
            gesture = 'previous'
          }
          // Index Finger = Zoom In
          else if (indexUp && !middleUp && !ringUp && !pinkyUp) {
            gesture = 'zoomIn'
          }
          // Pinky Finger = Zoom Out
          else if (!indexUp && !middleUp && !ringUp && pinkyUp) {
            gesture = 'zoomOut'
          }

          const now = Date.now()

          if (
            gesture &&
            gesture !== lastGestureRef.current &&
            now - lastGestureTimeRef.current > 1200
          ) {
            onGesture?.(gesture)
            lastGestureRef.current = gesture
            lastGestureTimeRef.current = now
          } else if (!gesture) {
            lastGestureRef.current = ''
          }
        }

        // Draw hand landmarks
        hand.forEach(point => {
          ctx.beginPath()
          ctx.arc(
            point.x * canvas.width,
            point.y * canvas.height,
            6,
            0,
            2 * Math.PI
          )
          ctx.fillStyle = 'red'
          ctx.fill()
        })
      } else {
        setIsClicking(false)
        setPinchDistance('0')
        lastPinchRef.current = false
        lastGestureRef.current = ''
      }
    }

    animationRef.current = requestAnimationFrame(detect)
  }

  const startCamera = async () => {
    try {
      setLoading(true)

      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        )

        landmarkerRef.current = await HandLandmarker.createFromOptions(
          vision,
          {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numHands: 1
          }
        )
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true
      })

      streamRef.current = stream
      videoRef.current.srcObject = stream

      await videoRef.current.play()

      setCameraOn(true)
      setLoading(false)

      lastGestureRef.current = ''
      lastPinchRef.current = false

      detect()
    } catch (error) {
      console.error('Camera Error:', error)

      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null

      setCameraOn(false)
      setLoading(false)

      alert('Unable to start camera. Please check camera permission.')
    }
  }

  const stopCamera = () => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }

    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null

    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d')
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    }

    setCameraOn(false)
    setHandDetected(false)
    setIsClicking(false)
    setPinchDistance('0')
    setFingerPosition({ x: 50, y: 50 })

    lastPinchRef.current = false
    lastGestureRef.current = ''

    setDemoMessage('Move your finger to control the cursor')
    setBoxColor('lightblue')
  }

  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current)
      }

      streamRef.current?.getTracks().forEach(track => track.stop())
      landmarkerRef.current?.close()
    }
  }, [])

  return (
    <div>
      <div className="camera-buttons">
        <button onClick={startCamera} disabled={cameraOn || loading}>
          {loading ? 'Starting...' : 'Start Camera'}
        </button>

        <button onClick={stopCamera} disabled={!cameraOn}>
          Stop Camera
        </button>
      </div>

      <div className="hand-camera">
        <video ref={videoRef} playsInline muted />
        <canvas ref={canvasRef} />
      </div>

      <div className="status-panel">
        <h3>Camera: {cameraOn ? 'On' : 'Off'}</h3>

        <p>
          Hand Detection:{' '}
          <span>{handDetected ? 'Detected' : 'Not Detected'}</span>
        </p>

        <p>
          Pinch: <span>{isClicking ? 'Detected' : 'Not Detected'}</span>
        </p>

        <p>
          Finger Distance: <span>{pinchDistance}</span>
        </p>
      </div>

      {mode === 'mouse' && (
        <div className="virtual-mouse-container">
          <h2>Virtual Mouse Demo</h2>
          <p>Move your index finger and pinch to click.</p>

          <div className="virtual-mouse-area" ref={mouseAreaRef}>
            <h3>Try These Buttons</h3>

            <button
              data-virtual-click
              onClick={() => setDemoMessage('Hello! Button clicked!')}
            >
              Click Me
            </button>

            <button
              data-virtual-click
              onClick={() => {
                setBoxColor(prev =>
                  prev === 'lightblue' ? 'lightgreen' : 'lightblue'
                )
                setDemoMessage('Color changed successfully!')
              }}
            >
              Test Button
            </button>

            <div
              style={{
                backgroundColor: boxColor,
                padding: '25px',
                margin: '15px auto',
                borderRadius: '10px',
                width: '150px',
                textAlign: 'center',
                color: '#222',
                transition: 'background-color 0.3s'
              }}
            >
              <strong>Color Test Box</strong>
            </div>

            <p className="demo-message">{demoMessage}</p>

            {cameraOn && handDetected && (
              <div
                className="virtual-cursor"
                style={{
                  left: `${fingerPosition.x}%`,
                  top: `${fingerPosition.y}%`
                }}
              >
                ➤
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default HandDetection