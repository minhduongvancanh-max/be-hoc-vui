import { Grade } from '../types';

export interface DictationItem {
  id: string;
  sentence: string;
  focusRule: string;
  hint: string;
  wordChips: string[];
}

export interface ReadingStory {
  id: string;
  title: string;
  image: string;
  paragraphs: string[];
  moral: string;
  questions: {
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }[];
}

export interface EnglishDialogue {
  id: string;
  title: string;
  levelTag: string;
  lines: { speaker: string; text: string; vi: string }[];
  questions: {
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }[];
}

export const DICTATION_BY_GRADE: Record<Grade, DictationItem[]> = {
  1: [
    {
      id: 'dict-1-1',
      sentence: 'Con kiến tha mồi về tổ',
      focusRule: 'Quy tắc k đứng trước i, e, ê',
      hint: 'Chú ý viết "kiến" bằng chữ k và thanh sắc.',
      wordChips: ['Con', 'kiến', 'tha', 'mồi', 'về', 'tổ'],
    },
    {
      id: 'dict-1-2',
      sentence: 'Bé ngồi ghế gỗ học bài',
      focusRule: 'Quy tắc gh đứng trước ê',
      hint: 'Chữ "ghế" viết bằng gờ ghép (gh).',
      wordChips: ['Bé', 'ngồi', 'ghế', 'gỗ', 'học', 'bài'],
    },
    {
      id: 'dict-1-3',
      sentence: 'Mùa hè bé được nghỉ học',
      focusRule: 'Quy tắc ngh đứng trước i',
      hint: 'Chữ "nghỉ" viết bằng ngờ ghép (ngh) và thanh hỏi.',
      wordChips: ['Mùa', 'hè', 'bé', 'được', 'nghỉ', 'học'],
    },
  ],
  2: [
    {
      id: 'dict-2-1',
      sentence: 'Cánh đồng lúa chín vàng ươm',
      focusRule: 'Phân biệt âm đầu l / n',
      hint: 'Chú ý tiếng "lúa" viết bằng lờ (l).',
      wordChips: ['Cánh', 'đồng', 'lúa', 'chín', 'vàng', 'ươm'],
    },
    {
      id: 'dict-2-2',
      sentence: 'Bạn Lan học bài rất chăm chỉ',
      focusRule: 'Phân biệt âm đầu ch / tr',
      hint: 'Từ "chăm chỉ" viết cùng âm đầu ch.',
      wordChips: ['Bạn', 'Lan', 'học', 'bài', 'rất', 'chăm', 'chỉ'],
    },
    {
      id: 'dict-2-3',
      sentence: 'Những giọt sương long lanh trên lá',
      focusRule: 'Phân biệt s / x và tr / ch',
      hint: '"sương" viết sờ nặng (s), "trên" viết trờ nặng (tr).',
      wordChips: ['Những', 'giọt', 'sương', 'long', 'lanh', 'trên', 'lá'],
    },
  ],
  3: [
    {
      id: 'dict-3-1',
      sentence: 'Cây bàng sân trường tỏa bóng sum suê',
      focusRule: 'Chính tả s / x và tr / ch',
      hint: 'Chú ý "trường" (tr) và "sum suê" (cả hai đều viết s).',
      wordChips: ['Cây', 'bàng', 'sân', 'trường', 'tỏa', 'bóng', 'sum', 'suê'],
    },
    {
      id: 'dict-3-2',
      sentence: 'Mặt hồ phẳng lặng như tấm gương sáng',
      focusRule: 'Dấu hỏi / ngã và âm đầu s / x',
      hint: '"phẳng" mang thanh hỏi, "sáng" viết bằng sờ nặng.',
      wordChips: ['Mặt', 'hồ', 'phẳng', 'lặng', 'như', 'tấm', 'gương', 'sáng'],
    },
    {
      id: 'dict-3-3',
      sentence: 'Em luôn dành dụm tiền mua sách hay',
      focusRule: 'Phân biệt d / gi / r',
      hint: 'Tiết kiệm viết là "dành dụm" (cả hai tiếng đều viết d).',
      wordChips: ['Em', 'luôn', 'dành', 'dụm', 'tiền', 'mua', 'sách', 'hay'],
    },
  ],
  4: [
    {
      id: 'dict-4-1',
      sentence: 'Dòng sông uốn lượn mềm mại quanh làng',
      focusRule: 'Từ láy và vần ươn / ươt',
      hint: 'Chú ý "uốn lượn" (vần uôn – ươn) và "mềm mại".',
      wordChips: ['Dòng', 'sông', 'uốn', 'lượn', 'mềm', 'mại', 'quanh', 'làng'],
    },
    {
      id: 'dict-4-2',
      sentence: 'Tiếng suối chảy róc rách như tiếng đàn',
      focusRule: 'Phân biệt r / d / gi và s / x',
      hint: '"suối" viết sờ nặng, "róc rách" viết rờ.',
      wordChips: ['Tiếng', 'suối', 'chảy', 'róc', 'rách', 'như', 'tiếng', 'đàn'],
    },
    {
      id: 'dict-4-3',
      sentence: 'Người dân quê em chăm chỉ và nhân hậu',
      focusRule: 'Chính tả ch / tr và vần âu',
      hint: 'Chú ý "chăm chỉ" và "nhân hậu".',
      wordChips: ['Người', 'dân', 'quê', 'em', 'chăm', 'chỉ', 'và', 'nhân', 'hậu'],
    },
  ],
  5: [
    {
      id: 'dict-5-1',
      sentence: 'Nếu chúng ta bảo vệ rừng thì thiên tai sẽ giảm bớt',
      focusRule: 'Câu ghép có cặp kết từ Nếu... thì...',
      hint: 'Chú ý chính tả "bảo vệ", "rừng", "giảm bớt" (gi).',
      wordChips: ['Nếu', 'chúng', 'ta', 'bảo', 'vệ', 'rừng', 'thì', 'thiên', 'tai', 'sẽ', 'giảm', 'bớt'],
    },
    {
      id: 'dict-5-2',
      sentence: 'Tre giữ làng giữ nước giữ mái nhà tranh',
      focusRule: 'Điệp từ giữ (gi + thanh ngã) và tr / ch',
      hint: '"giữ" viết gi + thanh ngã; "tranh" viết tr.',
      wordChips: ['Tre', 'giữ', 'làng', 'giữ', 'nước', 'giữ', 'mái', 'nhà', 'tranh'],
    },
    {
      id: 'dict-5-3',
      sentence: 'Trời càng tối con đường quê càng vắng vẻ',
      focusRule: 'Cặp từ hô ứng càng... càng... và thanh hỏi',
      hint: '"vắng vẻ" có tiếng "vẻ" mang thanh hỏi.',
      wordChips: ['Trời', 'càng', 'tối', 'con', 'đường', 'quê', 'càng', 'vắng', 'vẻ'],
    },
  ],
};

