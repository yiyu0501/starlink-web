import { defineConfig } from 'vite';
// base './'：GitHub Pages 子路徑與 Claude 網頁都能用
// .glb 模型直接內嵌進 JS（Claude 網頁不接受 .glb 檔）
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: (file) => file.endsWith('.glb') ? true : undefined, chunkSizeWarningLimit: 2000 },
  server: { port: 5173 },
});
