import { Grade, Question } from '../../types';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let a = hashSeed(seedStr) || 1;
  return {
    next(): number {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    shuffle<T>(items: readonly T[]): T[] {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

interface VocabItem {
  en: string;
  vi: string;
  topic: string;
  example: string;
}

interface GrammarItem {
  sentence: string;
  answer: string;
  distractors: [string, string, string];
  hint: string;
  explain: string;
}

interface DialogItem {
  question: string;
  answer: string;
  distractors: [string, string, string];
  hint: string;
  explain: string;
}

const VOCAB_BY_GRADE: Record<Grade, VocabItem[]> = {
  1: [
    { en: 'apple', vi: 'quả táo', topic: 'Trái cây', example: 'I like an apple.' },
    { en: 'banana', vi: 'quả chuối', topic: 'Trái cây', example: 'This is a yellow banana.' },
    { en: 'orange', vi: 'quả cam', topic: 'Trái cây', example: 'She eats an orange.' },
    { en: 'cat', vi: 'con mèo', topic: 'Động vật', example: 'The cat is cute.' },
    { en: 'dog', vi: 'con chó', topic: 'Động vật', example: 'My dog is friendly.' },
    { en: 'bird', vi: 'con chim', topic: 'Động vật', example: 'A bird can fly.' },
    { en: 'fish', vi: 'con cá', topic: 'Động vật', example: 'The fish swims in water.' },
    { en: 'duck', vi: 'con vịt', topic: 'Động vật', example: 'The duck is yellow.' },
    { en: 'red', vi: 'màu đỏ', topic: 'Màu sắc', example: 'My bag is red.' },
    { en: 'blue', vi: 'màu xanh dương', topic: 'Màu sắc', example: 'The sky is blue.' },
    { en: 'green', vi: 'màu xanh lá', topic: 'Màu sắc', example: 'The leaf is green.' },
    { en: 'yellow', vi: 'màu vàng', topic: 'Màu sắc', example: 'The sun is yellow.' },
    { en: 'book', vi: 'quyển sách', topic: 'Đồ dùng học tập', example: 'Open your book.' },
    { en: 'pen', vi: 'cây bút mực', topic: 'Đồ dùng học tập', example: 'I have a blue pen.' },
    { en: 'pencil', vi: 'bút chì', topic: 'Đồ dùng học tập', example: 'This is my pencil.' },
    { en: 'bag', vi: 'cái cặp sách', topic: 'Đồ dùng học tập', example: 'My school bag is new.' },
    { en: 'ruler', vi: 'cái thước kẻ', topic: 'Đồ dùng học tập', example: 'Pass me the ruler.' },
    { en: 'mother', vi: 'mẹ', topic: 'Gia đình', example: 'I love my mother.' },
    { en: 'father', vi: 'bố', topic: 'Gia đình', example: 'My father is tall.' },
    { en: 'sister', vi: 'chị gái / em gái', topic: 'Gia đình', example: 'My sister is kind.' },
    { en: 'brother', vi: 'anh trai / em trai', topic: 'Gia đình', example: 'My brother plays ball.' },
    { en: 'hand', vi: 'bàn tay', topic: 'Cơ thể', example: 'Wash your hand.' },
    { en: 'eye', vi: 'con mắt', topic: 'Cơ thể', example: 'Close your eye.' },
    { en: 'ear', vi: 'cái tai', topic: 'Cơ thể', example: 'Touch your ear.' },
    { en: 'nose', vi: 'cái mũi', topic: 'Cơ thể', example: 'Point to your nose.' },
    { en: 'milk', vi: 'sữa', topic: 'Đồ uống', example: 'I drink milk every morning.' },
    { en: 'water', vi: 'nước lọc', topic: 'Đồ uống', example: 'Drink some water.' },
    { en: 'cake', vi: 'bánh ngọt', topic: 'Đồ ăn', example: 'Happy birthday cake!' },
    { en: 'sun', vi: 'mặt trời', topic: 'Thiên nhiên', example: 'The sun is bright.' },
    { en: 'star', vi: 'ngôi sao', topic: 'Thiên nhiên', example: 'Look at the bright star.' },
  ],
  2: [
    { en: 'bike', vi: 'xe đạp', topic: 'Phương tiện', example: 'I ride my bike to school.' },
    { en: 'bus', vi: 'xe buýt', topic: 'Phương tiện', example: 'The school bus is yellow.' },
    { en: 'car', vi: 'xe ô tô', topic: 'Phương tiện', example: 'My dad drives a car.' },
    { en: 'train', vi: 'tàu hỏa', topic: 'Phương tiện', example: 'The train is very long.' },
    { en: 'plane', vi: 'máy bay', topic: 'Phương tiện', example: 'A plane flies in the sky.' },
    { en: 'shirt', vi: 'áo sơ mi', topic: 'Quần áo', example: 'He wears a white shirt.' },
    { en: 'hat', vi: 'cái mũ', topic: 'Quần áo', example: 'Put on your hat.' },
    { en: 'shoes', vi: 'đôi giày', topic: 'Quần áo', example: 'My shoes are clean.' },
    { en: 'dress', vi: 'chiếc váy', topic: 'Quần áo', example: 'She has a pink dress.' },
    { en: 'sunny', vi: 'có nắng', topic: 'Thời tiết', example: 'It is sunny today.' },
    { en: 'rainy', vi: 'có mưa', topic: 'Thời tiết', example: 'Take an umbrella, it is rainy.' },
    { en: 'windy', vi: 'có gió', topic: 'Thời tiết', example: 'It is windy in autumn.' },
    { en: 'cloudy', vi: 'nhiều mây', topic: 'Thời tiết', example: 'The sky is cloudy.' },
    { en: 'kitchen', vi: 'nhà bếp', topic: 'Ngôi nhà', example: 'Mom cooks in the kitchen.' },
    { en: 'bedroom', vi: 'phòng ngủ', topic: 'Ngôi nhà', example: 'My bedroom is tidy.' },
    { en: 'garden', vi: 'khu vườn', topic: 'Ngôi nhà', example: 'There are flowers in the garden.' },
    { en: 'living room', vi: 'phòng khách', topic: 'Ngôi nhà', example: 'We watch TV in the living room.' },
    { en: 'kite', vi: 'con diều', topic: 'Đồ chơi', example: 'Let us fly a kite.' },
    { en: 'ball', vi: 'quả bóng', topic: 'Đồ chơi', example: 'Kick the ball!' },
    { en: 'doll', vi: 'búp bê', topic: 'Đồ chơi', example: 'She plays with a doll.' },
    { en: 'robot', vi: 'người máy', topic: 'Đồ chơi', example: 'My robot can walk.' },
    { en: 'mango', vi: 'quả xoài', topic: 'Trái cây', example: 'Mango is sweet.' },
    { en: 'grape', vi: 'quả nho', topic: 'Trái cây', example: 'I like purple grapes.' },
    { en: 'tiger', vi: 'con hổ', topic: 'Động vật', example: 'A tiger runs very fast.' },
    { en: 'monkey', vi: 'con khỉ', topic: 'Động vật', example: 'The monkey climbs trees.' },
    { en: 'elephant', vi: 'con voi', topic: 'Động vật', example: 'The elephant is very big.' },
    { en: 'teacher', vi: 'giáo viên', topic: 'Trường học', example: 'My teacher is very kind.' },
    { en: 'student', vi: 'học sinh', topic: 'Trường học', example: 'I am a good student.' },
    { en: 'classroom', vi: 'phòng học', topic: 'Trường học', example: 'Our classroom is bright.' },
    { en: 'board', vi: 'cái bảng', topic: 'Trường học', example: 'Look at the board.' },
  ],
  3: [
    { en: 'Monday', vi: 'Thứ Hai', topic: 'Ngày trong tuần', example: 'We have flag salute on Monday.' },
    { en: 'Tuesday', vi: 'Thứ Ba', topic: 'Ngày trong tuần', example: 'I have Art on Tuesday.' },
    { en: 'Wednesday', vi: 'Thứ Tư', topic: 'Ngày trong tuần', example: 'We play sports on Wednesday.' },
    { en: 'Thursday', vi: 'Thứ Năm', topic: 'Ngày trong tuần', example: 'She has Music on Thursday.' },
    { en: 'Friday', vi: 'Thứ Sáu', topic: 'Ngày trong tuần', example: 'Friday is my favorite school day.' },
    { en: 'Saturday', vi: 'Thứ Bảy', topic: 'Ngày trong tuần', example: 'I visit my grandma on Saturday.' },
    { en: 'Sunday', vi: 'Chủ Nhật', topic: 'Ngày trong tuần', example: 'We go to the park on Sunday.' },
    { en: 'Maths', vi: 'môn Toán', topic: 'Môn học', example: 'I love learning Maths.' },
    { en: 'English', vi: 'môn Tiếng Anh', topic: 'Môn học', example: 'We speak English in class.' },
    { en: 'Science', vi: 'môn Khoa học', topic: 'Môn học', example: 'Science is very interesting.' },
    { en: 'Music', vi: 'môn Âm nhạc', topic: 'Môn học', example: 'We sing songs in Music.' },
    { en: 'Art', vi: 'môn Mỹ thuật', topic: 'Môn học', example: 'I draw pictures in Art.' },
    { en: 'library', vi: 'thư viện', topic: 'Trường học', example: 'Let us read books in the library.' },
    { en: 'playground', vi: 'sân chơi', topic: 'Trường học', example: 'Kids play in the playground.' },
    { en: 'swimming', vi: 'bơi lội', topic: 'Sở thích', example: 'My hobby is swimming.' },
    { en: 'cooking', vi: 'nấu ăn', topic: 'Sở thích', example: 'She likes cooking with her mom.' },
    { en: 'painting', vi: 'vẽ tranh', topic: 'Sở thích', example: 'He enjoys painting landscapes.' },
    { en: 'running', vi: 'chạy bộ', topic: 'Sở thích', example: 'Running keeps us healthy.' },
    { en: 'singing', vi: 'ca hát', topic: 'Sở thích', example: 'They love singing together.' },
    { en: 'dancing', vi: 'nhảy múa', topic: 'Sở thích', example: 'She is good at dancing.' },
    { en: 'rabbit', vi: 'con thỏ', topic: 'Thú cưng', example: 'The rabbit has long ears.' },
    { en: 'parrot', vi: 'con vẹt', topic: 'Thú cưng', example: 'The parrot can talk.' },
    { en: 'goldfish', vi: 'cá vàng', topic: 'Thú cưng', example: 'I have two goldfish.' },
    { en: 'turtle', vi: 'con rùa', topic: 'Thú cưng', example: 'The turtle walks slowly.' },
    { en: 'notebook', vi: 'quyển vở', topic: 'Đồ dùng', example: 'Write in your notebook.' },
    { en: 'eraser', vi: 'cục tẩy', topic: 'Đồ dùng', example: 'May I borrow your eraser?' },
    { en: 'clock', vi: 'đồng hồ treo tường', topic: 'Đồ vật', example: 'The clock is on the wall.' },
    { en: 'window', vi: 'cửa sổ', topic: 'Đồ vật', example: 'Open the window, please.' },
    { en: 'table', vi: 'cái bàn', topic: 'Đồ vật', example: 'The book is on the table.' },
    { en: 'chair', vi: 'cái ghế', topic: 'Đồ vật', example: 'Sit on your chair.' },
  ],
  4: [
    { en: 'doctor', vi: 'bác sĩ', topic: 'Nghề nghiệp', example: 'A doctor helps sick people.' },
    { en: 'farmer', vi: 'nông dân', topic: 'Nghề nghiệp', example: 'A farmer works on a farm.' },
    { en: 'driver', vi: 'tài xế', topic: 'Nghề nghiệp', example: 'My uncle is a bus driver.' },
    { en: 'nurse', vi: 'y tá', topic: 'Nghề nghiệp', example: 'The nurse works in a hospital.' },
    { en: 'engineer', vi: 'kỹ sư', topic: 'Nghề nghiệp', example: 'My father is an engineer.' },
    { en: 'pilot', vi: 'phi công', topic: 'Nghề nghiệp', example: 'A pilot flies airplanes.' },
    { en: 'noodles', vi: 'mì / phở', topic: 'Đồ ăn', example: 'I eat noodles for breakfast.' },
    { en: 'chicken', vi: 'thịt gà', topic: 'Đồ ăn', example: 'My favorite food is chicken.' },
    { en: 'bread', vi: 'bánh mì', topic: 'Đồ ăn', example: 'She eats bread and eggs.' },
    { en: 'lemonade', vi: 'nước chanh', topic: 'Đồ uống', example: 'Cold lemonade is refreshing.' },
    { en: 'orange juice', vi: 'nước cam ép', topic: 'Đồ uống', example: 'I would like some orange juice.' },
    { en: 'breakfast', vi: 'bữa sáng', topic: 'Bữa ăn', example: 'I have breakfast at 6:30.' },
    { en: 'lunch', vi: 'bữa trưa', topic: 'Bữa ăn', example: 'We eat lunch at school.' },
    { en: 'dinner', vi: 'bữa tối', topic: 'Bữa ăn', example: 'My family has dinner at 7 p.m.' },
    { en: 'tall', vi: 'cao', topic: 'Ngoại hình', example: 'My brother is very tall.' },
    { en: 'short', vi: 'thấp / ngắn', topic: 'Ngoại hình', example: 'She has short hair.' },
    { en: 'slim', vi: 'mảnh khảnh', topic: 'Ngoại hình', example: 'My sister is tall and slim.' },
    { en: 'strong', vi: 'khỏe mạnh', topic: 'Ngoại hình', example: 'He is strong because he exercises.' },
    { en: 'hospital', vi: 'bệnh viện', topic: 'Địa điểm', example: 'Doctors work at the hospital.' },
    { en: 'supermarket', vi: 'siêu thị', topic: 'Địa điểm', example: 'Mom buys food at the supermarket.' },
    { en: 'cinema', vi: 'rạp chiếu phim', topic: 'Địa điểm', example: 'We watch movies at the cinema.' },
    { en: 'bakery', vi: 'tiệm bánh', topic: 'Địa điểm', example: 'I buy bread at the bakery.' },
    { en: 'zoo', vi: 'sở thú', topic: 'Địa điểm', example: 'We see many animals at the zoo.' },
    { en: 'park', vi: 'công viên', topic: 'Địa điểm', example: 'Children play in the park.' },
    { en: 'spring', vi: 'mùa xuân', topic: 'Các mùa', example: 'Flowers bloom in spring.' },
    { en: 'summer', vi: 'mùa hè', topic: 'Các mùa', example: 'It is hot in summer.' },
    { en: 'autumn', vi: 'mùa thu', topic: 'Các mùa', example: 'Leaves fall in autumn.' },
    { en: 'winter', vi: 'mùa đông', topic: 'Các mùa', example: 'It is cold in winter.' },
    { en: 'festival', vi: 'lễ hội', topic: 'Văn hóa', example: 'Tet is a big festival in Vietnam.' },
    { en: 'present', vi: 'món quà', topic: 'Văn hóa', example: 'I got a nice birthday present.' },
  ],
  5: [
    { en: 'headache', vi: 'đau đầu', topic: 'Sức khỏe', example: 'He has a headache, he should rest.' },
    { en: 'toothache', vi: 'đau răng', topic: 'Sức khỏe', example: 'She has a toothache, she should see a dentist.' },
    { en: 'fever', vi: 'bị sốt', topic: 'Sức khỏe', example: 'You have a fever, drink warm water.' },
    { en: 'stomachache', vi: 'đau bụng', topic: 'Sức khỏe', example: 'Do not eat too much candy or you will get a stomachache.' },
    { en: 'dentist', vi: 'nha sĩ', topic: 'Sức khỏe', example: 'Visit the dentist twice a year.' },
    { en: 'mountain', vi: 'ngọn núi', topic: 'Du lịch', example: 'We climbed a high mountain.' },
    { en: 'island', vi: 'hòn đảo', topic: 'Du lịch', example: 'Phu Quoc is a beautiful island.' },
    { en: 'beach', vi: 'bãi biển', topic: 'Du lịch', example: 'We swam at the beach last summer.' },
    { en: 'museum', vi: 'bảo tàng', topic: 'Du lịch', example: 'Our class visited the history museum.' },
    { en: 'waterfall', vi: 'thác nước', topic: 'Du lịch', example: 'The waterfall is majestic.' },
    { en: 'pagoda', vi: 'ngôi chùa', topic: 'Du lịch', example: 'One Pillar Pagoda is in Hanoi.' },
    { en: 'bridge', vi: 'cây cầu', topic: 'Địa điểm', example: 'Cross the bridge and turn left.' },
    { en: 'turn left', vi: 'rẽ trái', topic: 'Chỉ đường', example: 'Go straight and turn left.' },
    { en: 'turn right', vi: 'rẽ phải', topic: 'Chỉ đường', example: 'Turn right at the corner.' },
    { en: 'go straight', vi: 'đi thẳng', topic: 'Chỉ đường', example: 'Go straight ahead for two minutes.' },
    { en: 'opposite', vi: 'đối diện', topic: 'Chỉ đường', example: 'The post office is opposite the bank.' },
    { en: 'between', vi: 'ở giữa', topic: 'Chỉ đường', example: 'The school is between the park and the library.' },
    { en: 'always', vi: 'luôn luôn', topic: 'Tần suất', example: 'I always brush my teeth before bed.' },
    { en: 'usually', vi: 'thường xuyên', topic: 'Tần suất', example: 'She usually walks to school.' },
    { en: 'sometimes', vi: 'thỉnh thoảng', topic: 'Tần suất', example: 'We sometimes go camping.' },
    { en: 'never', vi: 'không bao giờ', topic: 'Tần suất', example: 'He never goes to school late.' },
    { en: 'clever', vi: 'thông minh, lanh lợi', topic: 'Tính cách', example: 'The fox is very clever.' },
    { en: 'generous', vi: 'hào phóng', topic: 'Tính cách', example: 'She is generous and shares her toys.' },
    { en: 'hard-working', vi: 'chăm chỉ', topic: 'Tính cách', example: 'Ants are hard-working insects.' },
    { en: 'kind', vi: 'tốt bụng', topic: 'Tính cách', example: 'Tam is a very kind girl.' },
    { en: 'astronaut', vi: 'phi hành gia', topic: 'Ước mơ', example: 'I want to be an astronaut.' },
    { en: 'architect', vi: 'kiến trúc sư', topic: 'Ước mơ', example: 'An architect designs buildings.' },
    { en: 'scientist', vi: 'nhà khoa học', topic: 'Ước mơ', example: 'She dreams of becoming a scientist.' },
    { en: 'environment', vi: 'môi trường', topic: 'Xã hội', example: 'We should protect the environment.' },
    { en: 'recycle', vi: 'tái chế', topic: 'Xã hội', example: 'Recycle paper and plastic bottles.' },
  ],
};

const GRAMMAR_BY_GRADE: Record<Grade, GrammarItem[]> = {
  1: [
    { sentence: 'I ___ a student.', answer: 'am', distractors: ['is', 'are', 'be'], hint: 'Chủ ngữ "I" luôn đi với động từ to be nào?', explain: 'Trong tiếng Anh, "I" luôn đi với "am" (I am = Tôi là).' },
    { sentence: 'This ___ my red apple.', answer: 'is', distractors: ['am', 'are', 'were'], hint: '"This" chỉ 1 vật số ít nên dùng động từ to be số ít.', explain: '"This" đi với "is" (This is = Đây là).' },
    { sentence: 'It is ___ cat.', answer: 'a', distractors: ['an', 'are', 'am'], hint: 'Từ "cat" bắt đầu bằng phụ âm "c".', explain: 'Dùng "a" trước danh từ số ít bắt đầu bằng phụ âm ("a cat").' },
    { sentence: 'It is ___ orange.', answer: 'an', distractors: ['a', 'is', 'the'], hint: 'Từ "orange" bắt đầu bằng nguyên âm "o".', explain: 'Dùng "an" trước danh từ số ít bắt đầu bằng nguyên âm u, e, o, a, i.' },
    { sentence: 'I ___ a blue book.', answer: 'have', distractors: ['has', 'is', 'are'], hint: 'Chủ ngữ "I" đi với động từ "có" nào?', explain: '"I have..." nghĩa là "Tôi có...".' },
    { sentence: 'Hello! My name ___ Bim.', answer: 'is', distractors: ['am', 'are', 'have'], hint: '"My name" là danh từ số ít.', explain: 'Mẫu câu giới thiệu tên chuẩn là "My name is...".' },
  ],
  2: [
    { sentence: 'She ___ my sister.', answer: 'is', distractors: ['am', 'are', 'have'], hint: '"She" (cô ấy) chỉ 1 người nên luôn đi với "is" nhé!', explain: '"She" luôn đi với "is" ("She is my sister." = Cô ấy là chị/em gái mình).' },
    { sentence: 'They ___ playing in the garden.', answer: 'are', distractors: ['is', 'am', 'has'], hint: '"They" (họ) chỉ nhiều người nên đi với "are" nhé!', explain: '"They" là số nhiều nên đi với "are" ("They are playing..." = Họ đang chơi...).' },
    { sentence: 'There ___ two balls in the box.', answer: 'are', distractors: ['is', 'am', 'be'], hint: '"two balls" là 2 quả bóng (số nhiều từ 2 trở lên) nên dùng "There are".', explain: 'Có từ 2 đồ vật trở lên ta dùng "There are..." (Có 2 quả bóng trong hộp).' },
    { sentence: 'There ___ a kite in the sky.', answer: 'is', distractors: ['are', 'am', 'were'], hint: '"a kite" là 1 con diều (số ít) nên dùng "There is".', explain: 'Chỉ có 1 vật ta dùng "There is..." (Có 1 con diều trên bầu trời).' },
    { sentence: 'Can you ride a bike? — Yes, I ___.', answer: 'can', distractors: ['am', 'do', 'is'], hint: 'Câu hỏi bắt đầu bằng chữ "Can" thì câu trả lời ngắn cũng lặp lại chữ "can"!', explain: 'Hỏi "Can you...?" thì trả lời "Yes, I can." (Có, mình biết đạp xe).' },
    { sentence: 'I ___ like rainy days.', answer: "don't", distractors: ["doesn't", "isn't", "aren't"], hint: 'Muốn nói "Mình không thích..." bằng tiếng Anh, ta nói "I ___ like...".', explain: 'Mẫu câu nói không thích với "I" là "I don\'t like...".' },
  ],
  3: [
    { sentence: 'He ___ a cute rabbit.', answer: 'has', distractors: ['have', 'is', 'are'], hint: '"He" (cậu ấy — 1 người) khi nói "có" thì dùng "has" (còn I/You/We/They mới dùng "have").', explain: 'Với He / She / It, từ "có" chia là "has" ("He has a cute rabbit." = Cậu ấy có một chú thỏ xinh).' },
    { sentence: 'We ___ Maths and English today.', answer: 'have', distractors: ['has', 'is', 'am'], hint: '"We" (chúng mình — nhiều người) khi nói "có tiết học" thì dùng "have".', explain: 'Với I / You / We / They ta dùng "have" (Hôm nay chúng mình có môn Toán và Tiếng Anh).' },
    { sentence: 'The book is ___ the table.', answer: 'on', distractors: ['at', 'to', 'for'], hint: 'Quyển sách nằm ở TRÊN mặt bàn thì dùng từ chỉ vị trí nào?', explain: '"on the table" nghĩa là ở trên mặt bàn.' },
    { sentence: '___ you like swimming?', answer: 'Do', distractors: ['Does', 'Is', 'Are'], hint: 'Khi hỏi bạn "Bạn có thích... không?" với chữ "you", đầu câu luôn dùng "Do"!', explain: 'Mẫu câu hỏi sở thích quen thuộc: "Do you like swimming?" (Bạn có thích bơi không?).' },
    { sentence: 'Where ___ the library?', answer: 'is', distractors: ['are', 'am', 'do'], hint: '"the library" (thư viện) chỉ 1 địa điểm nên đi với "is".', explain: 'Hỏi vị trí 1 nơi chốn dùng "Where is...?" (Thư viện ở đâu?).' },
    { sentence: 'My hobby is ___ pictures.', answer: 'painting', distractors: ['paint', 'paints', 'painted'], hint: 'Sau cụm "My hobby is..." (Sở thích của mình là...), động từ luôn thêm đuôi "-ing"!', explain: 'Nói về sở thích ta dùng "My hobby is + động từ đuôi -ing" ("painting pictures" = vẽ tranh).' },
  ],
  4: [
    { sentence: 'She is ___ a comic book now.', answer: 'reading', distractors: ['read', 'reads', 'to read'], hint: 'Có chữ "now" (ngay bây giờ) và đã có "is" rồi → chọn động từ có đuôi "-ing"!', explain: 'Việc đang làm ngay lúc này dùng "am / is / are + động từ đuôi -ing" ("is reading" = đang đọc).' },
    { sentence: 'What time ___ you get up?', answer: 'do', distractors: ['does', 'is', 'are'], hint: 'Câu hỏi giờ đi với "you" luôn mượn chữ "do" ("What time do you...?").', explain: '"What time do you get up?" nghĩa là "Bạn thức dậy lúc mấy giờ?".' },
    { sentence: 'I would ___ some orange juice, please.', answer: 'like', distractors: ['likes', 'liking', 'liked'], hint: 'Sau chữ "would" luôn dùng động từ giữ nguyên không thêm đuôi ("I would like...").', explain: '"I would like..." là cách nói lịch sự khi gọi đồ uống ("Mình muốn một ít nước cam ép").' },
    { sentence: 'My father works ___ a hospital.', answer: 'in', distractors: ['on', 'under', 'between'], hint: 'Làm việc ở BÊN TRONG bệnh viện thì dùng giới từ chỉ bên trong nào?', explain: 'Làm việc trong bệnh viện dùng "work in a hospital".' },
    { sentence: 'We go to school ___ Monday.', answer: 'on', distractors: ['in', 'at', 'to'], hint: 'Mẹo nhớ giới từ thời gian: giờ dùng "at", thứ trong tuần (Monday) dùng "on", tháng/mùa dùng "in"!', explain: 'Trước các thứ trong tuần luôn dùng "on" ("on Monday" = vào Thứ Hai).' },
    { sentence: 'I get up ___ six o\'clock every morning.', answer: 'at', distractors: ['on', 'in', 'by'], hint: 'Mẹo nhớ nhanh: đứng trước giờ giấc cụ thể (six o\'clock) luôn dùng "at"!', explain: 'Trước giờ cụ thể luôn dùng "at" ("at six o\'clock" = lúc 6 giờ đúng).' },
  ],
  5: [
    { sentence: 'We ___ the museum last Sunday.', answer: 'visited', distractors: ['visit', 'visits', 'visiting'], hint: 'Có cụm "last Sunday" (Chủ nhật tuần trước) -> thì Quá khứ đơn.', explain: 'Thì Quá khứ đơn của động từ có quy tắc "visit" là "visited".' },
    { sentence: 'An elephant is ___ than a monkey.', answer: 'bigger', distractors: ['big', 'biggest', 'more big'], hint: 'Có từ "than" -> cấu trúc so sánh hơn với tính từ ngắn.', explain: 'So sánh hơn của "big" là "bigger" (gấp đôi chữ g + er).' },
    { sentence: 'You have a toothache. You ___ eat too many sweets.', answer: "shouldn't", distractors: ['should', 'can', 'are'], hint: 'Khi bị đau răng, lời khuyên là KHÔNG NÊN ăn nhiều kẹo.', explain: '"shouldn\'t" = không nên, dùng để đưa ra lời khuyên sức khỏe.' },
    { sentence: 'Tomorrow, my family ___ go to the beach.', answer: 'will', distractors: ['was', 'did', 'were'], hint: 'Có từ "Tomorrow" (ngày mai) -> thì Tương lai đơn.', explain: 'Thì Tương lai đơn dùng "will + V nguyên mẫu".' },
    { sentence: 'She ___ at home yesterday afternoon.', answer: 'was', distractors: ['were', 'is', 'are'], hint: '"yesterday" là quá khứ và chủ ngữ "She" là số ít.', explain: 'Quá khứ của "is" đi với "She" là "was".' },
    { sentence: 'How ___ do you read English books? — Every day.', answer: 'often', distractors: ['many', 'much', 'old'], hint: 'Câu trả lời là "Every day" (mỗi ngày) -> hỏi mức độ thường xuyên.', explain: '"How often...?" dùng để hỏi tần suất làm một việc.' },
  ],
};

const DIALOG_BY_GRADE: Record<Grade, DialogItem[]> = {
  1: [
    { question: 'Hello! How are you?', answer: "I'm fine, thank you!", distractors: ['It is a cat.', 'Red and blue.', 'Open your book.'], hint: 'Bạn đang hỏi thăm sức khỏe của con.', explain: 'Khi được hỏi "How are you?", ta đáp lịch sự "I\'m fine, thank you!".' },
    { question: 'What is your name?', answer: 'My name is Lan.', distractors: ['I am seven.', 'Yes, it is.', 'Goodbye!'], hint: 'Câu hỏi đang hỏi về tên của con.', explain: '"What is your name?" (Tên bạn là gì?) → trả lời "My name is...".' },
    { question: 'What color is the sun?', answer: 'It is yellow.', distractors: ['It is a book.', 'I am fine.', 'Thank you.'], hint: 'Câu hỏi đang hỏi về màu sắc của mặt trời.', explain: 'Mặt trời màu vàng → "It is yellow.".' },
  ],
  2: [
    { question: 'How old are you?', answer: 'I am seven years old.', distractors: ['My name is Nam.', 'It is sunny.', 'I like apples.'], hint: '"How old" dùng để hỏi tuổi.', explain: 'Hỏi tuổi "How old are you?" → trả lời "I am ... years old.".' },
    { question: 'What is the weather like today?', answer: 'It is sunny and warm.', distractors: ['I have a bike.', 'She is my mom.', 'There are two cats.'], hint: '"weather" nghĩa là thời tiết.', explain: 'Hỏi về thời tiết hôm nay → trả lời "It is sunny and warm.".' },
    { question: 'Can you fly a kite?', answer: 'Yes, I can.', distractors: ['Yes, it is.', 'No, I am not.', 'It is red.'], hint: 'Câu hỏi bắt đầu bằng "Can you...?".', explain: 'Trả lời ngắn đúng cho "Can you...?" là "Yes, I can." hoặc "No, I can\'t.".' },
  ],
  3: [
    { question: 'What is your favorite subject?', answer: 'My favorite subject is English.', distractors: ['I am from Vietnam.', 'It is on the table.', 'I have two pets.'], hint: '"subject" nghĩa là môn học.', explain: 'Hỏi môn học yêu thích → trả lời "My favorite subject is...".' },
    { question: 'Where is your school bag?', answer: 'It is on the chair.', distractors: ['It is Monday.', 'I like swimming.', 'She is a teacher.'], hint: '"Where" dùng để hỏi vị trí ở đâu.', explain: 'Hỏi vị trí chiếc cặp → trả lời "It is on the chair.".' },
    { question: 'What day is it today?', answer: 'It is Wednesday.', distractors: ['It is rainy.', 'I am eight.', 'It is a rabbit.'], hint: '"What day" dùng để hỏi thứ mấy trong tuần.', explain: 'Hỏi thứ mấy → trả lời "It is Wednesday.".' },
  ],
  4: [
    { question: 'What does your father do?', answer: 'He is an engineer.', distractors: ['He is tall.', 'He is reading.', 'He likes noodles.'], hint: '"What does ... do?" dùng để hỏi nghề nghiệp.', explain: 'Hỏi nghề nghiệp của bố → trả lời "He is an engineer.".' },
    { question: 'What would you like to drink?', answer: "I'd like some lemonade, please.", distractors: ['I like spring.', 'I go to the zoo.', 'It is 7 o\'clock.'], hint: '"to drink" là đồ uống.', explain: 'Hỏi muốn uống gì → chọn đồ uống "lemonade" (nước chanh).' },
    { question: 'What time do you have breakfast?', answer: 'At half past six.', distractors: ['On Sunday.', 'In the kitchen.', 'Bread and milk.'], hint: '"What time" hỏi về giờ giấc.', explain: 'Hỏi mấy giờ ăn sáng → trả lời bằng mốc giờ "At half past six.".' },
  ],
  5: [
    { question: 'What is the matter with you?', answer: 'I have a fever.', distractors: ['I went to the beach.', 'Turn left.', 'I want to be a pilot.'], hint: 'Câu hỏi "What is the matter with you?" dùng để hỏi thăm khi bạn bị ốm.', explain: 'Hỏi thăm sức khỏe → trả lời triệu chứng "I have a fever.".' },
    { question: 'Excuse me, where is the museum?', answer: 'Go straight and turn right.', distractors: ['I visited it yesterday.', 'It is very clever.', 'You should rest.'], hint: 'Người hỏi đang cần chỉ đường tới bảo tàng.', explain: 'Chỉ đường chuẩn: "Go straight and turn right.".' },
    { question: 'What did you do last weekend?', answer: 'I visited my grandparents.', distractors: ['I will go camping.', 'I usually read books.', 'I am a student.'], hint: 'Câu hỏi dùng "did" và "last weekend" (cuối tuần trước) -> trả lời ở Quá khứ đơn.', explain: 'Động từ quá khứ "visited" khớp với câu hỏi "What did you do...?".' },
  ],
};

const cachedPools = new Map<Grade, Question[]>();

function maskWord(word: string): { masked: string; missing: string } | null {
  const clean = word.trim();
  if (clean.includes(' ') || clean.length < 3) return null;
  const idx = Math.floor(clean.length / 2);
  const missing = clean[idx];
  const masked = clean.slice(0, idx) + '_' + clean.slice(idx + 1);
  return { masked, missing };
}

function buildGradePool(grade: Grade): Question[] {
  const cached = cachedPools.get(grade);
  if (cached) return cached;

  const rng = createRng(`en-v2-pool-g${grade}`);
  const pool: Question[] = [];
  const seenPrompts = new Set<string>();

  const pushUnique = (q: Omit<Question, 'id'>) => {
    const key = q.prompt.trim();
    if (seenPrompts.has(key)) return;
    seenPrompts.add(key);
    pool.push({ ...q, id: `env2-g${grade}-${pool.length + 1}` });
  };

  const vocabs = VOCAB_BY_GRADE[grade];
  const grammars = GRAMMAR_BY_GRADE[grade];
  const dialogs = DIALOG_BY_GRADE[grade];

  // 1. Từ vựng đa dạng (mỗi từ sinh 5 dạng câu hỏi độc nhất -> 30 từ × 5 = 150 câu)
  vocabs.forEach((item, idx) => {
    const otherVis = [
      vocabs[(idx + 4) % vocabs.length].vi,
      vocabs[(idx + 9) % vocabs.length].vi,
      vocabs[(idx + 14) % vocabs.length].vi,
    ];
    const otherEns = [
      vocabs[(idx + 5) % vocabs.length].en,
      vocabs[(idx + 11) % vocabs.length].en,
      vocabs[(idx + 17) % vocabs.length].en,
    ];

    // 1A: Anh -> Việt
    const viOpts = Array.from(new Set([item.vi, ...otherVis]));
    if (viOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Từ tiếng Anh "${item.en}" có nghĩa tiếng Việt là gì?`,
        options: rng.shuffle(viOpts),
        correctAnswer: item.vi,
        hint: `Từ này thuộc chủ đề "${item.topic}". Ví dụ: "${item.example}".`,
        explanation: `"${item.en}" nghĩa là "${item.vi}" (Ví dụ: ${item.example}).`,
        speechLang: 'en-US',
      });
    }

    // 1B: Việt -> Anh
    const enOpts = Array.from(new Set([item.en, ...otherEns]));
    if (enOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `"${item.vi}" trong tiếng Anh viết là gì?`,
        options: rng.shuffle(enOpts),
        correctAnswer: item.en,
        hint: `Từ này thuộc nhóm "${item.topic}", bắt đầu bằng chữ "${item.en[0].toUpperCase()}". Con có thể bấm loa 🔊 ở từng đáp án để nghe phát âm nhé!`,
        explanation: `"${item.vi}" trong tiếng Anh là "${item.en}" (Ví dụ: "${item.example}").`,
        speechLang: 'vi-VN',
      });
    }

    // 1C: Điền từ vào câu ví dụ
    const blankSentence = item.example.replace(new RegExp(`\\b${item.en}\\b`, 'i'), '___');
    if (blankSentence !== item.example && enOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Điền từ tiếng Anh thích hợp (${item.vi}): "${blankSentence}"`,
        options: rng.shuffle(enOpts),
        correctAnswer: item.en,
        hint: `Chỗ trống cần từ tiếng Anh mang nghĩa "${item.vi}" (bắt đầu bằng chữ "${item.en[0].toUpperCase()}").`,
        explanation: `Câu hoàn chỉnh: "${item.example}" ("${item.en}" nghĩa là "${item.vi}").`,
        speechLang: 'en-US',
      });
    }

    // 1D: Điền chữ cái còn thiếu (Spelling)
    const masked = maskWord(item.en);
    if (masked) {
      const alphabet = 'aeiounrstlcdmbph';
      const distLetters: string[] = [];
      for (const ch of alphabet) {
        if (ch !== masked.missing.toLowerCase() && distLetters.length < 3) {
          distLetters.push(ch);
        }
      }
      const letterOpts = Array.from(new Set([masked.missing, ...distLetters]));
      if (letterOpts.length === 4) {
        const isVowel = 'aeiou'.includes(masked.missing.toLowerCase());
        pushUnique({
          type: 'choice',
          prompt: `Điền chữ cái còn thiếu cho từ "${masked.masked}" (nghĩa: ${item.vi}):`,
          options: rng.shuffle(letterOpts),
          correctAnswer: masked.missing,
          hint: `Từ tiếng Anh chỉ "${item.vi}" có ${item.en.length} chữ cái; chữ còn thiếu ở giữa là một ${isVowel ? 'nguyên âm (a, e, i, o, u)' : 'phụ âm'}.`,
          explanation: `Điền chữ "${masked.missing}" vào "${masked.masked}" ta được từ "${item.en}" (${item.vi}).`,
          speechLang: 'vi-VN',
        });
      }
    }

    // 1E: Nhận diện chủ đề từ vựng
    const allTopics = Array.from(new Set(vocabs.map((v) => v.topic))).filter((t) => t !== item.topic);
    if (allTopics.length >= 3) {
      const topicOpts = [item.topic, allTopics[idx % allTopics.length], allTopics[(idx + 1) % allTopics.length], allTopics[(idx + 2) % allTopics.length]];
      pushUnique({
        type: 'choice',
        prompt: `Từ "${item.en}" (${item.vi}) thuộc nhóm chủ đề nào sau đây?`,
        options: rng.shuffle(topicOpts),
        correctAnswer: item.topic,
        hint: `Nghĩ xem "${item.vi}" dùng để làm gì hoặc xuất hiện ở đâu để xếp vào đúng nhóm chủ đề nhé!`,
        explanation: `"${item.en}" (${item.vi}) thuộc chủ đề "${item.topic}".`,
        speechLang: 'vi-VN',
      });
    }
  });

  // 2. Odd one out (Tìm từ khác loại) từ các nhóm chủ đề
  const byTopic = new Map<string, VocabItem[]>();
  for (const v of vocabs) {
    const arr = byTopic.get(v.topic) ?? [];
    arr.push(v);
    byTopic.set(v.topic, arr);
  }
  const topics = Array.from(byTopic.entries()).filter(([, list]) => list.length >= 3);
  topics.forEach(([topic, list], tIdx) => {
    const otherTopics = topics.filter(([t]) => t !== topic);
    otherTopics.forEach(([, otherList], oIdx) => {
      const odd = otherList[(tIdx + oIdx) % otherList.length];
      const same3 = [list[0].en, list[1].en, list[2].en];
      const opts = Array.from(new Set([...same3, odd.en]));
      if (opts.length === 4) {
        pushUnique({
          type: 'choice',
          prompt: `Chọn từ KHÁC LOẠI (Odd one out) trong nhóm: ${opts.join(', ')}`,
          options: rng.shuffle(opts),
          correctAnswer: odd.en,
          hint: `Có 3 từ cùng thuộc chủ đề "${topic}", tìm 1 từ không thuộc nhóm này.`,
          explanation: `3 từ (${same3.join(', ')}) thuộc chủ đề ${topic}, còn "${odd.en}" (${odd.vi}) thuộc chủ đề ${odd.topic}.`,
          speechLang: 'en-US',
        });
      }
    });
  });

  // 3. Ngữ pháp chuẩn SGK
  grammars.forEach((g) => {
    pushUnique({
      type: 'choice',
      prompt: `Chọn đáp án đúng điền vào chỗ trống: "${g.sentence}"`,
      options: rng.shuffle([g.answer, ...g.distractors]),
      correctAnswer: g.answer,
      hint: g.hint,
      explanation: g.explain,
      speechLang: 'en-US',
    });
  });

  // 4. Giao tiếp hỏi – đáp
  dialogs.forEach((d) => {
    pushUnique({
      type: 'choice',
      prompt: `Khi bạn hỏi: "${d.question}", em nên trả lời thế nào?`,
      options: rng.shuffle([d.answer, ...d.distractors]),
      correctAnswer: d.answer,
      hint: d.hint,
      explanation: d.explain,
      speechLang: 'en-US',
    });
  });

  // 5. Mở rộng câu giao tiếp & câu dịch nghĩa ngắn để pool vượt 460+ câu độc nhất mỗi lớp
  const characters = ['Bim', 'Lan', 'Minh', 'Anna', 'Tom', 'Mai'];
  vocabs.forEach((item, idx) => {
    const who = characters[idx % characters.length];
    const otherEns = [
      vocabs[(idx + 3) % vocabs.length].en,
      vocabs[(idx + 7) % vocabs.length].en,
      vocabs[(idx + 13) % vocabs.length].en,
    ];
    const enOpts = Array.from(new Set([item.en, ...otherEns]));
    if (enOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `${who} muốn nói "${item.vi}" bằng tiếng Anh. ${who} nên chọn từ nào?`,
        options: rng.shuffle(enOpts),
        correctAnswer: item.en,
        hint: `Từ chỉ "${item.vi}" thuộc chủ đề ${item.topic} và bắt đầu bằng chữ "${item.en[0].toUpperCase()}". Bấm 🔊 ở từng đáp án để nghe thử nhé!`,
        explanation: `"${item.vi}" trong tiếng Anh là "${item.en}" (Ví dụ: "${item.example}").`,
        speechLang: 'vi-VN',
      });
    }

    const otherVis = [
      vocabs[(idx + 2) % vocabs.length].vi,
      vocabs[(idx + 8) % vocabs.length].vi,
      vocabs[(idx + 15) % vocabs.length].vi,
    ];
    const viOpts = Array.from(new Set([item.vi, ...otherVis]));
    if (viOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Trong câu "${item.example}", từ "${item.en}" nghĩa là gì?`,
        options: rng.shuffle(viOpts),
        correctAnswer: item.vi,
        hint: `Đọc cả câu "${item.example}" để đoán nghĩa của "${item.en}".`,
        explanation: `Trong câu trên, "${item.en}" có nghĩa là "${item.vi}".`,
        speechLang: 'en-US',
      });
    }
  });

  // Bổ sung thêm 4 dạng câu hỏi tương tác từ chính kho từ vựng của lớp để đạt >= 460 câu độc nhất
  vocabs.forEach((item, idx) => {
    const otherEns = [
      vocabs[(idx + 6) % vocabs.length].en,
      vocabs[(idx + 12) % vocabs.length].en,
      vocabs[(idx + 18) % vocabs.length].en,
    ];
    const enOpts = Array.from(new Set([item.en, ...otherEns]));

    // Dạng 6A: Chọn từ tiếng Anh theo nghĩa
    if (enOpts.length === 4) {
      const firstChar = item.en[0].toUpperCase();
      pushUnique({
        type: 'choice',
        prompt: `Trong các từ sau, từ tiếng Anh nào có nghĩa là "${item.vi}"?`,
        options: rng.shuffle(enOpts),
        correctAnswer: item.en,
        hint: `Gợi ý: từ này bắt đầu bằng chữ "${firstChar}" và thuộc chủ đề ${item.topic}.`,
        explanation: `"${item.en}" có nghĩa là "${item.vi}" (chủ đề ${item.topic}).`,
        speechLang: 'vi-VN',
      });
    }

    // Dạng 6B: Chọn câu ví dụ đúng có chứa từ mục tiêu
    const otherExamples = [
      vocabs[(idx + 4) % vocabs.length].example,
      vocabs[(idx + 10) % vocabs.length].example,
      vocabs[(idx + 16) % vocabs.length].example,
    ];
    const exOpts = Array.from(new Set([item.example, ...otherExamples]));
    if (exOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Câu tiếng Anh nào dưới đây có nhắc tới "${item.vi}"?`,
        options: rng.shuffle(exOpts),
        correctAnswer: item.example,
        hint: `Nhớ lại từ tiếng Anh chỉ "${item.vi}" (chủ đề ${item.topic}) rồi tìm trong các câu.`,
        explanation: `Câu "${item.example}" có từ "${item.en}" nghĩa là "${item.vi}".`,
        speechLang: 'vi-VN',
      });
    }

    // Dạng 6C: Hỏi chữ cái đầu tiên của từ (không lộ từ gốc trong đề)
    const firstLower = item.en[0].toLowerCase();
    const distractorLetters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'm', 'p', 'r', 's', 't', 'w']
      .filter((ch) => ch !== firstLower)
      .slice(idx % 6, (idx % 6) + 3);
    const lOpts = Array.from(new Set([firstLower.toUpperCase(), ...distractorLetters.map((c) => c.toUpperCase())]));
    if (lOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Từ tiếng Anh có nghĩa là "${item.vi}" bắt đầu bằng chữ cái nào?`,
        options: rng.shuffle(lOpts),
        correctAnswer: firstLower.toUpperCase(),
        hint: `Nhớ lại cách viết tiếng Anh của "${item.vi}" (chủ đề ${item.topic}).`,
        explanation: `Từ tiếng Anh của "${item.vi}" là "${item.en}", bắt đầu bằng chữ cái "${firstLower.toUpperCase()}".`,
        speechLang: 'vi-VN',
      });
    }

    // Dạng 6D: Phân biệt nghĩa nhanh theo chủ đề
    const otherVis = [
      vocabs[(idx + 5) % vocabs.length].vi,
      vocabs[(idx + 11) % vocabs.length].vi,
      vocabs[(idx + 19) % vocabs.length].vi,
    ];
    const viOpts = Array.from(new Set([item.vi, ...otherVis]));
    if (viOpts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Chủ đề ${item.topic}: Chọn nghĩa đúng của từ "${item.en}":`,
        options: rng.shuffle(viOpts),
        correctAnswer: item.vi,
        hint: `Ví dụ: "${item.example}".`,
        explanation: `"${item.en}" thuộc chủ đề ${item.topic} và có nghĩa là "${item.vi}".`,
        speechLang: 'en-US',
      });
    }

    // Dạng 6E: Nhận diện từ viết đúng chính tả tiếng Anh
    if (!item.en.includes(' ') && item.en.length >= 4) {
      const swapped = item.en.slice(0, 1) + item.en[2] + item.en[1] + item.en.slice(3);
      const dropped = item.en.slice(0, -1);
      const doubled = item.en + item.en[item.en.length - 1];
      const spOpts = Array.from(new Set([item.en, swapped, dropped, doubled]));
      if (spOpts.length === 4) {
        pushUnique({
          type: 'choice',
          prompt: `Cách viết tiếng Anh nào ĐÚNG chính tả cho nghĩa "${item.vi}"?`,
          options: rng.shuffle(spOpts),
          correctAnswer: item.en,
          hint: `Từ đúng của "${item.vi}" có đúng ${item.en.length} chữ cái, bắt đầu bằng "${item.en[0]}" và kết thúc bằng "${item.en[item.en.length - 1]}".`,
          explanation: `Cách viết đúng chính tả là "${item.en}" (nghĩa là "${item.vi}").`,
          speechLang: 'vi-VN',
        });
      }
    }
  });

  const shuffledPool = rng.shuffle(pool);
  cachedPools.set(grade, shuffledPool);
  return shuffledPool;
}

