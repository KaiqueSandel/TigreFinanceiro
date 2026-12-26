import { registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { createRoot } from 'react-dom/client'
const files = registerPlugin<{
  save(options: { name: string; content: string; type: string }): Promise<void>
}>('TigreFiles')
window.saveAndroid = (name, content, type) => files.save({ name, content, type })
App.addListener('backButton', () => {
  const modal = document.querySelector('dialog[open]')
  if (modal) modal.dispatchEvent(new Event('cancel', { cancelable: true }))
  else if (document.querySelector('aside.open'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  else void App.minimizeApp()
})
void import('../app/page').then(({ default: Tigre }) =>
  createRoot(document.getElementById('root')!).render(<Tigre />),
)
