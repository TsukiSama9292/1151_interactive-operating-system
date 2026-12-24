# 註解書目（Annotated Bibliography）

> **範圍註記**：依開發者確認，期末交付為 PoC（實體棋盤＋CV 辨識＋即時 AR），本文件所述前後測、量表與統計分析**不執行**，僅作文獻背景參考。


> 逐筆列出 `references.bib` 中最初的 29 筆已查證文獻（後來補上的 11 筆 Computers & Education 論文，用途見 [`rules.md`](../gameplay/rules.md) 的文獻對照表）：完整書目、100–200 字摘要、以及對本專案（題庫分級／遊戲機制／評估工具）的具體啟發。所有 DOI 均經出版社頁面或 Crossref／OpenAlex API 核對。

## 一、AI 素養

### 1. Long & Magerko (2020)

Long, D., & Magerko, B. (2020). What is AI literacy? Competencies and design considerations. *Proceedings of the 2020 CHI Conference on Human Factors in Computing Systems*, 1–16. Association for Computing Machinery. https://doi.org/10.1145/3313831.3376727

**摘要**：AI 素養領域的奠基論文。作者以探索性研究歸納出 AI 素養的核心能力——辨識 AI 介入、批判評估 AI 系統、與 AI 溝通協作——並提出面向設計者的考量清單，把 AI 素養從「會操作工具」提升為「理解、批判、共處」的多層次能力。

**對本專案的啟發**：題庫分級——level 2/3 題目應要求「評估與批判」（如辨識生成式 AI 的錯誤、判斷偏見來源），而非只考名詞記憶；評估工具——前後測題目可依此三層能力配比。

### 2. Ng et al. (2021)

Ng, D. T. K., Leung, J. K. L., Chu, S. K. W., & Qiao, M. S. (2021). Conceptualizing AI literacy: An exploratory review. *Computers and Education: Artificial Intelligence*, *2*, 100041. https://doi.org/10.1016/j.caeai.2021.100041

**摘要**：整合 30 篇同行審查文獻的探索性回顧，提出 AI 素養四面向：知與理解、用與應用、評估與創造、倫理議題，並主張 AI 素養應從傳統素養框架延伸，為後續量表編製提供結構基礎。

**對本專案的啟發**：題庫分級——六大主題（AI 基礎、生成式 AI、隱私、著作權、偏見、永續）可對應「知→用→評估→倫理」四面向做題目配比檢核；評估工具——Ng et al. (2024) 的 AILQ 即由此脈絡發展。

### 3. Casal-Otero et al. (2023)

Casal-Otero, L., Catala, A., Fernández-Morante, C., Taboada, M., Cebreiro, B., & Barro, S. (2023). AI literacy in K-12: A systematic literature review. *International Journal of STEM Education*, *10*(1), 29. https://doi.org/10.1186/s40594-023-00418-7

**摘要**：以 Scopus 檢索、系統性回顧 179 篇 K-12 AI 素養文獻，歸納出「學習經驗」與「理論框架」兩大取向；並指出關鍵缺口：幾乎沒有研究評量學習後學生是否真的理解 AI 概念，且缺乏引導課程的共同能力框架。

**對本專案的啟發**：評估工具——本專案的前後測與遊戲內錯題紀錄正是對「缺少學習後理解評量」缺口的直接回應；題庫分級——六大主題的分層需明確標示所訓練的能力面向。

### 4. Miao, Shiohira & Lao (2024)

Miao, F., Shiohira, N., & Lao, H. (2024). *AI competency framework for students*. United Nations Educational, Scientific and Cultural Organization. https://doi.org/10.54675/JKJB9835

**摘要**：聯合國教科文組織官方發布的學生 AI 素養框架：12 項能力、四個面向（以人為本的心智、AI 倫理、AI 技術與應用、AI 系統設計），每面向分「理解、應用、創造」三層遞進，是各國課程與教材設計的國際基準。

**對本專案的啟發**：題庫分級——level 1–3 對應「理解→應用→創造」，使難度階梯有國際框架背書；遊戲機制——機會／命運卡的倫理情境題可標註對應的 UNESCO 面向，便於報告時對齊 SDG 4。

