/* 귤도감 언어 선택 (2026-12-21): 한국어 · English · 日本語 · 中文
   주요 화면(머리글·탭·첫 화면·귤 추천·장보기 계획·귤 이름)만 바꿔요. 긴 설명·출처·대화창 답은 한국어로 남아요.
   화면을 그린 뒤 글자만 바꾸는 방식이라 기존 화면 코드·데이터·저장 키는 건드리지 않아요. 고른 언어는 localStorage 'gyul-lang'. */
(function(){
var LANGS=['ko','en','ja','zh'];
/* 한 줄: 한국어|English|日本語|中文 */
var RAW=`이달의 귤|This month|今月の柑橘|本月柑橘
체험하기|Experiences|体験する|体验
장보기 계획|Shopping plan|買い物プラン|购物计划
추천 시기|Best season|おすすめの時期|推荐时期
첫 화면 보기|Home sections|ホームの表示|首页分区
감귤 체험관|Citrus experiences|柑橘体験館|柑橘体验馆
체험관|Experiences|体験館|体验馆
제주의 계절을,|Jeju's seasons,|済州の季節を、|济州的四季，
한 알에.|in every citrus.|ひと粒に。|凝于一颗柑橘。
제주의 맛을 발견하고, 기억하는 여행.|Discover and remember the taste of Jeju.|済州の味を見つけ、記憶する旅。|发现并记住济州的味道。
이달의 감귤 만나기|Explore this month's citrus|今月の柑橘を見る|探索本月柑橘
제주 감귤을 경험하는 방법|Experience Jeju citrus|済州の柑橘を体験する|体验济州柑橘
모든 체험 보기|All experiences|すべての体験|全部体验
가상 감귤 시장|Virtual citrus market|バーチャル柑橘市場|虚拟柑橘市场
감귤 시식 연구소|Citrus tasting lab|柑橘テイスティング研究所|柑橘品尝实验室
감귤의 사계절|Citrus through the seasons|柑橘の四季|柑橘四季
나만의 감귤 농장|My citrus orchard|自分の柑橘農園|我的柑橘农场
감귤 키친|Citrus kitchen|柑橘キッチン|柑橘厨房
나의 감귤 여권|My citrus passport|マイ柑橘パスポート|我的柑橘护照
감귤 여권|Citrus passport|柑橘パスポート|柑橘护照
감귤 라벨 해독기|Citrus label reader|柑橘ラベルガイド|柑橘标签解读
라벨 해독기|Label reader|ラベルガイド|标签解读
감귤 퀴즈|Citrus quiz|柑橘クイズ|柑橘测验
감귤 여행|Citrus trip|柑橘の旅|柑橘之旅
제주 시장을 거닐다|Stroll through Jeju markets|済州の市場を歩く|漫步济州市场
감귤밭의 사계절|Four seasons in the orchard|柑橘畑の四季|果园四季
한 알의 맛을 탐구하다|Discover the taste of citrus|ひと粒の味を探る|探索一颗柑橘的味道
일상에서 즐기는 제주|Enjoy Jeju every day|日常で楽しむ済州|日常中的济州
귤도감|Gyul Dogam|ギュル図鑑|橘子图鉴
제주 감귤 쇼핑 가이드|Jeju Citrus Shopping Guide|済州みかん買い物ガイド|济州柑橘购物指南
제주 감귤 쇼핑 길잡이|Your Jeju citrus shopping guide|済州みかん買い物ナビ|济州柑橘购物向导
로그인|Log in|ログイン|登录
회원가입|Sign up|会員登録|注册
로그아웃|Log out|ログアウト|退出
내 기록|My records|マイ記録|我的记录
오늘의 귤|Today|今日のみかん|今日柑橘
전체 도감|All citrus|全図鑑|全部图鉴
사러 가기|Where to buy|買いに行く|去购买
메뉴|Menu|メニュー|菜单
재배방식|Growing methods|栽培方法|种植方式
알아두기|Good to know|知っておくこと|须知
함께 만드는 도감|Community guide|みんなで作る図鑑|共建图鉴
장보기 물어보기|Ask about shopping|買い物の質問|购物问答
이번 제주 여행,|This Jeju trip,|今回の済州旅行、|这次济州旅行，
어떤 귤을 살까요?|which citrus to buy?|どのみかんを買う？|买哪种柑橘？
이름을 몰라도, 내 입맛에 맞는 귤이 보여요.|No need to know names — find citrus that suits your taste.|名前を知らなくても、好みに合うみかんが見つかります。|不知道名字也没关系，找到合你口味的柑橘。
여행하는 달에 만날 수 있는 감귤부터 골라 보세요.|Start with citrus available in your travel month.|旅行する月に出会えるみかんから選んでみましょう。|先从旅行月份能买到的柑橘选起。
이번 달 구매 가능 예상|Likely available this month|今月買えそうな品種|本月预计可买
뭘 살지 모르겠어요|Not sure what to buy|何を買うか迷ったら|不知道买什么
질문 2개면 돼요|Just 2 questions|質問2つでOK|只需2个问题
지금 사러 갈래요|Go shopping now|今すぐ買いに行く|现在去买
가까운 시장 찾기|Find nearby markets|近くの市場を探す|查找附近市场
귤 구경할래요|Browse citrus|みかんを見てみる|逛逛柑橘
전체 도감 보기|See all citrus|全図鑑を見る|查看全部图鉴
새 기능|New|新機能|新功能
여행 날짜로 장보기 계획|Shopping plan by travel dates|旅行日程で買い物プラン|按旅行日期制定购物计划
도착하는 날과 머무는 곳을 고르면, 날마다 열리는 시장과 그때 살 귤을 알려 드려요.|Pick your arrival date and where you stay — we show the markets open each day and the citrus to buy.|到着日と滞在先を選ぶと、日ごとに開く市場とその時期のみかんを案内します。|选择到达日期和住宿区域，告诉你每天开放的市场和当季柑橘。
질문 4개에 버튼으로 답해요|Answer 4 questions with buttons|4つの質問にボタンで回答|用按钮回答4个问题
날짜별 장날과 추천 시장을 받아요|Get market days and recommended markets|日付ごとの市日とおすすめ市場|获取每日集市和推荐市场
결과를 복사해 친구에게 보내요|Copy the result and share it|結果をコピーして友だちに送れます|复制结果发给朋友
장보기 계획 세우기 →|Make a shopping plan →|買い物プランを作る →|制定购物计划 →
물어보며 찾기|Ask and find|質問しながら探す|边问边找
입력 화면|Input|入力画面|输入页面
결과 화면|Result|結果画面|结果页面
여행하는 달에 만나는 귤|Citrus in your travel month|旅行する月のみかん|旅行月份的柑橘
여행 월|Travel month|旅行月|旅行月份
전체|All|すべて|全部
달콤한|Sweet|甘い|甜
새콤한|Tangy|甘酸っぱい|酸甜
과즙 많은|Juicy|果汁たっぷり|多汁
구매 시기는 예상이에요. 재고는 가게마다 달라요.|Buying seasons are estimates. Stock varies by shop.|購入時期は予想です。在庫は店によって違います。|购买时期为预估，库存因店而异。
자세히 보기|Details|詳しく見る|查看详情
제철은 아니지만 살 수 있어요|Not in peak season, but available|旬ではないけれど買えます|不是当季，但能买到
시즌이 끝나가거나 아직 시작하는 때예요. 저장해 둔 물량이거나 맛이 덜 들었을 수 있어요.|The season is ending or just starting. It may be stored fruit or not fully ripe.|シーズンの終わりか始まりです。貯蔵品や、味がまだのっていない場合があります。|季节将结束或刚开始，可能是储存果或尚未完全成熟。
신품종·희귀 감귤 보기 →|New & rare citrus →|新品種・珍しいみかん →|新品种·稀有柑橘 →
전체 감귤 도감 보기 →|See the full citrus guide →|みかん図鑑をすべて見る →|查看完整柑橘图鉴 →
재배방식 알아보기|About growing methods|栽培方法を知る|了解种植方式
상자 이름 읽는 법|How to read box labels|箱の表示の読み方|如何看懂箱子标签
오늘 장이 서는 제주 시장 찾기 →|Find Jeju markets open today →|今日開く済州の市場を探す →|查找今天开市的济州市场 →
관광객이 자주 궁금해하는 것|Common questions from visitors|観光客によくある質問|游客常见问题
내 입맛에 맞는 귤 고르기|Pick citrus for your taste|好みに合うみかん選び|挑选合口味的柑橘
이런 귤이 좋아요|I like…|こんなみかんが好き|我喜欢…
추천 감귤|Recommended|おすすめ|推荐柑橘
단맛이 진한 귤|Very sweet|甘みが濃い|甜味浓郁
새콤달콤한 귤|Sweet & tangy|甘酸っぱい|酸酸甜甜
과즙이 풍부한 귤|Very juicy|果汁が豊富|果汁丰富
향이 좋은 귤|Fragrant|香りが良い|香气好
탱글탱글한 식감|Firm, bouncy texture|ぷりぷり食感|Q弹口感
가성비 좋은 귤|Good value|コスパが良い|性价比高
부모님 선물|Gift for parents|両親へのギフト|送父母
여름에 먹는 귤|Summer citrus|夏のみかん|夏季柑橘
봄에 먹는 귤|Spring citrus|春のみかん|春季柑橘
참고해 주세요|Please note|ご参考ください|请注意
이름을 몰라도 돼요, 입맛만 알려 주세요|No names needed — just tell us your taste|名前は知らなくて大丈夫、好みだけ教えてください|不用知道名字，告诉我们口味就行
1. 어떤 맛이 좋아요?|1. What taste do you like?|1. どんな味が好き？|1. 喜欢什么味道？
(여러 개 골라도 돼요)|(pick any)|（複数選べます）|（可多选）
달콤한 게 좋아요|Sweet|甘いのが好き|喜欢甜的
새콤한 게 좋아요|Tangy|酸っぱいのが好き|喜欢酸的
향긋한 게 좋아요|Fragrant|香りが良いのが好き|喜欢香的
잘 모르겠어요|Not sure|よくわからない|不太确定
2. 누가 먹을 거예요?|2. Who is it for?|2. 誰が食べますか？|2. 给谁吃？
내가 먹을 거예요|For me|自分用|自己吃
선물 드릴 거예요|A gift|ギフト用|送礼
까기 쉬운 게 좋아요|Easy to peel|皮がむきやすいもの|容易剥皮
3. 더 알려 주실 게 있나요?|3. Anything else?|3. ほかに伝えたいことは？|3. 还有其他要求吗？
(안 써도 돼요)|(optional)|（書かなくてもOK）|（可不填）
쓴 내용은 추천 이유를 만들 때 AI에게 전달돼요.|What you write is sent to AI to explain the picks.|書いた内容はおすすめ理由を作るためAIに送られます。|填写内容会发送给AI用于生成推荐理由。
예: 아이도 먹을 거예요, 신 건 싫어요|e.g. kids will eat it too, no sour ones|例：子どもも食べます、酸っぱいのは苦手|例：孩子也要吃，不喜欢酸的
이 귤들이 잘 맞을 거예요|These should suit you|このみかんが合いそう|这些应该适合你
다시 고르기|Choose again|選び直す|重新选择
이 귤 파는 곳|Where to buy this|このみかんの売り場|哪里能买
여행 장보기 계획|Trip shopping plan|旅行の買い物プラン|旅行购物计划
언제 제주에 도착하세요?|When do you arrive in Jeju?|済州にはいつ到着しますか？|什么时候到济州？
여행 첫날을 골라 주세요. 그날부터 열리는 시장을 찾아 드려요.|Pick your first day. We find markets open from that day.|旅行初日を選んでください。その日から開く市場を探します。|请选择旅行第一天，我们会找从那天起开放的市场。
오늘|Today|今日|今天
월요일|Mon|月曜日|星期一
화요일|Tue|火曜日|星期二
수요일|Wed|水曜日|星期三
목요일|Thu|木曜日|星期四
금요일|Fri|金曜日|星期五
토요일|Sat|土曜日|星期六
일요일|Sun|日曜日|星期日
2주 뒤 여행이라면 날짜를 직접 골라 주세요|For trips 2+ weeks away, pick the date yourself|2週間以上先なら日付を直接選んでください|两周以后的行程请直接选日期
하나를 고르면 다음으로 넘어갈 수 있어요.|Pick one to continue.|1つ選ぶと次へ進めます。|选一个即可继续。
닫기|Close|閉じる|关闭
다음 →|Next →|次へ →|下一步 →
← 이전|← Back|← 戻る|← 上一步
며칠 머무세요?|How long are you staying?|何日滞在しますか？|待几天？
당일치기|Day trip|日帰り|当日往返
주로 어디에 머무세요?|Where are you mainly staying?|主にどこに泊まりますか？|主要住在哪里？
숙소가 있는 쪽을 골라 주세요. 그 근처 시장부터 보여 드려요.|Pick the area of your stay. We show nearby markets first.|宿のある方面を選んでください。近くの市場から表示します。|请选择住宿区域，优先显示附近市场。
제주시 쪽|Jeju City area|済州市方面|济州市区域
서귀포 쪽|Seogwipo area|西帰浦方面|西归浦区域
동쪽 (성산·함덕)|East (Seongsan·Hamdeok)|東側（城山・咸徳）|东部（城山·咸德）
서쪽 (한림·모슬포)|West (Hallim·Moseulpo)|西側（翰林・摹瑟浦）|西部（翰林·摹瑟浦）
정하지 않았어요|Not decided|まだ決めていない|还没决定
제주 전체|All of Jeju|済州全体|济州全岛
제주시내|Jeju City|済州市内|济州市内
제주 서쪽|West Jeju|済州西部|济州西部
제주 동쪽|East Jeju|済州東部|济州东部
서귀포 시내·중문|Seogwipo·Jungmun|西帰浦市内・中文|西归浦市内·中文
서귀포 서쪽|West Seogwipo|西帰浦西部|西归浦西部
서귀포 동쪽|East Seogwipo|西帰浦東部|西归浦东部
귤은 언제 사고 싶으세요?|When do you want to buy citrus?|みかんはいつ買いたいですか？|想什么时候买柑橘？
고른 때에 맞춰 시장을 먼저 보여 드려요.|We show markets that fit that time first.|選んだタイミングに合う市場から表示します。|按所选时间优先显示市场。
여행 중에 그때그때|Along the way|旅行中にその都度|旅途中随时买
지나가다 열린 시장에서|At markets open as you pass|通りかかった市場で|路过开放的市场时
돌아가는 날 한 번에|All on the last day|帰る日にまとめて|回程当天一次买
공항 가기 전에 사서 들고 가기|Buy before heading to the airport|空港へ行く前に買って持ち帰る|去机场前买好带走
아직 모르겠어요|Not sure yet|まだわからない|还不确定
날짜별로 다 보여 드려요|We show every day|日付ごとにすべて表示|按日期全部显示
결과 받기|Get results|結果を見る|查看结果
장보기 계획이 나왔어요|Your shopping plan is ready|買い物プランができました|购物计划已生成
결과 복사하기|Copy result|結果をコピー|复制结果
↻ 다시 받기|↻ Refresh|↻ もう一度|↻ 重新生成
입력 바꾸기|Edit answers|入力を変える|修改输入
추천 시장|Recommended markets|おすすめ市場|推荐市场
매일|Daily|毎日|每天
오일장|5-day market|五日市|五日集市
매일 열어요|Open daily|毎日開いています|每天开放
돌아가는 날 갈 수 있어요|You can go on your last day|帰る日に行けます|回程当天可去
장날은 확인이 필요해요|Market days need checking|市日は要確認|集市日需确认
매일 여는지 확인이 필요해요|Check whether it opens daily|毎日営業か要確認|需确认是否每天营业
확인 필요|Check needed|要確認|需确认
점수는 이렇게 매겼어요|How we scored|点数のつけ方|评分方式
돌아가는 날 장보기|Last-day shopping|帰る日の買い物|回程当天购物
돌아가는 날|Last day|帰る日|回程当天
공항 가는 길에|On the way to the airport|空港へ行く途中|去机场路上
이 기간에 살 수 있는 귤|Citrus you can buy then|この期間に買えるみかん|这段时间能买的柑橘
제철이에요|In season|旬です|当季
살 수는 있어요|Available|買えます|能买到
여행 중에 열리는 시장도 볼래요|Also show markets during the trip|旅行中に開く市場も見る|也看看旅途中开放的市场
도착|Arrival|到着|到达
AI 추천을 받지 못해서 규칙으로 고른 시장을 보여 드려요.|AI picks unavailable — showing rule-based markets.|AIのおすすめを取得できず、ルールで選んだ市場を表示します。|未获得AI推荐，显示按规则选出的市场。
머무는 제주시 쪽에 있어요|In the Jeju City area where you stay|滞在する済州市方面にあります|在你住的济州市区域
새콤달콤 · 겨울에 가장 흔한 귤|Sweet & tangy · most common winter citrus|甘酸っぱい · 冬に一番よく見るみかん|酸甜 · 冬季最常见
흰 반사 시트로 키운 감귤|Grown with white reflective sheets|白い反射シートで育てたみかん|铺白色反光膜种植
아주 달고 부드러움|Very sweet and soft|とても甘くやわらか|很甜很软
껍질은 까기 어려움|Hard to peel|皮はむきにくい|不易剥皮
붉은 껍질|Reddish peel|赤い皮|红色果皮
씹히는 과육|Chewy flesh|歯ごたえのある果肉|有嚼劲的果肉
꼭지가 볼록 · 달고 향긋|Bumpy top · sweet and fragrant|へたが盛り上がる · 甘く香り良い|顶部凸起 · 香甜
재배방식|Growing method|栽培方法|种植方式
노지감귤|Open-field mandarin|露地みかん|露地柑橘
타이벡 감귤|Tyvek mandarin|タイベックみかん|特卫强柑橘
타이벡감귤|Tyvek mandarin|タイベックみかん|特卫强柑橘
하우스감귤|Greenhouse mandarin|ハウスみかん|大棚柑橘
비가림감귤|Rain-shelter mandarin|雨よけみかん|避雨柑橘
월동감귤|Overwintered mandarin|越冬みかん|越冬柑橘
윈터프린스|Winter Prince|ウィンタープリンス|冬王子
황금향|Hwanggeumhyang|ファングムヒャン|黄金香
천혜향|Cheonhyehyang|チョンヘヒャン|天惠香
레드향|Redhyang|レッドヒャン|红香
한라봉|Hallabong|ハルラボン|汉拿峰
카라향|Karahyang|カラヒャン|卡拉香
청견|Cheonggyeon (Kiyomi)|清見|清见
진지향|Jinjihyang|チンジヒャン|真知香
낑깡|Kumquat|金柑|金桔
금귤|Kumquat|金柑|金桔
유자|Yuja|ゆず|柚子
풋귤|Green mandarin|青みかん|青橘
청귤|Cheonggyul|青橘（チョンギュル）|青橘
가을향|Gaeulhyang|カウルヒャン|秋香
우리향|Urihyang|ウリヒャン|友香
달코미|Dalkomi|タルコミ|甜蜜
미니향|Minihyang|ミニヒャン|迷你香
미래향|Miraehyang|ミレヒャン|未来香
사라향|Sarahyang|サラヒャン|莎拉香
옐로우볼|Yellow Ball|イエローボール|黄球
레드향, 타이벡감귤|Redhyang, Tyvek mandarin|レッドヒャン、タイベックみかん|红香、特卫强柑橘
노지감귤, 한라봉, 청견|Open-field mandarin, Hallabong, Cheonggyeon|露地みかん、ハルラボン、清見|露地柑橘、汉拿峰、清见
황금향, 천혜향, 진지향|Hwanggeumhyang, Cheonhyehyang, Jinjihyang|ファングムヒャン、チョンヘヒャン、チンジヒャン|黄金香、天惠香、真知香
천혜향, 카라향|Cheonhyehyang, Karahyang|チョンヘヒャン、カラヒャン|天惠香、卡拉香
제철 노지감귤|In-season open-field mandarin|旬の露地みかん|当季露地柑橘
한라봉, 천혜향, 레드향|Hallabong, Cheonhyehyang, Redhyang|ハルラボン、チョンヘヒャン、レッドヒャン|汉拿峰、天惠香、红香
하우스감귤, 황금향|Greenhouse mandarin, Hwanggeumhyang|ハウスみかん、ファングムヒャン|大棚柑橘、黄金香
카라향, 진지향, 청견|Karahyang, Jinjihyang, Cheonggyeon|カラヒャン、チンジヒャン、清見|卡拉香、真知香、清见
귤 이름이나 가게에서 부르는 이름으로 찾아보세요|Search by citrus name or shop name|みかんの名前や店での呼び名で検索|按柑橘名或店内叫法搜索
귤 검색|Search citrus|みかん検索|搜索柑橘
여행 월 선택|Choose travel month|旅行月を選ぶ|选择旅行月份
언어|Language|言語|语言
일부 긴 설명, 출처, 대화창 답은 한국어로만 나와요. 시장 이름은 현지에서 찾기 쉽게 한국어로 두었어요.|Some long text, sources and chat answers are in Korean only. Market names stay in Korean so you can find them locally.|一部の長い説明・出典・チャットの回答は韓国語のみです。市場名は現地で探しやすいよう韓国語のままです。|部分长说明、出处和聊天回答仅有韩语。市场名称保留韩语，方便在当地查找。`;
var DICT={};RAW.split('\n').forEach(function(l){var p=l.split('|');if(p.length===4)DICT[p[0]]=p.slice(1)});
var WD={'월':['Mon','月','周一'],'화':['Tue','火','周二'],'수':['Wed','水','周三'],'목':['Thu','木','周四'],'금':['Fri','金','周五'],'토':['Sat','土','周六'],'일':['Sun','日','周日']};
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function L(){return LANGS.indexOf(cur)-1}
function md(m,d){var k=L();return k===0?MON[m-1]+' '+d:m+'月'+d+'日'}
var PAT=[
 [/^(\d{1,2})월 (\d{1,2})일 \((.)\)$/,function(a){var k=L();return md(+a[1],a[2])+(k===0?' ('+WD[a[3]][0]+')':k===1?'('+WD[a[3]][1]+')':'（'+WD[a[3]][2]+'）')}],
 [/^(\d{1,2})월 (\d{1,2})일 (.)요일$/,function(a){var k=L();return k===0?WD[a[3]][0]+', '+md(+a[1],a[2]):md(+a[1],a[2])+' '+(k===1?WD[a[3]][1]+'曜日':'星期'+'一二三四五六日'.charAt('월화수목금토일'.indexOf(a[3])))}],
 [/^(\d{1,2})월$/,function(a){return L()===0?MON[a[1]-1]:a[1]+'月'}],
 [/^(\d{1,2})월~(\d{1,2})월$/,function(a){return L()===0?MON[a[1]-1]+'–'+MON[a[2]-1]:a[1]+'月〜'+a[2]+'月'}],
 [/^(\d+)종$/,function(a){return [a[1]+' kinds',a[1]+'種',a[1]+'种'][L()]}],
 [/^(\d+)점$/,function(a){return [a[1]+' pts',a[1]+'点',a[1]+'分'][L()]}],
 [/^(\d)박 (\d)일$/,function(a){return [a[1]+' nights, '+a[2]+' days',a[1]+'泊'+a[2]+'日',a[1]+'晚'+a[2]+'天'][L()]}],
 [/^도착: (.+)$/,function(a){return [ 'Arrival: ','到着：','到达：'][L()]+tr(a[1])}],
 [/^(머무는 곳|고른 때): (.+)$/,function(a){var x=tr(a[2]);if(!x)return null;var h={'머무는 곳':['Stay: ','滞在先：','住宿：'],'고른 때':['When: ','買う時：','购买时间：']}[a[1]];return h[L()]+x}],
 [/^질문 (\d) \/ (\d)$/,function(a){return ['Question ','質問 ','问题 '][L()]+a[1]+' / '+a[2]}],
 [/^(\d{1,2})월에 만나는 대표 감귤$/,function(a){return ['Main citrus in '+MON[a[1]-1],a[1]+'月の代表的なみかん',a[1]+'月代表柑橘'][L()]}],
 [/^두 가지만 골라 보세요\. (\d{1,2})월 기준으로 추천해 드려요\.$/,function(a){return ['Just pick two. Picks are for '+MON[a[1]-1]+'.','2つ選ぶだけ。'+a[1]+'月基準でおすすめします。','选两个就好，按'+a[1]+'月推荐。'][L()]}],
 [/^(\d{1,2})월 (\d{1,2})일에 장이 서요$/,function(a){return ['Market day: ','市日：','集市日：'][L()]+md(+a[1],a[2])}],
 [/^시장 구매 가이드$/,function(){return ['Market buying guide','市場での買い方','市场购买指南'][L()]}],
 [/^(\d{1,2})\. (.+)$/,function(a){var x=tr(a[2]);return x?a[1]+'. '+x:null}],
 [/^(.+) ~ (.+)$/,function(a){var x=tr(a[1]),y=tr(a[2]);return x&&y?x+' ~ '+y:null}],
 [/^(.+?) \((.+)\)$/,function(a){var x=DICT[a[1]];return x?x[L()]:null}]
];
function tr(t){if(DICT[t])return DICT[t][L()];for(var i=0;i<PAT.length;i++){var m=t.match(PAT[i][0]);if(m){var r=PAT[i][1](m);if(r)return r}}
 if(t.indexOf(' · ')>0){var ps=t.split(' · '),ok=0,out=ps.map(function(p){var r=tr(p);if(r){ok++;return r}return p});if(ok)return out.join(' · ')}
 return null}
var cur='ko',busy=false,KO='__ko';
function apply(root){if(busy)return;busy=true;try{
 var tw=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT),n;
 while((n=tw.nextNode())){var p=n.parentElement;if(!p||p.closest('script,style,textarea,.no-i18n'))continue;
  var ko=n[KO]!=null?n[KO]:n.nodeValue;if(!/[\uac00-\ud7a3]/.test(ko)&&n[KO]==null)continue;
  if(cur==='ko'){if(n[KO]!=null&&n.nodeValue!==ko)n.nodeValue=ko;continue}
  var t=ko.replace(/\s+/g,' ').trim();if(!t)continue;var r=tr(t);
  if(r){if(n[KO]==null)n[KO]=ko;var v=ko.replace(t,r);if(n.nodeValue!==v)n.nodeValue=v}}
 (root||document.body).querySelectorAll('[placeholder],[aria-label]').forEach(function(e){['placeholder','aria-label'].forEach(function(a){
  var ka='data-ko-'+a,ko=e.getAttribute(ka)||e.getAttribute(a);if(!ko||!/[\uac00-\ud7a3]/.test(ko))return;
  if(cur==='ko'){if(e.hasAttribute(ka))e.setAttribute(a,ko);return}var r=tr(ko);if(r){if(!e.hasAttribute(ka))e.setAttribute(ka,ko);e.setAttribute(a,r)}})});
 }finally{busy=false}}
/* 화면이 바뀌면 그리기 전에 바로 바꿔요(배경 탭에서도 한국어가 잠깐 보이지 않게) */
function later(){if(cur!=='ko')apply()}
function set(l){cur=LANGS.indexOf(l)>=0?l:'ko';try{localStorage.setItem('gyul-lang',cur)}catch(e){}
 document.documentElement.lang=cur==='zh'?'zh-Hans':cur;var s=document.getElementById('langPick');if(s)s.value=cur;
 var note=document.getElementById('langNote');if(note)note.hidden=cur==='ko';apply()}
function init(){var l='ko';try{l=localStorage.getItem('gyul-lang')||'ko'}catch(e){}
 var s=document.getElementById('langPick');if(s)s.onchange=function(){set(s.value)};
 new MutationObserver(function(){if(!busy)later()}).observe(document.body,{childList:true,subtree:true,characterData:true});
 set(l)}
window.GYUL_I18N={set:set,tr:function(t){return tr(t)},get lang(){return cur}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
