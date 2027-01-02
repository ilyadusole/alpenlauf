// Cloth that is worn, on another core of the processor: see away.js, which talks to this.
import { Net } from './net.js'
import { serve } from './serve.js'

serve((net) => new Net(net))
