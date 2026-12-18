import { useState } from 'react'
import { Boxes, Database, Layers, Pause, Play, Terminal } from 'lucide-react'
import { Modal } from './ui.tsx'
import { spec } from './incidents.ts'

const layers = [
  {
    name: 'Gateway',
    icon: Layers,
    info: 'The load balancer and Nginx route incoming requests to the application.',
  },
  {
    name: 'Services',
    icon: Boxes,
    info: 'Application processes and containers serve requests on the compute hosts.',
  },
  {
    name: 'Data',
    icon: Database,
    info: 'The database and persistent volumes store records and application logs.',
  },
]
export function Rack({
  id,
  start,
  close,
  motion,
}: {
  id: number
  start: () => void
  close: () => void
  motion: boolean
}) {
  const c = spec(id)
  const affected = ['Nginx', 'Load balancer'].includes(c.node)
    ? 0
    : ['Storage', 'MySQL'].includes(c.node)
      ? 2
      : 1
  const [layer, select] = useState(affected),
    [spin, rotate] = useState(motion)
  const [angle, turn] = useState(0)
  return (
    <Modal close={close} title="Inspect the stack">
      <div
        className="rackView"
        role="group"
        aria-label="Three-dimensional model of a gateway, service and data rack"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            rotate(false)
            turn((a) => a + e.movementX * 0.6)
          }
        }}
      >
        <div className="assembly" style={{ transform: 'rotateX(-20deg) rotateY(' + angle + 'deg)' }}>
          <div className="spin" style={{ animationPlayState: spin ? 'running' : 'paused' }}>
            {layers.map((l, i) => (
              <div
                key={l.name}
                className={'shelf ' + (affected === i ? 'failing ' : '') + (layer === i ? 'focused' : '')}
                style={{
                  transform:
                    'translateY(' + (i - 1) * 67 + 'px) translateZ(' + (layer === i ? 14 : 0) + 'px)',
                }}
              >
                {['front', 'back', 'left', 'right', 'top', 'base'].map((side) => (
                  <span key={side} className={'face ' + side}>
                    <i />
                    <b />
                    <em />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <button
          className="icon glass"
          aria-label={spin ? 'Pause rotation' : 'Rotate model'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => rotate(!spin)}
        >
          {spin ? <Pause /> : <Play />}
        </button>
      </div>
      <div className="segments rackTabs">
        {layers.map(({ name, icon: Icon }, i) => (
          <button key={name} className={layer === i ? 'chosen' : ''} onClick={() => select(i)}>
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      <p className="subtext">{layers[layer].info}</p>
      <div className="rackAlert">
        <b className={layer === affected ? 'danger' : 'good'}>
          {layer === affected ? 'Alert on ' + c.node : 'No direct alert'}
        </b>
        <p>
          {c.service} · {c.status}
        </p>
      </div>
      <button className="btn primary full" onClick={start}>
        <Terminal size={17} />
        Open incident
      </button>
    </Modal>
  )
}
