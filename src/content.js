// 報告內容：卡片、問題卡、口白、來源（改文字只要改這個檔）
export const PL = [ // 名稱, 段落, 軌道半徑, 起始角, 半徑, 公轉速度, 自轉速度
  ["太陽", "SpaceX", 0, 0, 4.2, 0, 0.05], ["水星", "發射", 9, 2.4, .5, .22, .3], ["金星", "延遲", 13, 4.1, .9, .16, -.1],
  ["地球", "Starlink", 18, 1.05, 1.0, .12, .5], ["月球", "台灣", 2.3, 0, .28, .15, .2], ["火星", "下一步", 24, 2.15, .7, .09, .45],
  ["木星", "Amazon Leo", 33, 3.55, 2.4, .05, .9], ["土星", "OneWeb", 43, 5.2, 2.0, .035, .8], ["天王星", "中國星網", 52, .15, 1.4, .025, .6], ["海王星", "References", 60, 4.75, 1.35, .02, .6]
];
export const ORB = [9, 13, 18, 24, 33, 43, 52, 60];
export const TILT = [0.13, 0.0, 3.1, 0.41, 0.03, 0.44, 0.05, 0.47, 1.71, 0.49];
export const SEQ = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const TITLES = {"0": "SpaceX", "1": "Rockets", "2": "Deploying", "3": "How Starlink Works", "4": "Direct to Cell", "5": "What's Next", "6": "Competitors", "7": "Taiwan", "8": "Takeaways", "9": "References"};
export const INFO = {
 "0": {
  "nums": [
   [
    "13.6M",
    "寬頻服務訂戶"
   ],
   [
    "52.48億",
    "單季通訊營收美元"
   ]
  ],
  "bul": [
   "Starlink 是 SpaceX 旗下的衛星網路事業",
   "火箭、衛星、碟型天線都自己做",
   "網路收入再拿去研發下一代火箭"
  ],
  "src": {
   "t": "來源 SEC｜2026 Q3",
   "u": "https://www.sec.gov/Archives/edgar/data/1181412/000162828026066482/spaceexplorationtechnologi.htm"
  }
 },
 "1": {
  "nums": [
   [
    "29顆",
    "Falcon 9 一次載的衛星"
   ],
   [
    "37次",
    "同一支一級的飛行次數"
   ],
   [
    "8.5分",
    "一級起飛到落船"
   ]
  ],
  "bul": [
   "Falcon 9 的一級飛回來重複用，二級用完就丟",
   "整流罩落海後也會撈回來",
   "Starship 兩級都要回收，一次能載更大的 V3 衛星"
  ],
  "src": {
   "t": "來源 Spaceflight Now｜2026/8/24",
   "u": "https://spaceflightnow.com/2026/08/24/live-coverage-spacex-to-launch-starlink-mission-on-a-falcon-boosters-record-breaking-37th-flight/"
  }
 },
 "2": {
  "nums": [["480km", "2026 年起的工作高度"], ["4,400顆", "今年從 550km 往下移的衛星"]],
  "bul": ["衛星先放在比較低的軌道，檢查沒問題再自己爬升", "降到 480km 後，壞掉的衛星幾個月內就會落入大氣燒掉", "一層層軌道、不同傾角，負責不同緯度"],
  "src": {"t": "來源 Spaceflight Now 2023/4/19・Satnews 2026/1/1", "u": "https://satnews.com/2026/01/01/starlink-initiates-orbital-lowering-of-4400-satellites-to-mitigate-debris-risks/"}
 },
 "3": {
  "nums": [
   [
    "11,188",
    "當時在軌衛星數"
   ],
   [
    "25ms",
    "網路延遲中位數"
   ],
   [
    "225Mbps",
    "尖峰下載中位數"
   ]
  ],
  "bul": [
   "碟型天線用電子方式追蹤衛星",
   "衛星之間用雷射接力傳資料",
   "最後接回地面站，連上網際網路"
  ],
  "src": {
   "t": "來源 McDowell 2026/11/28・SEC 2026/3/31",
   "u": "https://planet4589.org/space/con/star/stats.html"
  }
 },
 "4": {
  "nums": [
   [
    "650+",
    "第一代直連衛星部署"
   ],
   [
    "7.4M",
    "每月連線不重複裝置"
   ]
  ],
  "bul": [
   "把大天線與基地台能力放到衛星",
   "衛星處理高速移動造成的訊號變化",
   "仍要相容手機、電信方案與開闊天空"
  ],
  "src": {
   "t": "來源 Starlink 2025報告・SEC 2026/3/31",
   "u": "https://starlink.com/tv/progress"
  }
 },
 "5": {
  "nums": [
   [
    "26顆",
    "這次部署的V3衛星"
   ],
   [
    "22小時",
    "上級返回前約經時間"
   ],
   [
    "14圈",
    "這次繞地球的圈數"
   ]
  ],
  "bul": [
   "上級首次被接回，一級這次未接回",
   "接回一次，還不等於快速低成本重飛",
   "下一步要讓兩級回收都能穩定完成"
  ],
  "src": {
   "t": "來源 AP／SpaceX｜2026/11/14",
   "u": "https://www.tpr.org/2026-11-14/spacex-successfully-catches-starship-and-makes-history"
  }
 },
 "6": {
  "nums": [
   [
    "400+",
    "Amazon累計部署衛星"
   ],
   [
    "600+",
    "OneWeb星系規模"
   ]
  ],
  "bul": [
   "Amazon也做寬頻，但還要補部署規模",
   "OneWeb主要走企業、政府與電信商",
   "手機直連市場，還有AST等對手"
  ],
  "src": {
   "t": "來源 Amazon 2026/11/24・Eutelsat 1/12",
   "u": "https://www.aboutamazon.com/news/innovation-at-amazon/project-kuiper-satellite-rocket-launch-progress-updates"
  }
 },
 "7": {
  "nums": [
   [
    "196處",
    "韌性計畫維運場域"
   ],
   [
    "2028",
    "B5G首星預計發射"
   ]
  ],
  "bul": [
   "台灣已有OneWeb商用執照",
   "Starlink還涉及核准與商業決定",
   "災時要搭配海纜、地面與多軌備援"
  ],
  "src": {
   "t": "來源 數發部／TASA｜2026/11/28查閱",
   "u": "https://web.moda.gov.tw/digital-affairs/communications-cyber-resilience/programs/18606"
  }
 },
 "8": {
  "nums": [
   [
    "3,800+",
    "已安裝設備的航機"
   ]
  ],
  "bul": [
   "先切進地面網路難服務的需求",
   "整合關鍵能力，也要找互補夥伴",
   "創新可以改架構，落地仍要過法規"
  ],
  "src": {
   "t": "來源 SEC｜截至2026/9/30",
   "u": "https://www.sec.gov/Archives/edgar/data/1181412/000162828026066482/spaceexplorationtechnologi.htm"
  }
 },
 "9": {
  "nums": [
   [
    "11,188",
    "這個數字也有保存期限"
   ]
  ],
  "bul": [
   "每個數字都附統計日期與來源",
   "官方目標與已完成的事分開寫",
   "星系顆數要分清發射、在軌與營運"
  ],
  "src": {
   "t": "來源 McDowell｜2026/11/28 01:05 UTC",
   "u": "https://planet4589.org/space/con/star/stats.html"
  }
 }
};
export const REFS = [["公司／監管原件", [["SpaceX 10-Q｜2026 Q3", "https://www.sec.gov/Archives/edgar/data/1181412/000162828026066482/spaceexplorationtechnologi.htm"], ["SpaceX 申報｜截至2026/3/31", "https://www.sec.gov/Archives/edgar/data/1181412/000162828026042639/spaceexplorationtechnologi.htm"], ["Starlink 2024 進度報告", "https://starlink.com/public-files/starlinkProgressReport_2024.pdf"], ["Starlink 進度頁", "https://starlink.com/tv/progress"], ["Direct to Cell 說明｜2025/2", "https://starlink.com/public-files/DIRECT_TO_CELL_SERVICE_FEB_25.pdf"], ["FCC 核准文件｜2024", "https://docs.fcc.gov/public/attachments/DA-24-1193A1.pdf"], ["SpaceX Starship Flight 15", "https://www.spacex.com/launches/starship-flight-15/"], ["Amazon Leo 進度｜2026/11/24", "https://www.aboutamazon.com/news/innovation-at-amazon/project-kuiper-satellite-rocket-launch-progress-updates"], ["Eutelsat OneWeb 採購｜2026/1/12", "https://www.eutelsat.com/media-press/media-centre/news/eutelsat-procures-a-further-340-oneweb-low-earth-orbit-satellites"], ["AST SpaceMobile 財報附件｜2026/11", "https://www.sec.gov/Archives/edgar/data/1780312/000119312526453758/asts-ex99_1.htm"], ["AST 下一代 BlueBird", "https://ast-science.com/next-gen-bluebird/"], ["電信管理法規｜NCC", "https://ncclaw.ncc.gov.tw/FLAW/FLAWDOC01.aspx?flno=36&id=FL091365"], ["立法院議事資料", "https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=33324&pid=266129"], ["法規資料庫｜全國法規", "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=K0060111"], ["中華電信 低軌商用執照｜2025/6/4", "https://www.cht.com.tw/zh-tw/home/cht/messages/2025/0604-1000"], ["TASA B5G 低軌衛星", "https://www.tasa.org.tw/zh-TW/missions/detail/Beyond-5G-LEO-Satellite"], ["昇達科 法說資料｜2026/8/28", "https://www.umt-tw.com/upload/Investors/(3491)_2026_0828.pdf"], ["數發部 通訊韌性計畫", "https://web.moda.gov.tw/digital-affairs/communications-cyber-resilience/programs/18606"]]], ["軌道資料", [["McDowell Starlink 統計｜2026/11/28", "https://planet4589.org/space/con/star/stats.html"], ["McDowell 星系清單", "https://planet4589.org/space/con/conlist.html"], ["CelesTrak Starlink 軌道資料", "https://celestrak.org/norad/elements/supplemental/table.php?FILE=starlink&FORMAT=csv"], ["McDowell 國網統計", "https://www.planet4589.org/space/con/xw/stats.html"], ["McDowell 千帆統計", "https://planet4589.org/space/con/qf/stats.html"]]], ["學術與理論", [["arXiv 2310.09242", "https://arxiv.org/abs/2310.09242"], ["arXiv 2508.13402", "https://arxiv.org/html/2508.13402v1"], ["Christensen 破壞式創新", "https://www.christenseninstitute.org/theory/disruptive-innovation/"], ["Teece 1986 互補資產", "https://www.sciencedirect.com/science/article/pii/0048733386900272"], ["NASA 火星衛星", "https://science.nasa.gov/mars/moons/"], ["NASA 木星衛星", "https://science.nasa.gov/jupiter/jupiter-moons/"], ["NASA 土星衛星", "https://science.nasa.gov/saturn/moons/"]]], ["3D 模型與素材", [["Falcon 9 一級模型｜Space Radar（MIT）", "https://models.spaceradar.ai/falcon9-stage1/"], ["Falcon 9 上段模型｜Space Radar（MIT）", "https://models.spaceradar.ai/falcon9-upper/"], ["Starlink 衛星模型｜Space Radar（MIT）", "https://models.spaceradar.ai/starlink-v1/"], ["星球貼圖｜Solar System Scope（CC BY 4.0）", "https://www.solarsystemscope.com/textures/"], ["地球貼圖｜NASA Earth Observatory", "https://earthobservatory.nasa.gov/"]]], ["媒體補充", [["Satnews｜Starlink 降軌 4,400 顆（2026/1/1）", "https://satnews.com/2026/01/01/starlink-initiates-orbital-lowering-of-4400-satellites-to-mitigate-debris-risks/"], ["Spaceflight Now｜2023/5/19", "https://spaceflightnow.com/2023/05/19/falcon-9-starlink-6-3-coverage/"], ["Spaceflight Now｜2026/8/24", "https://spaceflightnow.com/2026/08/24/live-coverage-spacex-to-launch-starlink-mission-on-a-falcon-boosters-record-breaking-37th-flight/"], ["AP／TPR｜2026/11/14", "https://www.tpr.org/2026-11-14/spacex-successfully-catches-starship-and-makes-history"], ["中央社｜2026/7/13", "https://www.cna.com.tw/news/aipl/202607130043.aspx"], ["中央社｜2026/5/16", "https://www.cna.com.tw/news/afe/202605160031.aspx"], ["Reuters｜2026/1/1", "https://www.reuters.com/business/aerospace-defense/starlink-plans-lower-satellite-orbit-enhance-safety-2026-2026-01-01/"]]]];
/* 真實衛星（大小和距離縮小過）：母星, 名稱, 一句介紹, 問題, 軌道倍數, 半徑, 速度, 顏色, 答案 */
export const MOONS = [
  [5, "火衛一", "一天繞火星約三圈", "Starship兩級都能↵回收了嗎？", 1.9, .11, 1.4, [0.8, 0.72, 0.65], "2026年11月，上級首次被發射塔接回，但一級這次沒有回來。↵這還不是同一趟完整回收；接回後能否少維修、快速再飛，才是下一個要驗證的問題。"],
  [5, "火衛二", "比火衛一更小的衛星", "網路收入怎麼支持↵Starship？", 2.7, .08, .8, [0.85, 0.8, 0.72], "2025年通訊業務營收113.87億美元，集團同年投入Starship研發30.04億美元。↵這能說明收入與研發規模，但不是每一美元都已被指定拿去火星；集團也有其他資金來源。"],
  [6, "木衛一", "火山活動最旺盛", "Amazon Leo↵追得上嗎？", 1.5, .2, 1.0, [1.0, 0.9, 0.45], "截至2026年11月24日，Amazon已累計部署超過400顆衛星，但這不等於全部都能持續服務。↵它也簽了多家火箭，接下來要看發射能否跟上，以及服務能否穩定擴張。"],
  [6, "木衛二", "冰殼下可能有海洋", "OneWeb走的是哪條路？", 1.85, .18, .75, [0.95, 0.9, 0.82], "2026年1月，官方描述OneWeb有600多顆衛星，在約1200公里高的軌道運作。↵它主要透過合作夥伴服務企業、政府與電信商；競爭重點不只是家用網路的月費。"],
  [6, "木衛三", "太陽系最大的衛星", "中國星網與千帆進度如何？", 2.3, .26, .55, [0.75, 0.72, 0.68], "同一研究者在2026年11月26日的編目，列國網283顆、千帆274顆在軌。↵兩者都有萬顆級規劃，但計畫量不等於已部署量；也不能拿中國所有用途的衛星數來充當這兩家的成績。"],
  [6, "木衛四", "遍布古老撞擊坑", "AST怎麼做手機直連？", 2.8, .24, .4, [0.55, 0.5, 0.46], "AST用更大的衛星天線接手機訊號，下一代天線約223平方公尺。↵公司2026年11月提出，目標是2027年中有45顆在軌；這仍是計畫，不能當成現在已經有連續商用服務。"],
  [7, "土衛二", "南極會噴出冰粒", "打仗或災害時怎麼保住通訊？", 1.45, .07, 1.1, [1, 1, 1], "數發部2026年度計畫維運196處重點場域，讓衛星成為備援的一部分。↵重點是關鍵節點還能連線，不是等量取代全部海纜；終端、電力、地面網路和多家系統也都要能運作。"],
  [7, "土衛三", "擁有巨大峽谷", "台灣供應鏈做了什麼？", 1.7, .1, .9, [0.9, 0.9, 0.88], "昇達科在2026年上半年，低軌衛星業務占營收77.0%，提供微波、毫米波相關元件。↵這能看出台灣供應鏈的參與程度，但不是77%都賣給Starlink，也不能直接推成獲利比例。"],
  [7, "土衛四", "表面覆蓋冰層", "法律改了，↵Starlink就會來嗎？", 1.95, .1, .75, [0.82, 0.8, 0.78], "2026年7月21日三讀的修法，設計了衛星業者個案審查例外。↵但法規資料庫目前仍標施行日期未定；還要有後續核准與業者投入，不能把修法三讀當成Starlink上線日。"],
  [7, "土衛五", "土星第二大的衛星", "中華電信和OneWeb↵在做什麼？", 2.25, .13, .6, [0.85, 0.83, 0.8], "中華電信在2025年6月3日取得低軌衛星通信商用執照，提供OneWeb服務，也布局中軌與高軌。↵台灣已有衛星通訊選項；重點是把不同系統接成備援，而不是只等一家業者。"],
  [7, "土衛六", "擁有濃厚大氣", "為什麼台灣還沒有↵Starlink？", 2.75, .26, .45, [1.0, 0.72, 0.35], "一般規定的直接外資上限是49%，但不能把法規說成唯一原因。↵部長2026年7月也轉述，台灣行動網路人口涵蓋達99.9%，不是業者優先市場；市場意願與核准都要一起看。"],
  [7, "土衛八 Iapetus", "一半亮、一半暗", "", 3.6, .1, .25, [0.7, 0.65, 0.6]],
  [7, "土衛一 Mimas", "有一個超大的撞擊坑", "", 1.3, .06, 1.3, [0.9, 0.9, 0.9]]
];
export const LINES = [
  [0.004, "Gooood morning,", "all you night owls and early birds."],
  [0.035, "Rain's still coming down,", "traffic's a mess,"],
  [0.07, "and somewhere out on the launch pad,", "twenty-nine little satellites"],
  [0.10, "are about to leave this town behind.", "Can't say I blame 'em."],
  [0.135, "Hold onto something, folks.", "Here we go."],
  [0.165, "", ""]
];
