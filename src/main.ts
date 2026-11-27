import { createApp } from 'vue'
import '@fontsource/bricolage-grotesque/latin-600.css'
import '@fontsource/bricolage-grotesque/latin-700.css'
import '@fontsource/spline-sans-mono/latin-400.css'
import '@fontsource/spline-sans-mono/latin-500.css'
import './styles/theme.css'
import { initCampusMood } from './utils/campus-mood'
import App from './App.vue'

initCampusMood()
createApp(App).mount('#app')