### 5. Carretero et al. (2017)

Carretero, S., Vuorikari, R., & Punie, Y. (2017). *DigComp 2.1: The digital competence framework for citizens*. Publications Office of the European Union. https://doi.org/10.2760/38842

**摘要**：歐盟數位能力框架 DigComp 2.1，定義五大領域（資訊與資料素養、溝通與合作、數位內容創作、安全、問題解決）與八個熟練度等級，是歐洲教育體系衡量數位能力的共通語言。

**對本專案的啟發**：題庫分級——八級熟練度概念支持「以等級標示題目難度」的做法；評估工具——前後測可借用其「等級」表述向非專業受試者解釋分數意義。

### 6. Vuorikari, Kluzer & Punie (2022)

Vuorikari, R., Kluzer, S., & Punie, Y. (2022). *DigComp 2.2: The digital competence framework for citizens*. Publications Office of the European Union. https://doi.org/10.2760/115376

**摘要**：DigComp 的 2.2 更新版，把 AI 與資料素養明確納入框架，新增「人工智慧」相關能力描述，顯示歐盟已將 AI 素養視為數位素養的正式組成部分。

**對本專案的啟發**：題庫分級——「AI 素養＝數位素養的延伸」支持把本專案定位為通識（非電腦專業）教材；遊戲機制——題目涵蓋資料隱私與資料素養，可對應 DigComp 領域一。

### 7. Touretzky et al. (2019)

Touretzky, D. S., Gardner-McCune, C., Martin, F., & Seehorn, D. (2019). Envisioning AI for K-12: What should every child know about AI? *Proceedings of the AAAI Conference on Artificial Intelligence*, *33*(1), 9795–9799. https://doi.org/10.1609/aaai.v33i01.33019795

**摘要**：AI4K12 計畫提出中小學 AI 教育的五大概念（Five Big Ideas）：感知、表徵與推理、學習、自然互動、社會影響，並主張每個孩子都應具備這五個面向的基礎理解，已成為國際 K-12 AI 課程設計的公分母。

**對本專案的啟發**：題庫分級——六大主題中的「AI 基礎」對應感知／學習／推理，「隱私、著作權、偏見、永續」對應社會影響，可用五大概念檢核題庫覆蓋面是否失衡。

## 二、遊戲式學習

### 8. Deterding et al. (2011)

Deterding, S., Dixon, D., Khaled, R., & Nacke, L. (2011). From game design elements to gamefulness: Defining "gamification". *Proceedings of the 15th International Academic MindTrek Conference*, 9–15. Association for Computing Machinery. https://doi.org/10.1145/2181037.2181040

**摘要**：gamification 概念的經典定義文：「在非遊戲脈絡中使用遊戲設計元素」，把遊戲化與嚴肅遊戲、遊戲體驗等相近概念做出可操作的區分，為後續實證研究提供統一術語。

**對本專案的啟發**：遊戲機制——GPU 貨幣、排行榜式勝負屬「遊戲化元素」，大富翁規則本體屬「嚴肅遊戲」，報告中可依此定義精確描述本專案的雙層結構。

### 9. Hamari, Koivisto & Sarsa (2014)

Hamari, J., Koivisto, J., & Sarsa, H. (2014). Does gamification work? A literature review of empirical studies on gamification. *47th Hawaii International Conference on System Sciences (HICSS)*, 3025–3034. IEEE. https://doi.org/10.1109/HICSS.2014.377

**摘要**：回顧遊戲化的實證研究，整體而言遊戲化對動機、參與與學習成效多有正向效果，但效果高度依情境與設計而定，不能假設「加點數就一定有效」。

**對本專案的啟發**：遊戲機制——獎勵設計（答對 +GPU）必須與學習目標綁定而非純娛樂；評估工具——研究設計需同時測成效與動機，才能判斷遊戲化是否真的「work」。

### 10. Connolly et al. (2012)