export const STORIES_BY_GRADE: Record<Grade, ReadingStory> = {
  1: {
    id: 'story-1',
    title: 'Chiếc Ô Của Thỏ Trắng',
    image: '/images/hero-study.jpg',
    paragraphs: [
      'Một buổi chiều đi học về, trời bỗng đổ mưa rào. Thỏ Trắng mở chiếc ô màu vàng xinh xắn che đầu.',
      'Đi đến ngã tư, Thỏ Trắng thấy Sóc Nâu đang đứng nép dưới gốc cây vì quên mang áo mưa. Thỏ Trắng liền chạy tới rủ Sóc Nâu đi chung ô về nhà.',
      'Hai bạn vừa đi vừa cười nói rộn ràng. Mưa ngoài trời rất lạnh, nhưng lòng cả hai bạn đều ấm áp.',
    ],
    moral: 'Biết chia sẻ và giúp đỡ bạn bè sẽ mang lại niềm vui cho cả hai.',
    questions: [
      {
        prompt: 'Chiếc ô của Thỏ Trắng có màu gì?',
        options: ['Màu vàng', 'Màu đỏ', 'Màu xanh lá', 'Màu tím'],
        correctAnswer: 'Màu vàng',
        explanation: 'Đoạn 1 kể: "Thỏ Trắng mở chiếc ô màu vàng xinh xắn che đầu."',
      },
      {
        prompt: 'Vì sao Sóc Nâu phải đứng nép dưới gốc cây?',
        options: [
          'Vì Sóc Nâu quên mang áo mưa',
          'Vì Sóc Nâu đang nhặt hạt dẻ',
          'Vì Sóc Nâu chờ mẹ đón',
          'Vì Sóc Nâu bị đau chân',
        ],
        correctAnswer: 'Vì Sóc Nâu quên mang áo mưa',
        explanation: 'Sóc Nâu quên mang áo mưa nên phải đứng trú dưới gốc cây.',
      },
      {
        prompt: 'Câu chuyện khen ngợi đức tính tốt đẹp nào của Thỏ Trắng?',
        options: ['Biết yêu thương và chia sẻ với bạn', 'Chạy rất nhanh', 'Vẽ tranh rất đẹp', 'Hát rất hay'],
        correctAnswer: 'Biết yêu thương và chia sẻ với bạn',
        explanation: 'Thỏ Trắng sẵn sàng che chung ô đưa Sóc Nâu về nhà khi trời mưa.',
      },
    ],
  },
  2: {
    id: 'story-2',
    title: 'Hạt Đậu Nhỏ Kiên Trì',
    image: '/images/subject-vietnamese.jpg',
    paragraphs: [
      'Trong khu vườn nhỏ có một hạt đậu nằm sâu dưới lớp đất ẩm. Mùa xuân tới, nghe tiếng chim hót ríu rít, hạt đậu rất muốn vươn lên ngắm ánh mặt trời.',
      'Lớp đất phía trên khá dày và nặng. Ngày đầu tiên, mầm đậu đẩy mãi mà chưa xuyên qua được. Nhưng hạt đậu không bỏ cuộc, nó chăm chỉ hút giọt sương đêm để thêm sức mạnh.',
      'Sáng hôm sau, hai chiếc lá xanh non cuối cùng cũng bật lên khỏi mặt đất, đón những tia nắng ấm áp đầu tiên.',
    ],
    moral: 'Kiên trì từng chút một mỗi ngày sẽ giúp em vượt qua việc khó.',
    questions: [
      {
        prompt: 'Hạt đậu muốn vươn lên mặt đất để làm gì?',
        options: ['Để ngắm ánh mặt trời ấm áp', 'Để đi tìm bạn kiến', 'Để trốn cơn mưa', 'Để ngủ tiếp'],
        correctAnswer: 'Để ngắm ánh mặt trời ấm áp',
        explanation: 'Mùa xuân tới, hạt đậu rất muốn vươn lên ngắm ánh mặt trời.',
      },
      {
        prompt: 'Khi gặp lớp đất dày và nặng, hạt đậu đã làm gì?',
        options: [
          'Không bỏ cuộc, chăm chỉ hút sương để thêm sức mạnh',
          'Khóc òa lên và ngủ luôn',
          'Nhờ chú giun đào hộ',
          'Bỏ sang khu vườn khác',
        ],
        correctAnswer: 'Không bỏ cuộc, chăm chỉ hút sương để thêm sức mạnh',
        explanation: 'Hạt đậu kiên trì không bỏ cuộc và tự rèn thêm sức mạnh.',
      },
      {
        prompt: 'Câu tục ngữ nào hợp nhất với câu chuyện trên?',
        options: [
          'Có công mài sắt, có ngày nên kim',
          'Uống nước nhớ nguồn',
          'Ăn quả nhớ kẻ trồng cây',
          'Lá lành đùm lá rách',
        ],
        correctAnswer: 'Có công mài sắt, có ngày nên kim',
        explanation: 'Cả câu chuyện và tục ngữ đều ca ngợi sự kiên trì, bền bỉ.',
      },
    ],
  },
  3: {
    id: 'story-3',
    title: 'Người Bạn Dưới Tán Phượng',
    image: '/images/eye-care.jpg',
    paragraphs: [
      'Giữa sân trường tiểu học có một cây phượng già đã đứng đó hơn hai mươi năm. Mỗi khi hè sang, cây phượng lại khoác lên mình chiếc áo hoa đỏ rực như những đốm lửa nhỏ.',
      'Giờ ra chơi, tán phượng rộng lớn giống như chiếc ô khổng lồ che nắng cho chúng em nhảy dây, đá cầu và đọc truyện. Có hôm gió thổi qua, hàng trăm cánh hoa xoay tròn rơi nhẹ xuống vai áo trắng.',
      'Dù sau này lớn lên rời mái trường, em vẫn sẽ nhớ mãi người bạn thân thiết đã gắn bó suốt tuổi thơ ấy.',
    ],
    moral: 'Biết trân trọng thiên nhiên và lưu giữ kỷ niệm đẹp dưới mái trường.',
    questions: [
      {
        prompt: 'Trong đoạn 2, tán phượng được so sánh với sự vật nào?',
        options: ['Chiếc ô khổng lồ', 'Ngọn lửa nhỏ', 'Đám mây trắng', 'Cánh diều giấy'],
        correctAnswer: 'Chiếc ô khổng lồ',
        explanation: 'Câu văn viết: "tán phượng rộng lớn giống như chiếc ô khổng lồ che nắng".',
      },
      {
        prompt: 'Hình ảnh "cây phượng khoác lên mình chiếc áo hoa đỏ rực" sử dụng biện pháp nghệ thuật gì?',
        options: ['Nhân hóa', 'Điệp từ', 'Câu hỏi tu từ', 'Liệt kê'],
        correctAnswer: 'Nhân hóa',
        explanation: 'Tác giả tả cây phượng "khoác lên mình chiếc áo" như con người → Nhân hóa.',
      },
      {
        prompt: 'Tình cảm của bạn nhỏ dành cho cây phượng là gì?',
        options: ['Yêu quý, gắn bó và trân trọng như người bạn thân', 'Sợ hãi khi gió thổi mạnh', 'Không chú ý đến cây phượng', 'Chỉ thích hái hoa mang về'],
        correctAnswer: 'Yêu quý, gắn bó và trân trọng như người bạn thân',
        explanation: 'Bạn nhỏ gọi cây phượng là "người bạn thân thiết gắn bó suốt tuổi thơ".',
      },
    ],
  },
  4: {
    id: 'story-4',
    title: 'Chiếc Đèn Kéo Quân Của Ông Nội',
    image: '/images/subject-vietnamese.jpg',
    paragraphs: [
      'Mỗi dịp Trung thu, ông nội lại ngồi bên hiên nhà vót từng thanh tre mỏng làm đèn kéo quân tặng Minh. Đôi bàn tay gầy guộc nhưng khéo léo của ông uốn khung đèn tròn trịa chỉ trong một buổi chiều.',
      'Khi thắp nến bên trong, hơi nóng làm tán giấy quay đều, in bóng những chú cá chép và đàn lân chạy nối đuôi nhau lên vách giấy mờ ảo. Minh reo lên thích thú vì chiếc đèn không cần pin mà vẫn chuyển động kỳ diệu.',
      'Ông mỉm cười bảo: "Đồ chơi tự làm bằng sự kiên nhẫn và sáng tạo luôn mang theo hơi ấm của tình thân, cháu ạ."',
    ],
    moral: 'Trân trọng tình cảm gia đình và vẻ đẹp của sự sáng tạo thủ công.',
    questions: [
      {
        prompt: 'Vì sao chiếc đèn kéo quân không cần pin mà vẫn quay được?',
        options: [
          'Nhờ hơi nóng từ ngọn nến làm tán giấy quay đều',
          'Nhờ gió quạt điện thổi vào',
          'Nhờ dây cót bằng sắt',
          'Nhờ nước chảy bên trong',
        ],
        correctAnswer: 'Nhờ hơi nóng từ ngọn nến làm tán giấy quay đều',
        explanation: 'Đoạn 2 giải thích rõ: "Khi thắp nến bên trong, hơi nóng làm tán giấy quay đều".',
      },
      {
        prompt: 'Trong cụm từ "đôi bàn tay gầy guộc nhưng khéo léo", từ "khéo léo" thuộc từ loại nào?',
        options: ['Tính từ', 'Danh từ', 'Động từ', 'Đại từ'],
        correctAnswer: 'Tính từ',
        explanation: '"khéo léo" miêu tả đặc điểm tài tình của đôi bàn tay → Tính từ.',
      },
      {
        prompt: 'Lời nhắn nhủ cuối truyện của ông nội muốn nói lên điều gì?',
        options: [
          'Những món quà tự làm chứa đựng sự sáng tạo và tình yêu thương gia đình',
          'Chỉ nên chơi đèn kéo quân vào mùa đông',
          'Đồ chơi có pin không bền bằng tre',
          'Làm đèn tre rất nhanh không cần kiên nhẫn',
        ],
        correctAnswer: 'Những món quà tự làm chứa đựng sự sáng tạo và tình yêu thương gia đình',
        explanation: 'Ông nội nhấn mạnh giá trị của kiên nhẫn, sáng tạo và hơi ấm tình thân.',
      },
    ],
  },
  5: {
    id: 'story-5',
    title: 'Hành Trình Của Dòng Suối Nhỏ',
    image: '/images/eye-care.jpg',
    paragraphs: [
      'Từ khe đá cao trên đỉnh núi, một dòng suối nhỏ cất tiếng róc rách bắt đầu cuộc hành trình ra biển lớn. Thấy suối còn mảnh mai, tảng đá lớn chắn ngang hỏi: "Bé nhỏ như cậu làm sao vượt qua cả cánh rừng rậm để tới được đại dương?"',
      'Dòng suối mỉm cười, không tranh cãi mà kiên nhẫn len qua từng khe hở. Đi đến đâu, nó tưới mát cho cỏ cây và kết bạn cùng bao nhánh suối khác. Càng đi xa, dòng nước càng rộng lớn và mạnh mẽ.',
      'Cuối cùng, dòng suối nhỏ năm nào đã hòa mình thành con sông hùng vĩ đổ ra biển xanh bao la, mang theo bài ca của sự bền bỉ và đoàn kết.',
    ],
    moral: 'Khiêm tốn, bền bỉ tích lũy mỗi ngày và biết hợp sức cùng mọi người sẽ làm nên điều lớn lao.',
    questions: [
      {
        prompt: 'Khi bị tảng đá lớn nghi ngờ, dòng suối đã phản ứng như thế nào?',
        options: [
          'Mỉm cười, không tranh cãi mà kiên nhẫn len qua khe hở để tiếp tục đi',
          'Dừng lại ngay trên đỉnh núi',
          'Cãi nhau gay gắt với tảng đá',
          'Quay ngược trở về khe đá cũ',
        ],
        correctAnswer: 'Mỉm cười, không tranh cãi mà kiên nhẫn len qua khe hở để tiếp tục đi',
        explanation: 'Dòng suối chứng minh bằng hành động kiên trì thay vì tranh cãi.',
      },
      {
        prompt: 'Câu "Càng đi xa, dòng nước càng rộng lớn và mạnh mẽ." dùng cặp từ nào để liên kết vế câu?',
        options: ['Cặp từ hô ứng "càng ... càng ..."', 'Cặp kết từ "vì ... nên ..."', 'Cặp kết từ "tuy ... nhưng ..."', 'Cặp kết từ "nếu ... thì ..."'],
        correctAnswer: 'Cặp từ hô ứng "càng ... càng ..."',
        explanation: 'Cặp phó từ hô ứng "càng ... càng ..." diễn tả mức độ tăng tiến song song.',
      },
      {
        prompt: 'Thông điệp sâu sắc nhất của câu chuyện là gì?',
        options: [
          'Sự kiên trì tích lũy từng bước nhỏ và tinh thần đoàn kết tạo nên sức mạnh lớn',
          'Chỉ những dòng sông lớn mới có ích cho rừng xanh',
          'Nên tránh xa những tảng đá trên đường đi',
          'Biển lớn ở rất gần đỉnh núi',
        ],
        correctAnswer: 'Sự kiên trì tích lũy từng bước nhỏ và tinh thần đoàn kết tạo nên sức mạnh lớn',
        explanation: 'Dòng suối nhỏ kiên trì đi tiếp và hợp lực với các nhánh suối khác để trở thành sông lớn.',
      },
    ],
  },
};

