// The script of the show: acts, quiz bank, fortunes, boss lines, MC lines and host cues.
// Edit the texts here freely; the engine only relies on the shape of each entry.

/** `at` = cook percentage that opens the act, `clock` = story time in minutes after 00:00 on the 30th. */
export const ACTS = [
  {
    at: 0, clock: 18 * 60, key: 'fire', name: 'Nhóm Lửa Đêm 30', hint: 'Thả tim = tiếp củi. Lửa càng to, bánh càng mau chín!',
    mc: ['Mười tám giờ đêm ba mươi, bếp lửa đã nhóm! Bà con thả tim tiếp củi cho nồi bánh nào!', 'Chào bà con đến với bếp bánh chưng năm hai không bảy bảy! Gõ số một để giữ bếp, số hai để phá bếp!']
  },
  {
    at: 18, clock: 20 * 60, key: 'guests', name: 'Khách Không Mời', hint: 'Bão kẹt xe và Cô Hàng Xóm đang tới cổng!',
    mc: ['Tám giờ tối, cổng làng mở rồi! Khách không mời đang kéo tới, ai giữ bếp nào!', 'Nghe tiếng dép lẹp xẹp chưa? Cô Hàng Xóm sắp qua hỏi lương thưởng đó!']
  },
  {
    at: 40, clock: 22 * 60, key: 'deadline', name: 'Bão Deadline', hint: 'Sếp KPI giao việc phút chót. Đừng để lửa tắt!',
    mc: ['Mười giờ đêm mà deadline còn dí tới tận bếp! Anh em đốt pháo xua việc đi nào!', 'Sếp ơi nay ba mươi Tết rồi sếp ơi! Cả phòng cứu nồi bánh gấp!']
  },
  {
    at: 65, clock: 23 * 60 + 15, key: 'nian', name: 'Quái Niên Thức Giấc', hint: 'Hạ Quái Niên thì Giao Thừa mới tới được!',
    mc: ['Trời ơi đất rung! Quái Niên thức giấc rồi! Hạ nó xuống thì giao thừa mới tới được!', 'Quái Niên sợ màu đỏ và tiếng pháo! Hoa Hồng đâu, tràng pháo đâu, đốt lên!']
  },
  {
    at: 90, clock: 23 * 60 + 59, key: 'countdown', name: 'Đếm Ngược Giao Thừa', hint: 'Giữ lửa thêm chút nữa thôi!',
    mc: ['Sắp giao thừa rồi! Cả phòng giữ lửa, đếm ngược cùng nhau nào!']
  }
];

export function actIndex(cook) {
  let i = 0;
  for (let k = 0; k < ACTS.length; k++) if (cook >= ACTS[k].at) i = k;
  return i;
}

