import type { CapacitorConfig } from '@capacitor/cli'

/**
 * 默认配置用于打包后的正式资源：只加载 dist 里的文件，不连接开发服务器。
 *
 * 本地联调时才通过环境变量临时覆盖：
 *   CAPACITOR_SERVER_URL=http://<开发机IP>:5173  npx cap sync android   # Live Reload
 *   CAPACITOR_ALLOW_CLEARTEXT=1 npx cap sync android                   # 允许访问本地 http 后端
 * 这些值不写进仓库，调试完重新 sync 即恢复默认。
 */
const liveReloadUrl = process.env.CAPACITOR_SERVER_URL?.trim()
const allowCleartext = process.env.CAPACITOR_ALLOW_CLEARTEXT === '1'

const config: CapacitorConfig = {
  appId: 'com.xuelu.daily',
  appName: '雪庐日常',
  webDir: 'dist',
  server: {
    // 页面来源为 https://localhost，后端 CORS 需要允许这个 Origin
    androidScheme: 'https',
    ...(allowCleartext ? { cleartext: true } : {}),
    ...(liveReloadUrl ? { url: liveReloadUrl } : {}),
  },
  android: {
    // 页面是 https://localhost，访问 http://10.0.2.2:8000 属于混合内容；
    // 只在本地联调时放开，正式构建保持 WebView 默认的禁止混合内容。
    ...(allowCleartext ? { allowMixedContent: true } : {}),
  },
}

export default config