Connolly, T. M., Boyle, E. A., MacArthur, E., Hainey, T., & Boyle, J. M. (2012). A systematic literature review of empirical evidence on computer games and serious games. *Computers & Education*, *59*(2), 661–686. https://doi.org/10.1016/j.compedu.2012.03.004

**摘要**：系統性整理電腦遊戲與嚴肅遊戲的實證證據，涵蓋動機、認知、情感與社會行為等多類結果變項，確認遊戲載體促進學習的潛力，但成效取決於遊戲設計與學習目標的對齊程度。

**對本專案的啟發**：題庫分級——題目與關卡進程需與遊戲節奏對齊（答題才過站），體現「設計與目標對齊」原則；評估工具——結果變項應同時涵蓋認知（成就）與情感（體驗）兩類。

### 11. Karakoç et al. (2022)

Karakoç, B., Eryılmaz, K., Turan Özpolat, E., & Yıldırım, İ. (2022). The effect of game-based learning on student achievement: A meta-analysis study. *Technology, Knowledge and Learning*, *27*(1), 207–222. https://doi.org/10.1007/s10758-020-09471-5

**摘要**：納入 38 篇 2010–2018 年實驗研究的元分析，遊戲式學習對學業成就的整體效果量 Hedges g = 1.695（大效果），且效果不因教育階段、報告類型或學科而有顯著差異。

**對本專案的啟發**：題庫分級——「不因學科而異」支持把遊戲式學習用於 AI 通識這類非傳統遊戲化學科；評估工具——前後測設計可預期中到大效果量，作為樣本數與統計檢定力的參考基準。

### 12. Landers (2014)

Landers, R. N. (2014). Developing a theory of gamified learning: Linking serious games and gamification of learning. *Simulation & Gaming*, *45*(6), 752–768. https://doi.org/10.1177/1046878114563660

**摘要**：提出遊戲化學習的理論模型，主張遊戲元素是透過態度（attitude）與參與（participation）間接地影響學習成效，而非直接自動產生學習，為「遊戲體驗→學習成果」的中介路徑提供理論骨架。

**對本專案的啟發**：評估工具——研究設計必須同時測「遊戲體驗」（GEQ/PXI）與「學習成效」（前後測），才能檢驗中介路徑，不能只問好不好玩；遊戲機制——破產、抽卡等機制需解釋為態度與參與的載體。

## 三、擴增實境教育

### 13. Radu (2014)

Radu, L. (2014). Augmented reality in education: A meta-review and cross-media analysis. *Personal and Ubiquitous Computing*, *18*(6), 1533–1543. https://doi.org/10.1007/s00779-013-0747-y

**摘要**：跨媒體綜整 AR 教育研究的元回顧，歸納 AR 在提升投入度、情境化學習與協作上的潛力，同時指出硬體與設計門檻是主要限制。

**對本專案的啟發**：遊戲機制——AR 層應服務於「情境化」（棋盤即學習場景）而非炫技；評估工具——投入度（engagement）可作為遊戲體驗量表之外的補充觀察指標。

### 14. Akçayır & Akçayır (2017)

Akçayır, G., & Akçayır, M. (2017). The added value of augmented reality: A systematic review of its applications. *Educational Research Review*, *20*, 1–11. https://doi.org/10.1016/j.edurev.2016.11.002

**摘要**：系統性回顧 AR 在教育中的「附加價值」，整理出對成就、動機與滿意度的正向影響，同時列出技術問題、設計困難與設備需求三大挑戰，強調 AR 價值來自虛實疊合而非特效。

**對本專案的啟發**：遊戲機制——攝影機不可用時以滑鼠／鍵盤手動選格的降級路徑，正是對「設備需求」挑戰的直接回應；題庫分級——AR 不參與計分，避免科技門檻污染學習成效測量。

### 15. Garzón, Pavón & Baldiris (2019)

Garzón, J., Pavón, S., & Baldiris, S. (2019). Systematic review and meta-analysis of augmented reality in educational settings. *Virtual Reality*, *23*(4), 447–459. https://doi.org/10.1007/s10055-019-00379-9

