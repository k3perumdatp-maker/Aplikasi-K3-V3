import { createRoot } from 'react-dom/client';
import './index.css';

async function renderApp() {
  try {
    const { default: App } = await import('./App.tsx');
    createRoot(document.getElementById('root')!).render(<App />);
  } catch (error) {
    console.error('Failed to start application:', error);
    const message = error instanceof Error ? error.message : String(error);
    const root = document.getElementById('root');
    if (root) {
      root.replaceChildren();
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;font-family:Arial,sans-serif';
      const card = document.createElement('div');
      card.style.cssText = 'max-width:560px;width:100%;background:white;border:1px solid #e2e8f0;border-radius:12px;padding:24px;color:#0f172a';
      const title = document.createElement('h1');
      title.style.cssText = 'font-size:18px;margin:0 0 12px';
      title.textContent = 'Guardika K3 V1.1 gagal dimuat';
      const detail = document.createElement('p');
      detail.style.cssText = 'font-size:14px;line-height:1.6;color:#475569';
      detail.textContent = message;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Muat Ulang';
      button.style.cssText = 'margin-top:12px;border:0;border-radius:8px;background:#0369a1;color:white;padding:10px 14px;cursor:pointer';
      button.addEventListener('click', () => window.location.reload());
      card.append(title, detail, button);
      wrapper.append(card);
      root.append(wrapper);
    }
  }
}

void renderApp();