export const DIALOGUES_BY_GRADE: Record<Grade, EnglishDialogue> = {
  1: {
    id: 'en-dial-1',
    title: 'Meeting a New Friend',
    levelTag: 'Pre-Starters · Lớp 1',
    lines: [
      { speaker: 'Ben', text: 'Hello! I am Ben.', vi: 'Xin chào! Mình là Ben.' },
      { speaker: 'Mia', text: 'Hi Ben! My name is Mia.', vi: 'Chào Ben! Tên mình là Mia.' },
      { speaker: 'Ben', text: 'Look! I have a red ball.', vi: 'Nhìn kìa! Mình có một quả bóng màu đỏ.' },
    ],
    questions: [
      {
        prompt: 'Bạn gái trong đoạn hội thoại tên là gì?',
        options: ['Mia', 'Ben', 'Lucy', 'Anna'],
        correctAnswer: 'Mia',
        explanation: 'Bạn gái nói: "My name is Mia."',
      },
      {
        prompt: 'Ben có đồ chơi gì?',
        options: ['A red ball (quả bóng đỏ)', 'A blue cat (mèo xanh)', 'A yellow book (sách vàng)', 'A green pen (bút xanh)'],
        correctAnswer: 'A red ball (quả bóng đỏ)',
        explanation: 'Ben nói: "I have a red ball."',
      },
      {
        prompt: 'Quả bóng của Ben có màu gì?',
        options: ['Red', 'Blue', 'Yellow', 'Green'],
        correctAnswer: 'Red',
        explanation: '"a red ball" nghĩa là quả bóng màu đỏ (Red).',
      },
    ],
  },
  2: {
    id: 'en-dial-2',
    title: 'Favorite Food & Toys',
    levelTag: 'Pre-Starters · Lớp 2',
    lines: [
      { speaker: 'Tom', text: 'Do you like milk, Lan?', vi: 'Lan ơi, cậu có thích sữa không?' },
      { speaker: 'Lan', text: 'Yes, I do! I like milk and apples.', vi: 'Có chứ! Mình thích sữa và táo.' },
      { speaker: 'Tom', text: 'Cool! Look at my new blue bike!', vi: 'Tuyệt quá! Nhìn chiếc xe đạp màu xanh mới của mình nè!' },
    ],
    questions: [
      {
        prompt: 'Lan thích ăn và uống những gì?',
        options: ['Milk and apples', 'Pizza and cake', 'Water and bread', 'Fish and rice'],
        correctAnswer: 'Milk and apples',
        explanation: 'Lan trả lời: "I like milk and apples."',
      },
      {
        prompt: 'Tom khoe món đồ gì mới?',
        options: ['A blue bike (xe đạp xanh)', 'A red kite (diều đỏ)', 'A pink doll (búp bê hồng)', 'A big robot (rô-bốt lớn)'],
        correctAnswer: 'A blue bike (xe đạp xanh)',
        explanation: 'Tom nói: "Look at my new blue bike!"',
      },
      {
        prompt: 'Khi Tom hỏi "Do you like milk?", Lan trả lời thế nào?',
        options: ['Yes, I do!', 'No, I do not.', 'It is a bike.', 'I am seven.'],
        correctAnswer: 'Yes, I do!',
        explanation: 'Lan đồng ý bằng câu trả lời ngắn chuẩn: "Yes, I do!"',
      },
    ],
  },
  3: {
    id: 'en-dial-3',
    title: 'At School & My Family',
    levelTag: 'Starters · Lớp 3',
    lines: [
      { speaker: 'Linh', text: 'Hi Nam! How old are you?', vi: 'Chào Nam! Cậu mấy tuổi rồi?' },
      { speaker: 'Nam', text: 'I am eight years old. Do you have an eraser?', vi: 'Mình 8 tuổi. Cậu có cục tẩy không?' },
      { speaker: 'Linh', text: 'Yes, I do! Here you are. By the way, what is your mother\'s job?', vi: 'Có nè! Của cậu đây. Nhân tiện, mẹ cậu làm nghề gì?' },
      { speaker: 'Nam', text: 'She is a doctor in a big hospital.', vi: 'Mẹ mình là bác sĩ ở một bệnh viện lớn.' },
    ],
    questions: [
      {
        prompt: 'Nam bao nhiêu tuổi?',
        options: ['Eight years old (8 tuổi)', 'Nine years old (9 tuổi)', 'Seven years old (7 tuổi)', 'Ten years old (10 tuổi)'],
        correctAnswer: 'Eight years old (8 tuổi)',
        explanation: 'Nam nói: "I am eight years old."',
      },
      {
        prompt: 'Nam muốn mượn Linh đồ dùng học tập gì?',
        options: ['An eraser (cục tẩy)', 'A ruler (thước kẻ)', 'A notebook (quyển vở)', 'A school bag (cặp sách)'],
        correctAnswer: 'An eraser (cục tẩy)',
        explanation: 'Nam hỏi: "Do you have an eraser?"',
      },
      {
        prompt: 'Mẹ của Nam làm nghề gì?',
        options: ['A doctor (bác sĩ)', 'A teacher (giáo viên)', 'A driver (tài xế)', 'A cook (đầu bếp)'],
        correctAnswer: 'A doctor (bác sĩ)',
        explanation: 'Nam trả lời: "She is a doctor in a big hospital."',
      },
    ],
  },
  4: {
    id: 'en-dial-4',
    title: 'Daily Routine & Weekend',
    levelTag: 'Movers · Lớp 4',
    lines: [
      { speaker: 'Alex', text: 'What time do you get up, Mai?', vi: 'Mai ơi, cậu thức dậy lúc mấy giờ?' },
      { speaker: 'Mai', text: 'I get up at six thirty and go to school at seven.', vi: 'Mình dậy lúc 6 giờ 30 và đi học lúc 7 giờ.' },
      { speaker: 'Alex', text: 'Where were you last Sunday?', vi: 'Chủ nhật tuần trước cậu đã ở đâu?' },
      { speaker: 'Mai', text: 'I was on the beach with my family. I can swim very well!', vi: 'Mình đã ở bãi biển cùng gia đình. Mình biết bơi rất giỏi!' },
    ],
    questions: [
      {
        prompt: 'Mai thức dậy lúc mấy giờ mỗi sáng?',
        options: ['6:30 (six thirty)', '7:00 (seven o\'clock)', '6:15 (six fifteen)', '7:30 (seven thirty)'],
        correctAnswer: '6:30 (six thirty)',
        explanation: 'Mai nói: "I get up at six thirty."',
      },
      {
        prompt: 'Chủ nhật tuần trước Mai đã đi đâu?',
        options: ['On the beach (ở bãi biển)', 'At the zoo (ở sở thú)', 'In the park (ở công viên)', 'At school (ở trường)'],
        correctAnswer: 'On the beach (ở bãi biển)',
        explanation: 'Mai nói: "I was on the beach with my family."',
      },
      {
        prompt: 'Mai có khả năng gì nổi bật?',
        options: ['She can swim very well.', 'She can play the piano.', 'She can skate fast.', 'She can cook pizza.'],
        correctAnswer: 'She can swim very well.',
        explanation: 'Mai khoe: "I can swim very well!"',
      },
    ],
  },
  5: {
    id: 'en-dial-5',
    title: 'Summer Trip & Future Plans',
    levelTag: 'Flyers · Lớp 5',
    lines: [
      { speaker: 'David', text: 'Where did you go last summer, Hoa?', vi: 'Mùa hè năm ngoái cậu đã đi đâu thế Hoa?' },
      { speaker: 'Hoa', text: 'My family went to Da Nang by plane. The weather was sunny and warm.', vi: 'Gia đình mình đã đi Đà Nẵng bằng máy bay. Thời tiết nắng ấm lắm.' },
      { speaker: 'David', text: 'Sounds great! What will you do next weekend?', vi: 'Nghe thích quá! Cuối tuần tới cậu sẽ làm gì?' },
      { speaker: 'Hoa', text: 'We will visit Ha Long Bay and take a lot of photos.', vi: 'Chúng mình sẽ đi thăm vịnh Hạ Long và chụp thật nhiều ảnh.' },
    ],
    questions: [
      {
        prompt: 'Gia đình Hoa đã đi Đà Nẵng bằng phương tiện gì?',
        options: ['By plane (bằng máy bay)', 'By train (bằng tàu hỏa)', 'By bus (bằng xe buýt)', 'By car (bằng ô tô)'],
        correctAnswer: 'By plane (bằng máy bay)',
        explanation: 'Hoa nói: "My family went to Da Nang by plane."',
      },
      {
        prompt: 'Thời tiết ở Đà Nẵng khi Hoa đi như thế nào?',
        options: ['Sunny and warm', 'Cold and snowy', 'Rainy and stormy', 'Cloudy and foggy'],
        correctAnswer: 'Sunny and warm',
        explanation: 'Hoa tả: "The weather was sunny and warm."',
      },
      {
        prompt: 'Cuối tuần tới gia đình Hoa dự định đi đâu?',
        options: ['Ha Long Bay', 'Da Lat', 'Phu Quoc Island', 'Hoi An'],
        correctAnswer: 'Ha Long Bay',
        explanation: 'Hoa trả lời: "We will visit Ha Long Bay and take a lot of photos."',
      },
    ],
  },
};