/** Story time shown on the HUD: a function of how cooked the cakes are, never a limit on the round. */
export function storyClock(cook) {
  const stops = [...ACTS.map((a) => [a.at, a.clock]), [100, 24 * 60]];
  let m = 24 * 60;
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i];
    const [b, cb] = stops[i + 1];
    if (cook <= b) {
      m = ca + ((cook - a) / (b - a)) * (cb - ca);
      break;
    }
  }
  const total = Math.min(24 * 60, Math.max(18 * 60, Math.floor(m)));
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** First option is always the right one; the engine shuffles before showing. */
export const QUIZ = [
  { q: 'Bánh chưng gói bằng lá gì?', o: ['Lá dong', 'Lá sen', 'Lá bàng'], f: 'Lá dong giữ bánh xanh và thơm.' },
  { q: 'Ông Táo về trời ngày nào?', o: ['23 tháng Chạp', '30 tháng Chạp', 'Mùng 1 Tết'], f: 'Hai ba tháng Chạp, Táo quân chầu trời.' },
  { q: 'Ông Táo cưỡi con gì về trời?', o: ['Cá chép', 'Con trâu', 'Con mèo'], f: 'Vượt vũ môn, cá chép hóa rồng.' },
  { q: 'Bánh chưng vuông tượng trưng cho gì?', o: ['Đất', 'Trời', 'Biển'], f: 'Bánh chưng là Đất, bánh giầy là Trời.' },
  { q: 'Ai dâng bánh chưng lên Vua Hùng?', o: ['Lang Liêu', 'Mai An Tiêm', 'Thánh Gióng'], f: 'Lang Liêu nghèo mà hiếu thảo nên được truyền ngôi.' },
  { q: 'Hoa Tết đặc trưng của miền Nam?', o: ['Hoa mai', 'Hoa đào', 'Hoa sữa'], f: 'Nam có mai vàng, Bắc có đào hồng.' },
  { q: 'Khách đầu tiên vào nhà năm mới gọi là?', o: ['Xông đất', 'Khai bút', 'Hái lộc'], f: 'Người xông đất mang vía cho cả năm.' },
  { q: 'Tết năm 2077 là năm con gì?', o: ['Con Gà', 'Con Rồng', 'Con Mèo'], f: 'Năm Đinh Dậu, cách 2017 đúng 60 năm.' },
  { q: 'Mùng 1 Tết cha, mùng 2 Tết mẹ, mùng 3 Tết…?', o: ['Thầy', 'Bạn', 'Sếp'], f: 'Không thầy đố mày làm nên.' },
  { q: 'Mùng 1 người xưa kiêng làm gì?', o: ['Quét nhà', 'Chúc Tết', 'Ăn bánh chưng'], f: 'Sợ quét luôn tài lộc ra cửa.' },
  { q: 'Mâm quả "cầu vừa đủ xài" có quả nào?', o: ['Mãng cầu', 'Sầu riêng', 'Măng cụt'], f: 'Mãng cầu, dừa, đu đủ, xoài.' },
  { q: 'Nhân bánh chưng có loại đậu nào?', o: ['Đậu xanh', 'Đậu đỏ', 'Đậu đen'], f: 'Nếp, đậu xanh, thịt mỡ, đủ vị Tết.' },
  { q: 'Món kho ngày Tết của miền Nam?', o: ['Thịt kho hột vịt', 'Cá kho riềng', 'Gà kho gừng'], f: 'Thịt vuông, trứng tròn, vẹn cả đất trời.' },
  { q: 'Bánh tét có hình gì?', o: ['Trụ tròn', 'Hình vuông', 'Tam giác'], f: 'Bánh tét là anh em miền Nam của bánh chưng.' },
  { q: 'Cây nêu ngày Tết làm từ cây gì?', o: ['Cây tre', 'Cây thông', 'Cây dừa'], f: 'Nêu dựng 23 tháng Chạp, hạ mùng 7.' },
  { q: 'Tháng cuối năm âm lịch gọi là?', o: ['Tháng Chạp', 'Tháng Giêng', 'Tháng Tư'], f: 'Hết Chạp là tới Giêng.' },
  { q: 'Tháng đầu năm âm lịch gọi là?', o: ['Tháng Giêng', 'Tháng Chạp', 'Tháng Mười'], f: 'Tháng Giêng là tháng ăn chơi.' },
  { q: 'Điền tiếp: "Thịt mỡ, dưa hành, câu đối…"', o: ['Đỏ', 'Hay', 'Dài'], f: 'Cây nêu, tràng pháo, bánh chưng xanh.' },
  { q: 'Vua nào đại phá quân Thanh Tết Kỷ Dậu 1789?', o: ['Quang Trung', 'Lê Lợi', 'Trần Nhân Tông'], f: 'Hành quân thần tốc, mùng 5 vào Thăng Long.' },
  { q: 'Mai An Tiêm nổi tiếng với quả gì?', o: ['Dưa hấu', 'Quả đào', 'Quả bưởi'], f: 'Dưa hấu đỏ, lộc đầu năm.' },
  { q: 'Nồi bánh chưng thường luộc bao lâu?', o: ['8 đến 12 giờ', '30 phút', '2 ngày'], f: 'Canh nồi bánh mới là vui nhất Tết!' },
  { q: 'Con nào KHÔNG có trong 12 con giáp Việt Nam?', o: ['Con thỏ', 'Con mèo', 'Con trâu'], f: 'Việt Nam có Mão là mèo, không phải thỏ.' },
  { q: 'Làng đào Nhật Tân ở đâu?', o: ['Hà Nội', 'Huế', 'Cần Thơ'], f: 'Đào Nhật Tân đỏ nhất đất Hà thành.' },
  { q: 'Tết Nguyên Đán tính theo lịch nào?', o: ['Âm lịch', 'Dương lịch', 'Lịch bóng đá'], f: 'Nên năm nào Tết cũng rơi ngày khác nhau.' }
];