**摘要**：對教育場域 AR 的系統性回顧與元分析，總體效果量 d = 0.64，屬中等偏上的正向效果，並歸納有效的 AR 教學設計特徵（如即時回饋、情境脈絡）。

**對本專案的啟發**：評估工具——d = 0.64 可作為本專案 AR 組預期效果的參考基準；遊戲機制——「即時回饋」特徵呼應本專案答題後立即顯示解析的設計。

### 16. Mora, Di Loreto & Divitini (2016)

Mora, S., Di Loreto, I., & Divitini, M. (2016). From interactive surfaces to interactive game pieces in hybrid board games. *Journal of Ambient Intelligence and Smart Environments*, *8*(5), 531–548. https://doi.org/10.3233/AIS-160396

**摘要**：探討混合式桌遊（hybrid board games）的設計空間，提出從「互動平面（互動桌面）」到「互動棋子（實體配件感測）」的連續體，主張數位層應增強實體遊戲配件的表達能力。

**對本專案的啟發**：遊戲機制——本專案以攝影機辨識格位、以 3D 疊加動效，落在「互動表面」一端；題庫分級——數位層承擔出題與結算，實體層承擔社交與操作，分工有文獻依據。

### 17. Rogerson, Sparrow & Gibbs (2021)

Rogerson, M. J., Sparrow, L. A., & Gibbs, M. (2021). Unpacking "boardgames with apps": The hybrid digital boardgame model. *Proceedings of the 2021 CHI Conference on Human Factors in Computing Systems*, 1–17. Association for Computing Machinery. https://doi.org/10.1145/3411764.3445077

**摘要**：以「Boardgames with Apps」為對象，歸納實體桌遊與 App 疊合的混合數位桌遊模型與設計張力（如中斷感、注意力分配），主張 App 應增強而非中斷桌面社交與實體玩法。

**對本專案的啟發**：遊戲機制——WebAR 層應盡量短促（動效可跳過、不阻塞回合），維持桌面互動；評估工具——可於開放式問題詢問玩家「數位層何時打斷你的桌面互動」。

## 四、桌遊實證

### 18. Bayeck (2020)

Bayeck, R. Y. (2020). Examining board gameplay and learning: A multidisciplinary review of recent research. *Simulation & Gaming*, *51*(4), 411–431. https://doi.org/10.1177/1046878119901286

**摘要**：跨多學科回顧桌遊與學習的近期研究，指出桌遊透過規則推理、策略規劃與同儕互動促成學習，並整理桌遊研究常用的方法與測量取向。

**對本專案的啟發**：遊戲機制——大富翁骨架提供的「規則推理＋資產策略」正是學習機轉；題庫分級——同儕互動（輪流答題）可設計為合作加分機制的文獻理由。

### 19. Sousa et al. (2023)

Sousa, C., Rye, S., Sousa, M., Torres, P. J., Perim, C. M., Mansuklal, S. A., & Ennami, F. (2023). Playing at the school table: Systematic literature review of board, tabletop, and other analog game-based learning approaches. *Frontiers in Psychology*, *14*, 1160591. https://doi.org/10.3389/fpsyg.2023.1160591

**摘要**：對學校場域的桌遊、桌面遊戲等「類比遊戲」做系統性回顧，確認其在知識、技能與社會性學習上的貢獻，並整理此類研究的設計模式與評量方式。

**對本專案的啟發**：評估工具——回顧中歸納的「知識＋技能＋社會性」三類結果可作為本專案結果變項的分類參考；遊戲機制——類比（實體）遊戲的社交價值支持保留實體棋盤而非純數位化。

### 20. Balladares, Miranda & Córdova (2024)

Balladares, J., Miranda, M., & Córdova, K. (2024). The effects of board games on math skills in children attending prekindergarten and kindergarten: A systematic review. *Early Years*, *44*(3–4), 710–734. https://doi.org/10.1080/09575146.2023.2218598

**摘要**：系統性回顧桌遊對學前與幼兒園兒童數學能力的影響，顯示桌遊能作為具體化的學習媒介，把抽象概念轉為可操作的遊戲任務，但研究品質與情境差異仍需注意。