function getStageStartIndex(stageNumber: number): number {
  let idx = 0;
  for (let s = 16; s < stageNumber; s++) {
    idx += s % 25 === 0 ? 10 : 5;
  }
  return idx;
}

export function getEnglishV2Pool(grade: Grade): Question[] {
  return buildGradePool(grade);
}

export function generateEnglishV2Questions(
  grade: Grade,
  stageNumber: number,
  count: number,
  attemptSeed?: number | string
): Question[] {
  const pool = buildGradePool(grade);
  const start = getStageStartIndex(stageNumber);
  if (attemptSeed === undefined) {
    const results: Question[] = [];
    for (let i = 0; i < count; i++) {
      const base = pool[(start + i) % pool.length];
      results.push({
        ...base,
        id: `v2-en-g${grade}-s${stageNumber}-q${i + 1}`,
      });
    }
    return results;
  }

  const rng = createRng(`en-v2-dyn-g${grade}-s${stageNumber}-${attemptSeed}`);
  const offset = Math.floor(rng.next() * pool.length);
  const step = 11;
  const used = new Set<number>();
  const results: Question[] = [];
  let cursor = (start + offset) % pool.length;
  let guard = 0;
  while (results.length < count && guard < pool.length * 2) {
    guard++;
    const idx = cursor % pool.length;
    cursor += step + Math.floor(rng.next() * 5);
    if (used.has(idx)) continue;
    used.add(idx);
    const base = pool[idx];
    results.push({
      ...base,
      id: `v2-en-g${grade}-s${stageNumber}-q${results.length + 1}-${String(attemptSeed).slice(-5)}`,
      options: base.options ? rng.shuffle(base.options) : undefined,
    });
  }
  return results;
}