export const FORTUNES = [
  { t: 'Lộc Tài', x: 'Tiền vào như nước sông Đà, tiền ra nhỏ giọt như cà phê phin.' },
  { t: 'Lộc Duyên', x: 'Crush tự nhắn trước, tin nhắn dài hơn ba chữ.' },
  { t: 'Lộc Việc', x: 'Deadline tự lùi, sếp tự vui, lương tự tăng.' },
  { t: 'Lộc Đường', x: 'Đi đâu cũng gặp đèn xanh, về đâu cũng có chỗ đậu xe.' },
  { t: 'Lộc Ăn', x: 'Ăn bao nhiêu bánh chưng cũng chỉ lên má, không lên bụng.' },
  { t: 'Lộc Học', x: 'Học một hiểu mười, thi đâu trúng tủ đó.' },
  { t: 'Lộc Ví', x: 'Ví dày lên, mỡ mỏng đi, năm mới nhẹ tênh.' },
  { t: 'Lộc Nhà', x: 'Cửa nhà ấm êm, mẹ khen ngoan, ba cho mượn xe.' },
  { t: 'Lộc Mua Sắm', x: 'Mở app nào cũng dính mã giảm, đơn nào cũng miễn ship.' },
  { t: 'Lộc Ngủ', x: 'Đặt lưng là ngủ, sáng dậy không cần báo thức.' },
  { t: 'Lộc Miệng', x: 'Họ hàng hỏi gì cũng trả lời được, hỏi lương thì hết pin.' },
  { t: 'Lộc Bạn', x: 'Bạn rủ đi chơi là có người bao, năm nay đừng ngại.' },
  { t: 'Lộc Sắc', x: 'Chụp hình khỏi chỉnh, góc nào cũng xinh.' },
  { t: 'Lộc Mai', x: 'Mai nở đúng mùng một, việc gì cũng tới đúng lúc.' },
  { t: 'Lộc Đào', x: 'Đào hoa rực rỡ, đi chúc Tết là có người xin số.' },
  { t: 'Lộc Khỏe', x: 'Leo cầu thang không thở dốc, ăn khuya không đau bụng.' },
  { t: 'Lộc Rồng', x: 'Làm đâu thắng đó, bay cao khỏi cần lấy đà.' },
  { t: 'Lộc Cá Chép', x: 'Vượt vũ môn năm nay, qua môn nào cũng điểm đẹp.' },
  { t: 'Lộc Gà Vàng', x: 'Gáy một tiếng cả làng nghe, dậy sớm là có lộc.' },
  { t: 'Lộc Bếp', x: 'Nấu món gì cũng khen ngon, khỏi rửa chén hết mùng.' },
  { t: 'Lộc Mạng', x: 'Đăng video nào cũng lên xu hướng, bình luận toàn tim.' },
  { t: 'Lộc Yên', x: 'Lòng nhẹ như đèn trời, chuyện cũ bay theo khói bếp.' }
];

export const BOSS_LINES = {
  auntie: ['Lương tháng nhiêu con?', 'Bao giờ cưới?', 'Dạo này mập ra ha!', 'Con nhà người ta kìa!', 'Có người yêu chưa?', 'Thưởng Tết mấy tháng?', 'Vẫn ở với ba mẹ hả?'],
  boss_kpi: ['Nộp trước 0 giờ!', 'Chỉnh lại chút xíu!', 'Tết vẫn họp nha!', 'KPI nhân ba!', 'Em rảnh không?'],
  mecha_nian: ['GRÀOOO!', 'Tắt pháo đi!', 'Ta ghét màu đỏ!']
};

export const BOSS_NAMES = { auntie: 'Cô Hàng Xóm', boss_kpi: 'Sếp KPI', mecha_nian: 'Mecha Quái Niên' };

export const ACTION_INFO = {
  firecracker: { side: 'guard', name: 'Tràng Pháo', short: 'Đốt pháo', verb: 'đốt tràng pháo đỏ' },
  lion: { side: 'guard', name: 'Múa Lân', short: 'Múa lân', verb: 'gọi đoàn lân xông trận' },
  carp: { side: 'guard', name: 'Ông Táo Cá Chép', short: 'Vá nồi', verb: 'cưỡi cá chép vá nồi' },
  fireworks: { side: 'guard', name: 'Pháo Hoa Tên Bạn', short: 'Tên lên trời', verb: 'viết tên lên trời' },
  dragon: { side: 'guard', name: 'Rồng Vàng 2077', short: 'Rồng Vàng', verb: 'triệu hồi Rồng Vàng' },
  traffic_rush: { side: 'chaos', name: 'Bão Kẹt Xe', short: 'Kẹt xe', verb: 'phóng xe vào sân' },
  auntie: { side: 'chaos', name: 'Cô Hàng Xóm', short: 'Hàng xóm', verb: 'mời Cô Hàng Xóm qua' },
  boss_kpi: { side: 'chaos', name: 'Sếp KPI', short: 'Sếp KPI', verb: 'gọi Sếp giao KPI' },
  mecha_nian: { side: 'chaos', name: 'Quái Niên', short: 'Quái Niên', verb: 'thả Mecha Quái Niên' },
  blackout: { side: 'chaos', name: 'Cúp Điện', short: 'Cúp điện', verb: 'cúp điện toàn xóm' }
};

