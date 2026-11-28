# Starlink 低軌衛星｜互動網頁簡報 v6.0

創新與科技管理課堂報告。開場是霓虹雨夜的 Falcon 9 發射（一二級分離、拋整流罩），之後進入太陽系，每顆星球是報告的一段。

## 操作
- 開始畫面：按滑鼠、鍵盤或簡報筆開始；開場約 50 秒自動播放
- 滾輪、觸控或簡報筆：改成手動
- 太陽系：滾輪／方向鍵／簡報筆依序切換星球，點星球直接跳，Esc 回全景
- M：靜音

## 開發
```bash
npm install
npm run dev      # 本機預覽
npm run build    # 輸出到 dist/
```

## 檔案
| 位置 | 內容 |
|---|---|
| `src/content.js` | 卡片文字、問題卡、口白、來源（改內容只要改這裡） |
| `src/launch.js` | 開場發射場景 |
| `src/space.js` | 太陽系 |
| `src/satellites.js`、`src/sgp4.js` | 真實 Starlink 衛星（CelesTrak GP 資料＋SGP4） |
| `src/audio.js` | 背景音樂與音效 |
| `public/audio/` | 放 `bgm_intro.mp3`、`bgm_space.mp3` 就會改播自選音樂（要確認授權） |

## 發布到 GitHub Pages
推到 `main` 分支後，GitHub Actions 會自動建置。第一次要在 repo 的 Settings → Pages 把 Source 設成 GitHub Actions。

## 素材授權
- Falcon 9、Starlink 3D 模型：Space Radar（spaceradar.ai），MIT License，見 `public/models/`
- 星球貼圖：Solar System Scope（CC BY 4.0）；地球貼圖：NASA
- 軌道資料：CelesTrak GP（展示用子集 6,604 顆，非完整星系）
- 模型與網頁皆非 SpaceX 官方，也不代表 SpaceX 背書
