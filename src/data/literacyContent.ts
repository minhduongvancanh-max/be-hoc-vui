import { Grade } from '../types';
import {
  EXTRA_DIALOGUES_BY_GRADE,
  EXTRA_DICTATION_BY_GRADE,
  EXTRA_STORIES_BY_GRADE,
} from './literacyExtended';

export type Semester = 1 | 2;

export interface DictationItem {
  id: string;
  semester?: Semester;
  sentence: string;
  focusRule: string;
  hint: string;
  wordChips: string[];
  /** 1–2 orthographic trap chips so even tap-to-build tests real Vietnamese spelling rules! */
  distractorChips: string[];
}

export interface ReadingStory {
  id: string;
  semester?: Semester;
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

export interface EnglishDialogueLine {
  speaker: string;
  voice: 'male' | 'female';
  text: string;
  vi: string;
}

export interface EnglishDialogue {
  id: string;
  semester?: Semester;
  title: string;
  levelTag: string;
  lines: EnglishDialogueLine[];
  questions: {
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }[];
}

const BASE_DICTATION_BY_GRADE: Record<Grade, DictationItem[]> = {
  1: [
    {
      id: 'dict-1-1',
      sentence: 'Con kiến tha mồi về tổ',
      focusRule: 'Quy tắc k đứng trước i, e, ê',
      hint: 'Chú ý viết "kiến" bằng chữ k (không phải c) và thanh sắc.',
      wordChips: ['Con', 'kiến', 'tha', 'mồi', 'về', 'tổ'],
      distractorChips: ['ciến', 'tỗ'],
    },
    {
      id: 'dict-1-2',
      sentence: 'Bé ngồi ghế gỗ học bài',
      focusRule: 'Quy tắc gh đứng trước ê',
      hint: 'Chữ "ghế" viết bằng gờ ghép (gh), còn "gỗ" viết bằng g đơn.',
      wordChips: ['Bé', 'ngồi', 'ghế', 'gỗ', 'học', 'bài'],
      distractorChips: ['gế', 'ghỗ'],
    },
    {
      id: 'dict-1-3',
      sentence: 'Mùa hè bé được nghỉ học',
      focusRule: 'Quy tắc ngh đứng trước i',
      hint: 'Chữ "nghỉ" viết bằng ngờ ghép (ngh) và thanh hỏi.',
      wordChips: ['Mùa', 'hè', 'bé', 'được', 'nghỉ', 'học'],
      distractorChips: ['ngỉ', 'nghĩ'],
    },
  ],
  2: [
    {
      id: 'dict-2-1',
      sentence: 'Cánh đồng lúa chín vàng ươm',
      focusRule: 'Phân biệt âm đầu l / n và ch / tr',
      hint: 'Chú ý tiếng "lúa" viết bằng lờ (l) và "chín" viết bằng ch.',
      wordChips: ['Cánh', 'đồng', 'lúa', 'chín', 'vàng', 'ươm'],
      distractorChips: ['núa', 'trín'],
    },
    {
      id: 'dict-2-2',
      sentence: 'Bạn Lan học bài rất chăm chỉ',
      focusRule: 'Phân biệt âm đầu ch / tr và l / n',
      hint: 'Từ "chăm chỉ" viết cùng âm đầu ch.',
      wordChips: ['Bạn', 'Lan', 'học', 'bài', 'rất', 'chăm', 'chỉ'],
      distractorChips: ['trăm', 'Nan'],
    },
    {
      id: 'dict-2-3',
      sentence: 'Những giọt sương long lanh trên lá',
      focusRule: 'Phân biệt s / x và tr / ch',
      hint: '"sương" viết sờ nặng (s), "trên" viết trờ nặng (tr).',
      wordChips: ['Những', 'giọt', 'sương', 'long', 'lanh', 'trên', 'lá'],
      distractorChips: ['xương', 'chên'],
    },
  ],
  3: [
    {
      id: 'dict-3-1',
      sentence: 'Cây bàng sân trường tỏa bóng sum suê',
      focusRule: 'Chính tả s / x và tr / ch',
      hint: 'Chú ý "trường" (tr) và "sum suê" (cả hai đều viết s).',
      wordChips: ['Cây', 'bàng', 'sân', 'trường', 'tỏa', 'bóng', 'sum', 'suê'],
      distractorChips: ['chường', 'xum'],
    },
    {
      id: 'dict-3-2',
      sentence: 'Mặt hồ phẳng lặng như tấm gương sáng',
      focusRule: 'Dấu hỏi / ngã và âm đầu s / x',
      hint: '"phẳng" mang thanh hỏi, "sáng" viết bằng sờ nặng.',
      wordChips: ['Mặt', 'hồ', 'phẳng', 'lặng', 'như', 'tấm', 'gương', 'sáng'],
      distractorChips: ['phẵng', 'xáng'],
    },
    {
      id: 'dict-3-3',
      sentence: 'Em luôn dành dụm tiền mua sách hay',
      focusRule: 'Phân biệt d / gi / r và s / x',
      hint: 'Tiết kiệm viết là "dành dụm" (cả hai tiếng đều viết d).',
      wordChips: ['Em', 'luôn', 'dành', 'dụm', 'tiền', 'mua', 'sách', 'hay'],
      distractorChips: ['giành', 'xách'],
    },
  ],
  4: [
    {
      id: 'dict-4-1',
      sentence: 'Dòng sông uốn lượn mềm mại quanh làng',
      focusRule: 'Phân biệt d / gi, s / x và l / n',
      hint: 'Chú ý "Dòng" (d), "sông" (s) và "uốn lượn" (vần uôn – ươn).',
      wordChips: ['Dòng', 'sông', 'uốn', 'lượn', 'mềm', 'mại', 'quanh', 'làng'],
      distractorChips: ['Giòng', 'xông'],
    },
    {
      id: 'dict-4-2',
      sentence: 'Tiếng suối chảy róc rách như tiếng đàn',
      focusRule: 'Phân biệt r / d / gi và s / x',
      hint: '"suối" viết sờ nặng, "róc rách" viết rờ.',
      wordChips: ['Tiếng', 'suối', 'chảy', 'róc', 'rách', 'như', 'tiếng', 'đàn'],
      distractorChips: ['xuối', 'dóc'],
    },
    {
      id: 'dict-4-3',
      sentence: 'Người dân quê em chăm chỉ và nhân hậu',
      focusRule: 'Chính tả d / gi và ch / tr',
      hint: 'Chú ý "dân" (d), "chăm chỉ" (ch) và "nhân hậu".',
      wordChips: ['Người', 'dân', 'quê', 'em', 'chăm', 'chỉ', 'và', 'nhân', 'hậu'],
      distractorChips: ['giân', 'trăm'],
    },
  ],
  5: [
    {
      id: 'dict-5-1',
      sentence: 'Nếu chúng ta bảo vệ rừng thì thiên tai sẽ giảm bớt',
      focusRule: 'Câu ghép Nếu... thì... và d / gi / r, hỏi / ngã',
      hint: 'Chú ý "bảo vệ" (hỏi), "sẽ" (ngã) và "giảm bớt" (gi + hỏi).',
      wordChips: ['Nếu', 'chúng', 'ta', 'bảo', 'vệ', 'rừng', 'thì', 'thiên', 'tai', 'sẽ', 'giảm', 'bớt'],
      distractorChips: ['dảm', 'sẻ'],
    },
    {
      id: 'dict-5-2',
      sentence: 'Tre giữ làng giữ nước giữ mái nhà tranh',
      focusRule: 'Điệp từ giữ (gi + thanh ngã) và tr / ch',
      hint: '"giữ" viết gi + thanh ngã; "Tre" và "tranh" đều viết tr.',
      wordChips: ['Tre', 'giữ', 'làng', 'giữ', 'nước', 'giữ', 'mái', 'nhà', 'tranh'],
      distractorChips: ['dữ', 'chanh'],
    },
    {
      id: 'dict-5-3',
      sentence: 'Trời càng tối con đường quê càng vắng vẻ',
      focusRule: 'Cặp từ hô ứng càng... càng... và thanh hỏi / ngã',
      hint: '"vắng vẻ" có tiếng "vẻ" mang thanh hỏi, "Trời" viết tr.',
      wordChips: ['Trời', 'càng', 'tối', 'con', 'đường', 'quê', 'càng', 'vắng', 'vẻ'],
      distractorChips: ['vẽ', 'Chời'],
    },
  ],
};

const BASE_STORIES_BY_GRADE: Record<Grade, ReadingStory[]> = {
  1: [
    {
      id: 'story-1-1',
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
    {
      id: 'story-1-2',
      title: 'Chú Mèo Nhỏ Tập Gọn Gàng',
      image: '/images/subject-vietnamese.jpg',
      paragraphs: [
        'Mèo Mun rất thích vẽ tranh, nhưng vẽ xong bạn hay vứt bút màu khắp phòng. Sáng hôm ấy, Mèo Mun tìm mãi mà chẳng thấy cây bút đỏ đâu để vẽ ông mặt trời.',
        'Mèo Mẹ nhẹ nhàng bảo: "Nếu con cất đồ đúng chỗ sau khi chơi, lúc cần con sẽ tìm thấy ngay." Mèo Mun liền thu dọn hộp bút và xếp sách ngay ngắn lên giá.',
        'Chẳng bao lâu sau, Mèo Mun tìm ra cây bút đỏ nằm dưới gầm bàn. Từ đó, góc học tập của bạn lúc nào cũng sạch đẹp.',
      ],
      moral: 'Giữ góc học tập gọn gàng giúp em tìm đồ nhanh và học vui hơn.',
      questions: [
        {
          prompt: 'Mèo Mun cần tìm cây bút màu gì để vẽ ông mặt trời?',
          options: ['Bút màu đỏ', 'Bút màu xanh', 'Bút màu tím', 'Bút màu nâu'],
          correctAnswer: 'Bút màu đỏ',
          explanation: 'Đoạn 1 kể Mèo Mun tìm mãi chẳng thấy cây bút đỏ để vẽ ông mặt trời.',
        },
        {
          prompt: 'Cuối cùng Mèo Mun tìm thấy cây bút đỏ ở đâu?',
          options: ['Dưới gầm bàn', 'Trong cặp sách', 'Trên nóc tủ', 'Ngoài sân vườn'],
          correctAnswer: 'Dưới gầm bàn',
          explanation: 'Đoạn 3 kể: "Mèo Mun tìm ra cây bút đỏ nằm dưới gầm bàn."',
        },
        {
          prompt: 'Sau lời khuyên của mẹ, Mèo Mun đã học được thói quen tốt nào?',
          options: ['Cất đồ dùng gọn gàng đúng chỗ', 'Ngủ dậy thật muộn', 'Chỉ vẽ bằng bút chì', 'Không vẽ tranh nữa'],
          correctAnswer: 'Cất đồ dùng gọn gàng đúng chỗ',
          explanation: 'Mèo Mun thu dọn hộp bút, xếp sách ngay ngắn và giữ góc học tập luôn sạch đẹp.',
        },
      ],
    },
  ],
  2: [
    {
      id: 'story-2-1',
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
    {
      id: 'story-2-2',
      title: 'Lời Cảm Ơn Của Đàn Kiến',
      image: '/images/hero-study.jpg',
      paragraphs: [
        'Sau cơn mưa rào, một vũng nước lớn chắn ngang con đường về tổ của đàn kiến nhỏ. Các chú kiến loay hoay mãi bên bờ mà không sao sang được.',
        'Bé Nam đi ngang qua thấy vậy liền nhặt một chiếc lá khô dài bắc ngang vũng nước làm chiếc cầu nhỏ. Đàn kiến nối đuôi nhau bước qua cầu an toàn.',
        'Tối hôm đó, Nam cảm thấy thật vui vì chỉ một hành động nhỏ bé cũng có thể giúp ích cho những sinh vật quanh mình.',
      ],
      moral: 'Lòng nhân ái bắt đầu từ những việc nhỏ bé, tử tế mỗi ngày.',
      questions: [
        {
          prompt: 'Vì sao đàn kiến không thể về tổ được?',
          options: [
            'Vì có một vũng nước lớn chắn ngang đường',
            'Vì trời tối quá không thấy đường',
            'Vì gió thổi bay mất tổ kiến',
            'Vì đàn kiến bị lạc trong nhà',
          ],
          correctAnswer: 'Vì có một vũng nước lớn chắn ngang đường',
          explanation: 'Đoạn 1 kể: "Sau cơn mưa rào, một vũng nước lớn chắn ngang con đường về tổ của đàn kiến nhỏ."',
        },
        {
          prompt: 'Bé Nam đã dùng vật gì để làm cầu giúp đàn kiến?',
          options: ['Một chiếc lá khô dài', 'Một viên sỏi tròn', 'Một quyển vở mới', 'Một sợi dây thun'],
          correctAnswer: 'Một chiếc lá khô dài',
          explanation: 'Bé Nam nhặt chiếc lá khô dài bắc ngang vũng nước làm chiếc cầu nhỏ.',
        },
        {
          prompt: 'Câu chuyện muốn nhắn nhủ chúng ta điều gì?',
          options: [
            'Hãy yêu thương và giúp đỡ sinh vật quanh mình từ việc nhỏ',
            'Không nên ra ngoài sau cơn mưa',
            'Chỉ nên giúp đỡ người lớn',
            'Kiến có thể bơi rất giỏi qua vũng nước',
          ],
          correctAnswer: 'Hãy yêu thương và giúp đỡ sinh vật quanh mình từ việc nhỏ',
          explanation: 'Chỉ một hành động tử tế nhỏ bé cũng mang lại niềm vui và giúp ích cho muôn loài.',
        },
      ],
    },
  ],
  3: [
    {
      id: 'story-3-1',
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
    {
      id: 'story-3-2',
      title: 'Cuốn Sổ Ghi Chép Của Cô Ong',
      image: '/images/subject-vietnamese.jpg',
      paragraphs: [
        'Trong khu rừng xanh, cô Ong Mật nổi tiếng là người làm việc khoa học nhất. Sáng nào cô cũng ghi vào cuốn sổ lá nhỏ xem vườn hoa nào nở sớm, vườn nào nở muộn.',
        'Chú Bướm Vàng thấy thế liền cười bảo: "Bay đi tìm hoa cho vui thôi, cần gì phải ghi chép mất công!" Thế nhưng hôm trời sắp đổ giông, Bướm Vàng bay lòng vòng mãi mà không tìm thấy nơi trú và cũng chẳng kiếm đủ phấn hoa.',
        'Nhờ cuốn sổ nhỏ, cô Ong hoàn thành công việc từ sớm và kịp mời Bướm Vàng vào tổ tránh mưa. Từ hôm ấy, Bướm Vàng hiểu ra rằng làm việc có kế hoạch sẽ tiết kiệm được rất nhiều thời gian.',
      ],
      moral: 'Biết lập kế hoạch trước khi làm giúp việc học và vui chơi đều hiệu quả.',
      questions: [
        {
          prompt: 'Cô Ong Mật dùng cuốn sổ lá nhỏ để làm gì mỗi sáng?',
          options: [
            'Ghi lại vườn hoa nào nở sớm, vườn nào nở muộn',
            'Vẽ chân dung các bạn trong rừng',
            'Chép bài hát của chú Sơn Ca',
            'Đếm số giọt mưa rơi xuống lá',
          ],
          correctAnswer: 'Ghi lại vườn hoa nào nở sớm, vườn nào nở muộn',
          explanation: 'Đoạn 1 kể cô Ong ghi xem vườn hoa nào nở sớm, vườn nào nở muộn để làm việc khoa học.',
        },
        {
          prompt: 'Vì sao cô Ong Mật kịp về tổ trước khi trời đổ giông?',
          options: [
            'Vì làm việc có kế hoạch nên hoàn thành công việc từ sớm',
            'Vì hôm đó cô Ong không đi tìm hoa',
            'Vì cô Ong có đôi cánh lớn hơn Bướm Vàng',
            'Vì cô Ong ở ngay cạnh vườn hoa',
          ],
          correctAnswer: 'Vì làm việc có kế hoạch nên hoàn thành công việc từ sớm',
          explanation: 'Nhờ cuốn sổ ghi chép khoa học, cô Ong làm xong sớm trước cơn giông.',
        },
        {
          prompt: 'Bướm Vàng đã rút ra bài học gì ở cuối truyện?',
          options: [
            'Làm việc có kế hoạch sẽ tiết kiệm thời gian và hiệu quả hơn',
            'Không cần tìm phấn hoa vào mùa hè',
            'Trời mưa thì nên bay thật nhanh',
            'Ghi chép rất mất thời gian',
          ],
          correctAnswer: 'Làm việc có kế hoạch sẽ tiết kiệm thời gian và hiệu quả hơn',
          explanation: 'Câu cuối truyện khẳng định giá trị của việc làm việc có kế hoạch.',
        },
      ],
    },
  ],
  4: [
    {
      id: 'story-4-1',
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
    {
      id: 'story-4-2',
      title: 'Khu Vườn Trên Sân Thượng',
      image: '/images/eye-care.jpg',
      paragraphs: [
        'Giữa thành phố đông đúc, bố và Hà quyết định biến góc sân thượng đầy nắng thành một khu vườn rau xanh. Hai bố con tận dụng các thùng xốp cũ, đổ đất trộn phân hữu cơ và gieo hạt cải ngọt, cà chua bi.',
        'Mỗi buổi chiều đi học về, Hà đều lên tưới nước, bắt sâu và ghi nhật ký sự lớn lên của từng mầm cây. Sau một tháng, những chùm cà chua đỏ mọng đầu tiên đã lấp ló dưới tán lá xanh rì.',
        'Bữa cơm tối có đĩa rau sạch tự tay trồng khiến Hà hiểu rằng bảo vệ môi trường và sống xanh không hề xa vời, mà bắt đầu ngay từ chính ngôi nhà mình.',
      ],
      moral: 'Sống xanh và yêu thiên nhiên bắt đầu từ những hành động thiết thực ngay tại nhà.',
      questions: [
        {
          prompt: 'Hai bố con Hà đã tận dụng vật gì để trồng rau trên sân thượng?',
          options: ['Các thùng xốp cũ', 'Những chiếc chậu sứ đắt tiền', 'Các ống tre dài', 'Những chiếc giỏ mây'],
          correctAnswer: 'Các thùng xốp cũ',
          explanation: 'Đoạn 1 nêu: "Hai bố con tận dụng các thùng xốp cũ, đổ đất trộn phân hữu cơ".',
        },
        {
          prompt: 'Trong câu "Hà đều lên tưới nước, bắt sâu và ghi nhật ký", các từ "tưới", "bắt", "ghi" thuộc từ loại nào?',
          options: ['Động từ', 'Tính từ', 'Danh từ', 'Quan hệ từ'],
          correctAnswer: 'Động từ',
          explanation: '"tưới", "bắt", "ghi" chỉ các hoạt động của Hà → Động từ.',
        },
        {
          prompt: 'Hà nhận ra điều ý nghĩa gì sau khi tự tay trồng vườn rau sạch?',
          options: [
            'Sống xanh và bảo vệ môi trường bắt đầu ngay từ chính ngôi nhà mình',
            'Trồng rau chỉ hợp ở vùng nông thôn rộng lớn',
            'Cà chua bi không cần tưới nước hằng ngày',
            'Sân thượng chỉ nên dùng để phơi quần áo',
          ],
          correctAnswer: 'Sống xanh và bảo vệ môi trường bắt đầu ngay từ chính ngôi nhà mình',
          explanation: 'Đoạn 3 thể hiện rõ thông điệp sống xanh bắt đầu ngay từ ngôi nhà của mình.',
        },
      ],
    },
  ],
  5: [
    {
      id: 'story-5-1',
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
    {
      id: 'story-5-2',
      title: 'Bức Thư Gửi Tương Lai',
      image: '/images/hero-study.jpg',
      paragraphs: [
        'Ngày cuối năm lớp 5, cô giáo phát cho mỗi bạn một phong bì trắng và dặn: "Các em hãy viết điều mình biết ơn hôm nay và ước mơ của năm năm tới." Cả lớp bỗng im phăng phắc, chỉ nghe tiếng ngòi bút sột soạt trên giấy.',
        'Quân viết về những buổi tối bố kiên nhẫn giảng lại bài toán tỉ số phần trăm, về cô giáo luôn mỉm cười động viên mỗi khi em rụt rè. Tuy còn đôi chút lo lắng trước ngưỡng cửa cấp hai, nhưng Quân tin rằng chỉ cần giữ thói quen tự học mỗi ngày thì em sẽ vững vàng bước tiếp.',
        'Khi niêm phong bức thư lại, Quân chợt thấy lòng mình lớn thêm một chút — không phải vì đã biết hết mọi thứ, mà vì em đã biết trân trọng hiện tại và tin vào nỗ lực của bản thân.',
      ],
      moral: 'Biết ơn người đồng hành và nuôi dưỡng thói quen tự học là hành trang quý nhất khi trưởng thành.',
      questions: [
        {
          prompt: 'Cô giáo đã giao cho học sinh lớp 5 hoạt động đặc biệt gì vào ngày cuối năm?',
          options: [
            'Viết thư kể điều biết ơn hôm nay và ước mơ 5 năm tới',
            'Vẽ bản đồ ngôi trường tiểu học',
            'Làm bài kiểm tra toán 60 phút',
            'Sưu tầm hoa phượng ép vào sổ',
          ],
          correctAnswer: 'Viết thư kể điều biết ơn hôm nay và ước mơ 5 năm tới',
          explanation: 'Đoạn 1 kể cô phát phong bì để các em viết điều biết ơn hôm nay và ước mơ 5 năm tới.',
        },
        {
          prompt: 'Câu "Tuy còn đôi chút lo lắng trước ngưỡng cửa cấp hai, nhưng Quân tin rằng..." là kiểu câu gì?',
          options: [
            'Câu ghép biểu thị quan hệ tương phản (Tuy... nhưng...)',
            'Câu ghép biểu thị quan hệ nguyên nhân – kết quả',
            'Câu đơn có trạng ngữ chỉ nơi chốn',
            'Câu ghép biểu thị quan hệ điều kiện – kết quả',
          ],
          correctAnswer: 'Câu ghép biểu thị quan hệ tương phản (Tuy... nhưng...)',
          explanation: 'Cặp kết từ "Tuy ... nhưng ..." nối hai vế câu có quan hệ tương phản.',
        },
        {
          prompt: 'Theo đoạn cuối, vì sao Quân cảm thấy mình đã trưởng thành hơn?',
          options: [
            'Vì biết trân trọng hiện tại và tin vào sự nỗ lực tự học của bản thân',
            'Vì Quân đã biết hết tất cả kiến thức cấp hai',
            'Vì Quân không còn chút lo lắng nào nữa',
            'Vì Quân đã viết bức thư dài nhất lớp',
          ],
          correctAnswer: 'Vì biết trân trọng hiện tại và tin vào sự nỗ lực tự học của bản thân',
          explanation: 'Đoạn cuối viết rõ: "không phải vì đã biết hết mọi thứ, mà vì em đã biết trân trọng hiện tại và tin vào nỗ lực của bản thân."',
        },
      ],
    },
  ],
};

const BASE_DIALOGUES_BY_GRADE: Record<Grade, EnglishDialogue[]> = {
  1: [
    {
      id: 'en-dial-1-1',
      title: 'Meeting a New Friend',
      levelTag: 'Pre-Starters · Lớp 1',
      lines: [
        { speaker: 'Ben', voice: 'male', text: 'Hello! I am Ben.', vi: 'Xin chào! Mình là Ben.' },
        { speaker: 'Mia', voice: 'female', text: 'Hi Ben! My name is Mia.', vi: 'Chào Ben! Tên mình là Mia.' },
        { speaker: 'Ben', voice: 'male', text: 'Look! I have a red ball.', vi: 'Nhìn kìa! Mình có một quả bóng màu đỏ.' },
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
    {
      id: 'en-dial-1-2',
      title: 'Counting Cute Pets',
      levelTag: 'Pre-Starters · Lớp 1',
      lines: [
        { speaker: 'Lucy', voice: 'female', text: 'Look, Sam! I see two little dogs.', vi: 'Nhìn kìa Sam! Mình thấy hai chú cún nhỏ.' },
        { speaker: 'Sam', voice: 'male', text: 'Wow! And I have one white cat at home.', vi: 'Ôi thích thế! Còn mình có một chú mèo trắng ở nhà.' },
        { speaker: 'Lucy', voice: 'female', text: 'I love cats and dogs!', vi: 'Mình rất yêu mèo và cún!' },
      ],
      questions: [
        {
          prompt: 'Lucy nhìn thấy mấy chú cún nhỏ?',
          options: ['Two (2 chú cún)', 'One (1 chú cún)', 'Three (3 chú cún)', 'Four (4 chú cún)'],
          correctAnswer: 'Two (2 chú cún)',
          explanation: 'Lucy nói: "I see two little dogs."',
        },
        {
          prompt: 'Sam nuôi thú cưng gì ở nhà?',
          options: ['One white cat (một chú mèo trắng)', 'Two yellow ducks (hai chú vịt vàng)', 'One brown dog (một chú cún nâu)', 'Three red fish (ba con cá đỏ)'],
          correctAnswer: 'One white cat (một chú mèo trắng)',
          explanation: 'Sam nói: "I have one white cat at home."',
        },
        {
          prompt: 'Chú mèo của Sam có màu gì?',
          options: ['White', 'Black', 'Yellow', 'Green'],
          correctAnswer: 'White',
          explanation: '"one white cat" nghĩa là một chú mèo màu trắng (White).',
        },
      ],
    },
  ],
  2: [
    {
      id: 'en-dial-2-1',
      title: 'Favorite Food & Toys',
      levelTag: 'Pre-Starters · Lớp 2',
      lines: [
        { speaker: 'Tom', voice: 'male', text: 'Do you like milk, Lan?', vi: 'Lan ơi, cậu có thích sữa không?' },
        { speaker: 'Lan', voice: 'female', text: 'Yes, I do! I like milk and apples.', vi: 'Có chứ! Mình thích sữa và táo.' },
        { speaker: 'Tom', voice: 'male', text: 'Cool! Look at my new blue bike!', vi: 'Tuyệt quá! Nhìn chiếc xe đạp màu xanh mới của mình nè!' },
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
    {
      id: 'en-dial-2-2',
      title: 'Sunny Park Day',
      levelTag: 'Pre-Starters · Lớp 2',
      lines: [
        { speaker: 'Anna', voice: 'female', text: 'How is the weather today, Leo?', vi: 'Leo ơi, thời tiết hôm nay thế nào?' },
        { speaker: 'Leo', voice: 'male', text: 'It is sunny and windy! Let us fly a kite in the park.', vi: 'Trời nắng và có gió đó! Tụi mình ra công viên thả diều đi.' },
        { speaker: 'Anna', voice: 'female', text: 'Great idea! I will bring my yellow kite.', vi: 'Ý kiến tuyệt lắm! Mình sẽ mang chiếc diều màu vàng.' },
      ],
      questions: [
        {
          prompt: 'Thời tiết hôm nay như thế nào?',
          options: ['Sunny and windy (nắng và có gió)', 'Rainy and cold (mưa và lạnh)', 'Snowy (có tuyết)', 'Cloudy (nhiều mây)'],
          correctAnswer: 'Sunny and windy (nắng và có gió)',
          explanation: 'Leo nói: "It is sunny and windy!"',
        },
        {
          prompt: 'Leo rủ Anna chơi trò gì ở công viên?',
          options: ['Fly a kite (thả diều)', 'Play football (đá bóng)', 'Ride a horse (cưỡi ngựa)', 'Read a comic (đọc truyện tranh)'],
          correctAnswer: 'Fly a kite (thả diều)',
          explanation: 'Leo rủ: "Let us fly a kite in the park."',
        },
        {
          prompt: 'Chiếc diều của Anna có màu gì?',
          options: ['Yellow', 'Blue', 'Orange', 'Purple'],
          correctAnswer: 'Yellow',
          explanation: 'Anna nói: "I will bring my yellow kite."',
        },
      ],
    },
  ],
  3: [
    {
      id: 'en-dial-3-1',
      title: 'At School & My Family',
      levelTag: 'Starters · Lớp 3',
      lines: [
        { speaker: 'Linh', voice: 'female', text: 'Hi Nam! How old are you?', vi: 'Chào Nam! Cậu mấy tuổi rồi?' },
        { speaker: 'Nam', voice: 'male', text: 'I am eight years old. Do you have an eraser?', vi: 'Mình 8 tuổi. Cậu có cục tẩy không?' },
        { speaker: 'Linh', voice: 'female', text: "Yes, I do! Here you are. By the way, what is your mother's job?", vi: 'Có nè! Của cậu đây. Nhân tiện, mẹ cậu làm nghề gì?' },
        { speaker: 'Nam', voice: 'male', text: 'She is a doctor in a big hospital.', vi: 'Mẹ mình là bác sĩ ở một bệnh viện lớn.' },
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
    {
      id: 'en-dial-3-2',
      title: 'In My Living Room',
      levelTag: 'Starters · Lớp 3',
      lines: [
        { speaker: 'Minh', voice: 'male', text: 'Welcome to my house, Kate! This is our living room.', vi: 'Chào mừng Kate tới nhà mình! Đây là phòng khách nhà mình.' },
        { speaker: 'Kate', voice: 'female', text: 'It is very nice! How many chairs are there?', vi: 'Đẹp quá! Ở đây có mấy chiếc ghế vậy?' },
        { speaker: 'Minh', voice: 'male', text: 'There are four chairs and a big bookshelf near the window.', vi: 'Có bốn chiếc ghế và một giá sách lớn gần cửa sổ.' },
        { speaker: 'Kate', voice: 'female', text: 'Look! Your brother is reading a comic book on the sofa.', vi: 'Nhìn kìa! Em trai cậu đang đọc truyện tranh trên ghế sofa.' },
      ],
      questions: [
        {
          prompt: 'Minh đang giới thiệu căn phòng nào trong nhà?',
          options: ['The living room (phòng khách)', 'The kitchen (nhà bếp)', 'The bedroom (phòng ngủ)', 'The bathroom (phòng tắm)'],
          correctAnswer: 'The living room (phòng khách)',
          explanation: 'Minh nói: "This is our living room."',
        },
        {
          prompt: 'Trong phòng có bao nhiêu chiếc ghế?',
          options: ['Four chairs (4 chiếc ghế)', 'Two chairs (2 chiếc ghế)', 'Six chairs (6 chiếc ghế)', 'Three chairs (3 chiếc ghế)'],
          correctAnswer: 'Four chairs (4 chiếc ghế)',
          explanation: 'Minh trả lời: "There are four chairs and a big bookshelf."',
        },
        {
          prompt: 'Em trai Minh đang làm gì trên ghế sofa?',
          options: ['Reading a comic book (đọc truyện tranh)', 'Watching TV (xem ti vi)', 'Drawing a picture (vẽ tranh)', 'Eating an apple (ăn táo)'],
          correctAnswer: 'Reading a comic book (đọc truyện tranh)',
          explanation: 'Kate nói: "Your brother is reading a comic book on the sofa."',
        },
      ],
    },
  ],
  4: [
    {
      id: 'en-dial-4-1',
      title: 'Daily Routine & Weekend',
      levelTag: 'Movers · Lớp 4',
      lines: [
        { speaker: 'Alex', voice: 'male', text: 'What time do you get up, Mai?', vi: 'Mai ơi, cậu thức dậy lúc mấy giờ?' },
        { speaker: 'Mai', voice: 'female', text: 'I get up at six thirty and go to school at seven.', vi: 'Mình dậy lúc 6 giờ 30 và đi học lúc 7 giờ.' },
        { speaker: 'Alex', voice: 'male', text: 'Where were you last Sunday?', vi: 'Chủ nhật tuần trước cậu đã ở đâu?' },
        { speaker: 'Mai', voice: 'female', text: 'I was on the beach with my family. I can swim very well!', vi: 'Mình đã ở bãi biển cùng gia đình. Mình biết bơi rất giỏi!' },
      ],
      questions: [
        {
          prompt: 'Mai thức dậy lúc mấy giờ mỗi sáng?',
          options: ['6:30 (six thirty)', "7:00 (seven o'clock)", '6:15 (six fifteen)', '7:30 (seven thirty)'],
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
    {
      id: 'en-dial-4-2',
      title: 'At the Zoo',
      levelTag: 'Movers · Lớp 4',
      lines: [
        { speaker: 'Emma', voice: 'female', text: 'What animal do you want to see first, Huy?', vi: 'Huy ơi, cậu muốn xem con vật nào đầu tiên?' },
        { speaker: 'Huy', voice: 'male', text: 'I want to see the elephants because they are big and friendly.', vi: 'Mình muốn xem voi vì chúng to lớn và thân thiện.' },
        { speaker: 'Emma', voice: 'female', text: 'Look over there! The monkeys are swinging quickly in the trees.', vi: 'Nhìn đằng kia kìa! Đàn khỉ đang đu cành cây rất nhanh.' },
        { speaker: 'Huy', voice: 'male', text: 'Haha, they are so funny! Let us buy some orange juice after this.', vi: 'Haha, chúng buồn cười thật! Xem xong tụi mình mua nước cam uống nhé.' },
      ],
      questions: [
        {
          prompt: 'Vì sao Huy muốn xem những chú voi đầu tiên?',
          options: ['Because they are big and friendly', 'Because they can sing', 'Because they are small and quiet', 'Because they run faster than lions'],
          correctAnswer: 'Because they are big and friendly',
          explanation: 'Huy nói: "because they are big and friendly."',
        },
        {
          prompt: 'Đàn khỉ đang làm gì trên cây?',
          options: ['Swinging quickly (đu cây rất nhanh)', 'Sleeping peacefully (ngủ say)', 'Eating bananas slowly (ăn chuối chậm rãi)', 'Swimming in the lake (bơi dưới hồ)'],
          correctAnswer: 'Swinging quickly (đu cây rất nhanh)',
          explanation: 'Emma tả: "The monkeys are swinging quickly in the trees."',
        },
        {
          prompt: 'Xem xong, Huy rủ Emma mua đồ uống gì?',
          options: ['Orange juice (nước cam)', 'Hot tea (trà nóng)', 'Milk tea (trà sữa)', 'Lemonade (nước chanh)'],
          correctAnswer: 'Orange juice (nước cam)',
          explanation: 'Huy đề nghị: "Let us buy some orange juice after this."',
        },
      ],
    },
  ],
  5: [
    {
      id: 'en-dial-5-1',
      title: 'Summer Trip & Future Plans',
      levelTag: 'Flyers · Lớp 5',
      lines: [
        { speaker: 'David', voice: 'male', text: 'Where did you go last summer, Hoa?', vi: 'Mùa hè năm ngoái cậu đã đi đâu thế Hoa?' },
        { speaker: 'Hoa', voice: 'female', text: 'My family went to Da Nang by plane. The weather was sunny and warm.', vi: 'Gia đình mình đã đi Đà Nẵng bằng máy bay. Thời tiết nắng ấm lắm.' },
        { speaker: 'David', voice: 'male', text: 'Sounds great! What will you do next weekend?', vi: 'Nghe thích quá! Cuối tuần tới cậu sẽ làm gì?' },
        { speaker: 'Hoa', voice: 'female', text: 'We will visit Ha Long Bay and take a lot of photos.', vi: 'Chúng mình sẽ đi thăm vịnh Hạ Long và chụp thật nhiều ảnh.' },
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
    {
      id: 'en-dial-5-2',
      title: 'Healthy Habits & Favorite Subject',
      levelTag: 'Flyers · Lớp 5',
      lines: [
        { speaker: 'Sophie', voice: 'female', text: 'How often do you play sports, Khoa?', vi: 'Khoa ơi, cậu chơi thể thao bao lâu một lần?' },
        { speaker: 'Khoa', voice: 'male', text: 'I play badminton three times a week to stay strong and healthy.', vi: 'Mình đánh cầu lông ba lần một tuần để khỏe mạnh.' },
        { speaker: 'Sophie', voice: 'female', text: 'Awesome! And what would you like to be in the future?', vi: 'Tuyệt quá! Thế tương lai cậu muốn làm nghề gì?' },
        { speaker: 'Khoa', voice: 'male', text: 'I would like to be a software engineer because I love math and science!', vi: 'Mình muốn trở thành kỹ sư phần mềm vì mình yêu toán và khoa học!' },
      ],
      questions: [
        {
          prompt: 'Khoa chơi cầu lông bao nhiêu lần mỗi tuần?',
          options: ['Three times a week (3 lần/tuần)', 'Once a week (1 lần/tuần)', 'Every morning (mỗi sáng)', 'Twice a month (2 lần/tháng)'],
          correctAnswer: 'Three times a week (3 lần/tuần)',
          explanation: 'Khoa nói: "I play badminton three times a week."',
        },
        {
          prompt: 'Tương lai Khoa ước mơ làm nghề gì?',
          options: ['A software engineer (kỹ sư phần mềm)', 'A pilot (phi công)', 'A famous singer (ca sĩ nổi tiếng)', 'An architect (kiến trúc sư)'],
          correctAnswer: 'A software engineer (kỹ sư phần mềm)',
          explanation: 'Khoa nói: "I would like to be a software engineer."',
        },
        {
          prompt: 'Vì sao Khoa yêu thích nghề ước mơ đó?',
          options: ['Because he loves math and science', 'Because he likes traveling by ship', 'Because he loves painting', 'Because he wants to cook delicious food'],
          correctAnswer: 'Because he loves math and science',
          explanation: 'Khoa giải thích: "because I love math and science!"',
        },
      ],
    },
  ],
};

const GRADES: Grade[] = [1, 2, 3, 4, 5];

export const DICTATION_BY_GRADE: Record<Grade, DictationItem[]> = GRADES.reduce((acc, g) => {
  acc[g] = [
    ...BASE_DICTATION_BY_GRADE[g].map((item) => ({ ...item, semester: (item.semester ?? 1) as Semester })),
    ...EXTRA_DICTATION_BY_GRADE[g],
  ];
  return acc;
}, {} as Record<Grade, DictationItem[]>);

export const STORIES_BY_GRADE: Record<Grade, ReadingStory[]> = GRADES.reduce((acc, g) => {
  acc[g] = [
    ...BASE_STORIES_BY_GRADE[g].map((item) => ({ ...item, semester: (item.semester ?? 1) as Semester })),
    ...EXTRA_STORIES_BY_GRADE[g],
  ];
  return acc;
}, {} as Record<Grade, ReadingStory[]>);

export const DIALOGUES_BY_GRADE: Record<Grade, EnglishDialogue[]> = GRADES.reduce((acc, g) => {
  acc[g] = [
    ...BASE_DIALOGUES_BY_GRADE[g].map((item) => ({ ...item, semester: (item.semester ?? 1) as Semester })),
    ...EXTRA_DIALOGUES_BY_GRADE[g],
  ];
  return acc;
}, {} as Record<Grade, EnglishDialogue[]>);