export const YARD_STEPS = [
  { coins: 50, name: 'Lồng đèn dọc sân' },
  { coins: 200, name: 'Đào mai nở rộ, phố lên đèn' },
  { coins: 600, name: 'Lồng đèn cổng làng' },
  { coins: 1500, name: 'Đèn laser thành phố' },
  { coins: 4000, name: 'Hội làng 2077' }
];

/** {n} = viewer name, {g} = gift name, {b} = boss name. */
export const MC = {
  firecracker: ['Cảm ơn {n}! Tràng pháo đỏ nổ giòn giã quá!', '{n} đốt pháo rồi, tà ma chạy hết!'],
  lion: ['Trống lên! {n} gọi đoàn lân xông trận, đẹp quá bà con ơi!', 'Lân của {n} nhảy vào sân, né ra né ra!'],
  carp: ['Ông Táo {n} cưỡi cá chép phản lực tới vá nồi rồi!', '{n} thả cá chép! Nồi bánh được cứu rồi bà con!'],
  fireworks: ['Nhìn lên trời kìa! Tên {n} rực sáng cả giao thừa! Cảm ơn {n}!', 'Đại gia {n} viết tên lên trời rồi, cả phòng vỗ tay!'],
  dragon: ['Rồng Vàng xuất hiện! Rồng của {n} bay khắp sân! Quá đỉnh {n} ơi!', 'Trời ơi Rồng Vàng! Cảm ơn {n}, năm nay phát tài phát lộc!'],
  traffic_rush: ['{n} phóng xe vào sân kìa! Phe Phá đông rồi nha!', 'Kẹt xe tận cửa bếp, cảm ơn {n} nha!'],
  auntie: ['{n} mời Cô Hàng Xóm qua! Ai lương thấp trốn lẹ!', 'Cô Hàng Xóm tới rồi, {n} chơi ác quá!'],
  boss_kpi: ['{n} gọi Sếp tới giao KPI ngay đêm ba mươi! Quá đáng!', 'Sếp tới! {n} ơi là {n}!'],
  mecha_nian: ['{n} thả Quái Niên thép! Phe Thủ đâu, cứu bếp!', 'Quái Niên của {n} phá cổng rồi, đốt pháo mau!'],
  blackout: ['Tối thui rồi! {n} cúp điện cả xóm! Thả tim thắp sáng lại nào!', 'Ai cúp cầu dao vậy? {n} đứng lại đó!'],
  follow: ['Đèn trời của {n} bay lên rồi! Cảm ơn {n} đã theo dõi!', 'Chào {n}! Đèn trời mang tên bạn đang bay kìa!'],
  share: ['{n} chia sẻ live, loa phường vang khắp xóm! Cảm ơn {n}!'],
  burst: ['Bùng lửa! Cả phòng thả tim quá trời, bánh chín ào ào!', 'Đủ củi rồi! Lửa bùng lên, quái cháy hết!'],
  sos: ['Nguy cấp! Nồi sắp vỡ! Phe Thủ cứu bếp, quà lúc này mạnh gấp đôi!', 'Cứu nồi bánh bà con ơi! Thả tim vá nồi mau!'],
  saved: ['Cứu được rồi! Nồi bánh sống lại, phòng mình đỉnh quá!'],
  bossDown: ['Hạ {b} rồi! Bay về trời luôn!', '{b} bay màu! Phe Thủ quá mạnh!'],
  throne: ['Đổi ngôi! {n} vừa lên ngai! Ai soán ngôi được nào?'],
  quizOpen: ['Đố vui có thưởng! Nghe kỹ nha: {q}', 'Câu đố tới rồi! {q} Gõ A, B hoặc C!'],
  quizReveal: ['Đáp án là {a}! {f}'],
  quizCrown: ['{n} trả lời nhanh nhất, đội mão vàng một phút!'],
  fortuneOpen: ['Cây lộc mở rồi! Gõ chữ lộc để hái quẻ đầu năm nào!'],
  yard: ['Cả phòng góp đủ Xu, sân làng lên đời: {g}!'],
  victory: ['Giao thừa rồi! Bánh chưng chín thơm lừng! Chúc mừng năm mới cả phòng live!', 'Mười hai giờ đúng! Bánh chín rồi! Vạn sự như ý, phát tài phát lộc!'],
  defeat: ['Thôi xong, bếp tắt mất rồi! Phe Phá thắng! Bắc nồi mới phục thù nào!', 'Tối thui, bánh sống nhăn! Phe Thủ đâu, làm lại mẻ mới!'],
  levelUp: ['{n} lên cấp {g}! Đồ mới đẹp quá!']
};

