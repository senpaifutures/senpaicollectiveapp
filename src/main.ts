import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import App from './App.vue'
import { countVisits } from './lib/stats'
import './style.css'

const app = createApp(App)

app.use(createPinia())
countVisits(router)
app.use(router)

app.mount('#app')
