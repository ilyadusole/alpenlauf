// Skirts and shorts on another core of the processor: see away.js, which talks to this.
import { Hung } from './hang.js'
import { serve } from './serve.js'

serve((live) => new Hung(live))