/** Rotating prompts for the call-to-action line; *stars* mark the highlighted words. */
export const CALLS = [
  { k: 'like', text: '*Thả tim* = tiếp củi cho nồi bánh' },
  { k: 'team', text: 'Chat *1* giữ bếp, chat *2* phá bếp' },
  { k: 'fortune', text: 'Chat *LỘC* để hái quẻ đầu năm' },
  { k: 'follow', text: '*Follow* để thả đèn trời có avatar bạn' },
  { k: 'share', text: '*Chia sẻ* live: loa phường làm quái đứng hình' },
  { k: 'level', text: 'Tim, chat, đố vui đều giúp bạn *lên cấp*' }
];

/** Teleprompter lines for the human host, shown on the dashboard only. */
export const CUES = {
  act: ['Đọc to tên hồi mới, nhắc cả phòng thả tim.', 'Hỏi phòng: bao nhiêu người giữ bếp, bao nhiêu người phá?'],
  quizOpen: 'Đọc câu hỏi 2 lần, nhắc gõ A, B hoặc C. Người đúng nhanh nhất được đội mão.',
  quizReveal: 'Khen người trả lời nhanh nhất, kể thêm một câu chuyện Tết.',
  sos: 'Giọng gấp: "Nồi sắp vỡ! Quà phe Thủ đang mạnh gấp đôi, tim cũng vá được nồi!"',
  saved: 'Reo lên, đọc tên người vừa cứu nồi.',
  bigGift: 'Dừng lại 5 giây cảm ơn {n}, đọc tên thật rõ, chúc Tết riêng.',
  throne: 'Mời {n} chào cả phòng. Hỏi phe kia: ai soán ngôi?',
  boss: '{b} đang ở sân. Nhắc quà rẻ cũng đánh được: Hoa Hồng = pháo đỏ.',
  goal: 'Sắp đủ tim cho "Bùng lửa". Đếm ngược 3, 2, 1, thả tim!',
  fortune: 'Mời cả phòng gõ LỘC, đọc 2 đến 3 quẻ thật duyên.',
  victory: 'Chúc mừng năm mới, đọc tên Top 3, rồi mời phòng nấu mẻ tiếp.',
  defeat: 'Trêu phe Phá, rủ phe Thủ phục thù ngay mẻ sau.',
  quiet: 'Phòng đang im: hỏi "Ở đâu đón Tết?", mời gõ 1 hoặc 2.'
};

export const MOCK_USERS = [
  'Bà Tám Xóm Bếp', 'Trâm Anh Nè', 'Quân Củi Khô', 'Hải Sài Gòn', 'Mèo Béo Ăn Tết', 'Linh Đào Hồng', 'Nam Bến Tre', 'Thủy Tiên 98',
  'Anh Ba Lì Xì', 'Chị Hai Bánh Tét', 'Tuấn Kẹo Lạc', 'Ngọc Mứt Gừng', 'Vy Hạt Dưa', 'Bảo Pháo Bông', 'Khoa Dưa Hành', 'Yến Câu Đối',
  'Đạt Mai Vàng', 'Hương Trà Sen', 'Phúc Nồi Đồng', 'Mai Lá Dong', 'Tí Nị Hà Nội', 'Cò Cần Thơ', 'Huế Mộng Mơ', 'Long Đà Nẵng'
];

export const MOCK_CHATS = ['1', '1', '1', '2', 'thủ', 'phá', 'lộc', 'lộc', 'Chúc mừng năm mới cả nhà', 'Bánh chín chưa vậy?', 'Game đẹp quá', 'Lửa lên đi mọi người', 'Phá bếp thôi haha', 'Tết này về quê'];

export function fill(tpl, vars) {
  return tpl.replace(/\{(\w)\}/g, (_, k) => (vars[k] ?? ''));
}
