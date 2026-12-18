import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'LibreTV - 免费在线视频搜索与观看平台',
    template: '%s - LibreTV',
  },
  description:
    'LibreTV 是一个免费的在线视频搜索平台，无广告、安全，提供来自多个视频源的内容搜索与观看服务，无需注册即可使用。',
  manifest: '/manifest.webmanifest',
  // 图标与门户站（LibreTV-portal）同一套：同一张 artwork 导出的多尺寸 + 根目录 favicon.ico 兜底。
  // 只声明单张 512 时，抓取端只能拿大图缩放，小尺寸下易糊、看起来「没填满」。
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0b101a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 开屏加载提示样式放最前，首字节即可绘制（与 MoonTVPlus 同步，文案略变） */}
        <style
          dangerouslySetInnerHTML={{
            __html:
              '#ltv-splash{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#f6f7f9;color:#1a1a1a;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;transition:opacity .45s ease}' +
              'html.dark #ltv-splash{background:#0b101a;color:#e6f2ff}' +
              '#ltv-splash .ltv-emoji{font-size:44px;line-height:1}' +
              '#ltv-splash .ltv-text{font-size:15px;opacity:.85;min-height:22px;text-align:center;padding:0 24px}' +
              '#ltv-splash .ltv-bar{width:min(240px,60vw);height:6px;border-radius:999px;background:rgba(127,140,160,.25);overflow:hidden}' +
              '#ltv-splash .ltv-fill{height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#2563eb,#00b8e6,#33d6ff);transition:width .3s ease}' +
              '#ltv-splash .ltv-pct{font-size:12px;opacity:.6}' +
              '#ltv-splash.ltv-done{opacity:0;pointer-events:none}',
          }}
        />
        {/* 首屏前同步主题，避免亮暗闪烁 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('libretv-theme')||'dark';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})()",
          }}
        />
      </head>
      <body>
        {/* 开屏加载提示：进度爬到 90% 等真实加载，load 后冲 100% 淡出，兜底 6 秒隐藏 */}
        <div id="ltv-splash" aria-hidden="true" suppressHydrationWarning>
          <div className="ltv-emoji">🍿</div>
          <div className="ltv-text" id="ltv-splash-text" suppressHydrationWarning>
            正在把片源叫醒，稍等一下…
          </div>
          <div className="ltv-bar">
            <div className="ltv-fill" id="ltv-splash-fill" suppressHydrationWarning />
          </div>
          <div className="ltv-pct" id="ltv-splash-pct" suppressHydrationWarning>
            0%
          </div>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var s=document.getElementById('ltv-splash');if(!s)return;" +
              "var t=document.getElementById('ltv-splash-text'),f=document.getElementById('ltv-splash-fill'),p=document.getElementById('ltv-splash-pct');" +
              "var lines=['正在把片源叫醒，稍等一下…','海报们正在排队上墙…','爆米花还没爆好，马上就好…','正在给放映机上油…','片源们开个短会，马上散会…'];" +
              "var i=0,pct=0,done=false;" +
              "var rt=setInterval(function(){i=(i+1)%lines.length;if(t)t.textContent=lines[i];},1600);" +
              "var pt=setInterval(function(){if(pct<90){pct+=Math.max(1,Math.round((90-pct)*0.12));if(f)f.style.width=pct+'%';if(p)p.textContent=pct+'%';}},180);" +
              "function finish(){if(done)return;done=true;clearInterval(rt);clearInterval(pt);if(f)f.style.width='100%';if(p)p.textContent='100%';" +
              "setTimeout(function(){s.classList.add('ltv-done');setTimeout(function(){if(s.parentNode)s.parentNode.removeChild(s);},500);},220);}" +
              "if(document.readyState==='complete'){finish();}else{window.addEventListener('load',finish);}" +
              "setTimeout(finish,6000);})()",
          }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