**對本專案的啟發**：題庫分級——「具體化」原則支持用實體棋子與卡片承載抽象 AI 概念；評估工具——對象若下修至國小低年級，題目文字需更口語化並配合圖示。

### 21. Vita-Barrull et al. (2024)

Vita-Barrull, N., Estrada-Plana, V., March-Llanes, J., Sotoca-Orgaz, P., Guzmán, N., Ayesa, R., & Moya-Higueras, J. (2024). Do you play in class? Board games to promote cognitive and educational development in primary school: A cluster randomized controlled trial. *Learning and Instruction*, *93*, 101946. https://doi.org/10.1016/j.learninstruc.2024.101946

**摘要**：整群隨機對照試驗（522 名小學生、一至六年級），實驗組在課堂玩現代桌對照組為常規課堂；混合模型分析顯示實驗組在工作記憶更新與學業技能（閱讀、數學）的前後測進步顯著優於對照組。

**對本專案的啟發**：評估工具——cluster RCT 與混合模型分析是本專案若以班級為單位施測時的分析典範；遊戲機制——「課堂內短時數遊戲」支持本專案以單節課可完成的局數設計。

### 22. Othman & Ching (2024)

Othman, M. K., & Sim, K. C. (2024). Gamifying science education: How board games enhances engagement, motivate and develop social interaction, and learning. *Education and Information Technologies*, *29*(18), 24525–24561. https://doi.org/10.1007/s10639-024-12818-5

**摘要**：以 574 名馬來西亞小學十年級學生進行三週實驗，比較電腦化桌遊、紙本桌遊與常規教學；電腦化桌遊組學業表現提升最顯著（平均提升 55.41%），動機與社會互動亦同步改善，理論框架結合活動理論與社會建構主義。

**對本專案的啟發**：遊戲機制——「電腦化桌遊優於紙本與常規」直接支持本專案「實體桌遊＋網頁層」的混合取向；題庫分級——三週短介入即見效，對應本專案單次試玩＋前後測的可行規模。

### 23. Lin & Hou (2022)

Lin, Y.-C., & Hou, H.-T. (2022). The evaluation of a scaffolding-based augmented reality educational board game with competition-oriented and collaboration-oriented mechanisms: Differences analysis of learning effectiveness, motivation, flow, and anxiety. *Interactive Learning Environments*, *32*(2), 502–521. https://doi.org/10.1080/10494820.2022.2091606

**摘要**：以 60 名大學生評估一款腳手架式 AR 教育桌遊，比較「導向競爭」與「導向合作」機制：兩組學習皆顯著進步，競爭組學習成效較高，合作組在心流與易用性得分較高，顯示機制取向調節學習者的心態與表現。

**對本專案的啟發**：遊戲機制——本專案的多人競爭（比 GPU）與破產機制可能提升成效但犧牲心流，值得列為研究問題；評估工具——其成效、動機、心流、焦慮四類測量可作為本專案問卷組合的借鏡。

## 五、AI 倫理教育

### 24. Williams et al. (2023)

Williams, R. J., Ali, S., Devasia, N., DiPaola, D., Hong, J., Kaputsos, S. P., Jordan, K., & Breazeal, C. (2023). AI + ethics curricula for middle school youth: Lessons learned from three project-based curricula. *International Journal of Artificial Intelligence in Education*, *33*(2), 325–383. https://doi.org/10.1007/s40593-022-00298-y

**摘要**：分享三套中學 AI＋倫理課程（Creative AI、Dancing with AI、How to Train Your Robot）的實作經驗，提出三項設計原則：主動學習、嵌入式倫理、降低參與門檻；2020 年暑期線上工作坊由在職教師共同授課（11 位教師、78 名學生），驗證技術概念與倫理概念同步教學的可行性。

**對本專案的啟發**：題庫分級——倫理題（隱私、著作權、偏見）分散於各主題而非集中最後一章，即「embedded ethics」的落實；遊戲機制——機會／命運卡的迷因情境降低倫理討論的門檻。

### 25. Zhang et al. (2023)

