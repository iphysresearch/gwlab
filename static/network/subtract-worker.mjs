import {experiment} from './subtract-model.mjs'
self.onmessage=({data})=>self.postMessage(experiment(data))
