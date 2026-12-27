// Wake the hidden LifeOS tab only while a focus session is running.
setInterval(() => self.postMessage(null), 1000)