Zhang, H., Lee, I. A., Ali, S., DiPaola, D., Cheng, Y., & Breazeal, C. (2023). Integrating ethics and career futures with technical learning to promote AI literacy for middle school students: An exploratory study. *International Journal of Artificial Intelligence in Education*, *33*(2), 290–324. https://doi.org/10.1007/s40593-022-00293-3

**摘要**：描述 DAILy 工作坊的設計與實施，主張中學生應同時學習三個核心域：技術概念與流程、倫理與社會意涵、AI 時代的職涯未來；多數學生在工作坊後能辨識機器學習偏誤並描述緩解方法，近半數學生結業時已不把 AI 只當成技術科目。

**對本專案的啟發**：題庫分級——三域模型直接對應本專案題目結構（技術題＋倫理題＋永續／職涯視角題）；評估工具——開放式問題可複製其「如何描述 AI」的前後對比問法。

## 六、評量與研究方法

### 26. Ng et al. (2024)

Ng, D. T. K., Wu, W., Leung, J. K. L., Chiu, T. K. F., & Chu, S. K. W. (2024). Design and validation of the AI literacy questionnaire: The affective, behavioural, cognitive and ethical approach. *British Journal of Educational Technology*, *55*(3), 1082–1104. https://doi.org/10.1111/bjet.13411

**摘要**：以 ABCE（情感、行為、認知、倫理）四面向構念化 AI 素養，開發並驗證 AI 素養問卷 AILQ，通過信效度檢驗，是目前少數經完整心理計量驗證的 AI 素養量表。

**對本專案的啟發**：評估工具——AILQ 作為前後測主量表，與題庫成就測驗（`questions.json` 分級題）互補：一個測態度與自我效能，一個測知識；題庫分級——四面向可用來檢核題目配比是否偏廢。

### 27. Brooke (1996)

Brooke, J. (1996). SUS: A "quick and dirty" usability scale. In P. W. Jordan, B. Thomas, I. L. McClelland, & B. Servan-Schreiber (Eds.), *Usability Evaluation in Industry* (pp. 189–194). Taylor & Francis.

**摘要**：提出 System Usability Scale（SUS）：10 題、5 點量表的快速可用性測量，數十年來已是業界與學界最常引用的標準工具，分數以 0–100 呈現並有通行的解釋基準。

**對本專案的啟發**：評估工具——SUS 於試玩後立即施測（1 分鐘內完成），測量網頁原型的系統品質；遊戲機制——可用性分數過低時，應先修手動選格與鍵盤操作路徑再談學習成效。

### 28. IJsselsteijn, de Kort & Poels (2013)

IJsselsteijn, W. A., de Kort, Y. A. W., & Poels, K. (2013). *The game experience questionnaire*. Eindhoven University of Technology.

**摘要**：提出 Game Experience Questionnaire（GEQ），涵蓋沉浸、挑戰、緊張、成就感、正面影響、負面影響、退卻等面向，測量「遊戲進行中」的即時體驗，是遊戲研究中最廣用的體驗量表之一。

**對本專案的啟發**：評估工具——GEQ 適合在每局結束後立即施測，捕捉玩一局的當下體驗；遊戲機制——負面影響分量表可偵測破產、答錯罰分是否造成過度挫折。

### 29. Vanden Abeele et al. (2020)

Vanden Abeele, V., Spiel, K., Nacke, L., Johnson, D., & Gerling, K. (2020). Player experience inventory: A scale to measure player experiences at the level of functional and micro-environmental aspects. *International Journal of Human-Computer Studies*, *135*, 102370. https://doi.org/10.1016/j.ijhcs.2019.102370

**摘要**：開發 Player Experience Inventory（PXI），從功能面（如易用、沉浸）與微環境面（如身體舒適、社群感）測量玩後體驗，強調跨裝置、跨情境的可比較性，適合教育遊戲的跨群體研究。

**對本專案的啟發**：評估工具——PXI 的跨情境可比較性適合本專案跨高中生／大學生／成人三群體的設計；遊戲機制——社群感分量表可檢測圍看投影共玩是否增強同儕互動。
