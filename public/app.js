/* ============================================================
   Pi Family Memorial — 프론트엔드
   - Pi SDK v2.0: Pi.init / Pi.authenticate (로그인 전용 · 결제 없음 · 모든 기능 무료)
   - 서버 API 모드 + 서버 없이도 동작하는 로컬(IndexedDB) 데모 모드
   ============================================================ */
(function () {
  'use strict';

  var I18N = window.PFM_I18N;
  var THEMES = I18N.THEMES;
  var LANGS = I18N.LANGS;
  var AI_SITES = I18N.AI_SITES || [];
  var PRIVACY = I18N.PRIVACY || {};

  /* ───────────────── AI 영상 추천 프롬프트 은행 ─────────────────
     계절 4 × 활동 5(산책·낚시·등산·골프·수영) · 반려동물 프리셋 · 직접 입력마다
     그 계절과 활동에 실제로 어울리는 장면을 세 가지 분위기로 나누어 둡니다.
       ① 함께 나란히 있는 따뜻한 순간  ② 노을·자연광 속 감성 클로즈업
       ③ 추억 사진이 살아 움직이는 듯한 시네마틱 컷
     ko = 자연스러운 한국어 장면 묘사, en = Canva/PixVerse/Vidu 가 잘 알아듣는
     구체적 시각 묘사(피사체 동작·빛·카메라). 기술 지시는 PROMPT_CLOSING 이 붙입니다. */
  var PROMPT_BANK = {
    spring: {
      walk: [
        { ko: '벚꽃이 막 피어난 4월의 공원 산책로를 나란히 천천히 걷는 산책. 바람에 흩날리는 꽃잎이 화면 앞을 스치고, 두 사람의 발걸음이 같은 속도로 맞춰진다.',
          en: 'A gentle spring walk side by side on a park path lined with blooming cherry trees, petals drifting past the lens, footsteps falling into the same rhythm, soft morning sun through the branches.' },
        { ko: '해질 무렵 개나리 담장 아래를 걷는 산책. 낮은 노을빛이 얼굴 옆을 스치고, 팔짱 낀 어깨 너머로 마을 풍경이 천천히 흘러간다.',
          en: 'An early-evening walk along a forsythia hedge, low golden sunset light grazing their faces, a warm close-up on linked arms, quiet village scenery sliding past behind them.' },
        { ko: '오래된 봄 사진이 살아 움직이는 듯한 장면 — 논두렁 길을 걷는 산책, 따뜻하게 바랜 색과 은은한 필름 그레인, 살짝 흔들리는 가정용 카메라 화면.',
          en: 'An old spring photograph coming to life: a walk along a rice-field path, faded warm colors, subtle 16mm grain, slightly unsteady handheld footage as if filmed on a family camcorder.' }
      ],
      fishing: [
        { ko: '봄볕이 잔잔한 저수지 가장자리, 작은 낚시 의자에 나란히 앉아 찌를 바라보는 낚시. 수면에 비친 하늘과 물풀 사이로 잉어가 한 번 튀어 오른다.',
          en: 'Spring fishing on the calm edge of a reservoir, sitting side by side in low chairs watching a float, sky reflected on the water, a carp breaking the surface once, soft breezy afternoon light.' },
        { ko: '민물 낚시의 조용한 순간 — 손끝으로 챔질을 준비하는 클로즈업, 초록 물빛과 새소리, 뒤편 버드나무 그늘.',
          en: 'A quiet close-up of hands readying a rod for a strike on a freshwater bank, green-tinted water, willow shade behind, gentle breeze and birdsong atmosphere.' },
        { ko: '봄날 오후 낚시터의 시네마틱 컷 — 낚싯대 끝이 미세하게 떨리고, 물안개가 낮게 깔린 수면 위로 햇살이 부서진다.',
          en: 'Cinematic spring pond shot: the rod tip trembling slightly, light scattering across a low mist on the water, warm hazy afternoon, shallow depth of field.' }
      ],
      hiking: [
        { ko: '새싹이 돋은 야산 등산로, 가벼운 등산복 차림으로 나란히 오르는 등산. 나뭇가지 사이로 봄 햇살이 내려앉고, 숨이 조금 찬 듯 웃으며 잠시 쉬어 간다.',
          en: 'A gentle spring hike up a low wooded hill in light outdoor jackets, sun falling through new leaves, pausing to catch their breath with a small laugh, a hand reaching out to help.' },
        { ko: '능선에 오른 등산객의 뒷모습, 맞은편 골짜기에 남은 벚꽃과 멀리 보이는 마을. 바람에 옷자락이 흔들린다.',
          en: 'Back view of hikers on a ridge, cherry blossoms lingering in the valley opposite, a village far below, jacket flapping in the wind, wide cinematic landscape.' },
        { ko: '봄 등산의 추억이 살아 움직이는 장면 — 등산 지팡이를 짚고 나무계단을 오르는 모습, 은은한 필름 그레인과 흔들리는 카메라.',
          en: 'A spring hiking memory alive again: climbing wooden steps with a walking stick, gentle film grain, handheld camera bobbing slightly with each step.' }
      ],
      golf: [
        { ko: '연두색 잔디가 살아난 봄 골프장, 카트를 세워 두고 페어웨이를 나란히 걷는 골프. 클럽을 어깨에 걸친 채 이야기를 나누고, 바람에 흰 공이 살짝 흔들린다.',
          en: 'Spring golf on a freshly greened course, walking the fairway side by side while the cart waits behind, clubs over the shoulder, a white ball rocking slightly in the breeze.' },
        { ko: '골프 티샷을 준비하는 클로즈업 — 장갑 낀 손이 그립을 잡고, 눈은 페어웨이 끝을 향한다. 부드러운 오전 햇살과 얕은 심도.',
          en: 'Close-up of a gloved hand settling on the grip before a tee shot, eyes fixed down the fairway, soft morning light, shallow depth of field.' },
        { ko: '봄 골프 라운드의 시네마틱 컷 — 퍼팅 그린 위로 그림자가 길게 드리우고, 공이 홀을 향해 천천히 굴러간다. 잔디 위 이슬이 반짝인다.',
          en: 'Cinematic spring putting green: long shadows across the grass, the ball rolling slowly toward the hole, dew glinting, low camera near the turf.' }
      ],
      swimming: [
        { ko: '햇살이 들어오는 잔잔한 실내 온수풀에서 가볍게 물장구치며 쉬는 수영. 창밖 봄 햇살이 물결에 부서지고, 물소리만 들리는 조용한 오후.',
          en: 'Swimming in a calm, sunlit indoor heated pool, resting at the edge and splashing lightly, spring light from tall windows broken across the rippling water, a quiet afternoon.' },
        { ko: '수영을 마치고 물안경을 벗고 웃는 클로즈업, 젖은 머리카락과 물방울, 뒤로 흐릿한 레인. 물 위로 반사된 빛이 얼굴에 어른거린다.',
          en: 'Close-up of a swimmer taking off goggles and smiling after a swim, wet hair and water droplets, blurred pool lanes behind, reflected light flickering across the face.' },
        { ko: '봄 수영의 추억이 살아 움직이는 장면 — 천천히 자유형으로 나아가는 모습, 물속에서 본 화면과 물 밖 화면이 겹치고 은은한 필름 톤.',
          en: 'A spring swimming memory in motion: a slow freestyle lap, underwater and above-water shots merging, soft film tones, gentle ripples and drifting bubbles.' }
      ]
    },
    summer: {
      walk: [
        { ko: '한낮의 무더위가 살짝 물러간 오후, 짙은 녹음이 우거진 가로수를 따라 걷는 산책. 아이스크림을 나눠 들고, 나뭇잎 사이로 내리쬐는 햇살이 어깨에 얼룩진다.',
          en: 'A summer afternoon walk under heavy green street trees, sharing an ice cream, dappled sunlight through the leaves on their shoulders, heat haze softly shimmering.' },
        { ko: '해 질 무렵 강변을 걷는 산책 — 부채 대신 손을 잡고, 멀리 도시의 불빛이 하나둘 켜진다. 노을이 물 위에 길게 늘어진다.',
          en: 'An evening riverside walk at golden hour, holding hands instead of fans, city lights switching on one by one, long sunset reflection on the water, warm humid air.' },
        { ko: '여름 산책의 추억이 살아 움직이는 장면 — 뙤약볕 아래 양산을 함께 쓰고 걷는 모습, 살짝 흔들리는 화면과 은은한 필름 그레인.',
          en: 'A summer walk memory alive again: walking together under one parasol in bright sun, slightly bobbing handheld frame, gentle film grain, bright washed highlights.' }
      ],
      fishing: [
        { ko: '초록 물빛이 짙은 저수지, 파라솔 그늘 아래에서 나란히 낚싯대를 드리우는 낚시. 매미 소리와 물수제비, 땀을 닦아 주는 손.',
          en: 'Summer fishing under a parasol on a deep green reservoir, rods propped side by side, cicadas, ripples from a skipped stone, a hand wiping sweat from a brow.' },
        { ko: '낚시 중 물가에 앉아 발을 담그고 있는 클로즈업 — 시원한 물줄기, 젖은 모래, 낚싯대는 옆에 세워 두었다. 강한 햇살과 물 반사광.',
          en: 'Close-up of feet dangling into cool water during a fishing break, wet sand, the rod propped beside them, hard summer sunlight and bouncing reflections.' },
        { ko: '여름 밤 낚시의 시네마틱 컷 — 작은 랜턴 불빛과 수면 위 별 반사, 낚싯대 끝에 달린 방울이 조용히 흔들린다.',
          en: 'Cinematic summer night fishing: a small lantern glow, stars reflected on still water, a bell on the rod tip swaying quietly, deep blue hour tones.' }
      ],
      hiking: [
        { ko: '초록이 짙은 계곡 등산로를 오르는 등산, 물소리가 들리는 바위에 잠시 앉아 발을 담근다. 땀에 젖은 등과 시원한 계곡물.',
          en: 'A summer hike up a green valley trail, resting on a boulder with feet in the stream, sweat-soaked shirts and cool flowing water, lush undergrowth.' },
        { ko: '등산 중 정상 부근 능선, 구름이 낮게 흘러가고 능선을 따라 걷는 두 사람의 실루엣. 쨍한 여름 하늘.',
          en: 'Near the summit ridge mid-hike, low clouds drifting by, silhouettes walking along the ridge line against a hard blue summer sky, wind pulling at their hats.' },
        { ko: '여름 등산의 추억이 살아 움직이는 장면 — 나무 그늘에 앉아 김밥을 나눠 먹는 모습, 부채질하는 손, 은은한 필름 그레인.',
          en: 'A summer hiking memory in motion: sitting in tree shade sharing gimbap, a hand fanning, gentle film grain, warm bright highlights.' }
      ],
      golf: [
        { ko: '짙은 녹색 페어웨이, 양산 모자를 눌러쓰고 카트를 타고 이동하는 여름 골프. 땀을 닦고 서로 웃으며 다음 홀을 향한다.',
          en: 'Summer golf on a deep green fairway, wide-brim hats, riding a cart to the next hole, wiping sweat and laughing, strong sunlight and crisp shadows.' },
        { ko: '골프 퍼팅 라인을 살피며 허리 숙여 그린을 읽는 클로즈업 — 잔디 위 그림자, 클럽 헤드의 작은 반짝임.',
          en: 'Close-up reading a putt, bent low over the green, a sharp shadow on the grass, a glint on the club head, heat shimmer in the distance.' },
        { ko: '여름 골프 라운드의 시네마틱 컷 — 클럽하우스 테라스에서 시원한 음료를 나눠 마시는 휴식, 나무 그늘과 긴 오후 햇살.',
          en: 'Cinematic summer golf break: sharing cold drinks on the clubhouse terrace, tree shade and long late-afternoon light, relaxed laughter.' }
      ],
      swimming: [
        { ko: '짙푸른 바닷물에 몸을 담그고 파도에 몸을 맡긴 수영. 물 밖으로 올라와 웃으며 머리를 털고, 젖은 어깨에 햇살이 부서진다.',
          en: 'Swimming in deep blue sea water, floating with the waves, coming up laughing and shaking off wet hair, sun scattering across wet shoulders.' },
        { ko: '수영하는 모습을 물속에서 본 시네마틱 컷 — 물결을 가르며 헤엄치고, 위에서 내려오는 빛줄기와 기포, 느린 슬로 모션.',
          en: 'Underwater cinematic shot of a swimmer cutting through the water, light shafts from above and rising bubbles, slow motion, deep blue-green tones.' },
        { ko: '여름 수영의 추억이 살아 움직이는 장면 — 얕은 물에서 물장구치며 노는 모습, 파도 소리, 은은한 필름 톤과 흔들리는 카메라.',
          en: 'A summer swimming memory alive again: playing in the shallows and splashing, surf sound, soft film tones, handheld camera rocking gently.' }
      ]
    },
    autumn: {
      walk: [
        { ko: '단풍이 붉게 물든 산책로, 낙엽을 밟으며 나란히 걷는 산책. 발밑에서 바스락거리는 소리, 손에 든 커피잔에서 김이 피어오른다.',
          en: 'An autumn walk on a maple-lined path, stepping through fallen leaves, crisp rustle underfoot, steam rising from a paper cup in hand, low golden sunlight.' },
        { ko: '코스모스가 핀 논둑길을 걷는 산책, 바람에 꽃이 물결치고 파란 가을 하늘이 높다. 뒤에서 따라가는 카메라.',
          en: 'A walk along a cosmos-lined field path, flowers rippling in the wind, a high clear autumn sky, camera following from behind at walking pace.' },
        { ko: '가을 산책의 추억이 살아 움직이는 장면 — 은행잎이 흩날리는 길을 걷는 모습, 따뜻하게 바랜 색과 은은한 필름 그레인.',
          en: 'An autumn walk memory alive again: walking a path of falling ginkgo leaves, faded warm colors, gentle grain, soft overcast light.' }
      ],
      fishing: [
        { ko: '고요한 가을 저수지, 낚싯대를 드리우고 앉아 붉은 산을 바라보는 낚시. 수면에 단풍이 거꾸로 비치고, 보온병에서 김이 오른다.',
          en: 'Quiet autumn fishing at a reservoir, rods out, looking at the red hills, foliage mirrored upside down on the still water, steam rising from a thermos.' },
        { ko: '해 질 무렵 낚시 중, 낚싯대 끝에 물안개가 피어오르는 클로즈업. 손끝에 전해지는 미세한 떨림.',
          en: 'Close-up of the rod tip at sunset, mist rising off the water, the faintest tremor reaching the hand, warm backlight, shallow depth of field.' },
        { ko: '가을 낚시의 시네마틱 컷 — 낙엽이 물 위를 떠다니고, 두 사람의 실루엣이 노을에 길게 드리운다.',
          en: 'Cinematic autumn fishing: leaves drifting on the water, two silhouettes stretched long in the sunset, slow camera push across the bank.' }
      ],
      hiking: [
        { ko: '단풍이 절정인 산길을 오르는 등산, 붉고 노란 나무 사이로 길이 이어진다. 잠시 멈춰 숨을 고르며 능선 너머를 바라본다.',
          en: 'Hiking a mountain trail at peak foliage, the path winding through red and yellow trees, pausing for breath to look beyond the ridge, crisp autumn air.' },
        { ko: '가을 등산길, 억새가 흔들리는 능선을 걷는 클로즈업 — 손에 든 등산 지팡이와 흔들리는 억새, 황금빛 오후 햇살.',
          en: 'Close-up walking a silver-grass ridge on an autumn hike, a walking stick in hand, grass swaying, golden late-afternoon light and drifting seeds.' },
        { ko: '가을 등산의 추억이 살아 움직이는 장면 — 낙엽을 밟으며 내려오는 나무계단, 살짝 흔들리는 필름 그레인 카메라.',
          en: 'An autumn hike memory in motion: coming down wooden steps through fallen leaves, slightly unsteady film-grain camera, muted warm tones.' }
      ],
      golf: [
        { ko: '붉고 노란 단풍나무가 둘러싼 선선한 가을 페어웨이, 길게 드리운 오후 햇살 아래 나란히 걷는 골프. 클럽을 어깨에 걸치고 이야기를 나눈다.',
          en: 'Autumn golf on a fairway ringed with red and yellow maples, walking side by side in long afternoon sunlight, clubs resting on shoulders, easy conversation.' },
        { ko: '골프 티샷 순간의 시네마틱 컷 — 클럽이 공을 스치는 순간, 낙엽이 바람에 날리고 공이 하늘로 솟는다. 느린 슬로 모션.',
          en: 'Cinematic tee shot in slow motion: the club sweeping through the ball, leaves lifting in the wind, the ball rising against a clear autumn sky.' },
        { ko: '가을 골프 라운드의 추억이 살아 움직이는 장면 — 그린에서 서로 손을 내밀어 악수하는 모습, 따뜻하게 바랜 필름 톤.',
          en: 'A memory of an autumn round alive again: shaking hands on the green, faded warm film tones, soft backlight through the trees.' }
      ],
      swimming: [
        { ko: '선선한 가을 오후, 햇살이 들어오는 실내 수영장에서 천천히 수영. 물 밖으로 나와 타월을 두르고 창밖 단풍을 바라본다.',
          en: 'Swimming slowly in a sunlit indoor pool on a cool autumn afternoon, climbing out, wrapping a towel, looking at the maples outside the window.' },
        { ko: '수영장 물 위로 비친 붉은 단풍과 흔들리는 물결의 클로즈업, 손끝이 물을 가르는 소리.',
          en: 'Close-up of red autumn foliage reflected on rippling pool water, fingertips cutting the surface, quiet echo of the indoor hall.' },
        { ko: '가을 수영의 추억이 살아 움직이는 장면 — 온천풀에서 어깨까지 담그고 나란히 앉은 모습, 피어오르는 김이 은은한 필름 톤으로.',
          en: 'An autumn pool memory in motion: sitting shoulder-deep side by side in a warm spring pool, steam rising, soft muted film tones.' }
      ]
    },
    winter: {
      walk: [
        { ko: '눈이 소복이 쌓인 골목길을 나란히 걷는 산책. 두꺼운 패딩과 목도리, 발자국이 나란히 남고 입김은 하얗게 피어오른다.',
          en: 'A winter walk side by side down a snow-covered lane, thick padded coats and scarves, paired footprints left behind, white breath in the cold air.' },
        { ko: '눈 내리는 저녁, 가로등 불빛 아래를 걷는 산책. 눈송이가 빛을 받아 반짝이고, 장갑 낀 손이 맞닿는다.',
          en: 'An evening walk in falling snow under streetlamps, flakes glittering in the light, gloved hands touching, warm window glow in the background.' },
        { ko: '겨울 산책의 추억이 살아 움직이는 장면 — 눈길을 걷다 미끄러질 듯 서로를 붙잡는 순간, 은은한 필름 그레인.',
          en: 'A winter walk memory alive again: a near-slip on the icy path and catching each other, soft film grain, cold blue shadows and warm skin tones.' }
      ],
      fishing: [
        { ko: '고요한 겨울 호숫가, 두꺼운 패딩과 목도리 차림으로 낚싯대를 드리우는 낚시. 보온병에서 따뜻한 김이 피어오르고, 호숫가는 얼음이 얼어 있다.',
          en: 'Quiet winter fishing on a frozen lake shore, thick padded coats and scarves, rods out, warm steam rising from a thermos, thin ice at the edge, pale low sun.' },
        { ko: '장갑을 벗고 손을 호호 불며 낚시줄을 당기는 클로즈업, 호숫가 눈 위의 얕은 발자국.',
          en: 'Close-up of bare hands cupped and blown warm while tightening the line, shallow footprints in the snow along the bank, frosty breath.' },
        { ko: '겨울 낚시의 시네마틱 컷 — 얼음 구멍 위로 낮은 겨울 햇살, 낚싯대 그림자가 눈 위에 길게 늘어진다.',
          en: 'Cinematic winter fishing: low winter sun over an ice hole, the shadow of the rod stretched long across the snow, hushed blue-white tones.' }
      ],
      hiking: [
        { ko: '눈 덮인 겨울 산길을 오르는 등산, 아이젠을 찬 발이 눈을 밟는다. 나뭇가지에 얹힌 눈이 바람에 흩날린다.',
          en: 'A winter hike up a snow-covered trail, crampons biting into the snow, powder blowing off the branches in the wind, clear cold light.' },
        { ko: '겨울 등산 중 능선에 서서 하얀 산줄기를 바라보는 뒷모습, 목도리 끝이 바람에 흔들린다. 맑고 차가운 하늘.',
          en: 'Back view standing on a ridge mid-winter-hike facing white mountain ranges, scarf ends flapping, crisp cold sky, wide cinematic landscape.' },
        { ko: '겨울 등산의 추억이 살아 움직이는 장면 — 산장에서 따뜻한 차를 나눠 마시는 휴식, 김이 오르는 잔과 은은한 필름 톤.',
          en: 'A winter hike memory in motion: a rest at a mountain shelter sharing hot tea, steam curling from cups, muted film tones and soft indoor light.' }
      ],
      golf: [
        { ko: '서리가 내린 겨울 골프장, 두꺼운 옷을 입고 페어웨이를 걷는 골프. 잔디는 누렇게 마르고 공기는 맑고 차갑다.',
          en: 'Winter golf on a frosted course, walking the fairway in heavy layers, pale dormant grass, cold clear air, visible breath.' },
        { ko: '겨울 골프 라운드의 클로즈업 — 장갑 낀 손으로 클럽을 잡고, 공은 서리 위에 놓여 있다. 낮은 겨울 햇살.',
          en: 'Winter golf close-up: gloved hands on the grip, the ball resting on frost, low angled winter sun, long thin shadows.' },
        { ko: '겨울 골프의 시네마틱 컷 — 클럽하우스 창가에서 따뜻한 음료를 나누는 휴식, 창밖으로 눈 내리는 코스.',
          en: 'Cinematic winter golf break: warm drinks by the clubhouse window, snow falling on the course outside, warm interior against cold blue light.' }
      ],
      swimming: [
        { ko: '창밖에 눈이 내리는 실내 온수풀에서 천천히 수영. 김이 피어오르는 물 위로 두 사람이 나란히 헤엄친다.',
          en: 'Swimming slowly in a warm indoor pool while snow falls outside the windows, steam rising off the water, two swimmers gliding side by side.' },
        { ko: '수영을 마치고 물에서 나와 어깨를 담그고 앉아 이야기를 나누는 클로즈업, 젖은 머리카락과 창밖 눈빛.',
          en: 'Close-up after a swim, sitting shoulder-deep at the pool edge talking, wet hair, cold white light from the snowy window behind, warm steam.' },
        { ko: '겨울 수영의 추억이 살아 움직이는 장면 — 물장구 소리와 반사된 빛, 은은한 필름 그레인과 느린 슬로 모션.',
          en: 'A winter pool memory in motion: splashing and reflected ripples, gentle film grain, slow motion, warm water against cold window light.' }
      ]
    }
  };

  /* 반려동물 추모관 — 계절별 프리셋마다 세 가지 장면 */
  var PROMPT_BANK_PET = {
    spring: {
      'park-walk': [
        { ko: '벚꽃이 핀 공원 잔디길을 리드줄을 느슨히 하고 함께 걷는 모습, 코를 바닥에 대고 냄새를 맡으며 한 발 앞서 간다.',
          en: 'A spring walk in a blossom-filled park, leash loose, nose to the ground sniffing every scent, trotting a step ahead, petals on the path.' },
        { ko: '해질 무렵 공원 벤치 옆, 무릎에 올라와 숨을 고르는 모습. 노을빛이 털에 부드럽게 번진다.',
          en: 'Dusk in the park beside a bench, resting on a lap to catch its breath, sunset light glowing softly through the fur, slow close-up.' },
        { ko: '오래된 봄 사진이 살아 움직이는 듯한 장면 — 공원 입구에서 꼬리를 흔들며 달려오는 모습, 은은한 필름 그레인.',
          en: 'An old spring photo coming to life: sprinting toward the camera at the park gate, tail wagging, soft 16mm grain and faded color.' }
      ],
      'ball-play': [
        { ko: '봄 햇살 아래 공원 잔디밭에서 공을 던지고 달려가 물어오는 공놀이. 흙 묻은 앞발과 신난 표정.',
          en: 'Playing ball on spring grass, the throw, the sprint, the proud retrieve, muddy paws and a delighted face, bright soft daylight.' },
        { ko: '공을 물고 돌아와 자랑하듯 앉아 있는 클로즈업, 헥헥거리는 숨과 흔들리는 꼬리.',
          en: 'Close-up sitting proudly with the ball in its mouth, panting and tail sweeping the grass, shallow depth of field.' },
        { ko: '봄날 공놀이의 시네마틱 컷 — 점프해 공을 잡는 순간의 느린 슬로 모션, 흩날리는 꽃잎.',
          en: 'Cinematic slow motion of a mid-air catch, petals scattering, spring light flaring behind the silhouette.' }
      ],
      'garden-sniff': [
        { ko: '마당 꽃밭 사이로 코를 묻고 냄새를 맡는 모습, 코끝에 노란 꽃가루가 묻는다. 따뜻한 봄 오후.',
          en: 'Sniffing through a spring flower bed, nose dusted with yellow pollen, warm afternoon light, soft breeze moving the petals.' },
        { ko: '꽃밭 옆에 엎드려 꽃을 바라보는 클로즈업, 낮게 깔린 햇살과 얕은 심도.',
          en: 'Close-up lying beside the flower bed gazing at the blooms, low warm sunlight, shallow depth of field, fur rimmed with light.' },
        { ko: '봄날 오후의 시네마틱 컷 — 꽃잎이 코끝에 내려앉는 순간, 느린 클로즈업과 은은한 필름 톤.',
          en: 'Cinematic spring moment: a petal landing on the nose, slow close-up, soft film tones, gentle breeze.' }
      ],
      'sun-nap': [
        { ko: '봄 햇살이 드는 마루에서 몸을 말고 자는 낮잠, 숨소리에 따라 등이 천천히 오르내린다.',
          en: 'A nap curled up on a sunlit wooden porch, back rising and falling slowly with each breath, warm spring light.' },
        { ko: '창가 햇살 아래 늘어진 앞발과 감긴 눈의 클로즈업, 빛에 비친 잔털.',
          en: 'Close-up of a stretched front paw and closed eyes in window light, backlit fur glowing, dust motes drifting.' },
        { ko: '낮잠의 시네마틱 컷 — 꿈꾸는 듯 다리가 살짝 떨리고, 커튼이 바람에 흔들리며 빛이 옮겨간다.',
          en: 'Cinematic nap scene: legs twitching in a dream, curtain swaying, a patch of light slowly crossing the floor.' }
      ]
    },
    summer: {
      'beach-run': [
        { ko: '여름 바닷가 모래사장을 물보라를 일으키며 달리는 모습, 파도가 발끝을 적신다. 쨍한 햇살.',
          en: 'Running flat out along a summer beach, spray kicking up, waves washing over the paws, hard bright sunlight and blue sea.' },
        { ko: '달리다 멈춰 파도를 바라보는 클로즈업, 젖은 털과 반짝이는 물방울.',
          en: 'Close-up stopping to face the surf, wet fur and glittering droplets, sun flare over the water.' },
        { ko: '여름 바닷가의 시네마틱 컷 — 노을 진 해변을 달리는 실루엣, 느린 슬로 모션과 긴 그림자.',
          en: 'Cinematic sunset beach run, silhouetted against the sea, slow motion, long shadows on wet sand.' }
      ],
      'water-play': [
        { ko: '얕은 계곡물에서 앞발로 물장구를 치는 물놀이, 튀는 물방울에 햇살이 부서진다.',
          en: 'Playing in a shallow stream, splashing with front paws, sunlight bursting through the spray, green summer shade.' },
        { ko: '물에서 나와 몸을 터는 순간의 슬로 모션, 물방울이 사방으로 흩어진다.',
          en: 'Slow motion shake-off at the water edge, droplets flying in a halo, bright summer backlight.' },
        { ko: '여름 물놀이의 시네마틱 컷 — 물속에 코를 담그고 첨벙대는 모습, 반사된 빛과 물결.',
          en: 'Cinematic summer water play: nose dipping under, paddling and splashing, reflections rippling across the surface.' }
      ],
      'shade-rest': [
        { ko: '큰 나무 그늘 아래 엎드려 혀를 내밀고 쉬는 모습, 나뭇잎 사이로 얼룩진 햇살이 등을 스친다.',
          en: 'Resting in deep tree shade with tongue out, dappled light drifting across the back, cicadas in the background, hot summer air.' },
        { ko: '시원한 마루에 배를 대고 늘어진 클로즈업, 선풍기 바람에 잔털이 흔들린다.',
          en: 'Close-up sprawled belly-down on a cool wooden floor, fur moving in the fan breeze, soft indoor shade.' },
        { ko: '여름 오후의 시네마틱 컷 — 그늘과 햇빛의 경계에 누워 한 발만 햇살에 내놓은 모습.',
          en: 'Cinematic summer afternoon: lying on the border of shade and sun with one paw in the light, slow push-in.' }
      ],
      'night-walk': [
        { ko: '여름밤 골목을 걷는 밤 산책, 가로등 불빛 아래 그림자가 길게 늘어진다. 매미 소리와 부채 소리.',
          en: 'A summer night walk down a quiet lane, long shadows under streetlights, distant cicadas, warm humid air.' },
        { ko: '발밑을 비추는 손전등 불빛, 밤풀 냄새를 맡는 클로즈업.',
          en: 'Close-up sniffing night grass in the beam of a flashlight, moths circling the light, dark blue tones.' },
        { ko: '여름밤의 시네마틱 컷 — 달빛 아래 나란히 걷는 뒷모습, 흔들리는 리드줄과 은은한 필름 그레인.',
          en: 'Cinematic summer night: walking away together under moonlight, leash swinging, gentle film grain, deep indigo palette.' }
      ]
    },
    autumn: {
      'leaf-catch': [
        { ko: '가을 낙엽이 흩날리는 마당에서 낙엽을 쫓아 뛰어오르는 모습, 발밑에서 바스락거린다.',
          en: 'Chasing falling leaves in an autumn yard, leaping after them, rustle underfoot, warm low sunlight and golden foliage.' },
        { ko: '낙엽 더미에 파묻혀 코만 내민 클로즈업, 낙엽이 머리에 얹힌다.',
          en: 'Close-up buried in a leaf pile with only the nose out, a leaf stuck on the head, warm amber light.' },
        { ko: '가을 낙엽놀이의 시네마틱 컷 — 공중으로 흩뿌려진 낙엽 사이를 지나는 느린 슬로 모션.',
          en: 'Cinematic slow motion through a burst of tossed leaves, golden backlight, dust and seeds in the air.' }
      ],
      fetch: [
        { ko: '단풍 든 공원 잔디에서 공을 물어오는 모습, 숨이 차 헥헥거리며 자랑스럽게 앉는다.',
          en: 'Fetch on a maple-lined park lawn, returning with the ball, panting proudly and sitting, crisp autumn light.' },
        { ko: '공을 내밀며 손을 톡 치는 클로즈업, 코끝과 눈빛이 반짝인다.',
          en: 'Close-up nudging the ball with a nose toward a hand, bright eyes, shallow focus, warm skin and fur tones.' },
        { ko: '가을 공놀이의 시네마틱 컷 — 낮게 깔린 오후 햇살 속으로 공이 날아가고 뒤따라 달리는 그림자.',
          en: 'Cinematic autumn afternoon: the ball arcing into low sunlight, the pet running after it, long shadows on the grass.' }
      ],
      'trail-walk': [
        { ko: '단풍이 든 산책로를 앞장서 걷는 모습, 낙엽을 밟으며 가끔 뒤돌아 주인을 확인한다.',
          en: 'Walking ahead on an autumn trail, stepping through leaves, glancing back to check on its person, red and yellow canopy above.' },
        { ko: '산책로 벤치에 나란히 앉아 쉬는 클로즈업, 바람에 털이 흔들린다.',
          en: 'Close-up resting together on a trail bench, fur ruffled by the wind, soft overcast autumn light.' },
        { ko: '가을 산책로의 시네마틱 컷 — 낙엽이 흩날리는 길을 뒤에서 따라가는 카메라, 따뜻하게 바랜 색.',
          en: 'Cinematic trail walk from behind, leaves blowing across the path, faded warm color grade, gentle handheld motion.' }
      ],
      'blanket-nap': [
        { ko: '가을 오후 창가에서 담요를 덮고 자는 낮잠, 창밖으로 단풍이 보인다.',
          en: 'An autumn afternoon nap under a blanket by the window, maples visible outside, warm indoor light.' },
        { ko: '담요 끝을 물고 자는 클로즈업, 규칙적인 숨소리와 감긴 눈.',
          en: 'Close-up asleep holding the edge of the blanket, slow breathing, closed eyes, soft window light.' },
        { ko: '가을 낮잠의 시네마틱 컷 — 담요 속에서 몸을 웅크린 채 빛이 천천히 옮겨가는 장면.',
          en: 'Cinematic autumn nap: curled inside the blanket as a patch of light travels slowly across the room.' }
      ]
    },
    winter: {
      'snow-play': [
        { ko: '눈 쌓인 마당에서 눈을 파헤치며 뛰는 모습, 코끝에 눈이 묻고 입김은 하얗다.',
          en: 'Playing in a snow-covered yard, digging and bounding, snow on the nose, white breath in the cold air, soft overcast light.' },
        { ko: '눈 위에 배를 대고 미끄러지는 클로즈업, 눈송이가 털에 내려앉는다.',
          en: 'Close-up sliding belly-down across fresh snow, flakes settling on the fur, crisp white tones.' },
        { ko: '겨울 눈밭의 시네마틱 컷 — 눈발이 흩날리는 속을 달리는 실루엣, 파란 그림자와 느린 슬로 모션.',
          en: 'Cinematic winter run through falling snow, blue shadows, slow motion, breath and powder in the air.' }
      ],
      'warm-blanket': [
        { ko: '전기장판 위 담요 속에 파묻혀 자는 모습, 창밖엔 눈이 내린다.',
          en: 'Buried in a blanket on a warm heated mat, asleep, snow falling outside the window, cozy indoor glow.' },
        { ko: '담요에서 코만 내밀고 밖을 보는 클로즈업, 창가의 차가운 빛과 대비되는 따뜻한 실내.',
          en: 'Close-up with only the nose out of the blanket, warm interior light against cold blue window light.' },
        { ko: '겨울 저녁의 시네마틱 컷 — 담요 위로 손이 조용히 쓰다듬고, 잔털 사이로 빛이 번진다.',
          en: 'Cinematic winter evening: a hand stroking gently over the blanket, light blooming through the fur, slow close-up.' }
      ],
      'indoor-fetch': [
        { ko: '거실에서 공을 굴리면 달려가 물어오는 집 안 공놀이, 러그가 밀린다. 바깥은 눈.',
          en: 'Indoor fetch in the living room, the rug sliding with each turn, snow visible beyond the window, warm lamp light.' },
        { ko: '공을 앞발로 누르고 기다리는 클로즈업, 꼬리가 살랑인다.',
          en: 'Close-up holding the ball under a paw, waiting, tail sweeping, warm low lamp light.' },
        { ko: '겨울 실내 놀이의 시네마틱 컷 — 공중으로 뜬 공을 잡는 순간, 낮은 카메라와 은은한 실내 조명.',
          en: 'Cinematic indoor catch mid-air, low camera angle, soft lamp glow and snowy window behind.' }
      ],
      'short-walk': [
        { ko: '눈 그친 아침, 두꺼운 패딩을 입고 짧게 동네를 도는 산책, 발자국이 눈 위에 남는다.',
          en: 'A short walk around the neighborhood after snow, thick coats on, fresh footprints behind, pale morning light.' },
        { ko: '눈 위에 앉아 잠시 쉬어가는 클로즈업, 목도리 자락에 코를 묻는다.',
          en: 'Close-up sitting in the snow to rest, nose tucked into a scarf end, frosty breath, soft daylight.' },
        { ko: '겨울 산책의 시네마틱 컷 — 눈 쌓인 골목을 뒤에서 따라가는 카메라, 따뜻한 가로등 불빛.',
          en: 'Cinematic winter lane walk from behind, warm streetlamp glow on snow, gentle handheld pace.' }
      ]
    }
  };

  /* 직접 입력한 활동 — {a} 자리에 입력한 활동명이 들어갑니다. */
  var PROMPT_CUSTOM = {
    spring: [
      { ko: '{a}의 시간 — 봄 햇살이 드는 창가, 준비하는 손길과 기다리는 표정이 번갈아 담긴다. 손끝에 남은 온기와 낮은 웃음소리.',
        en: 'A spring afternoon spent on {a}, warm sunlight through a window, hands at work, patient smiles, small everyday details in close-up.' },
      { ko: '{a}를 함께하던 봄날 — 바람에 커튼이 흔들리는 방 안, 서로의 어깨에 기대어 웃는 순간.',
        en: 'A spring day of {a} together, curtain drifting in the breeze, leaning shoulder to shoulder and laughing, soft window light.' },
      { ko: '{a}의 추억이 살아 움직이는 장면 — 오래된 봄 사진처럼 따뜻하게 바랜 색과 은은한 필름 그레인.',
        en: 'A memory of {a} coming to life like an old spring photograph, faded warm tones, gentle film grain, natural lifelike motion.' }
    ],
    summer: [
      { ko: '{a}의 시간 — 여름 오후, 반쯤 열린 창과 선풍기 바람, 웃음소리와 손놀림이 겹친다.',
        en: 'A summer afternoon of {a}, window half open, fan breeze, laughter and busy hands overlapping, bright warm light.' },
      { ko: '{a}를 함께하던 여름날 — 해 질 무렵 테라스, 땀을 닦으며 나눠 마시는 시원한 음료.',
        en: 'A summer evening of {a} on a terrace, wiping sweat, sharing a cold drink, sunset glow and warm air.' },
      { ko: '{a}의 추억이 살아 움직이는 장면 — 여름 사진이 움직이기 시작한 듯한 실사 질감과 자연스러운 움직임.',
        en: 'A summer memory of {a} in motion, a photograph starting to move, realistic textures, natural movement, soft film grain.' }
    ],
    autumn: [
      { ko: '{a}의 시간 — 선선한 가을 오후, 창밖 단풍과 방 안의 잔잔한 대화.',
        en: 'A cool autumn afternoon of {a}, maples outside the window, quiet conversation indoors, low golden light.' },
      { ko: '{a}를 함께하던 가을날 — 마당에 앉아 차를 나누고, 바람에 낙엽이 흩날린다.',
        en: 'An autumn day of {a} in the yard, tea shared between chairs, leaves blowing past, warm backlight.' },
      { ko: '{a}의 추억이 살아 움직이는 장면 — 따뜻하게 바랜 필름 톤과 부드러운 핸드헬드 카메라.',
        en: 'A memory of {a} alive again, warm faded film tones, gentle handheld camera, dust in the light.' }
    ],
    winter: [
      { ko: '{a}의 시간 — 눈 내리는 창가의 따뜻한 방, 손끝에서 피어오르는 김과 낮은 웃음소리.',
        en: 'A winter day of {a} in a warm room by a snowy window, steam rising from a cup, low laughter, cozy lamp light.' },
      { ko: '{a}를 함께하던 겨울밤 — 담요를 나눠 덮고 나란히 앉아 이야기를 나눈다.',
        en: 'A winter night of {a}, sharing a blanket, sitting close and talking, cold blue window light against warm interior.' },
      { ko: '{a}의 추억이 살아 움직이는 장면 — 겨울 사진 속 온기가 살아나는 듯한 실사 질감과 느린 움직임.',
        en: 'A winter memory of {a} coming alive, warmth returning to an old photograph, realistic texture, slow natural motion.' }
    ]
  };

  /* 계절만 알고 활동을 아직 고르지 않았을 때 */
  var PROMPT_FALLBACK = {
    spring: [
      { ko: '봄 햇살이 부드럽게 스며드는 마당, 함께 나란히 앉아 웃는 모습.',
        en: 'A quiet yard with soft spring sunlight, sitting side by side and smiling, gentle breeze in the leaves.' },
      { ko: '벚꽃이 흩날리는 오후, 어깨를 맞대고 걷는 뒷모습과 낮은 노을빛.',
        en: 'A spring afternoon of drifting blossoms, walking shoulder to shoulder seen from behind, low golden light.' },
      { ko: '오래된 봄 사진이 살아 움직이는 듯한 장면, 따뜻하게 바랜 색과 은은한 필름 그레인.',
        en: 'An old spring photograph starting to move, faded warm colors, gentle film grain, natural lifelike motion.' }
    ],
    summer: [
      { ko: '짙은 녹음이 우거진 마당에서 나란히 앉아 쉬는 여름 오후, 나뭇잎 사이로 햇살이 얼룩진다.',
        en: 'A summer afternoon resting side by side in a green yard, dappled sunlight through the leaves, warm humid air.' },
      { ko: '해 질 무렵 강변을 걷는 뒷모습, 물 위로 노을이 길게 늘어진다.',
        en: 'Walking along a riverside at dusk seen from behind, a long sunset reflection on the water.' },
      { ko: '여름 사진이 살아 움직이는 듯한 장면, 밝게 바랜 색과 은은한 필름 그레인.',
        en: 'A summer photograph coming to life, bright washed colors, gentle film grain, natural lifelike motion.' }
    ],
    autumn: [
      { ko: '단풍이 든 마당에 나란히 앉아 차를 나누는 가을 오후, 낙엽이 바람에 흩날린다.',
        en: 'An autumn afternoon sharing tea in a maple-lined yard, leaves blowing past, warm low sunlight.' },
      { ko: '낙엽이 쌓인 길을 걷는 뒷모습과 길게 드리운 그림자.',
        en: 'Walking a leaf-covered path seen from behind, long stretched shadows, crisp autumn air.' },
      { ko: '가을 사진이 살아 움직이는 듯한 장면, 따뜻하게 바랜 색과 은은한 필름 그레인.',
        en: 'An autumn photograph coming to life, faded warm colors, gentle film grain, soft backlight.' }
    ],
    winter: [
      { ko: '눈 내리는 창가의 따뜻한 방, 나란히 앉아 김이 오르는 차를 나눈다.',
        en: 'A warm room by a snowy window, sitting side by side sharing hot tea, steam rising, cozy lamp light.' },
      { ko: '눈 쌓인 골목을 걷는 뒷모습, 가로등 불빛과 나란한 발자국.',
        en: 'Walking a snow-covered lane seen from behind, streetlamp glow and paired footprints, white breath.' },
      { ko: '겨울 사진이 살아 움직이는 듯한 장면, 차가운 푸른 빛과 은은한 필름 그레인.',
        en: 'A winter photograph coming to life, cold blue shadows, gentle film grain, natural lifelike motion.' }
    ]
  };

  /* 장면마다 다른 카메라·조명 지시 — AI 영상 툴이 잘 알아듣는 기술 문장 */
  var PROMPT_CLOSING = {
    ko: [
      '카메라는 천천히 옆으로 이동하고, 부드러운 자연광과 얕은 피사계 심도, 35mm 필름 같은 실사 색감, 자연스러운 움직임. 5~10초, 16:9, 글자나 자막·워터마크는 넣지 않기.',
      '따뜻한 빛 번짐과 은은한 필름 그레인, 인물의 표정을 따라가는 느린 클로즈업, 자연스러운 호흡과 움직임. 5~10초, 16:9, 자막 없음, 워터마크 없음.',
      '가정용 캠코더처럼 살짝 흔들리는 핸드헬드 화면, 실사 질감과 자연스러운 움직임, 영화 같은 색보정. 5~10초, 16:9, 글자·자막·워터마크 없음.'
    ],
    en: [
      'Slow lateral camera move, soft natural light, shallow depth of field, 35mm film look, cinematic color grading, realistic natural motion. 5 to 10 seconds, 16:9, no text, no subtitles, no watermark.',
      'Warm lens bloom, subtle film grain, slow push-in close-up following the faces, natural breathing and movement, lifelike skin tones. 5 to 10 seconds, 16:9, no text, no watermark.',
      'Handheld camera with a gentle drift like a family camcorder, photorealistic texture, natural lifelike movement, cinematic grade. 5 to 10 seconds, 16:9, no text, no captions, no watermark.'
    ]
  };

  var S = {
    lang: 'ko',
    mode: 'local',            // 'server' | 'local'
    config: { sandbox: true, demoAuth: true, maxUploadMb: 100, premiumPricePi: 1 },
    piReady: false,
    token: null,              // Pi accessToken
    user: null,               // { uid, username, demo }
    premium: false,
    view: 'welcome',
    navTab: 'home',           // 하단 탭바 활성 탭: 'home' | 'garden' | 'settings'
    memorialId: null,
    memorial: null,
    memories: [],
    guestbook: [],
    tab: 'timeline',
    listings: [],
    todayMemory: null,
    pendingFiles: [],
    seasonal: [],
    seasonalFilter: 'all',
    seasonDraft: null,
    aiPrompt: {},             // loc('hub'|'sheet') 별 추천 프롬프트 상태
    aiSiteDraft: { name: '', url: '' },
    aiSiteError: ''
  };

  var mediaUrls = {};
  var TOKEN_KEY = 'pfm.token';
  var UID_KEY = 'pfm.uid';
  var LANG_KEY = 'pfm.lang';
  var LS_KEY = 'pfm.local.v1';
  var AI_SITES_KEY = 'pfm.aisites.v1';   // 내가 쓰는 AI 사이트(이 기기에 저장)
  var MAX_CUSTOM_SITES = 5;

  var el = {};
  var t = function (key, vars) { return I18N.t(S.lang, key, vars); };

  /* ───────────────── 유틸 ───────────────── */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(prefix) {
    return (prefix || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function fmtDate(value, withDay) {
    if (!value) return '—';
    var d = new Date(value.length <= 10 ? value + 'T00:00:00' : value);
    if (isNaN(d.getTime())) return String(value);
    try {
      var opts = withDay === false
        ? { year: 'numeric', month: 'long' }
        : { year: 'numeric', month: 'long', day: 'numeric' };
      return new Intl.DateTimeFormat(S.lang, opts).format(d);
    } catch (e) { return String(value).slice(0, 10); }
  }
  function fmtDateTime(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(S.lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    } catch (e) { return String(value).slice(0, 16).replace('T', ' '); }
  }
  function escapeHtmlLike(s) { return esc(s); }

  function toast(message, ms) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { el.toast.hidden = true; }, ms || 2600);
  }
  function busy(text) {
    el.busyText.textContent = text || t('common.loading');
    el.busy.hidden = false;
  }
  function unbusy() { el.busy.hidden = true; }

  /* ───────────────── 터치 요약 말풍선(Speech Bubble) ─────────────────
     [data-tip] 이 붙은 버튼을 터치하면 그 버튼의 실제 위치를 기준으로
     꼬리(화살표)가 달린 요약 말풍선을 띄웁니다. 화면 밖으로 나가지 않게
     좌우를 클램핑하고, 위 공간이 모자라면 아래에 붙입니다. */
  var Tip = { node: null, timer: null, raf: 0, key: '', TTL: 2600, GAP: 10, PAD: 8, FALLBACK_W: 220, FALLBACK_H: 36 };

  function tipText(target) {
    var key = target && target.getAttribute ? target.getAttribute('data-tip') : '';
    if (!key) return '';
    var text = t(key);
    return (text && text !== key) ? text : '';
  }

  function hideTip(immediate) {
    if (Tip.timer) { clearTimeout(Tip.timer); Tip.timer = null; }
    var node = Tip.node;
    Tip.node = null;
    if (!node) return;
    node.classList.remove('show');
    var drop = function () {
      if (node.parentNode && Tip.node !== node) node.parentNode.removeChild(node);
    };
    if (immediate) drop();
    else setTimeout(drop, 280);
  }

  function tipRect(rect) {
    if (!rect || (!rect.width && !rect.height)) return null;
    var width = rect.width || 0;
    var height = rect.height || 0;
    var left = rect.left || 0;
    var top = rect.top || 0;
    return { left: left, top: top, width: width, height: height, cx: left + width / 2, bottom: top + height };
  }

  function placeTip(node, rect) {
    var vw = window.innerWidth || document.documentElement.clientWidth || 360;
    var vh = window.innerHeight || document.documentElement.clientHeight || 640;
    var bw = node.offsetWidth || Tip.FALLBACK_W;
    var bh = node.offsetHeight || Tip.FALLBACK_H;
    var left = rect.cx - bw / 2;
    left = Math.max(Tip.PAD, Math.min(left, vw - bw - Tip.PAD));
    var below = (rect.top - Tip.GAP - bh) < Tip.PAD;
    var top = below ? (rect.bottom + Tip.GAP) : (rect.top - Tip.GAP - bh);
    if (top + bh > vh - Tip.PAD) top = Math.max(Tip.PAD, vh - bh - Tip.PAD);
    var arrow = Math.max(14, Math.min(rect.cx - left, bw - 14));
    node.classList.toggle('below', below);
    node.classList.toggle('above', !below);
    node.style.left = Math.round(left) + 'px';
    node.style.top = Math.round(top) + 'px';
    node.style.setProperty('--arrow-x', Math.round(arrow) + 'px');
    node.setAttribute('data-place', below ? 'below' : 'above');
    return { left: left, top: top, width: bw, height: bh, arrow: arrow, place: below ? 'below' : 'above' };
  }

  /** 터치한 버튼을 다시 찾을 수 있는 선택자(화면이 다시 그려져도 같은 버튼). */
  function tipKeyOf(target) {
    return ['data-action', 'data-tip', 'data-tab', 'data-season', 'data-type', 'data-id']
      .filter(function (name) { return target.hasAttribute && target.hasAttribute(name); })
      .map(function (name) { return '[' + name + '="' + String(target.getAttribute(name)).replace(/"/g, '\\"') + '"]'; })
      .join('');
  }

  /** 스크롤·재렌더 뒤에도 말풍선이 원래 버튼 위에 머물도록 다시 붙입니다. */
  function reanchorTip() {
    if (!Tip.node || !Tip.key) return false;
    var target = document.querySelector(Tip.key);
    var rect = target ? tipRect(target.getBoundingClientRect()) : null;
    if (!rect) return false;
    placeTip(Tip.node, rect);
    return true;
  }

  function showTip(target) {
    var text = tipText(target);
    if (!text) return null;
    var rect = tipRect(target.getBoundingClientRect ? target.getBoundingClientRect() : null);
    if (!rect) return null;
    var node = Tip.node;
    if (!node) {
      // 감추는 중에 남은 말풍선이 있으면 함께 정리해 항상 하나만 보이게 합니다.
      Array.prototype.forEach.call(document.querySelectorAll('.tip-bubble'), function (old) {
        if (old.parentNode) old.parentNode.removeChild(old);
      });
      node = document.createElement('span');
      node.className = 'tip-bubble';
      node.setAttribute('role', 'status');
      document.body.appendChild(node);
    }
    Tip.node = node;
    Tip.key = tipKeyOf(target);
    node.textContent = text;
    var box = placeTip(node, rect);
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    Tip.raf = raf(function () {
      Tip.raf = 0;
      // 그 사이 감춰진 말풍선이면 되살리지 않습니다(중복 말풍선 방지).
      if (Tip.node === node) node.classList.add('show');
    });
    if (Tip.timer) clearTimeout(Tip.timer);
    Tip.timer = setTimeout(function () { hideTip(); }, Tip.TTL);
    return { text: text, node: node, left: box.left, top: box.top, width: box.width, height: box.height, arrow: box.arrow, place: box.place };
  }

  /* ───────────────── 로컬 저장소(IndexedDB + localStorage) ───────────────── */
  var Local = {
    db: null,
    read: function () {
      if (this.db) return this.db;
      try { this.db = JSON.parse(window.localStorage.getItem(LS_KEY) || 'null'); } catch (e) { this.db = null; }
      if (!this.db || !Array.isArray(this.db.memorials)) {
        this.db = { memorials: [], memories: [], seasonalActivities: [], users: {} };
      }
      if (!this.db.users) this.db.users = {};
      if (!Array.isArray(this.db.seasonalActivities)) this.db.seasonalActivities = [];
      return this.db;
    },
    write: function () {
      try {
        // 읽기 전에 먼저 write 가 불려도 기기에 있던 백업을 지우지 않도록 읽어 둡니다.
        if (!this.db) this.read();
        window.localStorage.setItem(LS_KEY, JSON.stringify(this.db));
      } catch (e) { console.warn('localStorage', e); }
    },
    reset: function () {
      this.db = { memorials: [], memories: [], seasonalActivities: [], users: {} };
      this.write();
    }
  };

  var idbPromise = null;
  function idb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no indexedDB')); return; }
      var req = window.indexedDB.open('pfm-media', 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains('blobs')) req.result.createObjectStore('blobs');
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return idbPromise;
  }
  function idbPut(id, blob) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').put(blob, id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function idbGet(id) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('blobs', 'readonly');
        var req = tx.objectStore('blobs').get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function idbDel(id) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }
  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  function mediaUrl(memory) {
    if (!memory) return '';
    if (mediaUrls[memory.id]) return mediaUrls[memory.id];
    if (memory.url && memory.url.indexOf('idb:') !== 0) return memory.url;
    return '';
  }

  async function hydrateMedia(list) {
    if (S.mode !== 'local') return list;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.url && m.url.indexOf('idb:') === 0 && !mediaUrls[m.id]) {
        try {
          var blob = await idbGet(m.id);
          if (blob) mediaUrls[m.id] = URL.createObjectURL(blob);
        } catch (e) { /* ignore */ }
      } else if (m.dataUrl && !mediaUrls[m.id]) {
        mediaUrls[m.id] = m.dataUrl;
      }
    }
    return list;
  }

  /* ───────────────── 기기 미러(자동 백업) ───────────────── */
  var BACKUP_KIND = 'pfm-backup';
  var BACKUP_VERSION = 1;
  var TRIBUTE_TYPES = ['flower', 'candle', 'incense', 'star'];
  var restoreState = { busy: false, promise: null, map: {} };

  function cloneJson(value) { return JSON.parse(JSON.stringify(value)); }

  function emptyMirror() {
    return { version: BACKUP_VERSION, savedAt: null, pendingRestore: false, memorials: [], memories: [], seasonalActivities: [] };
  }
  /** 기기 미러 — 서버 모드에서도 추모관·추억·헌화·방명록·추억 동영상을 기기에 함께 보관합니다. */
  function mirrorStore() {
    var db = Local.read();
    if (!db.mirror || typeof db.mirror !== 'object') db.mirror = emptyMirror();
    var mir = db.mirror;
    if (!Array.isArray(mir.memorials)) mir.memorials = [];
    if (!Array.isArray(mir.memories)) mir.memories = [];
    if (!Array.isArray(mir.seasonalActivities)) mir.seasonalActivities = [];
    if (!mir.version) mir.version = BACKUP_VERSION;
    return mir;
  }
  function mirrorTouch() {
    var mir = mirrorStore();
    mir.savedAt = new Date().toISOString();
    return mir;
  }

  /** 추모관 하나를 백업용 전체 기록으로 정리합니다. (guests 는 시간순) */
  function memorialBackupRecord(m, guests) {
    var g = Array.isArray(guests) ? guests.slice() : (Array.isArray(m.guests) ? m.guests.slice() : []);
    return {
      id: m.id,
      ownerUid: m.ownerUid || (S.user && S.user.uid) || null,
      title: m.title || m.honoreeName || '',
      honoreeName: m.honoreeName || m.title || '',
      relation: m.relation || '',
      birthDate: m.birthDate || '',
      deathDate: m.deathDate || '',
      epigraph: m.epigraph || '',
      culture: m.culture || 'ko',
      theme: m.theme || 'kr-hanji',
      visibility: m.visibility || 'private',
      subjectType: m.subjectType === 'pet' ? 'pet' : 'person',
      tributes: Object.assign({ flower: 0, candle: 0, incense: 0, star: 0 }, m.tributes || {}),
      guests: g,
      createdAt: m.createdAt || new Date().toISOString(),
      updatedAt: m.updatedAt || m.createdAt || new Date().toISOString()
    };
  }

  /** 서버 목록 요약을 기기 미러에 합칩니다. (기존 방명록·헌화는 유지) */
  function mirrorUpsertMemorial(memorial, guestbookChronological) {
    if (!memorial || !memorial.id) return null;
    var mir = mirrorStore();
    var prev = mir.memorials.filter(function (x) { return x.id === memorial.id; })[0] || null;
    var merged = {
      id: memorial.id,
      ownerUid: memorial.ownerUid || (prev && prev.ownerUid) || (S.user && S.user.uid) || null,
      title: memorial.title || (prev && prev.title) || memorial.honoreeName || '',
      honoreeName: memorial.honoreeName || (prev && prev.honoreeName) || memorial.title || '',
      relation: memorial.relation !== undefined ? memorial.relation : ((prev && prev.relation) || ''),
      birthDate: memorial.birthDate !== undefined ? memorial.birthDate : ((prev && prev.birthDate) || ''),
      deathDate: memorial.deathDate !== undefined ? memorial.deathDate : ((prev && prev.deathDate) || ''),
      epigraph: memorial.epigraph !== undefined ? memorial.epigraph : ((prev && prev.epigraph) || ''),
      culture: memorial.culture || (prev && prev.culture) || 'ko',
      theme: memorial.theme || (prev && prev.theme) || 'kr-hanji',
      visibility: memorial.visibility || (prev && prev.visibility) || 'private',
      subjectType: (memorial.subjectType || (prev && prev.subjectType)) === 'pet' ? 'pet' : 'person',
      tributes: Object.assign({ flower: 0, candle: 0, incense: 0, star: 0 }, (prev && prev.tributes) || {}, memorial.tributes || {}),
      guests: Array.isArray(guestbookChronological) ? guestbookChronological.slice() : ((prev && prev.guests) || []).slice(),
      createdAt: memorial.createdAt || (prev && prev.createdAt) || new Date().toISOString(),
      updatedAt: memorial.updatedAt || (prev && prev.updatedAt) || new Date().toISOString()
    };
    if (prev) mir.memorials[mir.memorials.indexOf(prev)] = merged;
    else mir.memorials.push(merged);
    mirrorTouch();
    return merged;
  }

  function memoryForMirror(m, prev, memorialId) {
    var rec = Object.assign({}, prev || {}, {
      id: m.id,
      memorialId: m.memorialId || memorialId || (prev && prev.memorialId) || null,
      ownerUid: m.ownerUid || (S.user && S.user.uid) || (prev && prev.ownerUid) || null,
      kind: (m.kind || (prev && prev.kind)) === 'video' ? 'video' : 'photo',
      filename: m.filename || (prev && prev.filename) || m.id,
      mime: m.mime || (prev && prev.mime) || '',
      size: m.size != null ? m.size : ((prev && prev.size) || 0),
      caption: m.caption !== undefined ? m.caption : ((prev && prev.caption) || ''),
      takenAt: m.takenAt !== undefined ? m.takenAt : ((prev && prev.takenAt) || ''),
      place: m.place !== undefined ? m.place : ((prev && prev.place) || ''),
      tags: Array.isArray(m.tags) ? m.tags.slice() : ((prev && prev.tags) || []),
      createdAt: m.createdAt || (prev && prev.createdAt) || new Date().toISOString(),
      serverUrl: (m.url && m.url.indexOf('idb:') !== 0 && m.url.indexOf('data:') !== 0) ? m.url : ((prev && prev.serverUrl) || null),
      url: 'idb:' + m.id
    });
    if (m.dataUrl) rec.dataUrl = m.dataUrl;
    else if (prev && prev.dataUrl) rec.dataUrl = prev.dataUrl;
    return rec;
  }

  /** 추모관 하나의 추억 목록을 서버 기준으로 미러에 저장합니다. */
  function mirrorSaveMemories(memorialId, list) {
    var mir = mirrorStore();
    var prevById = {};
    mir.memories.filter(function (x) { return x.memorialId === memorialId; }).forEach(function (x) { prevById[x.id] = x; });
    var keep = [];
    (list || []).forEach(function (m) {
      if (m && m.id) keep.push(memoryForMirror(Object.assign({ memorialId: memorialId }, m), prevById[m.id], memorialId));
    });
    mir.memories = mir.memories.filter(function (x) { return x.memorialId !== memorialId; }).concat(keep);
    mirrorTouch();
    Local.write();
  }

  function mirrorUpsertMemory(memorialId, rec) {
    if (!rec || !rec.id) return null;
    var mir = mirrorStore();
    var prev = mir.memories.filter(function (x) { return x.id === rec.id; })[0] || null;
    var next = memoryForMirror(Object.assign({}, prev || {}, rec), prev, memorialId || rec.memorialId);
    if (prev) mir.memories[mir.memories.indexOf(prev)] = next;
    else mir.memories.push(next);
    mirrorTouch();
    Local.write();
    return next;
  }

  function mirrorRemoveMemory(id) {
    var mir = mirrorStore();
    var before = mir.memories.length;
    mir.memories = mir.memories.filter(function (x) { return x.id !== id; });
    if (mir.memories.length !== before) { mirrorTouch(); Local.write(); }
  }

  function mirrorSaveActivities(memorialId, list) {
    var mir = mirrorStore();
    var keep = (list || []).filter(function (a) { return a && a.id; }).map(function (a) {
      var rec = cloneJson(a);
      rec.memorialId = memorialId;
      return rec;
    });
    mir.seasonalActivities = mir.seasonalActivities.filter(function (a) { return a.memorialId !== memorialId; }).concat(keep);
    mirrorTouch();
    Local.write();
  }

  function mirrorUpsertActivity(memorialId, activity) {
    if (!activity || !activity.id) return;
    var mir = mirrorStore();
    var prev = mir.seasonalActivities.filter(function (x) { return x.id === activity.id; })[0] || null;
    var rec = cloneJson(activity);
    rec.memorialId = activity.memorialId || (prev && prev.memorialId) || memorialId;
    if (prev) mir.seasonalActivities[mir.seasonalActivities.indexOf(prev)] = rec;
    else mir.seasonalActivities.push(rec);
    mirrorTouch();
    Local.write();
  }

  function mirrorRemoveActivity(activityId) {
    var mir = mirrorStore();
    var before = mir.seasonalActivities.length;
    mir.seasonalActivities = mir.seasonalActivities.filter(function (x) { return x.id !== activityId; });
    if (mir.seasonalActivities.length !== before) { mirrorTouch(); Local.write(); }
  }

  /** 추모관과 그 안의 추억·추억 동영상·미디어 파일을 기기 미러에서 함께 지웁니다. */
  function mirrorRemoveMemorial(id) {
    var mir = mirrorStore();
    var drop = mir.memories.filter(function (x) { return x.memorialId === id; }).map(function (x) { return x.id; });
    mir.memorials = mir.memorials.filter(function (x) { return x.id !== id; });
    mir.memories = mir.memories.filter(function (x) { return x.memorialId !== id; });
    mir.seasonalActivities = mir.seasonalActivities.filter(function (x) { return x.memorialId !== id; });
    mirrorTouch();
    Local.write();
    return drop;
  }

  /** 서버에서 불러온 사진 중 기기에 없는 파일을 조용히 내려받아 백업해 둡니다. */
  function cacheServerBlobs(list) {
    if (S.mode !== 'server' || typeof fetch !== 'function') return;
    (list || []).forEach(function (m) {
      if (!m || !m.id || !m.url || m.url.indexOf('/uploads/') !== 0) return;
      if (Number(m.size || 0) > 30 * 1024 * 1024) return;
      idbGet(m.id).then(function (existing) {
        if (existing) return null;
        return fetch(m.url)
          .then(function (res) { return res && res.ok ? res.blob() : null; })
          .then(function (blob) { return blob && blob.size ? idbPut(m.id, blob) : null; });
      }).catch(function () { /* IndexedDB 미지원 등은 무시 */ });
    });
  }

  function dataUrlToBlob(dataUrl) {
    var text = String(dataUrl || '');
    var comma = text.indexOf(',');
    if (comma < 0) throw new Error('invalid data url');
    var meta = text.slice(0, comma);
    var body = text.slice(comma + 1);
    var mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
    var binary;
    if (/;base64/i.test(meta)) binary = window.atob(body);
    else binary = decodeURIComponent(body);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i) & 0xff;
    return new Blob([bytes], { type: mime });
  }

  async function blobForBackupMemory(m, mediaMap) {
    if (!m) return null;
    try { var fromIdb = await idbGet(m.id); if (fromIdb) return fromIdb; } catch (e) { /* ignore */ }
    var media = mediaMap && mediaMap[m.id];
    if (media && media.dataUrl) { try { return dataUrlToBlob(media.dataUrl); } catch (e) { /* ignore */ } }
    if (m.dataUrl) { try { return dataUrlToBlob(m.dataUrl); } catch (e) { /* ignore */ } }
    var urls = [];
    if (m.serverUrl) urls.push(m.serverUrl);
    if (m.url && m.url.indexOf('/uploads/') === 0) urls.push(m.url);
    for (var i = 0; i < urls.length; i++) {
      try {
        var res = await fetch(urls[i]);
        if (res && res.ok) { var blob = await res.blob(); if (blob && blob.size) return blob; }
      } catch (e) { /* ignore */ }
    }
    return null;
  }

  /* ───────────────── HTTP ───────────────── */
  async function http(method, path, body, isForm) {
    var headers = {};
    if (S.token) headers.Authorization = 'Bearer ' + S.token;
    else if (S.user && S.user.demo) headers['X-Demo-Uid'] = S.user.uid;
    var init = { method: method, headers: headers };
    if (body && !isForm) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    } else if (isForm) {
      init.body = body;
    }
    var res;
    try {
      res = await fetch(path, init);
    } catch (err) {
      throw new Error(t('error.network'));
    }
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || (data && data.ok === false)) {
      throw new Error((data && data.error) || ('HTTP ' + res.status));
    }
    return data || {};
  }

  /* ───────────────── 데이터 계층 ───────────────── */
  function localShaped(m, viewerUid) {
    var memories = Local.read().memories.filter(function (x) { return x.memorialId === m.id; });
    var first = memories.filter(function (x) { return x.kind === 'photo'; })[0] || memories[0];
    var isOwner = Boolean(viewerUid) && m.ownerUid === viewerUid;
    return {
      id: m.id,
      isOwner: isOwner,
      title: m.title,
      honoreeName: m.honoreeName,
      relation: m.relation,
      birthDate: m.birthDate,
      deathDate: m.deathDate,
      epigraph: m.epigraph,
      culture: m.culture,
      theme: m.theme,
      visibility: m.visibility,
      subjectType: m.subjectType || 'person',
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      tributes: Object.assign({ flower: 0, candle: 0, incense: 0, star: 0 }, m.tributes),
      guestCount: (m.guests || []).length,
      memoryCount: memories.length,
      cover: first ? mediaUrl(first) : null
    };
  }

  /** 로컬 모드 계절 기록 → 서버 응답과 같은 모양(+ 장면 URL)으로 맞춥니다. */
  function localShapedActivity(a, db) {
    var pool = (db || Local.read()).memories.filter(function (m) { return m.memorialId === a.memorialId; });
    var byId = {};
    pool.forEach(function (m) { byId[m.id] = m; });
    var picked = a.useAll
      ? pool.slice()
      : (a.memoryIds || []).map(function (id) { return byId[id]; }).filter(Boolean);
    picked = picked.slice().sort(function (x, y) {
      return String(x.takenAt || x.createdAt).localeCompare(String(y.takenAt || y.createdAt));
    });
    var scenes = picked.map(function (m) {
      return { id: m.id, kind: m.kind, url: mediaUrl(m), mime: m.mime, caption: m.caption, takenAt: m.takenAt, place: m.place };
    });
    return {
      id: a.id, memorialId: a.memorialId, season: a.season, activityId: a.activityId,
      activityLabel: a.activityLabel, title: a.title || a.activityLabel, note: a.note || '',
      mode: a.mode || 'real', durationSec: Number(a.durationSec) || 60, music: a.music || 'warm',
      useAll: Boolean(a.useAll),
      memoryIds: scenes.map(function (s) { return s.id; }),
      scenes: scenes,
      createdAt: a.createdAt, updatedAt: a.updatedAt
    };
  }

  var Data = {
    listMemorials: async function (scope) {
      var list;
      if (S.mode === 'server') {
        var d = await http('GET', '/api/memorials?scope=' + encodeURIComponent(scope || 'mine'));
        list = d.memorials || [];
        if (d.viewer && d.viewer.uid && S.user) S.user.uid = d.viewer.uid;
        if (!scope || scope === 'mine') {
          list.forEach(function (m) { mirrorUpsertMemorial(m); });
          Local.write();
        }
      } else {
        var db = Local.read();
        var mine = db.memorials.filter(function (m) { return m.ownerUid === S.user.uid; });
        list = (scope === 'public')
          ? db.memorials.filter(function (m) { return m.visibility === 'family'; })
            .concat(mine).filter(function (m, i, arr) { return arr.findIndex(function (x) { return x.id === m.id; }) === i; })
          : mine;
        list = list.map(function (m) { return localShaped(m, S.user.uid); });
      }
      list.sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
      return list;
    },

    getMemorial: async function (id) {
      if (S.mode === 'server') {
        var d = await http('GET', '/api/memorials/' + encodeURIComponent(id));
        if (d.memorial) {
          mirrorUpsertMemorial(d.memorial, (d.guestbook || []).slice().reverse());
          Local.write();
        }
        return { memorial: d.memorial, guestbook: d.guestbook || [] };
      }
      var db = Local.read();
      var m = db.memorials.filter(function (x) { return x.id === id; })[0];
      if (!m) throw new Error(t('common.error'));
      if (m.visibility !== 'family' && m.ownerUid !== S.user.uid) throw new Error(t('error.auth'));
      return { memorial: localShaped(m, S.user.uid), guestbook: (m.guests || []).slice(-100).reverse() };
    },

    createMemorial: async function (payload) {
      if (S.mode === 'server') {
        var d = await http('POST', '/api/memorials', payload);
        if (d.memorial) { mirrorUpsertMemorial(d.memorial, []); Local.write(); }
        return d.memorial;
      }
      var db = Local.read();
      var now = new Date().toISOString();
      var memorial = {
        id: uid('mem'), ownerUid: S.user.uid,
        title: (payload.title || '').trim() || payload.honoreeName,
        honoreeName: payload.honoreeName, relation: payload.relation || '',
        birthDate: payload.birthDate || '', deathDate: payload.deathDate || '',
        epigraph: payload.epigraph || '', culture: payload.culture || S.lang,
        theme: payload.theme || 'kr-hanji', visibility: payload.visibility || 'private',
        subjectType: payload.subjectType === 'pet' ? 'pet' : 'person',
        tributes: { flower: 0, candle: 0, incense: 0, star: 0 },
        guests: [], createdAt: now, updatedAt: now
      };
      db.memorials.push(memorial);
      db.users[S.user.uid] = db.users[S.user.uid] || { uid: S.user.uid, premium: false };
      Local.write();
      return localShaped(memorial, S.user.uid);
    },

    updateMemorial: async function (id, patch) {
      if (S.mode === 'server') {
        var d = await http('PATCH', '/api/memorials/' + encodeURIComponent(id), patch);
        if (d.memorial) { mirrorUpsertMemorial(d.memorial); Local.write(); }
        return d.memorial;
      }
      var db = Local.read();
      var m = db.memorials.filter(function (x) { return x.id === id; })[0];
      if (!m) throw new Error(t('common.error'));
      Object.keys(patch).forEach(function (k) { m[k] = patch[k]; });
      m.updatedAt = new Date().toISOString();
      Local.write();
      return localShaped(m, S.user.uid);
    },

    deleteMemorial: async function (id) {
      if (S.mode === 'server') {
        await http('DELETE', '/api/memorials/' + encodeURIComponent(id));
        // 사용자가 명시적으로 삭제한 추모관은 기기 미러에서도 함께 지워 다시 살아나지 않게 합니다.
        var dropped = mirrorRemoveMemorial(id);
        for (var di = 0; di < dropped.length; di++) { await idbDel(dropped[di]).catch(function () {}); }
        return;
      }
      var db = Local.read();
      var ids = db.memories.filter(function (m) { return m.memorialId === id; }).map(function (m) { return m.id; });
      for (var i = 0; i < ids.length; i++) { await idbDel(ids[i]).catch(function () {}); }
      db.memories = db.memories.filter(function (m) { return m.memorialId !== id; });
      db.memorials = db.memorials.filter(function (m) { return m.id !== id; });
      Local.write();
    },

    listMemories: async function (memorialId) {
      var list;
      if (S.mode === 'server') {
        var d = await http('GET', '/api/memories?memorialId=' + encodeURIComponent(memorialId));
        list = d.memories || [];
        mirrorSaveMemories(memorialId, list);
        cacheServerBlobs(list);
      } else {
        list = Local.read().memories.filter(function (m) { return m.memorialId === memorialId; });
      }
      list.sort(function (a, b) { return String(a.takenAt || a.createdAt).localeCompare(String(b.takenAt || b.createdAt)); });
      await hydrateMedia(list);
      return list;
    },

    uploadMemory: async function (memorialId, file, meta) {
      if (S.mode === 'server') {
        var form = new FormData();
        form.append('file', file);
        form.append('memorialId', memorialId);
        form.append('caption', meta.caption || '');
        form.append('takenAt', meta.takenAt || '');
        form.append('place', meta.place || '');
        form.append('tags', meta.tags || '');
        var d = await http('POST', '/api/memories', form, true);
        var uploaded = d.memory;
        if (uploaded) {
          var mirrorRec = Object.assign({}, uploaded);
          try { await idbPut(uploaded.id, file); }
          catch (e) { try { mirrorRec.dataUrl = await readAsDataUrl(file); } catch (e2) { /* ignore */ } }
          mirrorUpsertMemory(memorialId, mirrorRec);
        }
        return uploaded;
      }
      var id = uid('mmr');
      var record = {
        id: id, memorialId: memorialId, ownerUid: S.user.uid,
        kind: (file.type || '').indexOf('video/') === 0 ? 'video' : 'photo',
        filename: file.name, mime: file.type, size: file.size,
        url: 'idb:' + id,
        caption: meta.caption || '', takenAt: meta.takenAt || '', place: meta.place || '',
        tags: String(meta.tags || '').split(/[,#]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8),
        createdAt: new Date().toISOString()
      };
      try {
        await idbPut(id, file);
        mediaUrls[id] = URL.createObjectURL(file);
      } catch (e) {
        var dataUrl = await readAsDataUrl(file);
        record.url = dataUrl;
        record.dataUrl = dataUrl;
        mediaUrls[id] = dataUrl;
      }
      var db = Local.read();
      db.memories.push(record);
      var m = db.memorials.filter(function (x) { return x.id === memorialId; })[0];
      if (m) m.updatedAt = new Date().toISOString();
      Local.write();
      return record;
    },

    deleteMemory: async function (memory) {
      if (S.mode === 'server') {
        await http('DELETE', '/api/memories/' + encodeURIComponent(memory.id));
        mirrorRemoveMemory(memory.id);
        await idbDel(memory.id).catch(function () {});
        return;
      }
      await idbDel(memory.id).catch(function () {});
      delete mediaUrls[memory.id];
      var db = Local.read();
      db.memories = db.memories.filter(function (m) { return m.id !== memory.id; });
      Local.write();
    },

    tribute: async function (id, type) {
      if (S.mode === 'server') {
        var d = await http('POST', '/api/memorials/' + encodeURIComponent(id) + '/tributes', { type: type });
        var mir = mirrorStore();
        var mm = mir.memorials.filter(function (x) { return x.id === id; })[0];
        if (mm) { mm.tributes = Object.assign({}, mm.tributes, d.tributes); mirrorTouch(); Local.write(); }
        return d.tributes;
      }
      var db = Local.read();
      var m = db.memorials.filter(function (x) { return x.id === id; })[0];
      if (!m) throw new Error(t('common.error'));
      m.tributes = m.tributes || { flower: 0, candle: 0, incense: 0, star: 0 };
      m.tributes[type] = (m.tributes[type] || 0) + 1;
      m.updatedAt = new Date().toISOString();
      Local.write();
      return m.tributes;
    },

    addGuest: async function (id, payload) {
      if (S.mode === 'server') {
        var d = await http('POST', '/api/memorials/' + encodeURIComponent(id) + '/guestbook', payload);
        var mir = mirrorStore();
        var mm = mir.memorials.filter(function (x) { return x.id === id; })[0];
        if (mm && d.entry) { mm.guests = (mm.guests || []).concat([d.entry]); mirrorTouch(); Local.write(); }
        return d.entry;
      }
      var db = Local.read();
      var m = db.memorials.filter(function (x) { return x.id === id; })[0];
      if (!m) throw new Error(t('common.error'));
      var entry = {
        id: uid('gb'), name: (payload.name || '').trim() || '익명', message: payload.message,
        uid: S.user ? S.user.uid : null, createdAt: new Date().toISOString()
      };
      m.guests = m.guests || [];
      m.guests.push(entry);
      m.updatedAt = entry.createdAt;
      Local.write();
      return entry;
    },

    listSeasonal: async function (memorialId) {
      if (S.mode === 'server') {
        var d = await http('GET', '/api/memorials/' + encodeURIComponent(memorialId) + '/seasonal-activities');
        mirrorSaveActivities(memorialId, d.activities || []);
        return (d.activities || []).sort(seasonalSort);
      }
      var db = Local.read();
      await hydrateMedia(db.memories.filter(function (m) { return m.memorialId === memorialId; }));
      return db.seasonalActivities
        .filter(function (a) { return a.memorialId === memorialId; })
        .map(function (a) { return localShapedActivity(a, db); })
        .sort(seasonalSort);
    },

    createSeasonal: async function (memorialId, payload) {
      if (S.mode === 'server') {
        var d = await http('POST', '/api/memorials/' + encodeURIComponent(memorialId) + '/seasonal-activities', payload);
        mirrorUpsertActivity(memorialId, d.activity);
        return d.activity;
      }
      var db = Local.read();
      var now = new Date().toISOString();
      var activity = {
        id: uid('sea'), memorialId: memorialId, ownerUid: S.user.uid,
        season: payload.season, activityId: payload.activityId || 'custom',
        activityLabel: payload.activityLabel,
        title: payload.title || payload.activityLabel,
        note: payload.note || '',
        mode: payload.mode === 'ai' ? 'ai' : 'real',
        durationSec: VIDEO_LENGTHS.indexOf(Number(payload.durationSec)) >= 0 ? Number(payload.durationSec) : 60,
        music: MUSIC_MOODS.indexOf(payload.music) >= 0 ? payload.music : 'warm',
        useAll: Boolean(payload.useAll),
        memoryIds: payload.memoryIds || [],
        createdAt: now, updatedAt: now
      };
      db.seasonalActivities.push(activity);
      var m = db.memorials.filter(function (x) { return x.id === memorialId; })[0];
      if (m) m.updatedAt = now;
      Local.write();
      return localShapedActivity(activity, db);
    },

    updateSeasonal: async function (memorialId, activityId, patch) {
      if (S.mode === 'server') {
        var d = await http('PATCH', '/api/memorials/' + encodeURIComponent(memorialId) + '/seasonal-activities/' + encodeURIComponent(activityId), patch);
        mirrorUpsertActivity(memorialId, d.activity);
        return d.activity;
      }
      var db = Local.read();
      var a = db.seasonalActivities.filter(function (x) { return x.id === activityId; })[0];
      if (!a) throw new Error(t('common.error'));
      Object.keys(patch).forEach(function (k) { a[k] = patch[k]; });
      a.updatedAt = new Date().toISOString();
      Local.write();
      return localShapedActivity(a, db);
    },

    deleteSeasonal: async function (memorialId, activityId) {
      if (S.mode === 'server') {
        await http('DELETE', '/api/memorials/' + encodeURIComponent(memorialId) + '/seasonal-activities/' + encodeURIComponent(activityId));
        mirrorRemoveActivity(activityId);
        return;
      }
      var db = Local.read();
      db.seasonalActivities = db.seasonalActivities.filter(function (a) { return a.id !== activityId; });
      Local.write();
    },

    setPremium: function (on) {
      S.premium = Boolean(on);
      if (S.mode === 'local' && S.user) {
        var db = Local.read();
        db.users[S.user.uid] = db.users[S.user.uid] || { uid: S.user.uid };
        db.users[S.user.uid].premium = Boolean(on);
        Local.write();
      }
    },

    exportAll: async function () {
      if (S.mode === 'server') {
        var out = {};
        for (var i = 0; i < S.listings.length; i++) {
          var m = S.listings[i];
          out[m.id] = { memorial: m, memories: await Data.listMemories(m.id) };
        }
        return { mode: 'server', exportedAt: new Date().toISOString(), data: out };
      }
      return { mode: 'local', exportedAt: new Date().toISOString(), data: Local.read() };
    }
  };

  /* ───────────────── 명시적 기기 저장 · 백업 불러오기 ───────────────── */
  function backupMemoryMeta(m) {
    return {
      id: m.id, memorialId: m.memorialId, ownerUid: m.ownerUid || null,
      kind: m.kind === 'video' ? 'video' : 'photo',
      filename: m.filename || m.id, mime: m.mime || '', size: Number(m.size || 0),
      caption: m.caption || '', takenAt: m.takenAt || '', place: m.place || '',
      tags: Array.isArray(m.tags) ? m.tags.slice() : [], culture: m.culture || '',
      createdAt: m.createdAt || new Date().toISOString()
    };
  }

  async function backupMediaFor(memory) {
    try {
      var blob = null;
      try { blob = await idbGet(memory.id); } catch (e) { blob = null; }
      if (!blob && memory.dataUrl) { try { blob = dataUrlToBlob(memory.dataUrl); } catch (e) { blob = null; } }
      if (!blob) {
        var mirRec = mirrorStore().memories.filter(function (x) { return x.id === memory.id; })[0];
        if (mirRec && mirRec.dataUrl) { try { blob = dataUrlToBlob(mirRec.dataUrl); } catch (e) { blob = null; } }
      }
      if (!blob && S.mode === 'server' && memory.url && memory.url.indexOf('/uploads/') === 0) {
        try { var res = await fetch(memory.url); if (res && res.ok) blob = await res.blob(); } catch (e) { /* ignore */ }
      }
      if (!blob || !blob.size) return null;
      var dataUrl = await readAsDataUrl(blob);
      return { mime: memory.mime || blob.type || 'application/octet-stream', filename: memory.filename || memory.id, dataUrl: dataUrl };
    } catch (e) { return null; }
  }

  /** 현재 사용자의 모든 추모관·추억·미디어를 백업 JSON 구조로 모읍니다. */
  async function collectBackupData() {
    var out = {
      app: 'FOREVER FAMILY', kind: BACKUP_KIND, version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(), lang: S.lang,
      memorials: [], memories: [], seasonalActivities: [], media: {}
    };
    if (S.mode === 'server') {
      var listings = await Data.listMemorials('mine');
      for (var i = 0; i < listings.length; i++) {
        var l = listings[i];
        var d = await Data.getMemorial(l.id);
        out.memorials.push(memorialBackupRecord(d.memorial, (d.guestbook || []).slice().reverse()));
        var mems = await Data.listMemories(l.id);
        for (var j = 0; j < mems.length; j++) {
          out.memories.push(backupMemoryMeta(mems[j]));
          var media = await backupMediaFor(mems[j]);
          if (media) out.media[mems[j].id] = media;
        }
        var acts = await Data.listSeasonal(l.id);
        (acts || []).forEach(function (a) { out.seasonalActivities.push(cloneJson(a)); });
      }
      return out;
    }
    var db = Local.read();
    var mine = db.memorials.filter(function (m) { return S.user && m.ownerUid === S.user.uid; });
    var ids = {};
    mine.forEach(function (m) {
      ids[m.id] = true;
      out.memorials.push(memorialBackupRecord(m));
    });
    var localMems = db.memories.filter(function (m) { return ids[m.memorialId]; });
    for (var k = 0; k < localMems.length; k++) {
      out.memories.push(backupMemoryMeta(localMems[k]));
      var localMedia = await backupMediaFor(localMems[k]);
      if (localMedia) out.media[localMems[k].id] = localMedia;
    }
    db.seasonalActivities.filter(function (a) { return ids[a.memorialId]; }).forEach(function (a) {
      out.seasonalActivities.push(cloneJson(a));
    });
    return out;
  }

  /** 설정 화면에 보여 줄, 이 기기에 저장된 백업 개수 */
  function deviceBackupCounts() {
    if (S.mode === 'server') {
      var mir = mirrorStore();
      return { memorials: mir.memorials.length, memories: mir.memories.length };
    }
    var db = Local.read();
    var own = (db.memorials || []).filter(function (m) { return S.user && m.ownerUid === S.user.uid; });
    var ids = {};
    own.forEach(function (m) { ids[m.id] = true; });
    return { memorials: own.length, memories: (db.memories || []).filter(function (m) { return ids[m.memorialId]; }).length };
  }

  /** 「내 기기에 저장」 — 현재 기록과 미디어를 기기(IndexedDB·Local)에 쓰고 백업 파일로 내보냅니다. */
  async function saveDeviceBackup() {
    if (!S.user) return;
    busy(t('backup.working'));
    try {
      var backup = await collectBackupData();
      if (!backup.memorials.length) { toast(t('backup.empty'), 2800); return; }
      var mir = emptyMirror();
      mir.savedAt = backup.exportedAt;
      mir.memorials = backup.memorials.map(cloneJson);
      mir.memories = backup.memories.map(function (m) {
        var rec = cloneJson(m);
        rec.serverUrl = null;
        rec.url = 'idb:' + m.id;
        if (backup.media[m.id] && backup.media[m.id].dataUrl) rec.dataUrl = backup.media[m.id].dataUrl;
        return rec;
      });
      mir.seasonalActivities = backup.seasonalActivities.map(cloneJson);
      Local.db.mirror = mir;
      var mediaIds = Object.keys(backup.media || {});
      for (var i = 0; i < mediaIds.length; i++) {
        var entry = backup.media[mediaIds[i]];
        var rec = mir.memories.filter(function (x) { return x.id === mediaIds[i]; })[0];
        try {
          await idbPut(mediaIds[i], dataUrlToBlob(entry.dataUrl));
          if (rec) delete rec.dataUrl; // IndexedDB 에 저장되면 localStorage 에는 큰 base64 를 남기지 않습니다.
        } catch (e) { /* IndexedDB 미지원 기기에서는 dataUrl 로 남깁니다 */ }
      }
      Local.write();
      try {
        downloadJson(backup, 'forever-family-backup-' + backup.exportedAt.slice(0, 10) + '.json');
      } catch (e) { console.warn('backup download', e); }
      toast(t('backup.saved', { memorials: backup.memorials.length, memories: backup.memories.length }), 3600);
    } catch (err) {
      toast(err.message || t('common.error'), 3200);
    } finally { unbusy(); }
  }

  function readFileText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(reader.error || new Error('read failed')); };
      reader.readAsText(file);
    });
  }

  function handleBackupFile(file) {
    if (!file) return;
    busy(t('backup.reading'));
    readFileText(file).then(function (text) {
      unbusy();
      var backup = null;
      try { backup = JSON.parse(text); } catch (e) { backup = null; }
      if (!backup || backup.kind !== BACKUP_KIND || !Array.isArray(backup.memorials)) {
        toast(t('backup.invalid'), 3200);
        return;
      }
      if (!backup.memorials.length) { toast(t('backup.importEmpty'), 2800); return; }
      confirmSheet(
        t('backup.importConfirm', { memorials: backup.memorials.length, memories: (backup.memories || []).length }),
        function () { importBackupObject(backup); },
        t('backup.importAction')
      );
    }).catch(function () {
      unbusy();
      toast(t('backup.invalid'), 3200);
    });
  }

  async function importBackupObject(backup) {
    busy(t('backup.importing'));
    try {
      var snap = {
        memorials: backup.memorials || [],
        memories: backup.memories || [],
        seasonalActivities: backup.seasonalActivities || []
      };
      var mediaMap = {};
      Object.keys(backup.media || {}).forEach(function (id) { mediaMap[id] = backup.media[id]; });
      var result;
      if (S.mode === 'server') {
        result = await restoreSnapshotLists(snap, mediaMap, { mirror: true });
        await loadHome();
      } else {
        result = await importBackupLocal(snap, mediaMap);
        await hydrateMedia(Local.read().memories);
        await loadHome();
      }
      closeModal();
      if (result.memorials) toast(t('backup.importDone', { memorials: result.memorials, memories: result.memories }), 3600);
      else toast(t('backup.importEmpty'), 2800);
      render();
    } catch (err) {
      toast(err.message || t('common.error'), 3200);
    } finally { unbusy(); }
  }

  /** 로컬 모드: 백업 파일을 기기 저장소(추모관 목록)에 새 추모관으로 되살립니다. */
  async function importBackupLocal(snap, mediaMap) {
    var db = Local.read();
    var now = new Date().toISOString();
    var memMap = {};
    var memIdMap = {};
    var result = { memorials: 0, memories: 0, map: {} };
    (snap.memorials || []).forEach(function (old) {
      if (!old || !old.honoreeName) return;
      var id = uid('mem');
      memMap[old.id] = id;
      result.map[old.id] = id;
      var record = memorialBackupRecord(old);
      record.id = id;
      record.ownerUid = S.user.uid;
      record.createdAt = old.createdAt || now;
      record.updatedAt = now;
      db.memorials.push(record);
      result.memorials++;
    });
    var oldMems = snap.memories || [];
    for (var i = 0; i < oldMems.length; i++) {
      var old = oldMems[i];
      var newMid = memMap[old.memorialId];
      if (!newMid) continue;
      var mid = uid('mmr');
      memIdMap[old.id] = mid;
      var rec = {
        id: mid, memorialId: newMid, ownerUid: S.user.uid,
        kind: old.kind === 'video' ? 'video' : 'photo',
        filename: old.filename || (mid + (old.mime && old.mime.indexOf('video/') === 0 ? '.mp4' : '.jpg')),
        mime: old.mime || 'application/octet-stream', size: Number(old.size || 0),
        url: 'idb:' + mid,
        caption: old.caption || '', takenAt: old.takenAt || '', place: old.place || '',
        tags: Array.isArray(old.tags) ? old.tags.slice() : String(old.tags || '').split(/[,#]/).map(function (x) { return x.trim(); }).filter(Boolean),
        createdAt: old.createdAt || now
      };
      var media = mediaMap && mediaMap[old.id];
      var blob = null;
      if (media && media.dataUrl) { try { blob = dataUrlToBlob(media.dataUrl); } catch (e) { blob = null; } }
      if (blob) {
        try {
          await idbPut(mid, blob);
          mediaUrls[mid] = URL.createObjectURL(blob);
          rec.size = blob.size;
        } catch (e) {
          rec.dataUrl = media.dataUrl;
          rec.url = media.dataUrl;
          mediaUrls[mid] = media.dataUrl;
        }
      }
      db.memories.push(rec);
      result.memories++;
    }
    (snap.seasonalActivities || []).forEach(function (a) {
      var target = memMap[a.memorialId];
      if (!target) return;
      db.seasonalActivities.push({
        id: uid('sea'), memorialId: target, ownerUid: S.user.uid,
        season: a.season, activityId: a.activityId || 'custom',
        activityLabel: a.activityLabel || a.title || '', title: a.title || a.activityLabel || '',
        note: a.note || '', mode: a.mode === 'ai' ? 'ai' : 'real',
        durationSec: [60, 120, 300].indexOf(Number(a.durationSec)) >= 0 ? Number(a.durationSec) : 60,
        music: ['warm', 'bright', 'grand'].indexOf(a.music) >= 0 ? a.music : 'warm',
        useAll: Boolean(a.useAll),
        memoryIds: (a.memoryIds || []).map(function (id) { return memIdMap[id]; }).filter(Boolean),
        createdAt: a.createdAt || now, updatedAt: now
      });
    });
    Local.write();
    return result;
  }

  /* ───────────────── 서버 재동기화(기기 미러 → 서버 복원) ───────────────── */
  async function restoreSnapshotLists(snap, mediaMap, opts) {
    opts = opts || {};
    var result = { memorials: 0, memories: 0, map: {}, lastId: null };
    var list = snap.memorials || [];
    for (var i = 0; i < list.length; i++) {
      var one = await restoreOneMemorial(list[i], snap, mediaMap || {}, result, opts);
      if (one) { result.memorials++; result.lastId = one.newId; }
    }
    return result;
  }

  async function restoreOneMemorial(old, snap, mediaMap, result, opts) {
    opts = opts || {};
    if (!old || !old.honoreeName) return null;
    var oldMems = (snap.memories || []).filter(function (m) { return m.memorialId === old.id; });
    var oldActs = (snap.seasonalActivities || []).filter(function (a) { return a.memorialId === old.id; });

    var d = await http('POST', '/api/memorials', {
      honoreeName: old.honoreeName,
      title: old.title || '',
      relation: old.relation || '',
      birthDate: old.birthDate || '',
      deathDate: old.deathDate || '',
      epigraph: old.epigraph || '',
      culture: old.culture || S.lang || 'ko',
      theme: old.theme || 'kr-hanji',
      visibility: old.visibility || 'private',
      subjectType: old.subjectType === 'pet' ? 'pet' : 'person'
    });
    var created = d.memorial;
    result.map[old.id] = created.id;

    var createdMems = [];
    var memIdMap = {};
    for (var i = 0; i < oldMems.length; i++) {
      var m = oldMems[i];
      var blob = await blobForBackupMemory(m, mediaMap);
      if (!blob) continue;
      try {
        var filename = m.filename || (m.id + (m.kind === 'video' ? '.mp4' : '.jpg'));
        var mime = m.mime || blob.type || 'application/octet-stream';
        var form = new FormData();
        form.append('file', new File([blob], filename, { type: mime }));
        form.append('memorialId', created.id);
        form.append('caption', m.caption || '');
        form.append('takenAt', m.takenAt || '');
        form.append('place', m.place || '');
        form.append('tags', Array.isArray(m.tags) ? m.tags.join(',') : (m.tags || ''));
        var rd = await http('POST', '/api/memories', form, true);
        var newMem = rd.memory;
        memIdMap[m.id] = newMem.id;
        var rec = Object.assign({}, newMem);
        try { await idbPut(newMem.id, blob); }
        catch (e) {
          try {
            rec.dataUrl = (mediaMap && mediaMap[m.id] && mediaMap[m.id].dataUrl) || m.dataUrl || await readAsDataUrl(blob);
          } catch (e2) { /* ignore */ }
        }
        createdMems.push(rec);
        result.memories++;
      } catch (err) { console.warn('restore memory', err); }
    }

    var guestsNew = [];
    var guests = Array.isArray(old.guests) ? old.guests : [];
    for (var g = 0; g < guests.length; g++) {
      if (!guests[g] || !guests[g].message) continue;
      try {
        var gd = await http('POST', '/api/memorials/' + encodeURIComponent(created.id) + '/guestbook', {
          name: guests[g].name || '', message: guests[g].message
        });
        if (gd && gd.entry) guestsNew.push(gd.entry);
      } catch (err) { console.warn('restore guest', err); }
    }

    var finalTributes = { flower: 0, candle: 0, incense: 0, star: 0 };
    var tributes = old.tributes || {};
    for (var t = 0; t < TRIBUTE_TYPES.length; t++) {
      var type = TRIBUTE_TYPES[t];
      var count = Math.min(Number(tributes[type] || 0), 100);
      for (var k = 0; k < count; k++) {
        try {
          var td = await http('POST', '/api/memorials/' + encodeURIComponent(created.id) + '/tributes', { type: type });
          if (td && td.tributes) finalTributes = Object.assign(finalTributes, td.tributes);
          else finalTributes[type] = Number(finalTributes[type] || 0) + 1;
        } catch (err) { break; }
      }
    }

    var createdActs = [];
    for (var a = 0; a < oldActs.length; a++) {
      var act = oldActs[a];
      if (!act || !act.season) continue;
      var payload = {
        season: act.season,
        activityId: act.activityId || 'custom',
        activityLabel: act.activityLabel || act.title || '',
        title: act.title || act.activityLabel || '',
        note: act.note || '',
        mode: act.mode === 'ai' ? 'ai' : 'real',
        durationSec: [60, 120, 300].indexOf(Number(act.durationSec)) >= 0 ? Number(act.durationSec) : 60,
        music: ['warm', 'bright', 'grand'].indexOf(act.music) >= 0 ? act.music : 'warm',
        useAll: Boolean(act.useAll),
        memoryIds: (act.memoryIds || []).map(function (id) { return memIdMap[id]; }).filter(Boolean)
      };
      if (!payload.activityLabel) continue;
      if (!payload.useAll && !payload.memoryIds.length) continue;
      try {
        var ad = await http('POST', '/api/memorials/' + encodeURIComponent(created.id) + '/seasonal-activities', payload);
        if (ad && ad.activity) createdActs.push(ad.activity);
      } catch (err) { console.warn('restore activity', err); }
    }

    if (opts.mirror !== false) {
      var mir = mirrorStore();
      var dropBlobIds = mir.memories.filter(function (x) { return x.memorialId === old.id; }).map(function (x) { return x.id; });
      mir.memorials = mir.memorials.filter(function (x) { return x.id !== old.id; });
      mir.memories = mir.memories.filter(function (x) { return x.memorialId !== old.id; });
      mir.seasonalActivities = mir.seasonalActivities.filter(function (x) { return x.memorialId !== old.id; });
      for (var b = 0; b < dropBlobIds.length; b++) { idbDel(dropBlobIds[b]).catch(function () {}); }
      mirrorUpsertMemorial(Object.assign({}, created, { tributes: finalTributes }), guestsNew);
      mirrorSaveMemories(created.id, createdMems);
      mirrorSaveActivities(created.id, createdActs);
      Local.write();
    }
    return { newId: created.id };
  }

  /** loadHome 시 서버 목록이 비어 있고 기기 미러에 추모관이 남아 있으면 자동 복원합니다. */
  async function autoRestoreMirror() {
    if (S.mode !== 'server' || !S.user) return 0;
    if (restoreState.busy) return restoreState.promise;
    var mir = mirrorStore();
    if (!mir.memorials.length) { mir.pendingRestore = false; Local.write(); return 0; }
    mir.pendingRestore = true;
    Local.write();
    var snap = {
      memorials: cloneJson(mir.memorials),
      memories: cloneJson(mir.memories),
      seasonalActivities: cloneJson(mir.seasonalActivities)
    };
    restoreState.busy = true;
    restoreState.promise = (async function () {
      var result = { memorials: 0, memories: 0, map: {}, lastId: null };
      try {
        for (var i = 0; i < snap.memorials.length; i++) {
          try {
            var one = await restoreOneMemorial(snap.memorials[i], snap, {}, result, { mirror: true });
            if (one) { result.memorials++; result.lastId = one.newId; }
          } catch (err) { console.warn('auto restore', err); }
        }
      } finally {
        restoreState.busy = false;
        restoreState.map = result.map;
        var m2 = mirrorStore();
        var oldIds = {};
        snap.memorials.forEach(function (x) { oldIds[x.id] = true; });
        // 복원되지 못한 이전 항목이 남아 있으면 다음 접속 때 다시 시도합니다.
        m2.pendingRestore = m2.memorials.filter(function (x) { return oldIds[x.id]; }).length > 0;
        Local.write();
      }
      return result.memorials;
    })();
    return restoreState.promise;
  }

  /* ───────────────── Pi SDK ───────────────── */
  function onIncompletePaymentFound(payment) {
    // 미완료 결제 처리: txid 가 있으면 complete, 없으면 approve
    var paymentId = payment && (payment.identifier || payment.paymentId);
    if (!paymentId) return;
    var done = function () { toast(t('pay.incomplete')); };
    if (S.mode !== 'server') return;
    var txid = payment.transaction && payment.transaction.txid;
    var call = txid
      ? http('POST', '/api/pi/complete', { paymentId: paymentId, txid: txid })
      : http('POST', '/api/pi/approve', { paymentId: paymentId });
    call.then(done).catch(function (err) { console.warn('incomplete payment', err); });
  }

  async function piInit() {
    if (!window.Pi || typeof window.Pi.init !== 'function') return false;
    try {
      await window.Pi.init({ version: '2.0', sandbox: Boolean(S.config.sandbox) });
      S.piReady = true;
      return true;
    } catch (err) {
      console.warn('Pi.init 실패', err);
      return false;
    }
  }

  async function piLogin() {
    if (!S.piReady) {
      var ok = await piInit();
      if (!ok) { toast(t('pay.needPi'), 3200); return; }
    }
    busy();
    try {
      var auth = await window.Pi.authenticate(['username', 'payments'], onIncompletePaymentFound);
      if (!auth || !auth.accessToken) throw new Error(t('error.auth'));
      S.token = auth.accessToken;
      S.user = { uid: auth.user && auth.user.uid, username: (auth.user && auth.user.username) || null, demo: false };
      try { window.sessionStorage.setItem(TOKEN_KEY, auth.accessToken); } catch (e) {}
      if (S.mode === 'server') {
        var d = await http('POST', '/api/auth/verify', { accessToken: auth.accessToken });
        if (d.user) S.user = { uid: d.user.uid, username: d.user.username || null, demo: false };
        S.premium = Boolean(d.premium);
      }
      S.view = 'home';
      S.navTab = 'home';
      await loadHome();
    } catch (err) {
      console.warn('Pi 인증 실패', err);
      S.token = null;
      toast(err.message || t('error.auth'), 3000);
    } finally {
      unbusy();
      render();
    }
  }

  async function demoLogin() {
    var stored = null;
    try { stored = window.localStorage.getItem(UID_KEY); } catch (e) {}
    var demoUid = stored || uid('demo');
    try { window.localStorage.setItem(UID_KEY, demoUid); } catch (e) {}
    S.token = null;
    S.user = { uid: demoUid, username: null, demo: true };
    busy();
    try {
      if (S.mode === 'server') {
        var me = await http('GET', '/api/pi/me');
        S.premium = Boolean(me.premium);
      } else {
        var db = Local.read();
        S.premium = Boolean(db.users[demoUid] && db.users[demoUid].premium);
      }
    } catch (err) {
      console.warn(err);
    } finally {
      unbusy();
    }
    S.view = 'home';
    S.navTab = 'home';
    await loadHome();
    render();
  }

  function logout() {
    S.token = null;
    S.user = null;
    S.premium = false;
    S.listings = [];
    S.memorial = null;
    S.memorialId = null;
    S.navTab = 'home';
    try { window.sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
    S.view = 'welcome';
    render();
  }

  /* ───────────────── 화면 ───────────────── */
  function themeName(id) { return t('theme.' + id); }
  function themeMeta(id) {
    return THEMES.filter(function (x) { return x.id === id; })[0] || THEMES[0];
  }
  function themeSwatchStyle(id) {
    var map = {
      'kr-hanji': 'linear-gradient(120deg,#f4ead2,#dfcf9d 45%,#b7c4a6)',
      'west-rose': 'linear-gradient(120deg,#fbeee9,#e3c2be 45%,#8e3b4a)',
      'jp-sakura': 'linear-gradient(120deg,#fdf4f4,#f0d3d8 45%,#c98b9c)',
      'cn-lantern': 'linear-gradient(120deg,#f2f4ea,#cddccc 45%,#2f6b5f)',
      'lat-marigold': 'linear-gradient(120deg,#fdf2df,#f3c983 45%,#c4551f)',
      'global-starlight': 'linear-gradient(120deg,#1b243a,#33436b 45%,#e6d29a)'
    };
    return map[id] || map['kr-hanji'];
  }

  /* ───────────────── 계절별 함께하는 취미·운동 ───────────────── */
  var SEASONS = I18N.SEASONS;
  var ACTIVITIES = I18N.ACTIVITIES || ['walk', 'fishing', 'hiking', 'golf', 'swimming'];
  var VIDEO_LENGTHS = I18N.VIDEO_LENGTHS || [60, 120, 300];
  var MUSIC_MOODS = I18N.MUSIC_MOODS || ['warm', 'bright', 'grand'];

  function seasonMeta(id) {
    return SEASONS.filter(function (s) { return s.id === id; })[0] || SEASONS[0];
  }
  function currentSeasonId() {
    var m = new Date().getMonth();
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 7) return 'summer';
    if (m >= 8 && m <= 10) return 'autumn';
    return 'winter';
  }
  /** 프리셋은 저장된 id 로 현재 언어 문구를 찾고, 직접 입력은 저장된 문구를 씁니다. */
  function activityName(activity) {
    if (!activity) return '';
    var id = activity.activityId;
    if (id && id !== 'custom') {
      var table = I18N.STRINGS[S.lang] || I18N.STRINGS.ko;
      var keys = [activityKey(activity.season, id), 'act.' + activity.season + '.' + id, 'actpet.' + activity.season + '.' + id];
      for (var i = 0; i < keys.length; i++) {
        if (table[keys[i]]) return table[keys[i]];
      }
    }
    return activity.activityLabel || t('act.custom');
  }
  /** 이 추모관이 사람을 기리는지, 반려동물을 기리는지. */
  function subjectTypeOf() {
    return (S.memorial && S.memorial.subjectType === 'pet') ? 'pet' : 'person';
  }
  /** 계절 구분 없이 쓰는 공용 활동(산책·낚시·등산·골프·수영)인지. */
  function isSharedActivity(presetId) {
    return ACTIVITIES.indexOf(presetId) >= 0;
  }
  function presetsFor(seasonId) {
    var meta = seasonMeta(seasonId);
    if (subjectTypeOf() === 'pet') return meta.petPresets || meta.presets;
    return ACTIVITIES;
  }
  function activityKey(seasonId, presetId) {
    if (isSharedActivity(presetId)) return 'act.' + presetId;
    return (subjectTypeOf() === 'pet' ? 'actpet.' : 'act.') + seasonId + '.' + presetId;
  }
  function lengthLabel(sec) {
    var map = { 60: 'seasonal.len1', 120: 'seasonal.len2', 300: 'seasonal.len5' };
    return t(map[Number(sec)] || 'seasonal.len1');
  }
  function musicLabel(mood) { return t('music.' + (mood || 'warm')); }
  function seasonalSort(a, b) {
    var order = { spring: 0, summer: 1, autumn: 2, winter: 3 };
    return (order[a.season] - order[b.season]) || String(b.createdAt).localeCompare(String(a.createdAt));
  }

  function welcomeHtml() {
    var art = ['🌼', '🕯️', '🌸', '✨', '🌿'];
    return '' +
      '<section class="welcome fade-up">' +
        '<span class="eyebrow">' + esc(t('welcome.eyebrow')) + '</span>' +
        '<h1>' + esc(t('welcome.title')) + '</h1>' +
        '<p class="desc">' + esc(t('welcome.desc')) + '</p>' +
        '<div class="hero-art">' + art.map(function (a) { return '<span>' + a + '</span>'; }).join('') + '</div>' +
        '<div class="stack">' +
          '<button class="btn btn-primary" type="button" data-action="pi-login">' +
            '<span>π</span><span>' + esc(t('welcome.piBtn')) + '</span></button>' +
          '<button class="btn" type="button" data-action="demo-login">' + esc(t('welcome.demoBtn')) + '</button>' +
        '</div>' +
        '<p class="small muted center" style="margin-top:14px">' + esc(t('welcome.note')) + '</p>' +
      '</section>';
  }

  function memorialCardHtml(m) {
    var cover = m.cover ? '<img src="' + esc(m.cover) + '" alt="" loading="lazy" />' : (themeMeta(m.theme).icon || '🌿');
    var life = [m.birthDate, m.deathDate].filter(Boolean).map(function (d) { return fmtDate(d); }).join(' – ');
    return '' +
      '<button class="mcard" type="button" data-action="open-memorial" data-id="' + esc(m.id) + '" data-tip="tip.openMemorial">' +
        '<span class="mcard-thumb">' + cover + '</span>' +
        '<span class="mcard-body">' +
          '<strong>' + esc(m.title) + '</strong>' +
          (life ? '<span class="small muted">' + esc(life) + '</span>' : '') +
          '<span class="meta">' +
            (m.subjectType === 'pet' ? '<span class="badge accent">🐾 ' + esc(t('subject.pet')) + '</span>' : '') +
            '<span>' + esc(t('home.memories', { n: m.memoryCount || 0 })) + '</span>' +
            '<span>' + esc(t('home.visitors', { n: m.guestCount || 0 })) + '</span>' +
            '<span class="badge' + (m.visibility === 'family' ? ' accent' : '') + '">' +
              (m.visibility === 'family' ? '👪 ' : '🔒 ') + esc(m.visibility === 'family' ? t('home.public') : t('home.private')) +
            '</span>' +
          '</span>' +
        '</span>' +
      '</button>';
  }

  function todayCardHtml() {
    var m = S.todayMemory;
    if (!m) return '';
    var media = m.med && m.med.kind === 'video'
      ? '<video src="' + esc(mediaUrl(m.med)) + '" muted playsinline preload="metadata"></video>'
      : '<img src="' + esc(mediaUrl(m.med)) + '" alt="" loading="lazy" />';
    return '' +
      '<div class="card" style="padding:0;overflow:hidden;margin-top:18px">' +
        '<div style="position:relative">' + media + '</div>' +
        '<div style="padding:14px 15px 15px">' +
          '<div class="small" style="color:var(--accent);letter-spacing:.06em">' + esc(t('home.today')) + '</div>' +
          '<div class="small" style="margin-top:6px">' + esc(m.caption || m.memorialTitle) + '</div>' +
          '<div class="meta small muted" style="margin-top:6px">' +
            esc([m.place, fmtDate(m.takenAt)].filter(Boolean).join(' · ') || m.memorialTitle) +
          '</div>' +
          '<div class="btn-row" style="margin-top:12px">' +
            '<button class="btn btn-small" type="button" data-action="another-memory" data-tip="tip.another">' + esc(t('home.another')) + '</button>' +
            '<button class="btn btn-small" type="button" data-action="open-memorial" data-id="' + esc(m.memorialId) + '" data-tip="tip.openMemorial">' + esc(t('mem.timeline')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function homeHtml() {
    var name = (S.user && S.user.username) ? S.user.username : (S.user && S.user.demo ? 'Pioneer' : '');
    return '' +
      '<section class="fade-up">' +
        '<h1 class="form-title" style="font-size:23px">' + esc(t('home.greet', { name: name || 'Pioneer' })) + '</h1>' +
        '<p class="muted small">' + esc(t('home.sub')) + '</p>' +
        (S.todayMemory ? '<div id="todayCard">' + todayCardHtml() + '</div>' : '') +
        '<h2 class="section-title">' + esc(t('home.mine')) + '</h2>' +
        (S.listings.length
          ? '<div class="mlist">' + S.listings.map(memorialCardHtml).join('') + '</div>'
          : '<div class="empty"><span class="big">🌱</span><strong>' + esc(t('home.empty')) + '</strong>' +
            '<p class="small" style="margin-top:6px">' + esc(t('home.emptyDesc')) + '</p></div>') +
        '<div class="stack">' +
          '<button class="btn btn-primary" type="button" data-action="create-open" data-tip="tip.homeNew">＋ ' + esc(t('home.create')) + '</button>' +
          (S.listings.length ? '' : '<button class="btn" type="button" data-action="sample" data-tip="tip.homeSample">' + esc(t('home.sample')) + '</button>') +
        '</div>' +
      '</section>';
  }

  /** 「다른 추억 보기」 — 오늘의 추억 카드만 바꿔 화면이 맨 위로 튀지 않게 합니다. */
  function refreshTodayCard() {
    var host = el.view.querySelector('#todayCard');
    if (host && S.todayMemory) { host.innerHTML = todayCardHtml(); refreshTip(); return; }
    render({ keepScroll: true });
  }

  function createHtml() {
    var data = createHtml._data = createHtml._data || { theme: 'kr-hanji', visibility: 'private', subjectType: 'person' };
    if (!data.subjectType) data.subjectType = 'person';
    var isPet = data.subjectType === 'pet';
    var subjectOpts = '' +
      '<button class="vis-opt" type="button" data-action="pick-subject" data-subject="person" aria-pressed="' +
        (data.subjectType === 'person') + '"><span class="dot"></span><span><strong>👤 ' +
        esc(t('subject.person')) + '</strong><small>' + esc(t('create.namePh')) + '</small></span></button>' +
      '<button class="vis-opt" type="button" data-action="pick-subject" data-subject="pet" aria-pressed="' +
        (data.subjectType === 'pet') + '"><span class="dot"></span><span><strong>🐾 ' +
        esc(t('subject.pet')) + '</strong><small>' + esc(t('create.petRelationPh')) + '</small></span></button>';
    var themeOpts = THEMES.map(function (th) {
      return '' +
        '<button class="theme-opt" type="button" data-action="pick-theme" data-theme="' + esc(th.id) + '"' +
          ' aria-pressed="' + (data.theme === th.id) + '">' +
          '<span class="sw" style="background:' + themeSwatchStyle(th.id) + '"></span>' +
          '<span class="nm">' + esc(themeName(th.id)) + '</span>' +
        '</button>';
    }).join('');

    return '' +
      '<section class="fade-up">' +
        '<button class="chip" type="button" data-action="go-home" data-tip="tip.back">← ' + esc(t('common.back')) + '</button>' +
        '<h1 class="form-title">' + esc(t('create.title')) + '</h1>' +
        '<p class="form-sub">' + esc(t('create.sub')) + '</p>' +
        '<h2 class="section-title" style="margin-top:2px">' + esc(t('create.subject')) + '</h2>' +
        subjectOpts +
        '<div class="field" style="margin-top:6px"><label for="f-name">' +
          esc(isPet ? t('create.petName') : t('create.name')) + ' <span class="req">*</span></label>' +
          '<input id="f-name" type="text" maxlength="60" placeholder="' +
          esc(isPet ? t('create.petRelationPh') : t('create.namePh')) + '" value="' + esc(data.honoreeName || '') + '" /></div>' +
        '<div class="field"><label for="f-title">' + esc(t('create.title2')) + ' <span>' + esc(t('common.optional')) + '</span></label>' +
          '<input id="f-title" type="text" maxlength="80" placeholder="' + esc(t('create.titlePh')) + '" value="' + esc(data.title || '') + '" /></div>' +
        '<div class="field"><label for="f-relation">' + esc(t('create.relation')) + ' <span>' + esc(t('common.optional')) + '</span></label>' +
          '<input id="f-relation" type="text" maxlength="40" placeholder="' +
          esc(isPet ? t('create.petRelationPh') : t('create.relationPh')) + '" value="' + esc(data.relation || '') + '" /></div>' +
        '<div class="btn-row">' +
          '<div class="field" style="flex:1"><label for="f-birth">' + esc(t('create.birth')) + '</label>' +
            '<input id="f-birth" type="date" value="' + esc(data.birthDate || '') + '" /></div>' +
          '<div class="field" style="flex:1"><label for="f-death">' + esc(t('create.death')) + '</label>' +
            '<input id="f-death" type="date" value="' + esc(data.deathDate || '') + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="f-epigraph">' + esc(t('create.epigraph')) + '</label>' +
          '<textarea id="f-epigraph" maxlength="1200" placeholder="' + esc(t('create.epigraphPh')) + '">' + esc(data.epigraph || '') + '</textarea></div>' +
        '<h2 class="section-title" style="margin-top:6px">' + esc(t('create.theme')) + '</h2>' +
        '<div class="theme-grid">' + themeOpts + '</div>' +
        '<h2 class="section-title">' + esc(t('create.visibility')) + '</h2>' +
        '<button class="vis-opt" type="button" data-action="pick-vis" data-vis="private" aria-pressed="' + (data.visibility === 'private') + '">' +
          '<span class="dot"></span><span><strong>' + esc(t('create.visPrivate')) + '</strong>' +
          '<small>' + esc(t('create.visPrivateDesc')) + '</small></span></button>' +
        '<button class="vis-opt" type="button" data-action="pick-vis" data-vis="family" aria-pressed="' + (data.visibility === 'family') + '">' +
          '<span class="dot"></span><span><strong>' + esc(t('create.visFamily')) + '</strong>' +
          '<small>' + esc(t('create.visFamilyDesc')) + '</small></span></button>' +
        '<div class="stack">' +
          '<button class="btn btn-primary" type="button" data-action="create-submit">' + esc(t('create.submit')) + '</button>' +
          '<p class="autosave-note small muted center" data-autosave-note>💾 ' + esc(t('create.autoSaveNote')) + '</p>' +
        '</div>' +
      '</section>';
  }

  function riteButtonsHtml(memorial) {
    var types = ['flower', 'candle', 'incense', 'star'];
    var order = (themeMeta(memorial.theme).rites || types);
    var flowerIcon = I18N.FLOWER_BY_THEME[memorial.theme] || '🌼';
    var icons = { flower: flowerIcon, candle: '🕯️', incense: '🪔', star: '✨' };
    return '<div class="rites">' + order.map(function (type, i) {
      return '<button class="rite' + (i === 0 ? ' primary' : '') + '" type="button" data-action="rite" data-type="' + type + '" data-tip="tip.' + type + '">' +
        '<span class="ico">' + icons[type] + '</span>' +
        '<span>' + esc(t('mem.' + type)) + '</span>' +
        '<span class="cnt" data-cnt="' + type + '">' + Number(memorial.tributes[type] || 0) + '</span>' +
      '</button>';
    }).join('') + '</div>';
  }

  function memoryCardHtml(memory) {
    var url = mediaUrl(memory);
    var media = memory.kind === 'video'
      ? '<video src="' + esc(url) + '" controls playsinline preload="metadata"></video><span class="play-badge">▶︎ VIDEO</span>'
      : (url ? '<img src="' + esc(url) + '" alt="" loading="lazy" />' : '<div style="height:120px"></div>');
    var metaBits = [];
    if (memory.place) metaBits.push('📍 ' + esc(memory.place));
    if (memory.takenAt) metaBits.push('🗓 ' + esc(fmtDate(memory.takenAt)));
    if (memory.tags && memory.tags.length) {
      metaBits = metaBits.concat(memory.tags.map(function (tag) { return '<span class="tag">#' + esc(tag) + '</span>'; }));
    }
    var canDelete = S.memorial && S.memorial.isOwner;
    return '' +
      '<div class="tl-item">' +
        '<div class="tl-date">' + esc(fmtDate(memory.takenAt || memory.createdAt)) + '</div>' +
        '<div class="mem-card">' +
          '<div class="mem-media">' + media +
            (canDelete ? '<button class="mem-del" type="button" data-action="delete-memory" data-id="' + esc(memory.id) + '" aria-label="delete">✕</button>' : '') +
          '</div>' +
          '<div class="mem-body">' +
            (memory.caption ? '<div class="cap">' + esc(memory.caption) + '</div>' : '') +
            (metaBits.length ? '<div class="meta">' + metaBits.join('') + '</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function guestbookHtml() {
    var form = '' +
      '<div class="guest-form">' +
        '<div class="field" style="margin:0"><label for="g-name">' + esc(t('guest.name')) + '</label>' +
          '<input id="g-name" type="text" maxlength="40" placeholder="' + esc((S.user && S.user.username) || '') + '" /></div>' +
        '<div class="field" style="margin:0"><label for="g-msg">' + esc(t('guest.message')) + '</label>' +
          '<textarea id="g-msg" maxlength="1000" placeholder="' + esc(t('guest.messagePh')) + '"></textarea></div>' +
        '<button class="btn btn-primary" type="button" data-action="guest-submit">' + esc(t('guest.submit')) + '</button>' +
      '</div>';
    var list = S.guestbook.length
      ? '<div class="guest-list">' + S.guestbook.map(function (g) {
        return '<div class="guest"><div class="g-head"><span class="g-name">' + esc(g.name) + '</span>' +
          '<span class="g-time">' + esc(fmtDateTime(g.createdAt)) + '</span></div>' +
          '<div class="g-msg">' + esc(g.message) + '</div></div>';
      }).join('') + '</div>'
      : '<div class="empty"><span class="big">🕊️</span><p class="small">' + esc(t('mem.guestEmpty')) + '</p></div>';
    return form + list;
  }

  /** 추모관 본문(탭 아래 내용)만 문자열로 만듭니다 — 탭을 누를 때 본문만 갈아끼움. */
  function memorialBodyHtml() {
    if (S.tab === 'timeline') {
      var meta = S.memorial ? themeMeta(S.memorial.theme) : { icon: '🌿' };
      return S.memories.length
        ? '<div class="timeline">' + S.memories.map(memoryCardHtml).join('') + '</div>'
        : '<div class="empty"><span class="big">' + (meta.icon || '🌿') + '</span><strong>' + esc(t('mem.noMem')) + '</strong>' +
          '<p class="small" style="margin-top:6px">' + esc(t('mem.noMemDesc')) + '</p></div>';
    }
    if (S.tab === 'seasonal') return seasonalHtml();
    return guestbookHtml();
  }

  function memorialHtml() {
    var m = S.memorial;
    if (!m) return '<div class="empty">' + esc(t('common.loading')) + '</div>';
    var meta = themeMeta(m.theme);
    var life = (m.birthDate || m.deathDate) ? t('mem.life', {
      birth: m.birthDate ? fmtDate(m.birthDate) : '—',
      death: m.deathDate ? fmtDate(m.deathDate) : '—'
    }) : '';
    var coverStyle = m.cover ? 'background-image:url(\'' + String(m.cover).replace(/'/g, '%27') + '\')' : '';
    var tabs = '' +
      '<div class="segmented" role="tablist">' +
        '<button type="button" role="tab" data-action="tab" data-tab="timeline" data-tip="tip.timeline" aria-selected="' + (S.tab === 'timeline') + '">' + esc(t('mem.timeline')) + '</button>' +
        '<button type="button" role="tab" data-action="tab" data-tab="seasonal" data-tip="tip.seasonal" aria-selected="' + (S.tab === 'seasonal') + '">' + esc(t('mem.seasonal')) + '</button>' +
        '<button type="button" role="tab" data-action="tab" data-tab="guestbook" data-tip="tip.guestbook" aria-selected="' + (S.tab === 'guestbook') + '">' + esc(t('mem.guestbook')) + '</button>' +
      '</div>';

    var body = memorialBodyHtml();

    return '' +
      '<section class="fade-up">' +
        '<button class="chip" type="button" data-action="go-home" data-tip="tip.back" style="margin-bottom:10px">← ' + esc(t('common.back')) + '</button>' +
        '<div class="memorial-hero' + (m.cover ? ' has-cover' : '') + '">' +
          (m.cover ? '<div class="h-cover" style="' + coverStyle + '"></div>' : '') +
          '<div class="h-body">' +
            '<h1>' + (m.subjectType === 'pet' ? '🐾 ' : '') + esc(m.title) + '</h1>' +
            '<div class="meta">' +
              (m.relation ? '<span>' + esc(m.relation) + '</span>' : '') +
              (life ? '<span>' + esc(life) + '</span>' : '') +
              '<span class="badge' + (m.visibility === 'family' ? ' accent' : '') + '">' +
                (m.visibility === 'family' ? '👪 ' + esc(t('home.public')) : '🔒 ' + esc(t('home.private'))) + '</span>' +
            '</div>' +
            (m.epigraph ? '<p class="epigraph">' + esc(m.epigraph) + '</p>' : '') +
            '<div class="hero-actions">' +
              '<button class="btn btn-small btn-primary" type="button" data-action="upload-open" data-tip="tip.add">＋ ' + esc(t('mem.add')) + '</button>' +
              (m.isOwner ? '<button class="btn btn-small" type="button" data-action="mem-settings" data-tip="tip.memSettings">' + esc(t('mem.settings')) + '</button>' : '') +
              '<button class="btn btn-small btn-ghost" type="button" data-action="share" data-tip="tip.share">' + esc(t('mem.share')) + '</button>' +
              (m.isOwner ? '<button class="btn btn-small btn-ghost" type="button" data-action="save-device" data-tip="tip.saveDevice">💾 ' + esc(t('mem.saveDevice')) + '</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        riteButtonsHtml(m) +
        tabs +
        '<div class="mem-panel" id="memBody">' + body + '</div>' +
      '</section>';
  }

  function settingsHtml() {
    var account = S.user
      ? (S.user.demo
        ? '<span class="val">' + esc(t('settings.demo')) + '</span>'
        : '<span class="val">' + esc(t('settings.loggedAs', { name: S.user.username || S.user.uid.slice(0, 8) })) + '</span>')
      : '<button class="btn btn-small" type="button" data-action="pi-login">' + esc(t('settings.piLogin')) + '</button>';

    var langs = LANGS.map(function (l) {
      return '<button type="button" data-action="set-lang" data-lang="' + l.code + '" aria-pressed="' + (S.lang === l.code) + '">' + esc(l.label) + '</button>';
    }).join('');
    var savedCounts = deviceBackupCounts();

    return '' +
      '<section class="fade-up">' +
        '<h1 class="form-title">' + esc(t('settings.title')) + '</h1>' +
        '<div class="settings-group">' +
          '<h3>' + esc(t('settings.language')) + '</h3>' +
          '<div class="card"><div class="lang-list">' + langs + '</div></div>' +
        '</div>' +
        '<div class="settings-group">' +
          '<h3>' + esc(t('settings.account')) + '</h3>' +
          '<div class="card">' +
            '<div class="row"><span class="lbl">π ' + esc(t('settings.account')) + '</span>' + account + '</div>' +
            '<div class="row"><span class="lbl">' + esc(t('settings.storage')) + '</span>' +
              '<span class="val">' + esc(S.mode === 'server' ? t('settings.storageServer') : t('settings.storageLocal')) + '</span></div>' +
            (S.user ? '<div class="row"><span class="lbl"></span><button class="btn btn-small btn-ghost" type="button" data-action="logout">' + esc(t('settings.logout')) + '</button></div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="settings-group" data-free-group>' +
          '<h3>' + esc(t('settings.freeTitle')) + '</h3>' +
          '<div class="card">' +
            '<div class="row"><span class="badge accent" data-free-badge>🎁 ' + esc(t('settings.freeBadge')) + '</span></div>' +
            '<p class="small muted" style="padding:0 4px 12px;margin:0;line-height:1.55">' + esc(t('settings.freeDesc')) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="settings-group" data-backup-group>' +
          '<h3>' + esc(t('settings.backup')) + '</h3>' +
          '<div class="card">' +
            '<div class="row"><span class="lbl">💾 ' + esc(t('settings.autoSave')) + '</span>' +
              '<span class="val"><span class="badge accent" data-autosave-on>✓ ' + esc(t('settings.autoSaveOn')) + '</span></span></div>' +
            '<p class="small muted" style="padding:0 4px 12px;margin:0;line-height:1.55">' + esc(t('settings.autoSaveDesc')) + '</p>' +
            '<div class="row" data-backup-count style="border-top:1px solid var(--line)"><span class="lbl">' +
              esc(t('settings.backupCount', savedCounts)) + '</span></div>' +
            '<button class="row" type="button" data-action="save-device">' +
              '<span class="lbl">💾 ' + esc(t('settings.saveDevice')) + '</span><span class="val">⤓</span></button>' +
            '<button class="row" type="button" data-action="load-backup">' +
              '<span class="lbl">📂 ' + esc(t('settings.loadBackup')) + '</span><span class="val">⤒</span></button>' +
            '<input id="backup-file-input" type="file" accept="application/json,.json" hidden />' +
          '</div>' +
        '</div>' +
        '<div class="settings-group">' +
          '<h3>' + esc(t('settings.data')) + '</h3>' +
          '<div class="card">' +
            '<button class="row" type="button" data-action="export" style="border-bottom:1px solid var(--line)">' +
              '<span class="lbl">' + esc(t('settings.export')) + '</span><span class="val">⤓</span></button>' +
            '<button class="row" type="button" data-action="reset">' +
              '<span class="lbl">' + esc(t('settings.reset')) + '</span><span class="val">🗑</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="settings-group">' +
          '<h3>' + esc(t('settings.about')) + '</h3>' +
          '<div class="card small muted">' + esc(t('settings.aboutDesc')) +
            '<div style="margin-top:8px">Pi SDK v2.0 · ' + (S.config.sandbox ? 'Testnet (sandbox)' : 'Mainnet') + '</div>' +
            '<button class="btn btn-small btn-ghost" type="button" data-action="open-privacy" style="margin-top:10px">' +
              '🔒 ' + esc(t('privacy.short')) + '</button>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  /* ───────────────── 스크롤 위치 보존 ─────────────────
     같은 화면 안에서 계절 필터·탭·칩·헌화를 눌렀을 때 화면이 맨 위로 튀지 않도록,
     다시 그리기 직전의 스크롤 위치와 '누른 버튼의 화면상 위치'를 기억했다가 그대로
     되돌립니다. 화면 자체가 바뀔 때(홈 ↔ 추모관 ↔ 설정)만 맨 위로 올라갑니다. */
  var ViewMemo = { view: null, memorialId: null };
  var scrollSeq = 0;   // 늦게 도착한 보정이 다음 화면 스크롤을 건드리지 않도록 하는 순번

  function scrollTopNow() {
    try { return Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0)); } catch (e) { return 0; }
  }

  function setScrollTop(y) {
    var target = Math.max(0, Math.round(Number(y) || 0));
    try { window.scrollTo(0, target); } catch (e) { /* ignore */ }
    try {
      var de = document.scrollingElement || document.documentElement;
      if (de && Math.abs((de.scrollTop || 0) - target) > 1) de.scrollTop = target;
    } catch (e) { /* ignore */ }
  }

  /** 다시 그려도 같은 버튼을 찾을 수 있는 선택자(화면상 위치 보정용). */
  function nodeSelector(node) {
    if (!node || !node.getAttribute) return '';
    if (node.id) {
      try {
        return '#' + (window.CSS && window.CSS.escape ? window.CSS.escape(node.id) : node.id.replace(/([^\w-])/g, '\\$1'));
      } catch (e) { /* 아래 속성 선택자로 */ }
    }
    var names = ['data-action', 'data-tab', 'data-season', 'data-type', 'data-id', 'data-lang',
      'data-loc', 'data-act', 'data-theme', 'data-vis', 'data-subject', 'data-sec', 'data-music', 'data-mode'];
    var parts = [];
    names.forEach(function (name) {
      if (!node.hasAttribute(name)) return;
      parts.push('[' + name + '="' + String(node.getAttribute(name)).replace(/(["\\])/g, '\\$1') + '"]');
    });
    if (!parts.length) return '';
    return String(node.tagName || '*').toLowerCase() + parts.join('');
  }

  function scrollMemo(scroller, anchor) {
    var memo = { y: 0, sel: '', top: 0, live: false };
    memo.y = scroller ? Math.max(0, Math.round(scroller.scrollTop || 0)) : scrollTopNow();
    if (anchor && anchor.getBoundingClientRect) {
      memo.sel = nodeSelector(anchor);
      var rect = anchor.getBoundingClientRect();
      memo.top = Math.round(rect.top || 0);
      memo.live = Boolean((rect.width || 0) + (rect.height || 0));
    }
    return memo;
  }

  /** 기억한 위치로 되돌립니다. 누른 버튼이 있으면 그 버튼의 화면 위치를 기준으로 보정합니다. */
  function applyScrollMemo(memo, scroller) {
    if (!memo) return;
    var token = ++scrollSeq;
    var box = scroller || null;
    var getY = function () {
      if (box) { try { return Math.max(0, Math.round(box.scrollTop || 0)); } catch (e) { return 0; } }
      return scrollTopNow();
    };
    var setY = function (value) {
      var target = Math.max(0, Math.round(Number(value) || 0));
      if (box) { try { box.scrollTop = target; } catch (e) { /* ignore */ } }
      else setScrollTop(target);
    };
    setY(memo.y);
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    var fix = function () {
      if (token !== scrollSeq) return;   // 그 사이 화면이 바뀌었으면 건드리지 않습니다.
      var want = memo.y;
      if (memo.sel && memo.live) {
        var node = null;
        try { node = document.querySelector(memo.sel); } catch (e) { node = null; }
        var usable = node && (box ? (node === box || box.contains(node)) : document.body.contains(node));
        if (usable) {
          var delta = Math.round(node.getBoundingClientRect().top || 0) - memo.top;
          if (delta) want = getY() + delta;
        }
      }
      if (Math.abs(getY() - want) > 1) setY(want);
      if (!box && Tip.node) reanchorTip();
    };
    raf(function () { fix(); raf(fix); });
  }

  /** 다시 그려도 입력 중이던 칸의 커서 위치가 그대로 남도록 기억합니다. */
  function rememberFocus() {
    var active = document.activeElement;
    if (!active || active === document.body || !el.view || !el.view.contains(active)) return null;
    var sel = nodeSelector(active);
    if (!sel) return null;
    var info = { sel: sel, start: null, end: null };
    try {
      if (typeof active.selectionStart === 'number') { info.start = active.selectionStart; info.end = active.selectionEnd; }
    } catch (e) { /* date 등 selection 미지원 입력 */ }
    return info;
  }

  function restoreFocus(info) {
    if (!info || !info.sel) return;
    var node = null;
    try { node = document.querySelector(info.sel); } catch (e) { node = null; }
    if (!node || node === document.activeElement || !node.focus) return;
    try {
      node.focus({ preventScroll: true });
      if (info.start != null && typeof node.setSelectionRange === 'function') node.setSelectionRange(info.start, info.end);
    } catch (e) { /* ignore */ }
  }

  function render(opts) {
    opts = opts || {};
    if (!S.user && S.view !== 'welcome') S.view = 'welcome';
    var html;
    if (S.view === 'welcome') html = welcomeHtml();
    else if (S.view === 'home') html = homeHtml();
    else if (S.view === 'create') html = createHtml();
    else if (S.view === 'memorial') html = memorialHtml();
    else if (S.view === 'settings') html = settingsHtml();
    else html = welcomeHtml();

    // 같은 화면을 다시 그리는 것이면 스크롤 위치를 지키고, 화면이 바뀌면 맨 위로 갑니다.
    var viewNow = S.view === 'memorial' && S.memorial ? 'memorial:' + S.memorial.id : S.view;
    var sameView = ViewMemo.view === viewNow;
    var keep = opts.keepScroll === true || (opts.keepScroll !== false && sameView);
    var memo = keep ? scrollMemo(null, opts.anchor || null) : null;
    var focus = keep ? rememberFocus() : null;

    if (keep) el.view.classList.add('is-instant'); else el.view.classList.remove('is-instant');
    el.view.innerHTML = html;
    document.body.dataset.theme = (S.view === 'memorial' && S.memorial) ? S.memorial.theme : (S.lastTheme || 'kr-hanji');
    el.langBtn.textContent = (LANGS.filter(function (l) { return l.code === S.lang; })[0] || LANGS[0]).label;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (node) {
      var key = node.getAttribute('data-i18n');
      var text = t(key);
      if (text && text !== key) node.textContent = text;
    });
    try { document.title = t('brand') + ' · Pi Family Memorial'; } catch (e) { /* ignore */ }
    if (el.privacyLink) el.privacyLink.textContent = t('privacy.footer');
    el.tabbar.hidden = S.view === 'welcome';
    Array.prototype.forEach.call(el.tabbar.querySelectorAll('.tab'), function (btn) {
      var tab = btn.getAttribute('data-tab');
      // 추모관 상세에서는 항상 '내 정원'이 활성화되고, 홈에서는 마지막으로 누른 탭(navTab)을 유지합니다.
      var current = S.view === 'memorial'
        ? tab === 'garden'
        : (S.view === 'home' ? tab === (S.navTab || 'home') : (S.view === 'settings' && tab === 'settings'));
      if (current) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
    });
    ViewMemo.view = viewNow;
    if (keep) {
      restoreFocus(focus);
      applyScrollMemo(memo, null);
    } else {
      scrollSeq++;   // 이전 화면의 늦은 보정을 무효로
      setScrollTop(0);
    }
  }

  function setHash(hash) {
    try { history.replaceState(null, '', hash || location.pathname); } catch (e) { /* file:// 등 */ }
  }

  /* ───────────────── 데이터 로딩 ───────────────── */
  async function loadHome() {
    try {
      if (S.mode === 'local') {
        // 로컬 모드에서는 파일(IndexedDB)을 먼저 읽어 표지 이미지 URL 을 준비합니다.
        await hydrateMedia(Local.read().memories);
        S.listings = await Data.listMemorials('mine');
      } else {
        S.listings = await Data.listMemorials('mine');
        // 서버 무료 플랜은 재시작·재배포 시 디스크가 초기화됩니다.
        // 서버 목록이 비었는데 기기에 백업이 남아 있으면 자동으로 화면과 서버에 복원합니다.
        var mir = mirrorStore();
        if (S.user && ((!S.listings.length && mir.memorials.length) || mir.pendingRestore)) {
          var restored = await autoRestoreMirror();
          if (restored) {
            S.listings = await Data.listMemorials('mine');
            toast(t('backup.autoRestored', { n: restored }), 3800);
          }
        }
      }
      pickTodayMemory();
    } catch (err) {
      console.warn(err);
      S.listings = [];
    }
  }

  function pickTodayMemory() {
    var db = S.mode === 'local' ? Local.read() : null;
    var pool = [];
    if (S.mode === 'local' && db) {
      var mine = {};
      db.memorials.forEach(function (m) { if (m.ownerUid === S.user.uid) mine[m.id] = m; });
      db.memories.forEach(function (mem) {
        if (mine[mem.memorialId]) {
          pool.push({ id: mem.id, memorialId: mem.memorialId, caption: mem.caption, place: mem.place, takenAt: mem.takenAt, memorialTitle: mine[mem.memorialId].title, med: mem });
        }
      });
    } else {
      // 서버 모드: 이미 불러온 목록의 커버 정보를 이용해 추억 카드 구성
      S.listings.forEach(function (m) {
        if (m.cover) pool.push({ memorialId: m.id, caption: m.epigraph, memorialTitle: m.title, med: { id: 'cover_' + m.id, kind: 'photo', url: m.cover }, takenAt: m.updatedAt });
      });
    }
    if (!pool.length) { S.todayMemory = null; return; }
    S.todayMemory = pool[Math.floor(Math.random() * pool.length)];
    if (S.mode === 'local' && S.todayMemory.med && !mediaUrl(S.todayMemory.med)) {
      // hydrate
      hydrateMedia([S.todayMemory.med]).catch(function () {});
    }
  }

  async function openMemorial(id) {
    busy();
    try {
      var d;
      try {
        d = await Data.getMemorial(id);
      } catch (firstErr) {
        // 서버가 초기화된 뒤 예전 주소(#/m/...)로 들어온 경우: 기기 백업에서 복원하고 새 주소로 다시 엽니다.
        if (S.mode === 'server' && mirrorStore().memorials.length) {
          var restored = await autoRestoreMirror();
          var mapped = restoreState.map && restoreState.map[id];
          if (restored && mapped) { d = await Data.getMemorial(mapped); id = mapped; }
          else throw firstErr;
        } else throw firstErr;
      }
      S.memorial = d.memorial;
      S.guestbook = d.guestbook || [];
      S.memories = await Data.listMemories(id);
      S.memorialId = id;
      S.tab = 'timeline';
      S.seasonalFilter = 'all';
      S.seasonDraft = null;
      S.seasonal = await Data.listSeasonal(id);
      S.view = 'memorial';
      S.navTab = 'garden';
      S.lastTheme = S.memorial.theme;
      document.body.dataset.theme = S.memorial.theme;
      setHash('#/m/' + id);
    } catch (err) {
      toast(err.message || t('common.error'), 3000);
    } finally {
      unbusy();
      render();
    }
  }

  async function goGarden() {
    closeModal();
    S.navTab = 'garden';
    // 열어 둔 추모관이 있으면 그 추모관 상세 화면으로 돌아갑니다.
    if (S.memorial && S.memorial.id) {
      S.view = 'memorial';
      setHash('#/m/' + S.memorial.id);
      render();
      return;
    }
    // 목록을 아직 불러오지 못했으면 불러옵니다.
    if (!S.listings || !S.listings.length) {
      S.view = 'home';
      render();
      await loadHome();
    }
    // 추모관이 있으면 첫 번째 추모관으로 바로 들어갑니다.
    if (S.listings && S.listings.length) {
      await openMemorial(S.listings[0].id);
      return;
    }
    // 추모관이 하나도 없으면 홈 빈 안내를 보여 주되 '내 정원' 탭을 활성으로 둡니다.
    S.view = 'home';
    render();
  }

  /* ───────────────── 모달 ───────────────── */
  function closeModal() {
    if (Player.open) teardownPlayer();
    el.modal.hidden = true;
    el.modal.innerHTML = '';
    el.modal.classList.remove('modal-full');
  }
  function openSheet(html, opts) {
    opts = opts || {};
    hideTip(true);   // 시트/모달 뒤에 말풍선이 겹쳐 보이지 않도록 정리합니다.
    // 시트의 칩(계절·활동·길이 등)을 눌러 내용만 다시 그릴 때는 시트 스크롤도 지킵니다.
    var prevSheet = (!el.modal.hidden) ? el.modal.querySelector('.sheet') : null;
    var memo = (opts.keepScroll && prevSheet) ? scrollMemo(prevSheet, opts.anchor || null) : null;
    el.modal.innerHTML = '<div class="modal-backdrop" data-action="close-modal"></div>' + html;
    el.modal.hidden = false;
    var scroller = el.modal.querySelector('.sheet');
    if (!scroller) return;
    if (memo) applyScrollMemo(memo, scroller);
    else scroller.scrollTop = 0;
  }

  function languageSheet() {
    var list = LANGS.map(function (l) {
      return '<button type="button" data-action="set-lang" data-lang="' + l.code + '" aria-pressed="' + (S.lang === l.code) + '">' + esc(l.label) + '</button>';
    }).join('');
    openSheet('<div class="sheet"><div class="grabber"></div>' +
      '<div class="sheet-head"><h2>' + esc(t('settings.language')) + '</h2>' +
      '<button class="sheet-close" type="button" data-action="close-modal">✕</button></div>' +
      '<div class="lang-list">' + list + '</div></div>');
  }

  /* ───────────────── 개인정보처리방침 ───────────────── */
  function privacyDoc(lang) {
    return PRIVACY[lang] || PRIVACY.ko || null;
  }
  function privacyContact(doc) {
    var configured = (S.config && S.config.privacyContact) || '';
    return configured || (doc && doc.contactDefault) || '';
  }
  function privacyBodyHtml(doc) {
    var contact = privacyContact(doc);
    return (doc.sections || []).map(function (section) {
      return '<section class="privacy-sec"><h3>' + esc(section.h) + '</h3>' +
        (section.p || []).map(function (line) {
          return '<p>' + esc(String(line).split('{contact}').join(contact)) + '</p>';
        }).join('') +
        '</section>';
    }).join('');
  }
  function privacySheet(anchor) {
    var doc = privacyDoc(S.lang);
    if (!doc) return;
    var langRow = LANGS.map(function (l) {
      return '<button type="button" data-action="privacy-lang" data-lang="' + l.code + '" aria-pressed="' +
        (S.lang === l.code) + '">' + esc(l.short || l.code.toUpperCase()) + '</button>';
    }).join('');
    var webLink = S.mode === 'server'
      ? '<a class="btn btn-small btn-ghost" href="/privacy?lang=' + encodeURIComponent(S.lang) + '"' +
        ' target="_blank" rel="noopener noreferrer" data-privacy-web="1">' + esc(t('privacy.openWeb')) + '</a>'
      : '';
    openSheet('' +
      '<div class="sheet privacy-sheet" data-privacy>\n' +
        '<div class="grabber"></div>' +
        '<div class="sheet-head"><h2>' + esc(doc.title) + '</h2>' +
          '<button class="sheet-close" type="button" data-action="close-modal">✕</button></div>' +
        '<p class="small muted privacy-meta">' + esc(t('privacy.updated', { date: doc.date })) + '</p>' +
        '<div class="privacy-langs"><h3 class="small muted">' + esc(doc.langLabel || t('settings.language')) + '</h3>' +
          '<div class="lang-list">' + langRow + '</div></div>' +
        '<p class="privacy-intro">' + esc(t('privacy.summary')) + '</p>' +
        '<div class="privacy-body" data-privacy-body>' + privacyBodyHtml(doc) + '</div>' +
        '<div class="btn-row privacy-actions">' + webLink +
          '<button class="btn" type="button" data-action="close-modal">' + esc(t('privacy.close')) + '</button>' +
        '</div>' +
      '</div>', { keepScroll: Boolean(anchor), anchor: anchor || null });
  }

  /* 주소 복사 — Pi Browser 등 새 창이 막히는 환경 대비 */
  function legacyCopy(text) {
    try {
      var input = document.createElement('textarea');
      input.value = text;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.top = '-1000px';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      try { input.setSelectionRange(0, text.length); } catch (e) { /* ignore */ }
      var ok = document.execCommand ? document.execCommand('copy') : false;
      document.body.removeChild(input);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }
  function copyToClipboard(text) {
    if (!text) return;
    var done = function () { toast(t('ai.copied'), 2800); };
    var failed = function () { toast(t('ai.copyFailed', { url: text }), 5200); };
    try {
      var clip = window.navigator && window.navigator.clipboard;
      if (clip && typeof clip.writeText === 'function') {
        clip.writeText(text).then(done, function () { if (legacyCopy(text)) done(); else failed(); });
        return;
      }
    } catch (e) { /* 아래 fallback */ }
    if (legacyCopy(text)) done(); else failed();
  }

  function uploadSheet() {
    S.pendingFiles = [];
    var max = S.config.maxUploadMb || 100;
    openSheet('' +
      '<div class="sheet">' +
        '<div class="grabber"></div>' +
        '<div class="sheet-head"><h2>' + esc(t('upload.title')) + '</h2>' +
          '<button class="sheet-close" type="button" data-action="close-modal">✕</button></div>' +
        '<label class="dropzone" for="file-input">' +
          '<span class="big">📷</span>' +
          '<strong>' + esc(t('upload.pick')) + '</strong>' +
          '<span class="small" style="display:block;margin-top:4px">' + esc(t('upload.pickHint', { mb: max })) + '</span>' +
        '</label>' +
        '<input id="file-input" type="file" accept="image/*,video/*" multiple hidden />' +
        '<div class="preview-grid" id="preview-grid"></div>' +
        '<div class="field" style="margin-top:14px"><label for="u-caption">' + esc(t('upload.caption')) + '</label>' +
          '<textarea id="u-caption" maxlength="500" placeholder="' + esc(t('upload.captionPh')) + '"></textarea></div>' +
        '<div class="btn-row">' +
          '<div class="field" style="flex:1"><label for="u-date">' + esc(t('upload.date')) + '</label>' +
            '<input id="u-date" type="date" /></div>' +
          '<div class="field" style="flex:1"><label for="u-place">' + esc(t('upload.place')) + '</label>' +
            '<input id="u-place" type="text" maxlength="120" placeholder="' + esc(t('upload.placePh')) + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="u-tags">' + esc(t('upload.tags')) + '</label>' +
          '<input id="u-tags" type="text" maxlength="200" placeholder="' + esc(t('upload.tagsPh')) + '" /></div>' +
        '<div class="progress" id="up-progress" hidden><i></i></div>' +
        '<div class="btn-row">' +
          '<button class="btn" type="button" data-action="close-modal">' + esc(t('common.cancel')) + '</button>' +
          '<button class="btn btn-primary" type="button" data-action="upload-submit">' + esc(t('upload.submit')) + '</button>' +
        '</div>' +
      '</div>');

    var input = document.getElementById('file-input');
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      S.pendingFiles = files;
      var grid = document.getElementById('preview-grid');
      if (!grid) return;
      grid.innerHTML = files.map(function (f) {
        var url = URL.createObjectURL(f);
        return (f.type || '').indexOf('video/') === 0
          ? '<div><video src="' + url + '" muted playsinline></video></div>'
          : '<div><img src="' + url + '" alt="" /></div>';
      }).join('');
    });
  }

  function memorialSettingsSheet() {
    var m = S.memorial;
    if (!m) return;
    var themeOpts = THEMES.map(function (th) {
      return '<button class="theme-opt" type="button" data-action="set-theme" data-theme="' + esc(th.id) + '"' +
        ' aria-pressed="' + (m.theme === th.id) + '">' +
        '<span class="sw" style="background:' + themeSwatchStyle(th.id) + '"></span>' +
        '<span class="nm">' + esc(themeName(th.id)) + '</span></button>';
    }).join('');
    openSheet('' +
      '<div class="sheet">' +
        '<div class="grabber"></div>' +
        '<div class="sheet-head"><h2>' + esc(t('mem.settings')) + '</h2>' +
          '<button class="sheet-close" type="button" data-action="close-modal">✕</button></div>' +
        '<h3 class="small muted" style="margin-bottom:6px">' + esc(t('create.theme')) + '</h3>' +
        '<div class="theme-grid">' + themeOpts + '</div>' +
        '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('create.visibility')) + '</h3>' +
        '<button class="vis-opt" type="button" data-action="set-vis" data-vis="private" aria-pressed="' + (m.visibility === 'private') + '">' +
          '<span class="dot"></span><span><strong>' + esc(t('create.visPrivate')) + '</strong>' +
          '<small>' + esc(t('create.visPrivateDesc')) + '</small></span></button>' +
        '<button class="vis-opt" type="button" data-action="set-vis" data-vis="family" aria-pressed="' + (m.visibility === 'family') + '">' +
          '<span class="dot"></span><span><strong>' + esc(t('create.visFamily')) + '</strong>' +
          '<small>' + esc(t('create.visFamilyDesc')) + '</small></span></button>' +
        '<p class="autosave-note small muted" data-autosave-note>💾 ' + esc(t('mem.autoSaveNote')) + '</p>' +
        '<div class="stack">' +
          '<button class="btn btn-primary" type="button" data-action="save-device">💾 ' + esc(t('settings.saveDevice')) + '</button>' +
          '<button class="btn btn-danger" type="button" data-action="delete-memorial">' + esc(t('common.delete')) + '</button>' +
          '<button class="btn btn-ghost" type="button" data-action="close-modal">' + esc(t('common.close')) + '</button>' +
        '</div>' +
      '</div>');
  }

  function seasonDraftDefault() {
    return {
      season: currentSeasonId(),
      activityId: '',
      customLabel: '',
      title: '',
      note: '',
      useAll: true,
      memoryIds: [],
      mode: 'real',
      durationSec: 60,
      music: 'warm'
    };
  }

  function seasonalCardHtml(a) {
    var meta = seasonMeta(a.season);
    var scenes = a.scenes || [];
    var cover = scenes[0];
    var thumb = (cover && cover.kind === 'photo' && cover.url)
      ? '<img src="' + esc(cover.url) + '" alt="" loading="lazy" />'
      : '<span class="s-ico">' + meta.icon + '</span>';
    var owner = S.memorial && S.memorial.isOwner;
    return '' +
      '<div class="s-card" data-season-card="' + esc(a.id) + '">' +
        '<button class="s-open" type="button" data-action="watch-seasonal" data-id="' + esc(a.id) + '">' +
          '<span class="s-thumb">' + thumb +
            '<span class="s-badge">' + meta.icon + ' ' + esc(t('season.' + a.season)) + '</span>' +
          '</span>' +
          '<span class="s-body">' +
            '<strong>' + esc(a.title || activityName(a)) + '</strong>' +
            '<span class="small muted">' + esc(activityName(a)) + '</span>' +
            '<span class="s-meta">' + (cover && cover.kind === 'video' ? '🎬 ' : '') +
              esc(t('seasonal.scenes', { n: scenes.length })) +
              ' · ⏱ ' + esc(lengthLabel(a.durationSec)) +
              (a.mode === 'ai' ? ' · <span class="badge ai">✨ ' + esc(t('seasonal.aiBadge')) + '</span>' : '') +
            '</span>' +
          '</span>' +
        '</button>' +
        '<div class="s-actions">' +
          '<button class="btn btn-small btn-primary" type="button" data-action="watch-seasonal" data-id="' + esc(a.id) + '">▶ ' +
            esc(t('seasonal.watch')) + '</button>' +
          (owner ? '<button class="btn btn-small btn-ghost" type="button" data-action="delete-seasonal" data-id="' +
            esc(a.id) + '">' + esc(t('common.delete')) + '</button>' : '') +
        '</div>' +
      '</div>';
  }

  /* ───────────────── 내가 쓰는 AI 사이트 (이 기기에 저장) ───────────────── */
  function siteHostLabel(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return String(url || ''); }
  }
  /** 사용자가 입력한 주소를 https 주소로 다듬습니다. 잘못된 주소면 빈 문자열. */
  function normalizeSiteUrl(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if (!text) return '';
    if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
    var url;
    try { url = new URL(text); } catch (e) { return ''; }
    if (url.protocol !== 'https:') return '';
    if (!url.hostname || url.hostname.indexOf('.') < 0) return '';
    if (!/^[a-z0-9.-]+$/i.test(url.hostname)) return '';
    return url.origin + (url.pathname === '/' ? '' : url.pathname);
  }
  function customSites() {
    var raw = null;
    try { raw = window.localStorage.getItem(AI_SITES_KEY); } catch (e) { raw = null; }
    var list = [];
    try { list = raw ? JSON.parse(raw) : []; } catch (e) { list = []; }
    if (!Array.isArray(list)) return [];
    var out = [];
    list.forEach(function (item) {
      var url = normalizeSiteUrl(typeof item === 'string' ? item : (item && item.url));
      if (!url) return;
      if (AI_SITES.some(function (s) { return s.url === url; })) return;
      if (out.some(function (s) { return s.url === url; })) return;
      var name = (item && item.name ? String(item.name) : '').trim().slice(0, 40);
      out.push({ name: name || siteHostLabel(url), url: url });
    });
    return out.slice(0, MAX_CUSTOM_SITES);
  }
  function saveCustomSites(list) {
    try { window.localStorage.setItem(AI_SITES_KEY, JSON.stringify(list)); } catch (e) { /* 저장 불가(사생활 보호 모드 등) */ }
  }

  function aiCustomSitesHtml() {
    var list = customSites();
    var draft = S.aiSiteDraft || { name: '', url: '' };
    var rows = list.map(function (site) {
      return '<div class="ai-site ai-site-own" data-own-site="' + esc(site.url) + '">' +
        '<a class="ai-site-link" href="' + esc(site.url) + '" target="_blank" rel="noopener noreferrer" data-own-link="' + esc(site.url) + '">' +
          '<span class="ai-site-nm">' + esc(site.name) + '</span>' +
          '<span class="ai-site-url">' + esc(site.url.replace(/^https:\/\//, '')) + '</span>' +
        '</a>' +
        '<button class="btn btn-small btn-primary ai-site-open" type="button" data-action="prompt-open-site"' +
          ' data-url="' + esc(site.url) + '" data-name="' + esc(site.name) + '">' + esc(t('ai.openSite')) + '</button>' +
        '<button class="btn btn-small btn-ghost ai-site-share" type="button" data-action="share-ai-site"' +
          ' data-url="' + esc(site.url) + '" data-name="' + esc(site.name) + '">' + esc(t('ai.shareSite')) + '</button>' +
        '<div class="ai-site-minirow">' +
          '<button class="ai-site-mini" type="button" data-action="copy-ai-site" data-url="' + esc(site.url) + '">' +
            '🔗 ' + esc(t('ai.copy')) + '</button>' +
          '<button class="ai-site-mini ai-site-del" type="button" data-action="delete-ai-site"' +
            ' data-url="' + esc(site.url) + '" data-tip="tip.siteDelete" aria-label="' + esc(site.name + ' ' + t('common.delete')) + '">' +
            esc(t('common.delete')) + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
    return '<div class="ai-custom" id="aiCustom">' +
      '<h3 class="ai-custom-title">' + esc(t('ai.custom.title')) + '</h3>' +
      '<p class="small muted">' + esc(t('ai.custom.desc')) + '</p>' +
      '<div class="field" style="margin-top:10px"><label for="ai-site-name">' + esc(t('ai.custom.name')) +
        ' <span>' + esc(t('common.optional')) + '</span></label>' +
        '<input id="ai-site-name" type="text" maxlength="40" placeholder="' + esc(t('ai.custom.namePh')) +
        '" value="' + esc(draft.name || '') + '" /></div>' +
      '<div class="field" style="margin-bottom:8px"><label for="ai-site-url">' + esc(t('ai.custom.url')) + '</label>' +
        '<input id="ai-site-url" type="text" inputmode="url" maxlength="300" placeholder="' + esc(t('ai.custom.urlPh')) +
        '" value="' + esc(draft.url || '') + '" /></div>' +
      (S.aiSiteError ? '<p class="small field-error" role="alert">' + esc(S.aiSiteError) + '</p>' : '') +
      '<button class="btn ai-site-save" type="button" data-action="save-ai-site" data-tip="tip.siteSave">＋ ' +
        esc(t('ai.custom.save')) + '</button>' +
      (rows
        ? '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('ai.custom.listTitle')) + '</h3>' +
          '<div class="ai-site-list ai-owned-list">' + rows + '</div>'
        : '') +
    '</div>';
  }

  function saveAiSite() {
    var nameNode = document.getElementById('ai-site-name');
    var urlNode = document.getElementById('ai-site-url');
    var name = nameNode ? String(nameNode.value || '').trim().slice(0, 40) : '';
    var raw = urlNode ? String(urlNode.value || '').trim() : '';
    S.aiSiteDraft = { name: name, url: raw };
    var url = normalizeSiteUrl(raw);
    var list = customSites();
    if (!url) {
      S.aiSiteError = t('ai.custom.badUrl');
      refreshHub();
      return;
    }
    if (AI_SITES.some(function (s) { return s.url === url; }) || list.some(function (s) { return s.url === url; })) {
      S.aiSiteError = t('ai.custom.dup');
      refreshHub();
      return;
    }
    if (list.length >= MAX_CUSTOM_SITES) {
      S.aiSiteError = t('ai.custom.full', { n: MAX_CUSTOM_SITES });
      refreshHub();
      return;
    }
    list.push({ name: name || siteHostLabel(url), url: url });
    saveCustomSites(list);
    S.aiSiteError = '';
    S.aiSiteDraft = { name: '', url: '' };
    refreshHub();
    toast(t('ai.custom.saved'), 2400);
  }

  function deleteAiSite(url) {
    var target = normalizeSiteUrl(url);
    if (!target) return;
    saveCustomSites(customSites().filter(function (s) { return s.url !== target; }));
    S.aiSiteError = '';
    refreshHub();
    toast(t('ai.custom.deleted'), 2200);
  }

  /* ───────────────── 추천 프롬프트 (계절·활동에 맞춰 자동 생성) ───────────────── */
  function promptState(loc) {
    var pd = S.aiPrompt[loc];
    if (!pd) {
      pd = S.aiPrompt[loc] = {
        lang: S.lang === 'ko' ? 'ko' : 'en',
        season: '', activityId: '', customLabel: '', variant: 0,
        text: '', sig: '', edited: false, rendered: null, timer: null, langTouched: false
      };
    }
    if (typeof pd.variant !== 'number') pd.variant = 0;
    return pd;
  }
  /** 프롬프트에 쓸 계절·활동: 시트는 작성 중인 초안, 허브는 프롬프트 카드에서 고른 값 */
  function promptSource(loc) {
    var pd = promptState(loc);
    if (loc === 'sheet' && S.seasonDraft) {
      return { season: S.seasonDraft.season, activityId: S.seasonDraft.activityId, customLabel: S.seasonDraft.customLabel || '' };
    }
    if (!pd.season) {
      pd.season = currentSeasonId();
      var presets = presetsFor(pd.season) || [];
      pd.activityId = presets[0] || '';
    }
    return { season: pd.season, activityId: pd.activityId || '', customLabel: pd.customLabel || '' };
  }
  function promptLabel(season, actId, customLabel, lang) {
    if (!actId) return '';
    if (actId === 'custom') return String(customLabel || '').trim();
    var table = I18N.STRINGS[lang] || I18N.STRINGS.ko;
    var keys = [activityKey(season, actId), 'act.' + season + '.' + actId, 'actpet.' + season + '.' + actId];
    for (var i = 0; i < keys.length; i++) {
      if (table[keys[i]]) return table[keys[i]];
    }
    return '';
  }
  function promptSignature(source, lang, variant) {
    var m = S.memorial || {};
    return [source.season, source.activityId || '', source.customLabel || '', lang,
      String(Number(variant) || 0), m.honoreeName || m.title || ''].join('|');
  }
  /** 이 계절·활동에 어울리는 장면 목록(사람 5종 · 반려동물 프리셋 · 직접 입력). */
  function promptScenes(season, actId, customLabel) {
    var sid = PROMPT_BANK[season] ? season : 'spring';
    if (actId === 'custom') return PROMPT_CUSTOM[sid] || PROMPT_CUSTOM.spring;
    if (subjectTypeOf() === 'pet') {
      var petList = (PROMPT_BANK_PET[sid] || {})[actId];
      if (petList && petList.length) return petList;
    }
    var list = (PROMPT_BANK[sid] || {})[actId];
    if (list && list.length) return list;
    return PROMPT_FALLBACK[sid] || PROMPT_FALLBACK.spring;
  }
  /** 같은 계절·활동 안에서 몇 번째 장면을 보여줄지(장면 수를 넘어가면 처음으로). */
  function promptSceneIndex(list, variant) {
    var n = (list && list.length) || 1;
    var v = Math.round(Number(variant) || 0);
    return ((v % n) + n) % n;
  }
  /** 장면 뒤에 붙는 계절 한 마디 — 프롬프트에 계절이 분명히 드러나게 합니다. */
  var PROMPT_SEASON_WORD = {
    spring: { ko: '봄날', en: 'warm spring' },
    summer: { ko: '여름날', en: 'bright summer' },
    autumn: { ko: '가을날', en: 'crisp autumn' },
    winter: { ko: '겨울날', en: 'cold winter' }
  };
  /** AI 영상 사이트에 붙여넣을 추천 프롬프트를 만듭니다(한국어·영어 · 장면 순환). */
  function buildAiPrompt(season, actId, customLabel, lang, variant) {
    var list = promptScenes(season, actId, customLabel);
    var idx = promptSceneIndex(list, variant);
    var scene = list[idx] || (PROMPT_FALLBACK.spring || [])[0] || { ko: '', en: '' };
    var closings = PROMPT_CLOSING[lang === 'ko' ? 'ko' : 'en'];
    var closing = closings[idx % closings.length];
    var seasonWord = PROMPT_SEASON_WORD[PROMPT_BANK[season] ? season : 'spring'];
    var m = S.memorial || {};
    var honoree = String(m.honoreeName || m.title || '').trim();
    var table = I18N.STRINGS[lang] || I18N.STRINGS.ko;
    var generic = table['ai.prompt.generic'] || '';
    var label = promptLabel(season, actId, customLabel, lang) || generic;
    if (lang === 'ko') {
      var tail = honoree
        ? '그리운 ' + honoree + '님과 함께한 ' + seasonWord.ko + '의 장면.'
        : seasonWord.ko + '의 한 장면.';
      return [String(scene.ko || '').replace(/\{a\}/g, label), tail, closing].join(' ');
    }
    var enScene = String(scene.en || '').replace(/\{a\}/g, label || 'a moment together');
    var enTail = honoree
      ? 'Remembering ' + honoree + ' on a ' + seasonWord.en + ' day.'
      : 'A ' + seasonWord.en + ' day.';
    return [enScene, enTail, closing].join(' ');
  }
  /** 지금 화면에 보여줄 프롬프트 문구(사용자가 고친 문구는 같은 조건에서 유지). */
  function promptText(loc) {
    var pd = promptState(loc);
    var source = promptSource(loc);
    var sig = promptSignature(source, pd.lang, pd.variant);
    var value = (pd.edited && pd.sig === sig)
      ? pd.text
      : buildAiPrompt(source.season, source.activityId, source.customLabel, pd.lang, pd.variant);
    pd.rendered = { sig: sig, text: value };
    return { text: value, sig: sig, source: source, lang: pd.lang, variant: pd.variant };
  }
  /** 사용자가 프롬프트를 고쳤는지 확인해 상태에 남깁니다(다시 그려도 사라지지 않게). */
  function capturePrompt(loc, node) {
    if (!node) return;
    var pd = promptState(loc);
    var base = pd.rendered || { sig: node.getAttribute('data-sig') || '', text: '' };
    pd.rendered = base;
    if (node.value !== base.text) {
      pd.text = node.value;
      pd.sig = base.sig;
      pd.edited = true;
    }
  }
  /** 다시 그리지 않고 프롬프트 입력칸만 새 문구로 바꿉니다. */
  function syncPromptArea(loc) {
    var node = document.getElementById('ai-prompt-' + loc);
    if (!node) return;
    var next = promptText(loc);
    node.value = next.text;
    node.setAttribute('data-sig', next.sig);
  }

  /** 「🔄 다른 장면」 — 같은 계절·활동 안에서 다음 분위기의 장면으로 넘깁니다.
     화면 전체를 다시 그리지 않고 프롬프트 카드만 갱신해 스크롤이 튀지 않습니다. */
  function anotherPromptScene(loc, anchor) {
    if (loc === 'sheet') captureSeasonForm();
    else capturePrompt('hub', document.getElementById('ai-prompt-hub'));
    var pd = promptState(loc);
    var source = promptSource(loc);
    var list = promptScenes(source.season, source.activityId, source.customLabel);
    pd.variant = promptSceneIndex(list, (Number(pd.variant) || 0) + 1);
    pd.edited = false;
    pd.sig = '';
    if (loc === 'sheet') seasonalSheet(anchor || null);
    else refreshHub(anchor || null);
  }

  function aiPromptHtml(loc, opts) {
    opts = opts || {};
    var state = promptText(loc);
    var pd = promptState(loc);
    var picks = '';
    if (!opts.compact) {
      var seasonChips = SEASONS.map(function (s) {
        return '<button class="chip opt-chip" type="button" data-action="prompt-season" data-loc="' + loc + '"' +
          ' data-season="' + s.id + '" aria-pressed="' + (state.source.season === s.id) + '">' +
          s.icon + ' ' + esc(t('season.' + s.id)) + '</button>';
      }).join('');
      var actChips = (presetsFor(state.source.season) || []).map(function (pid) {
        return '<button class="chip opt-chip" type="button" data-action="prompt-activity" data-loc="' + loc + '"' +
          ' data-act="' + esc(pid) + '" aria-pressed="' + (state.source.activityId === pid) + '">' +
          esc(t(activityKey(state.source.season, pid))) + '</button>';
      }).join('') +
        '<button class="chip opt-chip" type="button" data-action="prompt-activity" data-loc="' + loc + '"' +
        ' data-act="custom" aria-pressed="' + (state.source.activityId === 'custom') + '">✏️ ' +
        esc(t('ai.prompt.custom')) + '</button>';
      picks = '<div class="prompt-picks">' +
        '<span class="small muted">' + esc(t('ai.prompt.season')) + '</span>' +
        '<div class="chip-row prompt-seasons">' + seasonChips + '</div>' +
        '<span class="small muted">' + esc(t('ai.prompt.activity')) + '</span>' +
        '<div class="chip-row">' + actChips + '</div>' +
        (state.source.activityId === 'custom'
          ? '<div class="field" style="margin:8px 0 0"><label for="ai-prompt-custom-' + loc + '">' + esc(t('ai.prompt.activity')) + '</label>' +
            '<input id="ai-prompt-custom-' + loc + '" class="prompt-custom" type="text" maxlength="60" data-loc="' + loc + '"' +
            ' placeholder="' + esc(t('ai.prompt.customPh')) + '" value="' + esc(state.source.customLabel || '') + '" /></div>'
          : '') +
      '</div>';
    }
    var langBtns = ['ko', 'en'].map(function (l) {
      return '<button class="chip opt-chip prompt-lang" type="button" data-action="prompt-lang" data-loc="' + loc + '"' +
        ' data-lang="' + l + '" aria-pressed="' + (pd.lang === l) + '" data-tip="tip.promptLang">' +
        esc(t(l === 'ko' ? 'ai.prompt.langKo' : 'ai.prompt.langEn')) + '</button>';
    }).join('') +
      '<button class="chip opt-chip prompt-another" type="button" data-action="prompt-another" data-loc="' + loc + '"' +
      ' data-scene="' + (promptSceneIndex(promptScenes(state.source.season, state.source.activityId, state.source.customLabel), pd.variant) + 1) + '"' +
      ' data-tip="tip.promptAnother" aria-label="' + esc(t('ai.prompt.anotherAria')) + '">' +
      esc(t('ai.prompt.another')) + '</button>';
    return '<div class="ai-prompt" data-prompt-card="' + loc + '">' +
      '<div class="ai-prompt-head"><h3>' + esc(t('ai.prompt.title')) + '</h3>' +
        '<span class="badge ai">✨ ' + esc(t('ai.prompt.badge')) + '</span></div>' +
      '<p class="small muted">' + esc(t('ai.prompt.desc')) + '</p>' +
      picks +
      '<div class="chip-row prompt-langs">' + langBtns + '</div>' +
      '<textarea id="ai-prompt-' + loc + '" class="prompt-text" data-loc="' + loc + '" data-sig="' + esc(state.sig) + '"' +
        ' rows="6" maxlength="700" aria-label="' + esc(t('ai.prompt.aria')) + '">' + esc(state.text) + '</textarea>' +
      '<button class="btn btn-primary prompt-copy" type="button" data-action="prompt-copy" data-loc="' + loc + '"' +
        ' data-tip="tip.promptCopy">' + esc(t('ai.prompt.copy')) + '</button>' +
    '</div>';
  }

  /* AI 영상 만들기 — 「프롬프트 복사 + 열기」 주 버튼 · 「프롬프트+주소 보내기」 · 작은 주소 복사 */
  function aiHubHtml() {
    if (!AI_SITES.length) return '';
    var sites = AI_SITES.map(function (site) {
      return '<div class="ai-site" data-site="' + esc(site.id) + '">' +
        '<a class="ai-site-link" href="' + esc(site.url) + '" target="_blank" rel="noopener noreferrer"' +
          ' data-ai-link="' + esc(site.id) + '">' +
          '<span class="ai-site-nm">' + esc(site.name) + '</span>' +
          '<span class="ai-site-desc">' + esc(t('ai.site.' + site.id)) + '</span>' +
          '<span class="ai-site-url">' + esc(site.host) + '</span>' +
        '</a>' +
        '<button class="btn btn-small btn-primary ai-site-open" type="button" data-action="prompt-open-site"' +
          ' data-site="' + esc(site.id) + '" data-url="' + esc(site.url) + '" data-name="' + esc(site.name) + '"' +
          ' data-tip="tip.promptOpen">' + esc(t('ai.openSite')) + '</button>' +
        '<button class="btn btn-small btn-ghost ai-site-share" type="button" data-action="share-ai-site"' +
          ' data-site="' + esc(site.id) + '" data-url="' + esc(site.url) + '" data-name="' + esc(site.name) + '"' +
          ' data-tip="tip.siteShare">' + esc(t('ai.shareSite')) + '</button>' +
        '<div class="ai-site-minirow">' +
          '<button class="ai-site-mini" type="button" data-action="copy-ai-site"' +
            ' data-site="' + esc(site.id) + '" data-url="' + esc(site.url) + '">🔗 ' + esc(t('ai.copy')) + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
    return '<div class="ai-hub" id="aiHub">' +
      '<div class="ai-hub-head">' +
        '<h3>' + esc(t('ai.title')) + '</h3>' +
        '<span class="badge ai">' + esc(t('ai.badge')) + '</span>' +
      '</div>' +
      '<p class="small muted">' + esc(t('ai.desc')) + '</p>' +
      aiPromptHtml('hub') +
      '<p class="small muted ai-sites-title">' + esc(t('ai.sites')) + '</p>' +
      '<div class="ai-site-list">' + sites + '</div>' +
      aiCustomSitesHtml() +
      '<p class="ai-note small muted">' + esc(t('ai.note')) + '</p>' +
    '</div>';
  }

  /** AI 허브만 다시 그립니다(화면 맨 위로 튀지 않게). */
  function refreshHub(anchor) {
    var host = document.getElementById('aiHub');
    if (!host || !host.parentNode) { render({ keepScroll: true, anchor: anchor || null }); return; }
    capturePrompt('hub', document.getElementById('ai-prompt-hub'));
    var wrap = document.createElement('div');
    wrap.innerHTML = aiHubHtml();
    var fresh = wrap.firstElementChild;
    if (!fresh) { render({ keepScroll: true, anchor: anchor || null }); return; }
    var memo = scrollMemo(null, anchor || null);
    var focus = rememberFocus();
    host.parentNode.replaceChild(fresh, host);
    restoreFocus(focus);
    applyScrollMemo(memo, null);
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      try {
        var clip = window.navigator && window.navigator.clipboard;
        if (clip && typeof clip.writeText === 'function') {
          clip.writeText(text).then(function () { resolve(true); }, function () { resolve(legacyCopy(text)); });
          return;
        }
      } catch (e) { /* 아래 fallback */ }
      resolve(legacyCopy(text));
    });
  }

  /** 「프롬프트 복사」 — 복사하면 버튼이 「복사됨!」으로 바뀝니다. */
  function copyPrompt(loc, button) {
    var area = document.getElementById('ai-prompt-' + loc);
    var pd = promptState(loc);
    if (area) capturePrompt(loc, area);
    var text = area ? area.value : pd.text;
    if (!text) return;
    copyText(text).then(function (ok) {
      if (!ok) { toast(t('ai.prompt.copyFailed'), 4200); return; }
      if (!button) return;
      button.classList.add('copied');
      button.textContent = '✓ ' + t('ai.prompt.copied');
      if (pd.timer) clearTimeout(pd.timer);
      pd.timer = setTimeout(function () {
        if (button.parentNode) {
          button.classList.remove('copied');
          button.textContent = t('ai.prompt.copy');
        }
      }, 2400);
    });
  }

  /** 지금 화면의 추천 프롬프트(사용자가 고친 문구 포함). */
  function hubPromptText() {
    var area = document.getElementById('ai-prompt-hub');
    if (area) capturePrompt('hub', area);
    var pd = promptState('hub');
    return (area ? area.value : pd.text) || '';
  }

  /** 사이트를 새 창으로 엽니다. 사용자 클릭 처리 안에서 바로 호출해야 팝업이 막히지 않습니다. */
  function openSiteWindow(url) {
    try {
      var win = window.open(url, '_blank');
      if (win) {
        try { win.opener = null; } catch (e) { /* ignore */ }
        return true;
      }
    } catch (e) { /* 팝업 차단 · Pi Browser 미지원 */ }
    return false;
  }

  /** 「프롬프트 복사 + 열기」 — 프롬프트를 복사하고 그 사이트를 엽니다(주소로 덮어쓰지 않음). */
  function copyPromptAndOpen(url, name) {
    var text = hubPromptText();
    var opened = openSiteWindow(url);   // 클릭 직후 동기 호출
    copyText(text).then(function (ok) {
      if (!ok) { toast(t('ai.prompt.copyFailed'), 4200); return; }
      toast(opened ? t('ai.openCopied', { site: name }) : t('ai.openBlocked', { site: name }), 4800);
    });
  }

  /** 「프롬프트+주소 보내기」 — 공유 시트, 미지원이면 둘을 한 번에 복사. */
  function sharePromptAndSite(url, name) {
    var text = hubPromptText();
    var payload = text ? text + '\n\n' + url : url;
    /* 공유 시트가 열리지 않거나 취소되어도 클립보드에는 둘 다 남겨 둡니다. */
    var copyPromise = copyText(payload);
    var canShare = window.navigator && typeof window.navigator.share === 'function' &&
      (typeof window.navigator.canShare !== 'function' || window.navigator.canShare({ text: payload }));
    var useCopy = function () {
      copyPromise.then(function (ok) {
        toast(ok ? t('ai.shareCopied') : t('ai.shareFailed'), 4800);
      });
    };
    if (!canShare) { useCopy(); return; }
    try {
      window.navigator.share({ title: name || 'AI video', text: payload }).then(function () {
        /* 공유 시트에서 처리됨 (클립보드에도 함께 복사됨) */
      }, function (err) {
        if (err && err.name === 'AbortError') return;   // 사용자가 취소
        useCopy();
      });
    } catch (e) {
      useCopy();
    }
  }

  /** 계절 기록 목록(카드 그리드·빈 안내)만 문자열로 만듭니다. */
  function seasonalListHtml() {
    var list = (S.seasonal || []).filter(function (a) {
      return S.seasonalFilter === 'all' || a.season === S.seasonalFilter;
    });
    return list.length
      ? '<div class="s-grid">' + list.map(seasonalCardHtml).join('') + '</div>'
      : '<div class="empty"><span class="big">🍂</span><strong>' + esc(t('seasonal.empty')) + '</strong>' +
        '<p class="small" style="margin-top:6px">' + esc(t('seasonal.emptyDesc')) + '</p></div>';
  }

  function seasonalHtml() {
    if (!S.memories.length) {
      return '<div class="empty"><span class="big">🌱</span><strong>' + esc(t('seasonal.noMemories')) + '</strong>' +
        '<div class="btn-row" style="justify-content:center;margin-top:14px">' +
        '<button class="btn btn-small btn-primary" type="button" data-action="upload-open">＋ ' + esc(t('mem.add')) + '</button></div></div>';
    }
    var filters = ['all'].concat(SEASONS.map(function (s) { return s.id; }));
    var chips = filters.map(function (id) {
      var label = id === 'all' ? t('season.all') : t('season.' + id);
      var icon = id === 'all' ? '🗓' : seasonMeta(id).icon;
      var tipKey = id === 'all' ? 'tip.seasonAll' : 'tip.season' + id.charAt(0).toUpperCase() + id.slice(1);
      return '<button class="chip season-chip" type="button" data-action="season-filter" data-season="' + id + '" data-tip="' + tipKey + '"' +
        ' aria-pressed="' + (S.seasonalFilter === id) + '">' + icon + ' ' + esc(label) + '</button>';
    }).join('');
    return '' +
      '<div class="season-head">' +
        '<div class="season-brand">' + esc(t('forever.moments')) + '</div>' +
        '<h2 class="section-title" style="margin-top:2px">' + esc(t('seasonal.title')) + '</h2>' +
        '<p class="small muted">' + esc(t('seasonal.sub')) + '</p>' +
      '</div>' +
      '<div class="season-filters">' + chips + '</div>' +
      // 계절 필터 바로 아래에 추억 동영상 만들기 버튼을 붙여, 스크롤·하단 바에 가리지 않게 합니다.
      (S.memorial && S.memorial.isOwner
        ? '<div class="stack season-create"><button class="btn btn-primary" type="button" data-action="seasonal-new" data-tip="tip.seasonalCreate">＋ ' +
          esc(t('seasonal.create')) + '</button></div>'
        : '') +
      '<div class="s-panel" data-season-panel>' + seasonalListHtml() + '</div>' +
      aiHubHtml();
  }

  /** 말풍선이 가리키는 버튼이 다시 그려졌으면 새 버튼 위로 옮기고, 사라졌으면 감춥니다. */
  function refreshTip() {
    if (!Tip.node) return;
    if (!reanchorTip()) hideTip();
  }

  /** 계절 필터를 누를 때 — 칩 상태와 카드 목록만 바꿔 화면이 튀지 않게 합니다. */
  function refreshSeasonal() {
    var chips = el.view.querySelectorAll('[data-action="season-filter"]');
    var panel = el.view.querySelector('[data-season-panel]');
    if (!chips.length || !panel) { render({ keepScroll: true }); return; }
    Array.prototype.forEach.call(chips, function (chip) {
      chip.setAttribute('aria-pressed', String(chip.getAttribute('data-season') === S.seasonalFilter));
    });
    panel.innerHTML = seasonalListHtml();
    refreshTip();
  }

  /** 추모관 탭(사진·동영상·방명록)을 누를 때 — 탭 아래 본문만 갈아끼움. */
  function refreshMemorialTab(anchor) {
    var body = el.view.querySelector('#memBody');
    var tabs = el.view.querySelectorAll('[data-action="tab"]');
    if (!body || !tabs.length) { render({ keepScroll: true, anchor: anchor }); return; }
    var memo = scrollMemo(null, anchor || null);
    Array.prototype.forEach.call(tabs, function (btn) {
      btn.setAttribute('aria-selected', String(btn.getAttribute('data-tab') === S.tab));
    });
    body.innerHTML = memorialBodyHtml();
    applyScrollMemo(memo, null);
    refreshTip();
  }

  function seasonalSheet(anchor) {
    var d = S.seasonDraft = S.seasonDraft || seasonDraftDefault();
    var seasonBtns = SEASONS.map(function (s) {
      return '<button class="season-opt" type="button" data-action="seasonal-season" data-season="' + s.id + '"' +
        ' aria-pressed="' + (d.season === s.id) + '"><span class="ico">' + s.icon + '</span>' +
        '<span>' + esc(t('season.' + s.id)) + '</span></button>';
    }).join('');
    var acts = presetsFor(d.season).map(function (pid) {
      return '<button class="act-opt" type="button" data-action="seasonal-activity" data-act="' + pid + '"' +
        ' aria-pressed="' + (d.activityId === pid) + '">' + esc(t(activityKey(d.season, pid))) + '</button>';
    }).join('') +
      '<button class="act-opt" type="button" data-action="seasonal-activity" data-act="custom"' +
      ' aria-pressed="' + (d.activityId === 'custom') + '">✏️ ' + esc(t('act.custom')) + '</button>';
    var customField = d.activityId === 'custom'
      ? '<div class="field" style="margin-top:10px"><label for="s-custom">' + esc(t('seasonal.activity')) + '</label>' +
        '<input id="s-custom" type="text" maxlength="60" placeholder="' + esc(t('seasonal.customPh')) + '" value="' +
        esc(d.customLabel || '') + '" /></div>'
      : '';
    var sceneList = d.useAll ? '<p class="small muted" style="margin:8px 0 0">' + esc(t('seasonal.useAllDesc')) + '</p>'      : '<div class="scene-grid">' + S.memories.map(function (m) {
        var url = mediaUrl(m);
        var on = (d.memoryIds || []).indexOf(m.id) >= 0;
        var thumb = m.kind === 'video'
          ? (url ? '<video src="' + esc(url) + '" muted playsinline preload="metadata"></video><span class="vp">▶</span>' : '<span class="ph">▶</span>')
          : (url ? '<img src="' + esc(url) + '" alt="" loading="lazy" />' : '<span class="ph">▢</span>');
        return '<button class="scene-pick" type="button" data-action="seasonal-scene" data-id="' + esc(m.id) + '"' +
          ' aria-pressed="' + on + '">' + thumb + (on ? '<span class="ck">✓</span>' : '') + '</button>';
      }).join('') + '</div>';

    var modeOpts = [
      { id: 'real', icon: '📷', label: t('seasonal.modeReal'), desc: t('seasonal.modeRealDesc') },
      { id: 'ai', icon: '✨', label: t('seasonal.modeAi'), desc: t('seasonal.modeAiDesc') }
    ].map(function (o) {
      return '<button class="vis-opt" type="button" data-action="seasonal-mode" data-mode="' + o.id + '"' +
        ' aria-pressed="' + (d.mode === o.id) + '"><span class="dot"></span><span><strong>' + o.icon + ' ' +
        esc(o.label) + '</strong><small>' + esc(o.desc) + '</small></span></button>';
    }).join('');
    var aiNote = d.mode === 'ai'
      ? '<p class="small" style="margin:2px 2px 0"><span class="badge ai">✨ ' + esc(t('seasonal.aiBadge')) + '</span></p>'
      : '';
    var lenOpts = VIDEO_LENGTHS.map(function (sec) {
      return '<button class="chip opt-chip" type="button" data-action="seasonal-length" data-sec="' + sec + '"' +
        ' aria-pressed="' + (Number(d.durationSec) === Number(sec)) + '">⏱ ' + esc(lengthLabel(sec)) + '</button>';
    }).join('');
    var musicOpts = MUSIC_MOODS.map(function (mood) {
      var icon = { warm: '🕯', bright: '☀️', grand: '🌌' }[mood] || '🎵';
      return '<button class="chip opt-chip" type="button" data-action="seasonal-music" data-music="' + mood + '"' +
        ' aria-pressed="' + (d.music === mood) + '">' + icon + ' ' + esc(musicLabel(mood)) + '</button>';
    }).join('');

    openSheet('' +
      '<div class="sheet">' +
        '<div class="grabber"></div>' +
        '<div class="sheet-head"><h2>' + esc(t('forever.moments')) + '</h2>' +
          '<button class="sheet-close" type="button" data-action="close-modal">✕</button></div>' +
        '<p class="small muted" style="margin:-8px 0 12px">' + esc(t('seasonal.new')) + '</p>' +
        '<h3 class="small muted" style="margin:0 0 6px">' + esc(t('seasonal.season')) + '</h3>' +
        '<div class="season-opts">' + seasonBtns + '</div>' +
        '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('seasonal.activity')) + '</h3>' +
        '<div class="act-opts">' + acts + '</div>' + customField +
        aiPromptHtml('sheet', { compact: true }) +
        '<h3 class="small muted" style="margin:16px 0 6px">' + esc(t('seasonal.mode')) + '</h3>' +
        modeOpts + aiNote +
        '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('seasonal.length')) + '</h3>' +
        '<div class="chip-row">' + lenOpts + '</div>' +
        '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('seasonal.music')) + '</h3>' +
        '<div class="chip-row">' + musicOpts + '</div>' +
        '<div class="field" style="margin-top:14px"><label for="s-title">' + esc(t('seasonal.nameLabel')) +
          ' <span>' + esc(t('common.optional')) + '</span></label>' +
          '<input id="s-title" type="text" maxlength="80" placeholder="' + esc(t('seasonal.namePh')) + '" value="' +
          esc(d.title || '') + '" /></div>' +
        '<div class="field"><label for="s-note">' + esc(t('seasonal.note')) +
          ' <span>' + esc(t('common.optional')) + '</span></label>' +
          '<textarea id="s-note" maxlength="200" style="min-height:66px" placeholder="' + esc(t('seasonal.notePh')) + '">' +
          esc(d.note || '') + '</textarea></div>' +
        '<h3 class="small muted" style="margin:14px 0 6px">' + esc(t('seasonal.pickScenes')) + '</h3>' +
        '<button class="vis-opt" type="button" data-action="seasonal-useall" aria-pressed="' + d.useAll + '">' +
          '<span class="dot"></span><span><strong>' + esc(t('seasonal.useAll')) + ' · ' + S.memories.length + '</strong>' +
          '<small>' + esc(t('seasonal.pickHint')) + '</small></span></button>' + sceneList +
        '<div class="btn-row" style="margin-top:16px">' +
          '<button class="btn" type="button" data-action="close-modal">' + esc(t('common.cancel')) + '</button>' +
          '<button class="btn btn-primary" type="button" data-action="seasonal-submit">' + esc(t('seasonal.create')) + '</button>' +
        '</div>' +
      '</div>', { keepScroll: Boolean(anchor), anchor: anchor || null });
  }

  function captureSeasonForm() {
    var d = S.seasonDraft;
    if (!d) return;
    var title = document.getElementById('s-title');
    if (title) d.title = title.value;
    var note = document.getElementById('s-note');
    if (note) d.note = note.value;
    var custom = document.getElementById('s-custom');
    if (custom) d.customLabel = custom.value;
    capturePrompt('sheet', document.getElementById('ai-prompt-sheet'));
  }

  async function submitSeasonal() {
    captureSeasonForm();
    var d = S.seasonDraft;
    if (!d) return;
    if (!d.activityId) { toast(t('seasonal.needActivity')); return; }
    var label = d.activityId === 'custom' ? (d.customLabel || '').trim() : t(activityKey(d.season, d.activityId));
    if (d.activityId === 'custom' && !label) { toast(t('seasonal.customRequired')); return; }
    if (!d.useAll && !(d.memoryIds || []).length) { toast(t('seasonal.needScenes')); return; }
    busy();
    try {
      await Data.createSeasonal(S.memorialId, {
        season: d.season,
        activityId: d.activityId,
        activityLabel: label,
        title: (d.title || '').trim(),
        note: (d.note || '').trim(),
        mode: d.mode,
        durationSec: Number(d.durationSec) || 60,
        music: d.music,
        useAll: d.useAll,
        memoryIds: d.useAll ? [] : d.memoryIds
      });
      S.seasonDraft = null;
      S.seasonal = await Data.listSeasonal(S.memorialId);
      S.seasonalFilter = 'all';
      closeModal();
      toast(t('seasonal.created'));
      render();
    } catch (err) {
      toast(err.message || t('common.error'), 3200);
    } finally {
      unbusy();
    }
  }

  function confirmSheet(message, onYes, yesLabel) {
    openSheet('<div class="sheet"><div class="grabber"></div>' +
      '<p style="margin:6px 2px 18px;line-height:1.6">' + esc(message) + '</p>' +
      '<div class="btn-row">' +
        '<button class="btn" type="button" data-action="close-modal">' + esc(t('common.cancel')) + '</button>' +
        '<button class="btn btn-primary" type="button" data-action="confirm-yes">' + esc(yesLabel || t('common.delete')) + '</button>' +
      '</div></div>');
    confirmSheet._onYes = onYes;
  }

  /* ───────────────── 시청 플레이어 (계절별 함께하는 시간) ───────────────── */
  var Player = {
    open: false,
    activity: null,
    scenes: [],
    index: 0,
    playing: false,
    muted: false,
    duration: 5000,
    elapsed: 0,
    played: 0,
    totalMs: 60000,
    mood: 'warm',
    audioMood: null,
    startedAt: 0,
    timer: null,
    raf: null,
    audio: null,
    gain: null,
    recorder: null
  };

  /* 배경음악 분위기별 앰비언트 톤 */
  var MOOD_TONES = {
    warm: { freqs: [220, 277.18, 329.63], type: 'sine', cutoff: 900, lfo: 0.08, depth: 0.015, level: 0.06 },
    bright: { freqs: [261.63, 329.63, 392.0], type: 'triangle', cutoff: 2400, lfo: 0.17, depth: 0.02, level: 0.055 },
    grand: { freqs: [130.81, 196.0, 261.63, 392.0], type: 'sawtooth', cutoff: 1100, lfo: 0.05, depth: 0.02, level: 0.05 }
  };

  function nowMs() {
    try { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }
    catch (e) { return Date.now(); }
  }
  function cut(text, n) {
    var s = String(text || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function sceneDuration(scene) {
    if (scene && scene.kind === 'ai') return 4000;
    if (scene && scene.kind === 'video' && scene._duration) {
      return Math.min(Math.max(scene._duration * 1000, 2500), 20000);
    }
    return 5000;
  }
  function fmtClock(ms) {
    var total = Math.max(0, Math.round((ms || 0) / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }
  /** AI 상상 모드에서는 실제 사진 사이에 'AI가 상상한 장면' 인터루드를 넣습니다. */
  function aiInterlude(activity, index) {
    return {
      id: 'ai_' + (index + 1) + '_' + Math.random().toString(36).slice(2, 6),
      kind: 'ai',
      season: activity.season,
      caption: '', place: '', takenAt: ''
    };
  }
  function buildPlayerScenes(activity) {
    var real = (activity.scenes || []).slice();
    if (activity.mode !== 'ai') return real;
    var out = [];
    real.forEach(function (scene, i) {
      out.push(scene);
      if ((i + 1) % 2 === 0 || i === real.length - 1) out.push(aiInterlude(activity, i));
    });
    return out;
  }
  function canRecord() {
    try {
      if (typeof window.MediaRecorder !== 'function') return false;
      var c = document.createElement('canvas');
      return typeof c.captureStream === 'function';
    } catch (e) { return false; }
  }

  /** 계절 분위기 입자 — 봄 꽃잎 · 여름 햇살 · 가을 단풍 · 겨울 눈송이 */
  function spawnSeasonFx(season) {
    var host = el.modal.querySelector('[data-pl-fx]');
    if (!host) return;
    var glyphs = {
      spring: ['🌸', '✿', '🌷'],
      summer: ['✦', '·', '☀'],
      autumn: ['🍁', '🍂', '❋'],
      winter: ['❄', '❅', '＊']
    }[season] || ['✦'];
    var html = '';
    for (var i = 0; i < 22; i++) {
      var glyph = glyphs[i % glyphs.length];
      var left = Math.round(Math.random() * 100);
      var dur = (9 + Math.random() * 10).toFixed(1);
      var delay = (-Math.random() * 14).toFixed(1);
      var size = 10 + Math.round(Math.random() * 14);
      var drift = Math.round(Math.random() * 70 - 35);
      html += '<span style="left:' + left + '%;font-size:' + size + 'px;animation-duration:' + dur +
        's;animation-delay:' + delay + 's;--drift:' + drift + 'px">' + glyph + '</span>';
    }
    host.innerHTML = html;
  }

  function playerHtml(activity) {
    var meta = seasonMeta(activity.season);
    var m = S.memorial || {};
    var honoree = m.honoreeName || m.title || '';
    var title = activity.title || activityName(activity);
    var sub = (activity.title && activity.title !== activityName(activity)) ? activityName(activity) : '';
    return '' +
      '<div class="player" data-player data-season="' + esc(activity.season) + '" role="dialog" aria-modal="true" aria-label="' +
        esc(title) + '">' +
        '<div class="pl-stage" data-action="player-tap">' +
          '<div class="pl-media" data-pl-media></div>' +
          '<div class="pl-fx" data-pl-fx></div>' +
          '<div class="pl-veil"></div>' +
          '<div class="pl-top">' +
            '<div class="pl-tags">' +
              '<span class="pl-season">' + meta.icon + ' ' + esc(t('season.' + activity.season)) + '</span>' +
              (activity.mode === 'ai' ? '<span class="pl-ai">✨ ' + esc(t('seasonal.aiBadge')) + '</span>' : '') +
            '</div>' +
            '<button class="pl-x" type="button" data-action="player-close" aria-label="' + esc(t('player.close')) + '">✕</button>' +
          '</div>' +
          '<div class="pl-caption">' +
            '<div class="pl-activity">' + esc(title) + '</div>' +
            (sub ? '<div class="pl-sub">' + esc(sub) + '</div>' : '') +
            '<div class="pl-memory" data-pl-memory></div>' +
            (activity.note ? '<div class="pl-note">' + esc(activity.note) + '</div>' : '') +
            (honoree ? '<div class="pl-epitaph">' + esc(t('player.together', { name: honoree })) + '</div>' : '') +
          '</div>' +
          '<div class="pl-hint">' + esc(t('player.hint')) + '</div>' +
        '</div>' +
        '<div class="pl-controls">' +
          '<button class="pl-btn" type="button" data-action="player-prev" aria-label="' + esc(t('player.prev')) + '">⏮</button>' +
          '<button class="pl-btn pl-play" type="button" data-action="player-toggle" data-playing="true" aria-label="' +
            esc(t('player.pause')) + '">⏸</button>' +
          '<button class="pl-btn" type="button" data-action="player-next" aria-label="' + esc(t('player.next')) + '">⏭</button>' +
          '<div class="pl-track" data-pl-track role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
            '<i data-pl-bar style="width:0%"></i></div>' +
          '<span class="pl-count" data-pl-count>' + esc(t('player.scene', { a: 1, b: Math.max(1, Player.scenes.length) })) + '</span>' +
          '<span class="pl-time" data-pl-time>' + fmtClock(0) + ' / ' + fmtClock(Player.totalMs) + '</span>' +
          '<button class="pl-btn" type="button" data-action="player-mute" data-muted="' + Player.muted + '" aria-label="' +
            esc(t(Player.muted ? 'player.mute' : 'player.unmute')) + '">' + (Player.muted ? '🔇' : '🔊') + '</button>' +
          (canRecord() ? '<button class="pl-btn" type="button" data-action="player-record" aria-label="' +
            esc(t('player.record')) + '">⤓</button>' : '') +
        '</div>' +
      '</div>';
  }

  function openPlayer(activity) {
    if (!activity) return;
    Player.activity = activity;
    Player.scenes = buildPlayerScenes(activity);
    Player.index = 0;
    Player.elapsed = 0;
    Player.played = 0;
    Player.totalMs = (Number(activity.durationSec) || 60) * 1000;
    Player.mood = MUSIC_MOODS.indexOf(activity.music) >= 0 ? activity.music : 'warm';
    Player.playing = false;
    Player.open = true;
    el.modal.innerHTML = playerHtml(activity);
    el.modal.hidden = false;
    el.modal.classList.add('modal-full');
    spawnSeasonFx(activity.season);
    renderPlayerScene();
    startAmbient();
    playerPlay();
  }

  function safePlay(video) {
    try {
      var p = video.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* 자동재생 차단 · jsdom */ }
  }
  function safePause(video) {
    try { video.pause(); } catch (e) { /* ignore */ }
  }

  function renderPlayerScene() {
    if (!Player.open) return;
    var root = el.modal.querySelector('[data-player]');
    if (!root) return;
    var media = root.querySelector('[data-pl-media]');
    var scene = Player.scenes[Player.index];
    if (!media) return;
    if (!scene) {
      media.innerHTML = '<div class="pl-empty">' + esc(t('player.noScenes')) + '</div>';
    } else if (scene.kind === 'ai') {
      var aiSeason = scene.season || (Player.activity || {}).season;
      media.innerHTML = '<div class="pl-ai-scene" data-ai-scene="' + esc(aiSeason) + '">' +
        '<span class="ai-glyph">' + seasonMeta(aiSeason).icon + '</span>' +
        '<span class="ai-label">✨ ' + esc(t('player.aiScene')) + '</span></div>';
    } else if (scene.kind === 'video' && scene.url) {
      media.innerHTML = '<video data-pl-video src="' + esc(scene.url) + '" playsinline preload="metadata" muted></video>';
      var v = media.querySelector('video');
      if (v) {
        v.addEventListener('loadedmetadata', function () {
          if (isFinite(v.duration) && v.duration > 0) {
            scene._duration = v.duration;
            Player.duration = sceneDuration(scene);
            if (Player.playing) restartTimer();
          }
        });
        safePlay(v);
      }
    } else if (scene.url) {
      media.innerHTML = '<img data-pl-img src="' + esc(scene.url) + '" alt="" />';
    } else {
      media.innerHTML = '<div class="pl-empty">' + seasonMeta((Player.activity || {}).season).icon + '</div>';
    }
    var mem = root.querySelector('[data-pl-memory]');
    if (mem) {
      var bits = [];
      if (scene && scene.caption) bits.push(scene.caption);
      if (scene && scene.place) bits.push('📍 ' + scene.place);
      if (scene && scene.takenAt) bits.push(fmtDate(scene.takenAt));
      mem.textContent = bits.join(' · ');
    }
    var count = root.querySelector('[data-pl-count]');
    if (count) {
      count.textContent = t('player.scene', {
        a: Math.min(Player.index + 1, Math.max(1, Player.scenes.length)),
        b: Math.max(1, Player.scenes.length)
      });
    }
    Player.duration = sceneDuration(scene);
    updateProgress();
    updateTime();
  }

  function updateTime() {
    if (!el.modal) return;
    var node = el.modal.querySelector('[data-pl-time]');
    if (!node) return;
    var total = Player.totalMs || Player.duration || 0;
    var now = Math.min(total, (Player.played || 0) + (Player.elapsed || 0));
    node.textContent = fmtClock(now) + ' / ' + fmtClock(total);
  }

  function updateProgress() {
    if (!el.modal) return;
    var bar = el.modal.querySelector('[data-pl-bar]');
    if (!bar) return;
    var pct = Player.duration ? Math.min(100, Math.round((Player.elapsed / Player.duration) * 100)) : 0;
    bar.style.width = pct + '%';
    var track = el.modal.querySelector('[data-pl-track]');
    if (track) track.setAttribute('aria-valuenow', String(pct));
  }

  function updateToggle() {
    var btn = el.modal.querySelector('[data-action="player-toggle"]');
    if (!btn) return;
    btn.setAttribute('data-playing', String(Player.playing));
    btn.textContent = Player.playing ? '⏸' : '▶';
    btn.setAttribute('aria-label', Player.playing ? t('player.pause') : t('player.play'));
  }

  function restartTimer() {
    clearTimeout(Player.timer);
    Player.timer = null;
    if (!Player.playing) return;
    Player.startedAt = nowMs() - Player.elapsed;
    Player.timer = setTimeout(function () { playerNext(true); }, Math.max(400, Player.duration - Player.elapsed));
  }

  function progressLoop() {
    if (Player.raf) { try { window.cancelAnimationFrame(Player.raf); } catch (e) { /* ignore */ } Player.raf = null; }
    if (!Player.playing) return;
    var step = function () {
      if (!Player.open || !Player.playing) return;
      Player.elapsed = Math.min(nowMs() - Player.startedAt, Player.duration);
      updateProgress();
      updateTime();
      if (Player.elapsed < Player.duration) {
        try { Player.raf = window.requestAnimationFrame(step); } catch (e) { Player.raf = null; }
      }
    };
    try { Player.raf = window.requestAnimationFrame(step); } catch (e) { Player.raf = null; }
  }

  function playerPlay() {
    if (!Player.scenes.length) { Player.playing = false; updateToggle(); return; }
    if (Player.playing) return;
    if (Player.totalMs && Player.played >= Player.totalMs) {
      Player.played = 0;
      Player.index = 0;
    }
    Player.playing = true;
    Player.elapsed = 0;
    restartTimer();
    var v = el.modal.querySelector('[data-pl-video]');
    if (v) safePlay(v);
    updateToggle();
    progressLoop();
    updateTime();
    setAmbientLevel();
  }

  function playerPause() {
    Player.playing = false;
    clearTimeout(Player.timer);
    Player.timer = null;
    if (Player.raf) { try { window.cancelAnimationFrame(Player.raf); } catch (e) { /* ignore */ } Player.raf = null; }
    var v = el.modal.querySelector('[data-pl-video]');
    if (v) safePause(v);
    updateToggle();
    setAmbientLevel();
  }

  function playerNext(fromTimer) {
    if (!Player.scenes.length) return;
    Player.played = (Player.played || 0) + Math.min(Player.elapsed || 0, Player.duration || 0);
    if (fromTimer && Player.totalMs && Player.played >= Player.totalMs) { playerFinish(); return; }
    Player.index = Player.index >= Player.scenes.length - 1 ? 0 : Player.index + 1;
    Player.elapsed = 0;
    renderPlayerScene();
    if (Player.playing) restartTimer();
    if (!fromTimer) progressLoop();
  }

  /** 선택한 영상 길이에 도달하면 처음 장면으로 돌아가 멈춥니다. */
  function playerFinish() {
    Player.playing = false;
    Player.played = Player.totalMs;
    clearTimeout(Player.timer);
    Player.timer = null;
    if (Player.raf) { try { window.cancelAnimationFrame(Player.raf); } catch (e) { /* ignore */ } Player.raf = null; }
    Player.index = 0;
    Player.elapsed = 0;
    renderPlayerScene();
    updateToggle();
    updateTime();
    setAmbientLevel();
  }

  function playerPrev() {
    if (!Player.scenes.length) return;
    Player.index = Player.index <= 0 ? Player.scenes.length - 1 : Player.index - 1;
    Player.elapsed = 0;
    renderPlayerScene();
    if (Player.playing) restartTimer();
    updateTime();
  }

  /* 계절에 어울리는 잔잔한 앰비언트 톤 (Web Audio, 선택) */
  function startAmbient() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var mood = MUSIC_MOODS.indexOf(Player.mood) >= 0 ? Player.mood : 'warm';
    var tone = MOOD_TONES[mood] || MOOD_TONES.warm;
    try {
      if (Player.audio && Player.audioMood !== mood) stopAmbient();
      if (!Player.audio) {
        var ctx = new AC();
        var master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = tone.cutoff;
        filter.connect(master);
        tone.freqs.forEach(function (freq, i) {
          var osc = ctx.createOscillator();
          osc.type = tone.type;
          osc.frequency.value = freq;
          var g = ctx.createGain();
          g.gain.value = 0.2 / (i + 1);
          osc.connect(g);
          g.connect(filter);
          osc.start();
        });
        var lfo = ctx.createOscillator();
        var lfoGain = ctx.createGain();
        lfo.frequency.value = tone.lfo;
        lfoGain.gain.value = tone.depth;
        lfo.connect(lfoGain);
        lfoGain.connect(master.gain);
        lfo.start();
        Player.audio = ctx;
        Player.gain = master;
        Player.audioMood = mood;
      }
      if (Player.audio.state === 'suspended' && Player.audio.resume) Player.audio.resume();
      setAmbientLevel();
    } catch (e) { /* 오디오 없이 진행 */ }
  }
  function setAmbientLevel() {
    if (!Player.gain || !Player.audio) return;
    var tone = MOOD_TONES[Player.mood] || MOOD_TONES.warm;
    var target = (Player.muted || !Player.playing) ? 0 : tone.level;
    try {
      if (typeof Player.gain.gain.setTargetAtTime === 'function') {
        Player.gain.gain.setTargetAtTime(target, Player.audio.currentTime || 0, 0.6);
      } else {
        Player.gain.gain.value = target;
      }
    } catch (e) { try { Player.gain.gain.value = target; } catch (e2) { /* ignore */ } }
  }
  function stopAmbient() {
    try { if (Player.audio && Player.audio.close) Player.audio.close(); } catch (e) { /* ignore */ }
    Player.audio = null;
    Player.gain = null;
    Player.audioMood = null;
  }
  function toggleMute() {
    Player.muted = !Player.muted;
    var btn = el.modal.querySelector('[data-action="player-mute"]');
    if (btn) {
      btn.setAttribute('data-muted', String(Player.muted));
      btn.textContent = Player.muted ? '🔇' : '🔊';
      btn.setAttribute('aria-label', t(Player.muted ? 'player.mute' : 'player.unmute'));
    }
    if (Player.muted) setAmbientLevel(); else startAmbient();
  }

  /* WebM 녹화 — 지원 브라우저에서만 (MediaRecorder + canvas.captureStream) */
  function drawCover(g, media, sw, sh, W, H, progress) {
    var zoom = 1.03 + 0.08 * Math.min(1, Math.max(0, progress || 0));
    var scale = Math.max(W / sw, H / sh) * zoom;
    var dw = sw * scale;
    var dh = sh * scale;
    g.drawImage(media, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  function drawSceneFrame(g, W, H, scene, media, progress, season) {
    g.clearRect(0, 0, W, H);
    var grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#14141b');
    grad.addColorStop(0.55, seasonMeta(season).tint || '#c8b48a');
    grad.addColorStop(1, '#0e0e14');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    var drawn = false;
    try {
      if (media && media.tagName === 'VIDEO' && media.readyState >= 2 && media.videoWidth) {
        drawCover(g, media, media.videoWidth, media.videoHeight, W, H, progress);
        drawn = true;
      } else if (media && media.tagName === 'IMG' && media.naturalWidth) {
        drawCover(g, media, media.naturalWidth, media.naturalHeight, W, H, progress);
        drawn = true;
      }
    } catch (e) { drawn = false; }
    if (drawn) { g.fillStyle = 'rgba(8,8,12,0.34)'; g.fillRect(0, 0, W, H); }
    if (scene && scene.kind === 'ai') {
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.font = '500 26px "Noto Sans KR", sans-serif';
      g.fillText('✨ ' + t('player.aiScene'), W / 2, H * 0.52);
    }
    var activity = Player.activity || {};
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.font = '500 40px Georgia, "Noto Serif KR", serif';
    g.fillText(cut(activity.title || activityName(activity), 40), W / 2, H * 0.64);
    if (scene && (scene.caption || scene.place)) {
      g.font = '400 19px "Noto Sans KR", sans-serif';
      g.fillStyle = 'rgba(255,255,255,0.82)';
      g.fillText(cut([scene.caption, scene.place].filter(Boolean).join(' · '), 60), W / 2, H * 0.64 + 38);
    }
    var honoree = (S.memorial && (S.memorial.honoreeName || S.memorial.title)) || '';
    if (honoree) {
      g.font = '400 16px "Noto Sans KR", sans-serif';
      g.fillStyle = 'rgba(255,255,255,0.62)';
      g.fillText(cut(t('player.together', { name: honoree }), 50), W / 2, H - 34);
    }
  }

  function startRecording() {
    if (!canRecord()) { toast(t('player.recordUnsupported'), 3200); return; }
    if (Player.recorder) return;
    var scenes = Player.scenes;
    if (!scenes.length) { toast(t('player.noScenes'), 2600); return; }
    var W = 960;
    var H = 540;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var g = canvas.getContext ? canvas.getContext('2d') : null;
    if (!g) { toast(t('player.recordUnsupported'), 3200); return; }

    var media = {};
    scenes.forEach(function (s) {
      if (!s.url) return;
      if (s.kind === 'video') {
        var v = document.createElement('video');
        v.src = s.url;
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        media[s.id] = v;
        try { v.load(); var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) { /* ignore */ }
      } else {
        var im = new window.Image();
        im.src = s.url;
        media[s.id] = im;
      }
    });

    var durations = scenes.map(sceneDuration);
    var targetMs = Player.totalMs || durations.reduce(function (a, b) { return a + b; }, 0);
    var mime = '';
    try {
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].some(function (m) {
        if (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(m)) { mime = m; return true; }
        return false;
      });
    } catch (e) { mime = ''; }

    var chunks = [];
    var rec;
    try {
      var stream = canvas.captureStream(30);
      rec = new window.MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2600000 } : undefined);
    } catch (e) { toast(t('player.recordUnsupported'), 3200); return; }

    Player.recorder = rec;
    var btn = el.modal.querySelector('[data-action="player-record"]');
    if (btn) { btn.textContent = '●'; btn.setAttribute('disabled', 'disabled'); }

    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      Player.recorder = null;
      if (btn) { btn.textContent = '⤓'; btn.removeAttribute('disabled'); }
      try {
        var blob = new Blob(chunks, { type: 'video/webm' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'seasonal-' + ((Player.activity && Player.activity.season) || 'moment') + '-' +
          new Date().toISOString().slice(0, 10) + '.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 3000);
        toast(t('player.recordDone'), 3000);
      } catch (e) { toast(t('player.recordUnsupported'), 3200); }
    };

    try { rec.start(); } catch (e) { Player.recorder = null; toast(t('player.recordUnsupported'), 3200); return; }

    var started = nowMs();
    var season = (Player.activity && Player.activity.season) || 'spring';
    var cycle = durations.reduce(function (a, b) { return a + b; }, 0) || 1;
    var frame = function () {
      if (!Player.recorder) return;
      var t = nowMs() - started;
      if (t >= targetMs) { try { rec.stop(); } catch (e) { /* ignore */ } return; }
      var looped = t % cycle;
      var acc = 0;
      var idx = 0;
      for (var i = 0; i < durations.length; i++) {
        if (looped < acc + durations[i]) { idx = i; break; }
        acc += durations[i];
      }
      var local = (looped - acc) / Math.max(1, durations[idx]);
      drawSceneFrame(g, W, H, scenes[idx], media[scenes[idx].id], local, season);
      if (btn) btn.textContent = Math.min(99, Math.round((t / Math.max(1, targetMs)) * 100)) + '%';
      try { window.requestAnimationFrame(frame); } catch (e) { /* ignore */ }
    };
    try { window.requestAnimationFrame(frame); } catch (e) { /* ignore */ }
  }

  function teardownPlayer() {
    if (Player.recorder) { try { Player.recorder.stop(); } catch (e) { /* ignore */ } Player.recorder = null; }
    clearTimeout(Player.timer);
    Player.timer = null;
    if (Player.raf) { try { window.cancelAnimationFrame(Player.raf); } catch (e) { /* ignore */ } Player.raf = null; }
    var v = el.modal.querySelector('[data-pl-video]');
    if (v) safePause(v);
    stopAmbient();
    Player.open = false;
    Player.playing = false;
    Player.activity = null;
    Player.scenes = [];
    Player.index = 0;
    Player.elapsed = 0;
    Player.played = 0;
  }

  function closePlayer() { closeModal(); }

  /* ───────────────── 동작 ───────────────── */
  async function createMemorial() {
    var payload = {
      honoreeName: (document.getElementById('f-name').value || '').trim(),
      title: (document.getElementById('f-title').value || '').trim(),
      relation: (document.getElementById('f-relation').value || '').trim(),
      birthDate: document.getElementById('f-birth').value || '',
      deathDate: document.getElementById('f-death').value || '',
      epigraph: (document.getElementById('f-epigraph').value || '').trim(),
      culture: S.lang,
      theme: createHtml._data.theme,
      visibility: createHtml._data.visibility,
      subjectType: createHtml._data.subjectType || 'person'
    };
    if (!payload.honoreeName) { toast(t('create.needName')); return; }
    busy();
    try {
      var memorial = await Data.createMemorial(payload);
      createHtml._data = null;
      await loadHome();
      await openMemorial(memorial.id);
    } catch (err) {
      toast(err.message || t('common.error'), 3000);
    } finally { unbusy(); }
  }

  async function submitUpload() {
    var caption = (document.getElementById('u-caption').value || '').trim();
    var takenAt = document.getElementById('u-date').value || '';
    var place = (document.getElementById('u-place').value || '').trim();
    var tags = (document.getElementById('u-tags').value || '').trim();
    var files = S.pendingFiles || [];
    if (!files.length) { toast(t('upload.needFile')); return; }
    var max = (S.config.maxUploadMb || 100) * 1024 * 1024;
    var tooBig = files.filter(function (f) { return f.size > max; })[0];
    if (tooBig) { toast(t('upload.tooBig', { mb: S.config.maxUploadMb })); return; }

    var progress = document.getElementById('up-progress');
    var bar = progress && progress.querySelector('i');
    if (progress) progress.hidden = false;

    var done = 0;
    try {
      for (var i = 0; i < files.length; i++) {
        await Data.uploadMemory(S.memorialId, files[i], { caption: caption, takenAt: takenAt, place: place, tags: tags });
        done += 1;
        if (bar) bar.style.width = Math.round((done / files.length) * 100) + '%';
        toast(t('upload.uploading', { n: done, total: files.length }), 900);
      }
      closeModal();
      S.memories = await Data.listMemories(S.memorialId);
      S.memorial = (await Data.getMemorial(S.memorialId)).memorial;
      toast(t('upload.done', { n: done }), 3000);
      render();
    } catch (err) {
      toast(err.message || t('common.error'), 3200);
    }
  }

  async function doRite(type, btn) {
    if (!S.memorial) return;
    try {
      var tributes = await Data.tribute(S.memorial.id, type);
      S.memorial.tributes = tributes;
      var cnt = el.view.querySelector('[data-cnt="' + type + '"]');
      if (cnt) { cnt.textContent = tributes[type]; cnt.classList.add('rite-pop'); setTimeout(function () { cnt.classList.remove('rite-pop'); }, 520); }
      floatTribute(btn, type);
      // 목록 캐시 갱신
      var hit = S.listings.filter(function (m) { return m.id === S.memorial.id; })[0];
      if (hit) hit.tributes = tributes;
    } catch (err) {
      toast(err.message || t('common.error'), 3000);
    }
  }

  function floatTribute(btn, type) {
    var rect = btn ? btn.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0 };
    var glyph = { flower: I18N.FLOWER_BY_THEME[(S.memorial && S.memorial.theme) || 'kr-hanji'] || '🌼', candle: '🕯️', incense: '🪔', star: '✨' }[type] || '🌼';
    for (var i = 0; i < 5; i++) {
      var node = document.createElement('span');
      node.className = 'tribute-float';
      node.textContent = glyph;
      node.style.left = (rect.left + rect.width / 2 + (Math.random() * 60 - 30)) + 'px';
      node.style.top = (rect.top - 10) + 'px';
      node.style.animationDelay = (i * 90) + 'ms';
      document.body.appendChild(node);
      (function (n) { setTimeout(function () { n.remove(); }, 2400); })(node);
    }
  }

  async function submitGuest() {
    var name = (document.getElementById('g-name').value || '').trim();
    var message = (document.getElementById('g-msg').value || '').trim();
    if (!message) { toast(t('mem.guestEmpty')); return; }
    try {
      var entry = await Data.addGuest(S.memorial.id, { name: name, message: message });
      S.guestbook.unshift(entry);
      if (S.memorial) S.memorial.guestCount = (S.memorial.guestCount || 0) + 1;
      toast(t('guest.thanks'));
      render();
    } catch (err) {
      toast(err.message || t('common.error'), 3000);
    }
  }

  async function shareMemorial() {
    if (!S.memorial) return;
    var url = window.location.origin + window.location.pathname + '#/m/' + S.memorial.id;
    try {
      if (navigator.share) {
        await navigator.share({ title: S.memorial.title, text: S.memorial.epigraph || '', url: url });
        return;
      }
    } catch (e) { /* 취소 */ }
    try {
      await navigator.clipboard.writeText(url);
      toast(url.length > 60 ? url.slice(0, 58) + '…' : url, 3200);
    } catch (e) {
      toast(t('common.error'));
    }
  }

  function downloadJson(obj, filename) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* 예시 추모관 — 실제 사진 대신 서버/기기에 SVG 이미지를 업로드합니다. */
  function sampleSvg(index) {
    var scenes = [
      { bg1: '#f7efdc', bg2: '#d9c79b', fg: '#8c7a4a', label: '1985' },
      { bg1: '#f5e9e6', bg2: '#d8b3b0', fg: '#8e3b4a', label: '1992' },
      { bg1: '#eef1e6', bg2: '#c3cfb8', fg: '#4f5d45', label: '2004' }
    ];
    var s = scenes[index % scenes.length];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700" viewBox="0 0 900 700">'
      + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="' + s.bg1 + '"/><stop offset="1" stop-color="' + s.bg2 + '"/></linearGradient></defs>'
      + '<rect width="900" height="700" fill="url(#g)"/>'
      + '<circle cx="640" cy="190" r="90" fill="#ffffff" opacity="0.45"/>'
      + '<path d="M0 520 Q220 420 430 500 T900 470 L900 700 L0 700 Z" fill="' + s.fg + '" opacity="0.22"/>'
      + '<path d="M0 585 Q260 500 500 570 T900 545 L900 700 L0 700 Z" fill="' + s.fg + '" opacity="0.3"/>'
      + '<g fill="' + s.fg + '" opacity="0.55">'
      + '<circle cx="180" cy="205" r="7"/><circle cx="215" cy="180" r="5"/><circle cx="245" cy="215" r="6"/>'
      + '<circle cx="760" cy="330" r="6"/><circle cx="795" cy="305" r="4"/></g>'
      + '<text x="60" y="640" font-family="Georgia, serif" font-size="46" fill="' + s.fg + '" opacity="0.75">' + s.label + '</text>'
      + '</svg>';
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  async function createSample() {
    busy();
    try {
      var memorial = await Data.createMemorial({
        honoreeName: '김순자',
        title: '어머니의 정원',
        relation: '어머니',
        birthDate: '1942-04-11',
        deathDate: '2021-11-02',
        epigraph: '밥상머리에서 늘 웃으시던 어머니.\n지금도 그 웃음이 정원 가득 남아 있습니다.',
        culture: 'ko',
        theme: 'kr-hanji',
        visibility: 'private'
      });
      var samples = [
        { caption: '마당의 국화가 피던 가을', takenAt: '1985-10-03', place: '충남 예산', tags: '가을, 국화, 마당' },
        { caption: '온 가족이 모였던 명절', takenAt: '1992-01-28', place: '서울 신촌', tags: '명절, 가족' },
        { caption: '정원에서 함께 마신 차', takenAt: '2004-05-16', place: '경기 화성', tags: '정원, 차' }
      ];
      for (var i = 0; i < samples.length; i++) {
        var file = new File([sampleSvg(i)], 'sample-' + (i + 1) + '.svg', { type: 'image/svg+xml' });
        await Data.uploadMemory(memorial.id, file, samples[i]);
      }
      await Data.addGuest(memorial.id, { name: '막내딸', message: '엄마, 올해도 국화가 피었어요.' });
      await loadHome();
      await openMemorial(memorial.id);
      toast(t('upload.done', { n: samples.length }), 2600);
    } catch (err) {
      toast(err.message || t('common.error'), 3200);
    } finally { unbusy(); }
  }

  async function setLanguage(code) {
    if (!I18N.STRINGS[code]) return;
    S.lang = code;
    try { window.localStorage.setItem(LANG_KEY, code); } catch (e) {}
    document.documentElement.lang = code;
    // 프롬프트 언어를 직접 고른 적이 없으면 앱 언어에 맞춰 둡니다.
    var nextDefault = code === 'ko' ? 'ko' : 'en';
    Object.keys(S.aiPrompt || {}).forEach(function (loc) {
      var pd = S.aiPrompt[loc];
      if (pd && !pd.langTouched) { pd.lang = nextDefault; pd.edited = false; }
    });
    closeModal();
    render();
  }

  async function resetDemo() {
    try { window.localStorage.removeItem(LS_KEY); } catch (e) {}
    Local.db = null;
    mediaUrls = {};
    try {
      var db = await idb();
      var tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').clear();
    } catch (e) { /* ignore */ }
    S.listings = [];
    S.todayMemory = null;
    S.memorial = null;
    S.memorialId = null;
    Data.setPremium(false);
    S.view = 'home';
    S.navTab = 'home';
    closeModal();
    await loadHome();
    render();
    toast(t('settings.resetDone'));
  }

  /* ───────────────── 이벤트 ───────────────── */
  function bindEvents() {
    document.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-action]');
      // 터치한 요소에 요약 문구가 있으면, 동작을 막지 않고 말풍선만 띄웁니다.
      var tipTarget = event.target.closest ? event.target.closest('[data-tip]') : null;
      if (tipTarget) showTip(tipTarget);
      if (!trigger) return;
      var action = trigger.getAttribute('data-action');
      var id = trigger.getAttribute('data-id');
      switch (action) {
        case 'go-home': closeModal(); S.view = 'home'; S.navTab = 'home'; S.memorial = null; setHash(null); loadHome().then(render); break;
        case 'go-garden': goGarden(); break;
        case 'go-settings': closeModal(); S.navTab = 'settings'; S.view = S.user ? 'settings' : 'welcome'; render(); break;
        case 'open-lang': languageSheet(); break;
        case 'open-privacy': privacySheet(); break;
        case 'privacy-lang': {
          var langCode = trigger.getAttribute('data-lang');
          if (I18N.STRINGS[langCode]) {
            S.lang = langCode;
            try { window.localStorage.setItem(LANG_KEY, langCode); } catch (e) { /* ignore */ }
            document.documentElement.lang = langCode;
            render({ anchor: trigger });
            privacySheet(trigger);
          }
          break;
        }
        case 'copy-ai-site': copyToClipboard(trigger.getAttribute('data-url')); break;
        case 'prompt-open-site': copyPromptAndOpen(trigger.getAttribute('data-url'), trigger.getAttribute('data-name') || ''); break;
        case 'share-ai-site': sharePromptAndSite(trigger.getAttribute('data-url'), trigger.getAttribute('data-name') || ''); break;
        case 'prompt-another': {
          anotherPromptScene(trigger.getAttribute('data-loc') || 'hub', trigger);
          break;
        }
        case 'prompt-lang': {
          var langLoc = trigger.getAttribute('data-loc') || 'hub';
          if (langLoc === 'sheet') captureSeasonForm();
          var langPd = promptState(langLoc);
          langPd.lang = trigger.getAttribute('data-lang') === 'en' ? 'en' : 'ko';
          langPd.langTouched = true;
          langPd.edited = false;
          if (langLoc === 'sheet') seasonalSheet(trigger); else refreshHub(trigger);
          break;
        }
        case 'prompt-season': {
          var sLoc = trigger.getAttribute('data-loc') || 'hub';
          if (sLoc === 'sheet') captureSeasonForm();
          var sPd = promptState(sLoc);
          sPd.season = trigger.getAttribute('data-season') || currentSeasonId();
          var sPresets = presetsFor(sPd.season) || [];
          // 활동은 계절과 상관없이 같으므로, 고른 활동이 있으면 그대로 둡니다.
          if (sPd.activityId !== 'custom' && sPresets.indexOf(sPd.activityId) < 0) {
            sPd.activityId = sPresets[0] || '';
            sPd.customLabel = '';
          }
          // 계절이 바뀌면 다른 분위기의 장면부터 보여 줍니다(같은 계절·활동에서는 「다른 장면」으로 순환).
          sPd.variant = (Number(sPd.variant) || 0) + 1;
          sPd.edited = false;
          if (sLoc === 'sheet') seasonalSheet(trigger); else refreshHub(trigger);
          break;
        }
        case 'prompt-activity': {
          var aLoc = trigger.getAttribute('data-loc') || 'hub';
          if (aLoc === 'sheet') captureSeasonForm();
          var aPd = promptState(aLoc);
          aPd.activityId = trigger.getAttribute('data-act') || '';
          aPd.customLabel = '';
          aPd.variant = (Number(aPd.variant) || 0) + 1;
          aPd.edited = false;
          if (aLoc === 'sheet') seasonalSheet(trigger); else refreshHub(trigger);
          break;
        }
        case 'prompt-copy': copyPrompt(trigger.getAttribute('data-loc') || 'hub', trigger); break;
        case 'save-ai-site': saveAiSite(); break;
        case 'delete-ai-site': deleteAiSite(trigger.getAttribute('data-url')); break;
        case 'set-lang': setLanguage(trigger.getAttribute('data-lang')); break;
        case 'close-modal': closeModal(); break;
        case 'pi-login': piLogin(); break;
        case 'demo-login': demoLogin(); break;
        case 'logout': logout(); break;
        case 'create-open': closeModal(); S.view = 'create'; createHtml._data = null; render(); break;
        case 'sample': createSample(); break;
        case 'open-memorial': closeModal(); openMemorial(id); break;
        case 'pick-theme': {
          var themeId = trigger.getAttribute('data-theme');
          createHtml._data = createHtml._data || { visibility: 'private' };
          createHtml._data.theme = themeId;
          // 입력값 보존을 위해 현재 값 저장
          captureCreateForm();
          render({ anchor: trigger });
          break;
        }
        case 'pick-vis':
          createHtml._data = createHtml._data || { theme: 'kr-hanji' };
          createHtml._data.visibility = trigger.getAttribute('data-vis');
          captureCreateForm();
          render({ anchor: trigger });
          break;
        case 'pick-subject':
          createHtml._data = createHtml._data || { theme: 'kr-hanji', visibility: 'private' };
          createHtml._data.subjectType = trigger.getAttribute('data-subject') === 'pet' ? 'pet' : 'person';
          captureCreateForm();
          render({ anchor: trigger });
          break;
        case 'create-submit': createMemorial(); break;
        case 'tab': {
          var nextTab = trigger.getAttribute('data-tab');
          S.tab = nextTab;
          S.aiSiteError = '';
          if (S.tab === 'seasonal' && S.memorial) {
            // 탭 아래 본문만 먼저 바꾸고, 계절 기록 목록은 서버에서 받아 '바뀐 경우에만' 다시 채웁니다.
            // (늘 다시 그리면 탭을 누를 때 본문이 두 번 갈리며 손가락 밑의 버튼이 사라집니다.)
            refreshMemorialTab(trigger);
            var seasonalBefore = JSON.stringify(S.seasonal || []);
            Data.listSeasonal(S.memorial.id).then(function (list) {
              S.seasonal = list;
              if (JSON.stringify(list) !== seasonalBefore) refreshMemorialTab(null);
            }).catch(function (err) { toast(err.message || t('common.error'), 3000); });
            break;
          }
          refreshMemorialTab(trigger);
          break;
        }
        case 'season-filter':
          S.seasonalFilter = trigger.getAttribute('data-season');
          refreshSeasonal();
          break;
        case 'seasonal-new': S.seasonDraft = seasonDraftDefault(); seasonalSheet(); break;
        case 'seasonal-season':
          captureSeasonForm();
          S.seasonDraft.season = trigger.getAttribute('data-season');
          S.seasonDraft.activityId = '';
          seasonalSheet(trigger);
          break;
        case 'seasonal-activity':
          captureSeasonForm();
          S.seasonDraft.activityId = trigger.getAttribute('data-act');
          seasonalSheet(trigger);
          break;
        case 'seasonal-mode':
          captureSeasonForm();
          S.seasonDraft.mode = trigger.getAttribute('data-mode') === 'ai' ? 'ai' : 'real';
          seasonalSheet(trigger);
          break;
        case 'seasonal-length':
          captureSeasonForm();
          S.seasonDraft.durationSec = Number(trigger.getAttribute('data-sec')) || 60;
          seasonalSheet(trigger);
          break;
        case 'seasonal-music':
          captureSeasonForm();
          S.seasonDraft.music = trigger.getAttribute('data-music') || 'warm';
          seasonalSheet(trigger);
          break;
        case 'seasonal-useall':
          captureSeasonForm();
          S.seasonDraft.useAll = !S.seasonDraft.useAll;
          seasonalSheet(trigger);
          break;
        case 'seasonal-scene': {
          captureSeasonForm();
          var sid = trigger.getAttribute('data-id');
          S.seasonDraft.memoryIds = S.seasonDraft.memoryIds || [];
          var at = S.seasonDraft.memoryIds.indexOf(sid);
          if (at >= 0) S.seasonDraft.memoryIds.splice(at, 1); else S.seasonDraft.memoryIds.push(sid);
          seasonalSheet(trigger);
          break;
        }
        case 'seasonal-submit': submitSeasonal(); break;
        case 'watch-seasonal': {
          var activity = (S.seasonal || []).filter(function (a) { return a.id === id; })[0];
          if (activity) openPlayer(activity);
          break;
        }
        case 'delete-seasonal': {
          var target = (S.seasonal || []).filter(function (a) { return a.id === id; })[0];
          if (!target) break;
          confirmSheet(t('seasonal.deleteConfirm'), function () {
            Data.deleteSeasonal(S.memorialId, target.id).then(function () {
              S.seasonal = (S.seasonal || []).filter(function (a) { return a.id !== target.id; });
              closeModal();
              toast(t('seasonal.deleted'));
              render();
            }).catch(function (err) { toast(err.message || t('common.error'), 3000); });
          });
          break;
        }
        case 'player-close': closePlayer(); break;
        case 'player-prev': playerPrev(); break;
        case 'player-next': playerNext(false); break;
        case 'player-toggle':
          if (Player.playing) playerPause(); else playerPlay();
          break;
        case 'player-mute': toggleMute(); break;
        case 'player-record': startRecording(); break;
        case 'player-tap':
          if (Player.playing) playerNext(false); else playerPlay();
          break;
        case 'rite': doRite(trigger.getAttribute('data-type'), trigger); break;
        case 'upload-open': uploadSheet(); break;
        case 'upload-submit': submitUpload(); break;
        case 'guest-submit': submitGuest(); break;
        case 'share': shareMemorial(); break;
        case 'mem-settings': memorialSettingsSheet(); break;
        case 'set-theme': {
          var tid = trigger.getAttribute('data-theme');
          Data.updateMemorial(S.memorial.id, { theme: tid }).then(function (m) {
            S.memorial.theme = m.theme;
            S.lastTheme = m.theme;
            document.body.dataset.theme = m.theme;
            closeModal();
            toast(t('mem.themeChanged'));
            render();
          }).catch(function (err) { toast(err.message, 3000); });
          break;
        }
        case 'set-vis':
          Data.updateMemorial(S.memorial.id, { visibility: trigger.getAttribute('data-vis') }).then(function (m) {
            S.memorial.visibility = m.visibility;
            closeModal();
            toast(t('common.saved'));
            render();
          }).catch(function (err) { toast(err.message, 3000); });
          break;
        case 'delete-memorial':
          confirmSheet(t('mem.deleteConfirm'), function () {
            Data.deleteMemorial(S.memorial.id).then(function () {
              closeModal();
              S.memorial = null; S.memorialId = null; S.view = 'home'; S.navTab = 'home';
              setHash(null);
              toast(t('mem.deleted'));
              return loadHome();
            }).then(render).catch(function (err) { toast(err.message, 3000); });
          });
          break;
        case 'delete-memory': {
          var memory = S.memories.filter(function (m) { return m.id === id; })[0];
          if (!memory) break;
          confirmSheet(t('common.delete') + '?', function () {
            Data.deleteMemory(memory).then(function () {
              S.memories = S.memories.filter(function (m) { return m.id !== memory.id; });
              closeModal();
              render();
            }).catch(function (err) { toast(err.message, 3000); });
          });
          break;
        }
        case 'confirm-yes': {
          var fn = confirmSheet._onYes;
          confirmSheet._onYes = null;
          if (fn) fn();
          break;
        }
        case 'export':
          Data.exportAll().then(function (data) {
            downloadJson(data, 'pi-family-memorial-' + new Date().toISOString().slice(0, 10) + '.json');
          }).catch(function (err) { toast(err.message, 3000); });
          break;
        case 'save-device': saveDeviceBackup(); break;
        case 'load-backup': {
          var backupInput = document.getElementById('backup-file-input');
          if (backupInput) { backupInput.value = ''; backupInput.click(); }
          break;
        }
        case 'reset':
          confirmSheet(t('settings.resetConfirm'), resetDemo, t('common.delete'));
          break;
        case 'another-memory': pickTodayMemory(); refreshTodayCard(); break;
        default: break;
      }
    });

    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'backup-file-input') {
        var file = e.target.files && e.target.files[0];
        if (file) handleBackupFile(file);
      }
      // 추천 프롬프트의 「직접 입력」 활동명은 입력을 마칠 때 반영합니다.
      if (e.target && e.target.classList && e.target.classList.contains('prompt-custom')) {
        var customLoc = e.target.getAttribute('data-loc') || 'hub';
        var customPd = promptState(customLoc);
        customPd.customLabel = e.target.value;
        customPd.edited = false;
        if (customLoc === 'sheet') syncPromptArea('sheet'); else refreshHub();
      }
    });

    // 입력 중에는 화면을 다시 그리지 않고 상태에만 남겨 글자가 사라지지 않게 합니다.
    document.addEventListener('input', function (e) {
      var node = e.target;
      if (!node || !node.classList) return;
      if (node.classList.contains('prompt-text')) {
        capturePrompt(node.getAttribute('data-loc') || 'hub', node);
        return;
      }
      if (node.id === 'ai-site-name') {
        S.aiSiteDraft = S.aiSiteDraft || { name: '', url: '' };
        S.aiSiteDraft.name = node.value;
        return;
      }
      if (node.id === 'ai-site-url') {
        S.aiSiteDraft = S.aiSiteDraft || { name: '', url: '' };
        S.aiSiteDraft.url = node.value;
        return;
      }
      if (node.id === 's-custom') {
        if (S.seasonDraft) S.seasonDraft.customLabel = node.value;
        var sheetPd = promptState('sheet');
        sheetPd.edited = false;
        syncPromptArea('sheet');
        return;
      }
      if (node.classList.contains('prompt-custom')) {
        var loc = node.getAttribute('data-loc') || 'hub';
        var pd = promptState(loc);
        pd.customLabel = node.value;
        pd.edited = false;
        syncPromptArea(loc);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (Player.open) {
        if (e.key === 'Escape') { closePlayer(); return; }
        if (e.key === 'ArrowRight') { playerNext(false); return; }
        if (e.key === 'ArrowLeft') { playerPrev(); return; }
        if (e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          if (Player.playing) playerPause(); else playerPlay();
          return;
        }
      }
      if (e.key === 'Escape' && !el.modal.hidden) closeModal();
    });

    // 화면을 다시 그리거나 스크롤해도 버튼을 따라가고, 버튼이 사라졌으면 감춥니다.
    window.addEventListener('scroll', function () {
      if (!Tip.node) return;
      if (reanchorTip()) return;
      hideTip();
    }, { passive: true });

    window.addEventListener('hashchange', function () {
      var match = location.hash.match(/#\/m\/([\w-]+)/);
      if (match && S.user) openMemorial(match[1]);
    });
  }

  function captureCreateForm() {
    var fields = ['f-name', 'f-title', 'f-relation', 'f-birth', 'f-death', 'f-epigraph'];
    var map = { 'f-name': 'honoreeName', 'f-title': 'title', 'f-relation': 'relation', 'f-birth': 'birthDate', 'f-death': 'deathDate', 'f-epigraph': 'epigraph' };
    createHtml._data = createHtml._data || { theme: 'kr-hanji', visibility: 'private' };
    fields.forEach(function (fid) {
      var node = document.getElementById(fid);
      if (node) createHtml._data[map[fid]] = node.value;
    });
  }

  /* ───────────────── 부트 ───────────────── */
  async function detectMode() {
    try {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 1800);
      var res = await fetch('/api/health', { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        var data = await res.json();
        if (data && data.service === 'pi-family-memorial') {
          S.mode = 'server';
          S.config = {
            sandbox: Boolean(data.sandbox),
            demoAuth: Boolean(data.demoAuth),
            maxUploadMb: Number(data.maxUploadMb || 100),
            premiumPricePi: Number(data.premiumPricePi || 1),
            privacyContact: (data.privacy && data.privacy.contact) || ''
          };
          return;
        }
      }
    } catch (e) { /* server not reachable → local demo */ }
    S.mode = 'local';
    S.config = { sandbox: true, demoAuth: true, maxUploadMb: 100, premiumPricePi: 1 };
  }

  async function restoreSession() {
    // Pi access token 은 세션 동안만 유지 (Pi Browser 재인증 필요)
    try {
      var token = window.sessionStorage.getItem(TOKEN_KEY);
      if (token && S.mode === 'server') {
        S.token = token;
        var me = await http('GET', '/api/pi/me');
        S.user = { uid: me.uid, username: me.username, demo: Boolean(me.demo) };
        S.premium = Boolean(me.premium);
        return;
      }
    } catch (e) { S.token = null; }
    // 데모 사용자 복원 (이전에 데모로 들어온 적이 있으면 홈으로)
    var demoUid = null;
    try { demoUid = window.localStorage.getItem(UID_KEY); } catch (e) {}
    if (demoUid) {
      S.user = { uid: demoUid, username: null, demo: true };
      try {
        if (S.mode === 'server') {
          var d = await http('GET', '/api/pi/me');
          S.premium = Boolean(d.premium);
        } else {
          var db = Local.read();
          S.premium = Boolean(db.users[demoUid] && db.users[demoUid].premium);
        }
      } catch (e) { /* ignore */ }
    }
  }

  async function boot() {
    el.view = document.getElementById('view');
    el.modal = document.getElementById('modal');
    el.toast = document.getElementById('toast');
    el.busy = document.getElementById('busy');
    el.busyText = document.getElementById('busyText');
    el.tabbar = document.getElementById('tabbar');
    el.langBtn = document.getElementById('langBtn');
    el.privacyLink = document.getElementById('privacyBtn');

    S.lang = I18N.getLang();
    document.documentElement.lang = S.lang;

    bindEvents();
    await detectMode();
    await piInit();
    await restoreSession();

    if (S.user) {
      S.view = 'home';
      S.navTab = 'home';
      await loadHome();
      var match = location.hash.match(/#\/m\/([\w-]+)/);
      if (match) {
        var targetId = (restoreState.map && restoreState.map[match[1]]) || match[1];
        await openMemorial(targetId);
        return;
      }
    } else {
      S.view = 'welcome';
    }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 디버그/테스트용
  window.PFM = {
    state: S, Data: Data, Local: Local, Player: Player, openPlayer: openPlayer, closePlayer: closePlayer,
    mirror: mirrorStore,
    // 추천 프롬프트 은행(테스트·검증용): 계절×활동 장면과 생성기
    Prompts: { scenes: promptScenes, build: buildAiPrompt, label: promptLabel, bank: PROMPT_BANK, petBank: PROMPT_BANK_PET },
    Backup: { save: saveDeviceBackup, collect: collectBackupData, importObject: importBackupObject, importFile: handleBackupFile, restore: autoRestoreMirror },
    restoreState: restoreState
  };
})();
