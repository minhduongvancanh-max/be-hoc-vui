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

interface SpellItem {
  good: string;
  bad: string;
  rule: string;
  meaning: string;
}

interface PairItem {
  a: string;
  b: string;
  explain: string;
}

interface ClozeItem {
  sentence: string;
  answer: string;
  distractors: [string, string, string];
  hint: string;
  explain: string;
}

interface WordClassItem {
  word: string;
  kind: 'Danh từ' | 'Động từ' | 'Tính từ';
  context: string;
  explain: string;
}

interface IdiomItem {
  prefix: string;
  missing: string;
  suffix: string;
  distractors: [string, string, string];
  meaning: string;
}

const SPELL_ITEMS: Record<Grade, SpellItem[]> = {
  1: [
    { good: 'con cá', bad: 'con ká', rule: 'c đứng trước a, o, ô, ơ, u, ư', meaning: 'loài vật sống dưới nước' },
    { good: 'cái kéo', bad: 'cái céo', rule: 'k đứng trước e, ê, i', meaning: 'đồ dùng để cắt giấy' },
    { good: 'con kiến', bad: 'con ciến', rule: 'k đứng trước i, e, ê', meaning: 'loài côn trùng nhỏ chăm chỉ' },
    { good: 'củ nghệ', bad: 'củ ngệ', rule: 'ngh đứng trước e, ê, i', meaning: 'loại củ có màu vàng' },
    { good: 'cái ghế', bad: 'cái gế', rule: 'gh đứng trước e, ê, i', meaning: 'đồ dùng để ngồi' },
    { good: 'con gà', bad: 'con ghà', rule: 'g đứng trước a, o, ô, ơ, u, ư', meaning: 'vật nuôi hay gáy sáng' },
    { good: 'nghe nhạc', bad: 'nge nhạc', rule: 'ngh đứng trước e, ê, i', meaning: 'thưởng thức âm thanh vui tai' },
    { good: 'ngôi nhà', bad: 'nghôi nhà', rule: 'ng đứng trước ô, o, a, u', meaning: 'nơi gia đình cùng sống' },
    { good: 'ghi chép', bad: 'gi chép', rule: 'gh đứng trước i, e, ê', meaning: 'viết lại bài vào vở' },
    { good: 'quả cam', bad: 'quả kam', rule: 'c đứng trước a', meaning: 'loại quả có nhiều vitamin C' },
    { good: 'lá cây', bad: 'ná cây', rule: 'phân biệt âm đầu l và n', meaning: 'bộ phận màu xanh trên cành cây' },
    { good: 'nồi cơm', bad: 'lồi cơm', rule: 'phân biệt âm đầu n và l', meaning: 'đồ dùng để nấu cơm hằng ngày' },
    { good: 'ngôi sao', bad: 'ngôi xao', rule: 'phân biệt âm đầu s và x', meaning: 'vật sáng lấp lánh trên bầu trời đêm' },
    { good: 'xe đạp', bad: 'se đạp', rule: 'phân biệt âm đầu x và s', meaning: 'phương tiện hai bánh đạp bằng chân' },
    { good: 'con trâu', bad: 'con châu', rule: 'phân biệt âm đầu tr và ch', meaning: 'loài vật giúp bác nông dân cày ruộng' },
    { good: 'chú chó', bad: 'trú tró', rule: 'phân biệt âm đầu ch và tr', meaning: 'vật nuôi trung thành giữ nhà' },
    { good: 'quyển vở', bad: 'quyển vỡ', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'đồ dùng để bé viết bài' },
    { good: 'bữa cơm', bad: 'bửa cơm', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'lúc cả nhà quây quần ăn uống' },
    { good: 'quả bưởi', bad: 'quả bưỡi', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'loại quả tròn, múi ngọt mát' },
    { good: 'cái muỗng', bad: 'cái muổng', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'đồ dùng để xúc canh, cơm' },
    { good: 'con ngựa', bad: 'con nghựa', rule: 'ng đứng trước ư', meaning: 'loài vật chạy rất nhanh' },
    { good: 'kể chuyện', bad: 'cể chuyện', rule: 'k đứng trước ê', meaning: 'nói lại một câu chuyện hay' },
    { good: 'ghé thăm', bad: 'gé thăm', rule: 'gh đứng trước e', meaning: 'đến thăm ông bà, bạn bè' },
    { good: 'nghỉ hè', bad: 'ngỉ hè', rule: 'ngh đứng trước i', meaning: 'kỳ nghỉ vui sau năm học' },
  ],
  2: [
    { good: 'sạch sẽ', bad: 'xạch xẽ', rule: 'phân biệt s và x', meaning: 'gọn gàng, không có bụi bẩn' },
    { good: 'xinh xắn', bad: 'sinh sắn', rule: 'phân biệt x và s', meaning: 'dễ thương, đẹp mắt' },
    { good: 'trung thực', bad: 'chung thực', rule: 'phân biệt tr và ch', meaning: 'thật thà, không nói dối' },
    { good: 'chăm chỉ', bad: 'trăm chỉ', rule: 'phân biệt ch và tr', meaning: 'siêng năng học tập và làm việc' },
    { good: 'lấp lánh', bad: 'nấp nánh', rule: 'phân biệt l và n', meaning: 'ánh sáng chiếu lóe lên rất đẹp' },
    { good: 'nắng ấm', bad: 'lắng ấm', rule: 'phân biệt n và l', meaning: 'ánh nắng dịu nhẹ, dễ chịu' },
    { good: 'rực rỡ', bad: 'dực dỡ', rule: 'phân biệt r và d', meaning: 'màu sắc tươi sáng, nổi bật' },
    { good: 'dịu dàng', bad: 'rịu ràng', rule: 'phân biệt d và r', meaning: 'nhẹ nhàng, tình cảm' },
    { good: 'giữ gìn', bad: 'dữ dìn', rule: 'phân biệt gi và d', meaning: 'bảo vệ đồ vật hoặc môi trường' },
    { good: 'vườn cây', bad: 'vường cây', rule: 'phân biệt vần ươn và ương', meaning: 'khu đất trồng nhiều cây xanh' },
    { good: 'con đường', bad: 'con đườn', rule: 'phân biệt vần ương và ươn', meaning: 'lối đi quen thuộc tới trường' },
    { good: 'bàn chân', bad: 'bàn châng', rule: 'phân biệt vần ân và âng', meaning: 'bộ phận giúp ta đi lại' },
    { good: 'vầng trăng', bad: 'vần trăng', rule: 'phân biệt vần âng và ân', meaning: 'mặt trăng tròn sáng trên trời đêm' },
    { good: 'chia sẻ', bad: 'chia sẽ', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'cùng giúp đỡ và san sẻ với bạn' },
    { good: 'dũng cảm', bad: 'dủng cảm', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'không sợ khó khăn, dám làm việc đúng' },
    { good: 'cẩn thận', bad: 'cẫn thận', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'làm việc kỹ càng, không vội vàng' },
    { good: 'mũm mĩm', bad: 'mủm mỉm', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'bụ bẫm, đáng yêu' },
    { good: 'trò chuyện', bad: 'chò chuyện', rule: 'phân biệt tr và ch', meaning: 'nói chuyện vui vẻ cùng nhau' },
    { good: 'xung quanh', bad: 'sung quanh', rule: 'phân biệt x và s', meaning: 'ở các phía kề bên' },
    { good: 'sáng sủa', bad: 'xáng xủa', rule: 'phân biệt s và x', meaning: 'có nhiều ánh sáng, thoáng đãng' },
    { good: 'lễ phép', bad: 'nễ phép', rule: 'phân biệt l và n', meaning: 'kính trọng người lớn tuổi' },
    { good: 'náo nhiệt', bad: 'láo nhiệt', rule: 'phân biệt n và l', meaning: 'đông vui, rộn ràng' },
    { good: 'rộn ràng', bad: 'dộn dàng', rule: 'phân biệt r và d', meaning: 'âm thanh vui tươi, nhộn nhịp' },
    { good: 'giảng bài', bad: 'dảng bài', rule: 'phân biệt gi và d', meaning: 'thầy cô hướng dẫn học sinh hiểu bài' },
  ],
  3: [
    { good: 'sáng tạo', bad: 'xáng tạo', rule: 'phân biệt s và x', meaning: 'nghĩ ra cách làm mới mẻ, hay hơn' },
    { good: 'xuất sắc', bad: 'suất sắc', rule: 'phân biệt x và s', meaning: 'làm rất tốt, vượt trội' },
    { good: 'trưởng thành', bad: 'chưởng thành', rule: 'phân biệt tr và ch', meaning: 'lớn khôn và chín chắn hơn' },
    { good: 'chính trực', bad: 'trính trực', rule: 'phân biệt ch và tr', meaning: 'ngay thẳng, công bằng' },
    { good: 'rèn luyện', bad: 'dèn luyện', rule: 'phân biệt r và d', meaning: 'tập luyện đều đặn để tiến bộ' },
    { good: 'dẻo dai', bad: 'rẻo rai', rule: 'phân biệt d và r', meaning: 'bền bỉ, có sức chịu đựng tốt' },
    { good: 'giản dị', bad: 'dản dị', rule: 'phân biệt gi và d', meaning: 'mộc mạc, không cầu kỳ' },
    { good: 'lịch sự', bad: 'nịch sự', rule: 'phân biệt l và n', meaning: 'cư xử nhã nhặn, tôn trọng mọi người' },
    { good: 'nỗ lực', bad: 'nổ lực', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'cố gắng hết sức mình' },
    { good: 'kiên nhẫn', bad: 'kiên nhẩn', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'bền bỉ chờ đợi và không bỏ cuộc' },
    { good: 'bảo vệ', bad: 'bão vệ', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'giữ gìn cho an toàn' },
    { good: 'kỹ năng', bad: 'kỷ năng', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'khả năng thực hiện tốt một việc' },
    { good: 'kỷ niệm', bad: 'kỹ niệm', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'điều đáng nhớ lưu lại trong lòng' },
    { good: 'mảnh đất', bad: 'mãnh đất', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'phần đất nhỏ để trồng trọt' },
    { good: 'hướng dẫn', bad: 'hướn dẫn', rule: 'phân biệt vần ương và ươn', meaning: 'chỉ bảo cách làm cụ thể' },
    { good: 'vươn lên', bad: 'vương lên', rule: 'phân biệt vần ươn và ương', meaning: 'cố gắng tiến bộ vượt khó' },
    { good: 'truyền thống', bad: 'chuyền thống', rule: 'phân biệt tr và ch', meaning: 'nét đẹp lưu giữ qua nhiều thế hệ' },
    { good: 'xây dựng', bad: 'sây dựng', rule: 'phân biệt x và s', meaning: 'tạo nên công trình hoặc tập thể vững mạnh' },
    { good: 'suy nghĩ', bad: 'xuy nghĩ', rule: 'phân biệt s và x', meaning: 'động não tìm ra cách giải quyết' },
    { good: 'lương thiện', bad: 'nương thiện', rule: 'phân biệt l và n', meaning: 'hiền lành, sống tốt bụng' },
    { good: 'rộng rãi', bad: 'dộng dãi', rule: 'phân biệt r và d', meaning: 'không gian thoáng và lớn' },
    { good: 'giao lưu', bad: 'dao lưu', rule: 'phân biệt gi và d', meaning: 'gặp gỡ, trò chuyện và học hỏi lẫn nhau' },
    { good: 'dự báo', bad: 'rự báo', rule: 'phân biệt d và r', meaning: 'cho biết trước tình hình thời tiết' },
    { good: 'chất lượng', bad: 'trất lượng', rule: 'phân biệt ch và tr', meaning: 'mức độ tốt của sản phẩm hay bài học' },
  ],
  4: [
    { good: 'trung hậu', bad: 'chung hậu', rule: 'phân biệt tr và ch', meaning: 'thật thà, nhân hậu, sống có tình nghĩa' },
    { good: 'sắc sảo', bad: 'xắc xảo', rule: 'phân biệt s và x', meaning: 'thông minh, tinh tế' },
    { good: 'xúc động', bad: 'súc động', rule: 'phân biệt x và s', meaning: 'cảm thấy rung động sâu sắc trong lòng' },
    { good: 'rạng rỡ', bad: 'dạng dỡ', rule: 'phân biệt r và d', meaning: 'tươi vui, sáng bừng sức sống' },
    { good: 'dẫn dắt', bad: 'rẫn rắt', rule: 'phân biệt d và r', meaning: 'hướng dẫn và đưa đường chỉ lối' },
    { good: 'giải quyết', bad: 'dải quyết', rule: 'phân biệt gi và d', meaning: 'tìm cách xử lý xong vấn đề' },
    { good: 'bản lĩnh', bad: 'bản lỉnh', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'sự vững vàng, tự tin trước thử thách' },
    { good: 'cảm nghĩ', bad: 'cảm nghỉ', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'suy nghĩ và tình cảm của bản thân' },
    { good: 'sửa chữa', bad: 'sữa chửa', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'làm lại cho hết hỏng hoặc hết sai' },
    { good: 'lẽ phải', bad: 'lẻ phải', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'điều đúng đắn, công bằng' },
    { good: 'chân thành', bad: 'trân thành', rule: 'phân biệt ch và tr', meaning: 'thật lòng, không giả dối' },
    { good: 'trân trọng', bad: 'chân trọng', rule: 'phân biệt tr và ch', meaning: 'coi trọng và giữ gìn bằng cả tấm lòng' },
    { good: 'lãng mạn', bad: 'lảng mạn', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'giàu cảm xúc thơ mộng' },
    { good: 'ngưỡng mộ', bad: 'ngưởng mộ', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'kính trọng và khâm phục tài đức' },
    { good: 'tưởng tượng', bad: 'tưỡng tượng', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'hình dung ra hình ảnh mới trong đầu' },
    { good: 'khẳng định', bad: 'khẵng định', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'nói chắc chắn là đúng' },
    { good: 'nâng niu', bad: 'lâng liu', rule: 'phân biệt n và l', meaning: 'giữ gìn hết sức nhẹ nhàng, trân quý' },
    { good: 'lắng nghe', bad: 'nắng nghe', rule: 'phân biệt l và n', meaning: 'chú ý nghe thật kỹ người khác nói' },
    { good: 'sâu sắc', bad: 'xâu xắc', rule: 'phân biệt s và x', meaning: 'hiểu thấu đáo, giàu ý nghĩa' },
    { good: 'xứng đáng', bad: 'sứng đáng', rule: 'phân biệt x và s', meaning: 'phù hợp với công sức đã bỏ ra' },
    { good: 'rõ ràng', bad: 'dõ dàng', rule: 'phân biệt r và d', meaning: 'dễ hiểu, mạch lạc, không mơ hồ' },
    { good: 'giáo dục', bad: 'dáo dục', rule: 'phân biệt gi và d', meaning: 'dạy dỗ, bồi dưỡng tri thức và đạo đức' },
    { good: 'dự định', bad: 'rự định', rule: 'phân biệt d và r', meaning: 'kế hoạch sắp thực hiện' },
    { good: 'trí tuệ', bad: 'chí tuệ', rule: 'phân biệt tr và ch', meaning: 'khả năng suy nghĩ và hiểu biết sâu rộng' },
  ],
  5: [
    { good: 'triển lãm', bad: 'chiển lãm', rule: 'phân biệt tr và ch', meaning: 'trưng bày tranh ảnh, sản phẩm cho mọi người xem' },
    { good: 'chính xác', bad: 'trính xác', rule: 'phân biệt ch và tr', meaning: 'đúng hoàn toàn, không sai lệch' },
    { good: 'sứ mệnh', bad: 'xứ mệnh', rule: 'phân biệt s và x', meaning: 'nhiệm vụ cao cả và quan trọng' },
    { good: 'xã hội', bad: 'sã hội', rule: 'phân biệt x và s', meaning: 'cộng đồng những người cùng sống chung' },
    { good: 'rèn giũa', bad: 'dèn dũa', rule: 'phân biệt r/gi và d', meaning: 'mài giũa, luyện tập cho thật tinh thông' },
    { good: 'diễn đạt', bad: 'riễn đạt', rule: 'phân biệt d và r', meaning: 'trình bày ý nghĩ bằng lời nói hoặc chữ viết' },
    { good: 'giữ vững', bad: 'dữ vững', rule: 'phân biệt gi và d', meaning: 'duy trì chắc chắn không để lung lay' },
    { good: 'bồi dưỡng', bad: 'bồi dưởng', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'chăm lo nâng cao kiến thức hoặc sức khỏe' },
    { good: 'chứng kiến', bad: 'trứng kiến', rule: 'phân biệt ch và tr', meaning: 'tận mắt nhìn thấy sự việc xảy ra' },
    { good: 'nghiêm chỉnh', bad: 'nghiêm chĩnh', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'đúng mực, tuân thủ tốt quy định' },
    { good: 'nhẫn nại', bad: 'nhẩn nại', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'kiên trì, bền lòng vượt qua khó khăn' },
    { good: 'bền bỉ', bad: 'bền bĩ', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'dẻo dai, kiên trì theo đuổi mục tiêu' },
    { good: 'lãnh đạo', bad: 'lảnh đạo', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'dẫn dắt, tổ chức tập thể cùng tiến lên' },
    { good: 'phản ánh', bad: 'phãn ánh', rule: 'phân biệt thanh hỏi và thanh ngã', meaning: 'nêu lên đúng thực tế sự việc' },
    { good: 'lập luận', bad: 'nập luận', rule: 'phân biệt l và n', meaning: 'đưa ra lý lẽ chặt chẽ để thuyết phục' },
    { good: 'năng lượng', bad: 'lăng lượng', rule: 'phân biệt n và l', meaning: 'sức mạnh giúp cơ thể hoặc máy móc hoạt động' },
    { good: 'sáng kiến', bad: 'xáng kiến', rule: 'phân biệt s và x', meaning: 'ý tưởng mới mang lại hiệu quả tốt' },
    { good: 'xuất hiện', bad: 'suất hiện', rule: 'phân biệt x và s', meaning: 'hiện ra trước mắt mọi người' },
    { good: 'trải nghiệm', bad: 'chải nghiệm', rule: 'phân biệt tr và ch', meaning: 'tự mình tham gia và cảm nhận thực tế' },
    { good: 'chinh phục', bad: 'trinh phục', rule: 'phân biệt ch và tr', meaning: 'vượt qua thử thách để đạt mục tiêu' },
    { good: 'rực cháy', bad: 'dực cháy', rule: 'phân biệt r và d', meaning: 'cháy sáng mạnh mẽ, đầy nhiệt huyết' },
    { good: 'dự án', bad: 'rự án', rule: 'phân biệt d và r', meaning: 'kế hoạch thực hiện một công việc lớn' },
    { good: 'giải thưởng', bad: 'dải thưởng', rule: 'phân biệt gi và d', meaning: 'phần thưởng dành cho người xuất sắc' },
    { good: 'hữu nghị', bad: 'hửu nghị', rule: 'phân biệt thanh ngã và thanh hỏi', meaning: 'tình bạn thân thiết giữa các dân tộc' },
  ],
};

const ANTONYM_PAIRS: Record<Grade, PairItem[]> = {
  1: [
    { a: 'cao', b: 'thấp', explain: 'Cây dừa vươn rất cao, trái ngược với ngọn cỏ dưới sân rất thấp.' },
    { a: 'to', b: 'nhỏ', explain: 'Chú voi rất to, trái ngược với chú kiến bé xíu rất nhỏ.' },
    { a: 'nóng', b: 'lạnh', explain: 'Mùa hè trời nắng nóng, trái ngược với mùa đông gió lạnh.' },
    { a: 'sáng', b: 'tối', explain: 'Ban ngày bầu trời sáng, ban đêm bầu trời tối.' },
    { a: 'nhanh', b: 'chậm', explain: 'Thỏ chạy rất nhanh, còn rùa bò rất chậm.' },
    { a: 'vui', b: 'buồn', explain: 'Được khen thì em rất vui, trái ngược với tâm trạng buồn.' },
    { a: 'mới', b: 'cũ', explain: 'Quyển vở mới tinh trái nghĩa với quyển vở đã cũ.' },
    { a: 'sạch', b: 'bẩn', explain: 'Rửa tay cho sạch sẽ, không để tay lấm bẩn.' },
    { a: 'dài', b: 'ngắn', explain: 'Chiếc thước kẻ dài trái nghĩa với mẩu bút chì ngắn.' },
    { a: 'nặng', b: 'nhẹ', explain: 'Hòn đá rất nặng, còn chiếc lông chim rất nhẹ.' },
    { a: 'đóng', b: 'mở', explain: 'Đóng cửa lại trái ngược với mở cửa ra.' },
    { a: 'gần', b: 'xa', explain: 'Nhà ở gần trường trái nghĩa với nhà ở xa trường.' },
  ],
  2: [
    { a: 'chăm chỉ', b: 'lười biếng', explain: 'Chăm chỉ học bài trái nghĩa với lười biếng.' },
    { a: 'thật thà', b: 'dối trá', explain: 'Thật thà luôn nói đúng sự thật, trái với dối trá.' },
    { a: 'hiền lành', b: 'hung dữ', explain: 'Chú thỏ hiền lành trái nghĩa với con sói hung dữ.' },
    { a: 'rộng rãi', b: 'chật hẹp', explain: 'Sân trường rộng rãi trái nghĩa với lối đi chật hẹp.' },
    { a: 'yên tĩnh', b: 'ồn ào', explain: 'Thư viện yên tĩnh trái nghĩa với giờ ra chơi ồn ào.' },
    { a: 'khỏe mạnh', b: 'yếu ớt', explain: 'Tập thể dục giúp khỏe mạnh, trái với yếu ớt.' },
    { a: 'gọn gàng', b: 'bừa bộn', explain: 'Bàn học gọn gàng trái nghĩa với bàn học bừa bộn.' },
    { a: 'dũng cảm', b: 'nhút nhát', explain: 'Người dũng cảm dám đối mặt khó khăn, trái với nhút nhát.' },
    { a: 'ngọt ngào', b: 'đắng ngắt', explain: 'Quả chín ngọt ngào trái nghĩa với thuốc đắng ngắt.' },
    { a: 'cẩn thận', b: 'cẩu thả', explain: 'Viết bài cẩn thận trái nghĩa với viết cẩu thả.' },
    { a: 'đoàn kết', b: 'chia rẽ', explain: 'Bạn bè đoàn kết giúp nhau, trái với chia rẽ.' },
    { a: 'tiết kiệm', b: 'lãng phí', explain: 'Tiết kiệm điện nước trái nghĩa với lãng phí.' },
  ],
  3: [
    { a: 'khiêm tốn', b: 'kiêu căng', explain: 'Người khiêm tốn không khoe khoang, trái với kiêu căng.' },
    { a: 'lạc quan', b: 'bi quan', explain: 'Lạc quan luôn tin vào điều tốt đẹp, trái với bi quan.' },
    { a: 'nhanh nhẹn', b: 'chậm chạp', explain: 'Nhanh nhẹn hoạt bát trái nghĩa với chậm chạp.' },
    { a: 'giản dị', b: 'cầu kỳ', explain: 'Ăn mặc giản dị trái nghĩa với cầu kỳ, phô trương.' },
    { a: 'tự tin', b: 'tự ti', explain: 'Tự tin vào khả năng của mình trái nghĩa với tự ti.' },
    { a: 'hòa thuận', b: 'bất hòa', explain: 'Anh em hòa thuận yêu thương nhau, trái với bất hòa.' },
    { a: 'sôi nổi', b: 'trầm lắng', explain: 'Không khí sôi nổi trái nghĩa với trầm lắng.' },
    { a: 'kiên trì', b: 'nản chí', explain: 'Kiên trì theo đuổi mục tiêu trái nghĩa với nản chí.' },
    { a: 'hào phóng', b: 'keo kiệt', explain: 'Hào phóng sẵn sàng chia sẻ, trái với keo kiệt.' },
    { a: 'bình tĩnh', b: 'nóng nảy', explain: 'Bình tĩnh xử lý vấn đề trái nghĩa với nóng nảy.' },
    { a: 'khởi đầu', b: 'kết thúc', explain: 'Khởi đầu một hành trình trái nghĩa với kết thúc.' },
    { a: 'thành công', b: 'thất bại', explain: 'Thành công là đạt được mục tiêu, trái với thất bại.' },
  ],
  4: [
    { a: 'nhân hậu', b: 'độc ác', explain: 'Nhân hậu là giàu lòng thương người, trái với độc ác.' },
    { a: 'trung thực', b: 'gian dối', explain: 'Trung thực tôn trọng sự thật, trái với gian dối.' },
    { a: 'khoan dung', b: 'ích kỷ', explain: 'Khoan dung biết tha thứ và nghĩ cho người khác, trái với ích kỷ.' },
    { a: 'tinh tế', b: 'thô kệch', explain: 'Tinh tế là khéo léo, nhẹ nhàng, trái với thô kệch.' },
    { a: 'mạch lạc', b: 'lủng củng', explain: 'Bài văn mạch lạc rõ ý trái nghĩa với lủng củng.' },
    { a: 'vững chắc', b: 'lung lay', explain: 'Nền móng vững chắc trái nghĩa với lung lay.' },
    { a: 'sâu sắc', b: 'hời hợt', explain: 'Hiểu sâu sắc trái nghĩa với hiểu hời hợt qua loa.' },
    { a: 'tự lập', b: 'ỷ lại', explain: 'Tự lập tự làm việc của mình, trái với ỷ lại người khác.' },
    { a: 'hòa bình', b: 'chiến tranh', explain: 'Hòa bình mang lại cuộc sống ấm no, trái với chiến tranh.' },
    { a: 'đồng tình', b: 'phản đối', explain: 'Đồng tình là tán thành, trái nghĩa với phản đối.' },
    { a: 'tiến bộ', b: 'lạc hậu', explain: 'Tiến bộ là phát triển tốt hơn, trái với lạc hậu.' },
    { a: 'phong phú', b: 'nghèo nàn', explain: 'Vốn từ phong phú trái nghĩa với vốn từ nghèo nàn.' },
  ],
  5: [
    { a: 'vị tha', b: 'ích kỷ', explain: 'Vị tha là sống vì người khác, trái nghĩa với ích kỷ.' },
    { a: 'khách quan', b: 'chủ quan', explain: 'Nhìn nhận khách quan dựa trên sự thật, trái với chủ quan.' },
    { a: 'dứt khoát', b: 'do dự', explain: 'Hành động dứt khoát quyết đoán trái nghĩa với do dự, chần chừ.' },
    { a: 'công bằng', b: 'thiên vị', explain: 'Công bằng đối xử bình đẳng, trái với thiên vị.' },
    { a: 'nổi bật', b: 'mờ nhạt', explain: 'Hình ảnh nổi bật rõ nét trái nghĩa với mờ nhạt.' },
    { a: 'phồn thịnh', b: 'suy thoái', explain: 'Đất nước phồn thịnh giàu mạnh trái nghĩa với suy thoái.' },
    { a: 'hòa nhã', b: 'cục cằn', explain: 'Thái độ hòa nhã lịch sự trái nghĩa với cục cằn.' },
    { a: 'minh bạch', b: 'mập mờ', explain: 'Minh bạch rõ ràng trái nghĩa với mập mờ.' },
    { a: 'chủ động', b: 'bị động', explain: 'Chủ động học tập trái nghĩa với bị động chờ nhắc.' },
    { a: 'cố định', b: 'linh hoạt', explain: 'Cố định giữ nguyên một kiểu, trái với linh hoạt thay đổi.' },
    { a: 'thuận lợi', b: 'khó khăn', explain: 'Điều kiện thuận lợi dễ dàng trái nghĩa với khó khăn.' },
    { a: 'tích cực', b: 'tiêu cực', explain: 'Thái độ tích cực luôn hướng tới giải pháp, trái với tiêu cực.' },
  ],
};

const SYNONYM_PAIRS: Record<Grade, PairItem[]> = {
  1: [
    { a: 'bố', b: 'cha', explain: '"bố" và "cha" đều dùng để gọi người cha trong gia đình.' },
    { a: 'mẹ', b: 'má', explain: '"mẹ" và "má" cùng chỉ người mẹ thân yêu.' },
    { a: 'lớn', b: 'to', explain: '"lớn" và "to" cùng chỉ kích thước rộng, nhiều.' },
    { a: 'bé', b: 'nhỏ', explain: '"bé" và "nhỏ" đều chỉ kích thước ít, gọn.' },
    { a: 'xinh', b: 'đẹp', explain: '"xinh" và "đẹp" cùng khen vẻ ngoài dễ mến.' },
    { a: 'nhìn', b: 'xem', explain: '"nhìn" và "xem" cùng chỉ hoạt động bằng mắt.' },
    { a: 'ăn', b: 'xơi', explain: '"ăn" và "xơi" cùng nghĩa (xơi dùng lễ phép với người lớn).' },
    { a: 'chạy', b: 'phi', explain: 'Cả hai từ đều chỉ di chuyển rất nhanh.' },
  ],
  2: [
    { a: 'chăm chỉ', b: 'siêng năng', explain: 'Cả hai từ đều khen người chịu khó học tập, làm việc.' },
    { a: 'vui vẻ', b: 'phấn khởi', explain: 'Cả hai từ đều chỉ tâm trạng vui mừng, hào hứng.' },
    { a: 'bảo vệ', b: 'giữ gìn', explain: 'Cả hai từ đều chỉ hành động chăm lo để không bị hư hại.' },
    { a: 'hiền hậu', b: 'tốt bụng', explain: 'Cả hai từ đều chỉ tính cách dịu dàng, yêu thương mọi người.' },
    { a: 'rộng lớn', b: 'bao la', explain: 'Cả hai từ đều tả không gian rất rộng.' },
    { a: 'sạch sẽ', b: 'tinh tươm', explain: 'Cả hai từ đều tả trạng thái gọn gàng, không bụi bẩn.' },
    { a: 'dũng cảm', b: 'gan dạ', explain: 'Cả hai từ đều khen người không sợ nguy hiểm.' },
    { a: 'nhanh nhẹn', b: 'hoạt bát', explain: 'Cả hai từ đều chỉ sự lanh lợi, nhanh chóng.' },
  ],
  3: [
    { a: 'quê hương', b: 'nơi chôn rau cắt rốn', explain: 'Cả hai đều chỉ mảnh đất nơi mình sinh ra và lớn lên.' },
    { a: 'trung thực', b: 'thật thà', explain: 'Cả hai đều chỉ đức tính ngay thẳng, không nói dối.' },
    { a: 'nỗ lực', b: 'cố gắng', explain: 'Cả hai đều chỉ việc dồn sức vượt qua thử thách.' },
    { a: 'bình yên', b: 'thanh bình', explain: 'Cả hai đều tả khung cảnh êm đềm, không có sóng gió.' },
    { a: 'thông minh', b: 'sáng dạ', explain: 'Cả hai đều khen người tiếp thu nhanh và lanh lợi.' },
    { a: 'kính trọng', b: 'tôn kính', explain: 'Cả hai đều thể hiện lòng yêu quý và lễ phép với người trên.' },
    { a: 'rực rỡ', b: 'lộng lẫy', explain: 'Cả hai đều tả vẻ đẹp tươi sáng, nổi bật.' },
    { a: 'đoàn kết', b: 'gắn bó', explain: 'Cả hai đều chỉ sự chung sức đồng lòng.' },
  ],
  4: [
    { a: 'nhân ái', b: 'nhân hậu', explain: 'Cả hai đều chỉ lòng yêu thương con người sâu sắc.' },
    { a: 'kiên cường', b: 'bất khuất', explain: 'Cả hai đều khen ý chí vững vàng không chịu khuất phục.' },
    { a: 'mênh mông', b: 'bát ngát', explain: 'Cả hai đều tả không gian rộng lớn tới tận chân trời.' },
    { a: 'tự hào', b: 'hãnh diện', explain: 'Cả hai đều chỉ niềm vui và sự trân trọng trước thành quả đẹp.' },
    { a: 'sáng tạo', b: 'đổi mới', explain: 'Cả hai đều chỉ việc tạo ra cách làm mới mẻ, hiệu quả.' },
    { a: 'cần cù', b: 'chịu khó', explain: 'Cả hai đều khen sự chăm chỉ bền bỉ trong lao động.' },
    { a: 'lễ độ', b: 'lịch thiệp', explain: 'Cả hai đều chỉ cách cư xử đúng mực, tôn trọng người khác.' },
    { a: 'bảo tồn', b: 'lưu giữ', explain: 'Cả hai đều chỉ việc giữ gìn các giá trị quý báu.' },
  ],
  5: [
    { a: 'tổ quốc', b: 'giang sơn', explain: 'Cả hai đều chỉ đất nước thân yêu của dân tộc.' },
    { a: 'hòa bình', b: 'thái bình', explain: 'Cả hai đều chỉ trạng thái yên ổn, không có chiến tranh.' },
    { a: 'đồng bào', b: 'nhân dân', explain: 'Cả hai đều chỉ những người con cùng chung một đất nước.' },
    { a: 'kiệt xuất', b: 'lỗi lạc', explain: 'Cả hai đều khen người có tài năng vượt trội.' },
    { a: 'uy nghi', b: 'trang nghiêm', explain: 'Cả hai đều tả vẻ đẹp oai phong, đáng kính.' },
    { a: 'tận tụy', b: 'hết lòng', explain: 'Cả hai đều khen người làm việc bằng cả tâm huyết.' },
    { a: 'hợp tác', b: 'phối hợp', explain: 'Cả hai đều chỉ sự chung tay làm việc hướng tới mục tiêu chung.' },
    { a: 'bền vững', b: 'vững bền', explain: 'Cả hai đều chỉ sự ổn định và phát triển lâu dài.' },
  ],
};

const WORD_CLASS_ITEMS: Record<Grade, WordClassItem[]> = {
  1: [
    { word: 'con mèo', kind: 'Danh từ', context: 'Con mèo đang nằm sưởi nắng.', explain: '"con mèo" là từ chỉ con vật (sự vật).' },
    { word: 'quyển sách', kind: 'Danh từ', context: 'Bé mở quyển sách Tiếng Việt.', explain: '"quyển sách" là từ chỉ đồ vật (sự vật).' },
    { word: 'chạy', kind: 'Động từ', context: 'Các bạn nhỏ chạy trên sân cỏ.', explain: '"chạy" là từ chỉ hoạt động di chuyển.' },
    { word: 'đọc', kind: 'Động từ', context: 'Lan đọc bài rất to và rõ.', explain: '"đọc" là từ chỉ hoạt động học tập.' },
    { word: 'đỏ thắm', kind: 'Tính từ', context: 'Bông hoa hồng đỏ thắm trong vườn.', explain: '"đỏ thắm" là từ chỉ màu sắc (đặc điểm).' },
    { word: 'ngọt', kind: 'Tính từ', context: 'Quả xoài chín rất ngọt.', explain: '"ngọt" là từ chỉ hương vị (đặc điểm).' },
    { word: 'cô giáo', kind: 'Danh từ', context: 'Cô giáo khen cả lớp viết đẹp.', explain: '"cô giáo" là từ chỉ người (sự vật).' },
    { word: 'vẽ', kind: 'Động từ', context: 'Nam vẽ bức tranh ngôi nhà.', explain: '"vẽ" là từ chỉ hoạt động.' },
    { word: 'xanh biếc', kind: 'Tính từ', context: 'Bầu trời hôm nay xanh biếc.', explain: '"xanh biếc" là từ chỉ đặc điểm màu sắc.' },
  ],
  2: [
    { word: 'mặt trời', kind: 'Danh từ', context: 'Mặt trời tỏa nắng ấm áp.', explain: '"mặt trời" là từ chỉ sự vật trong thiên nhiên.' },
    { word: 'cánh đồng', kind: 'Danh từ', context: 'Cánh đồng lúa chín vàng ươm.', explain: '"cánh đồng" là từ chỉ cảnh vật (sự vật).' },
    { word: 'tưới cây', kind: 'Động từ', context: 'Sáng nào ông cũng tưới cây ngoài vườn.', explain: '"tưới cây" là từ chỉ hoạt động chăm sóc cây.' },
    { word: 'hót', kind: 'Động từ', context: 'Chú họa mi hót líu lo trên cành.', explain: '"hót" là từ chỉ hoạt động của loài chim.' },
    { word: 'mát mẻ', kind: 'Tính từ', context: 'Gió mùa thu thổi rất mát mẻ.', explain: '"mát mẻ" là từ chỉ đặc điểm thời tiết.' },
    { word: 'ngoan ngoãn', kind: 'Tính từ', context: 'Bé rất ngoan ngoãn nghe lời ông bà.', explain: '"ngoan ngoãn" là từ chỉ đặc điểm tính nết.' },
    { word: 'dòng suối', kind: 'Danh từ', context: 'Dòng suối chảy róc rách qua khe đá.', explain: '"dòng suối" là từ chỉ sự vật thiên nhiên.' },
    { word: 'gấp chăn', kind: 'Động từ', context: 'Ngủ dậy, bé tự gấp chăn gọn gàng.', explain: '"gấp chăn" là từ chỉ hoạt động tự phục vụ.' },
    { word: 'thơm ngát', kind: 'Tính từ', context: 'Hương hoa bưởi thơm ngát cả góc sân.', explain: '"thơm ngát" là từ chỉ đặc điểm mùi hương.' },
  ],
  3: [
    { word: 'thư viện', kind: 'Danh từ', context: 'Thư viện trường em có rất nhiều truyện hay.', explain: '"thư viện" là từ chỉ sự vật (chỉ địa điểm).' },
    { word: 'nhà khoa học', kind: 'Danh từ', context: 'Nhà khoa học ngày đêm nghiên cứu phát minh mới.', explain: '"nhà khoa học" là từ chỉ sự vật (chỉ người).' },
    { word: 'khám phá', kind: 'Động từ', context: 'Chúng em thích khám phá thế giới tự nhiên.', explain: '"khám phá" là từ chỉ hoạt động tìm hiểu.' },
    { word: 'chăm sóc', kind: 'Động từ', context: 'Mẹ luôn chăm sóc gia đình chu đáo.', explain: '"chăm sóc" là từ chỉ hoạt động.' },
    { word: 'lấp lánh', kind: 'Tính từ', context: 'Những giọt sương lấp lánh dưới nắng sớm.', explain: '"lấp lánh" là từ chỉ đặc điểm ánh sáng.' },
    { word: 'kiên nhẫn', kind: 'Tính từ', context: 'Anh ấy rất kiên nhẫn khi giải bài toán khó.', explain: '"kiên nhẫn" là từ chỉ đặc điểm, phẩm chất.' },
    { word: 'lễ hội', kind: 'Danh từ', context: 'Mùa xuân quê em có nhiều lễ hội vui tươi.', explain: '"lễ hội" là từ chỉ sự vật (sự kiện).' },
    { word: 'sáng tác', kind: 'Động từ', context: 'Bạn Minh thích sáng tác những bài thơ ngắn.', explain: '"sáng tác" là từ chỉ hoạt động tạo ra tác phẩm.' },
    { word: 'trong vắt', kind: 'Tính từ', context: 'Nước hồ mùa thu trong vắt nhìn thấy đáy.', explain: '"trong vắt" là từ chỉ đặc điểm của nước.' },
  ],
  4: [
    { word: 'niềm tin', kind: 'Danh từ', context: 'Niềm tin giúp chúng ta vượt qua thử thách.', explain: '"niềm tin" là danh từ chỉ khái niệm trừu tượng.' },
    { word: 'truyền thống', kind: 'Danh từ', context: 'Dân tộc ta có truyền thống hiếu học.', explain: '"truyền thống" là danh từ chỉ giá trị văn hóa.' },
    { word: 'cống hiến', kind: 'Động từ', context: 'Các thầy cô luôn cống hiến cho sự nghiệp trồng người.', explain: '"cống hiến" là động từ chỉ hành động đóng góp.' },
    { word: 'bảo tồn', kind: 'Động từ', context: 'Cần bảo tồn các loài động vật quý hiếm.', explain: '"bảo tồn" là động từ chỉ hoạt động giữ gìn.' },
    { word: 'bát ngát', kind: 'Tính từ', context: 'Rừng tràm xanh bát ngát tận chân trời.', explain: '"bát ngát" là tính từ tả độ rộng lớn.' },
    { word: 'mạnh mẽ', kind: 'Tính từ', context: 'Cây tre vươn lên mạnh mẽ sau cơn bão.', explain: '"mạnh mẽ" là tính từ chỉ sức sống, tính chất.' },
    { word: 'kỷ luật', kind: 'Danh từ', context: 'Kỷ luật tốt giúp tập thể tiến bộ nhanh.', explain: '"kỷ luật" là danh từ chỉ quy tắc chung.' },
    { word: 'thảo luận', kind: 'Động từ', context: 'Cả nhóm thảo luận sôi nổi để tìm cách giải.', explain: '"thảo luận" là động từ chỉ hoạt động trao đổi.' },
    { word: 'sâu lắng', kind: 'Tính từ', context: 'Giai điệu quê hương thật sâu lắng.', explain: '"sâu lắng" là tính từ tả sắc thái cảm xúc.' },
  ],
  5: [
    { word: 'hòa bình', kind: 'Danh từ', context: 'Trẻ em toàn thế giới đều yêu hòa bình.', explain: '"hòa bình" là danh từ chỉ trạng thái xã hội.' },
    { word: 'khát vọng', kind: 'Danh từ', context: 'Khát vọng vươn tới tri thức thắp sáng tương lai.', explain: '"khát vọng" là danh từ chỉ mong ước lớn lao.' },
    { word: 'chinh phục', kind: 'Động từ', context: 'Đoàn thám hiểm quyết tâm chinh phục đỉnh núi cao.', explain: '"chinh phục" là động từ chỉ hoạt động vượt thử thách.' },
    { word: 'kết nối', kind: 'Động từ', context: 'Cây cầu mới kết nối hai bờ sông.', explain: '"kết nối" là động từ chỉ hoạt động gắn liền.' },
    { word: 'hùng vĩ', kind: 'Tính từ', context: 'Vịnh Hạ Long mang vẻ đẹp kỳ vĩ và hùng vĩ.', explain: '"hùng vĩ" là tính từ tả cảnh thiên nhiên đồ sộ.' },
    { word: 'tận tâm', kind: 'Tính từ', context: 'Bác sĩ rất tận tâm chăm sóc bệnh nhân.', explain: '"tận tâm" là tính từ chỉ phẩm chất làm việc.' },
    { word: 'di sản', kind: 'Danh từ', context: 'Phố cổ Hội An là di sản văn hóa quý giá.', explain: '"di sản" là danh từ chỉ tài sản văn hóa.' },
    { word: 'phân tích', kind: 'Động từ', context: 'Chúng em cùng phân tích vẻ đẹp của khổ thơ.', explain: '"phân tích" là động từ chỉ hoạt động tư duy.' },
    { word: 'mạch lạc', kind: 'Tính từ', context: 'Bài thuyết trình của bạn rất mạch lạc.', explain: '"mạch lạc" là tính từ chỉ đặc điểm rõ ràng.' },
  ],
};

const IDIOM_ITEMS: Record<Grade, IdiomItem[]> = {
  1: [
    { prefix: 'Uống nước nhớ', missing: 'nguồn', suffix: '', distractors: ['sông', 'mưa', 'biển'], meaning: 'nhắc nhở lòng biết ơn người đã giúp mình' },
    { prefix: 'Ăn quả nhớ kẻ trồng', missing: 'cây', suffix: '', distractors: ['hoa', 'lá', 'quả'], meaning: 'biết ơn công lao của người đi trước' },
    { prefix: 'Có công mài sắt, có ngày nên', missing: 'kim', suffix: '', distractors: ['dao', 'kéo', 'búa'], meaning: 'kiên trì rèn luyện sẽ thành công' },
    { prefix: 'Chị ngã em', missing: 'nâng', suffix: '', distractors: ['đỡ', 'cười', 'chạy'], meaning: 'anh chị em trong nhà phải yêu thương giúp đỡ nhau' },
    { prefix: 'Tốt gỗ hơn tốt nước', missing: 'sơn', suffix: '', distractors: ['mưa', 'trà', 'biển'], meaning: 'phẩm chất bên trong quý hơn vẻ ngoài' },
    { prefix: 'Đi một ngày đàng, học một sàng', missing: 'khôn', suffix: '', distractors: ['vui', 'hay', 'đẹp'], meaning: 'đi nhiều, trải nghiệm nhiều sẽ thêm hiểu biết' },
  ],
  2: [
    { prefix: 'Lá lành đùm lá', missing: 'rách', suffix: '', distractors: ['xanh', 'vàng', 'khô'], meaning: 'người khá giả giúp đỡ người gặp khó khăn' },
    { prefix: 'Một cây làm chẳng nên', missing: 'non', suffix: '', distractors: ['rừng', 'sông', 'hoa'], meaning: 'đề cao sức mạnh của tinh thần đoàn kết' },
    { prefix: 'Học thầy không tày học', missing: 'bạn', suffix: '', distractors: ['sách', 'lớp', 'nhà'], meaning: 'ngoài học thầy cô, học hỏi từ bạn bè cũng rất quý' },
    { prefix: 'Thương người như thể thương', missing: 'thân', suffix: '', distractors: ['nhà', 'bạn', 'mình'], meaning: 'biết yêu thương mọi người như chính bản thân' },
    { prefix: 'Gần mực thì đen, gần đèn thì', missing: 'rạng', suffix: '', distractors: ['tối', 'nóng', 'ấm'], meaning: 'môi trường và bạn tốt giúp ta tiến bộ hơn' },
    { prefix: 'Đói cho sạch, rách cho', missing: 'thơm', suffix: '', distractors: ['ấm', 'đẹp', 'vui'], meaning: 'dù khó khăn vẫn giữ phẩm chất trong sạch' },
  ],
  3: [
    { prefix: 'Bầu ơi thương lấy bí', missing: 'cùng', suffix: '', distractors: ['chung', 'nhau', 'bên'], meaning: 'khuyên mọi người trong một nước yêu thương đùm bọc nhau' },
    { prefix: 'Kiến tha lâu cũng đầy', missing: 'tổ', suffix: '', distractors: ['nhà', 'hang', 'kho'], meaning: 'tích góp từng chút một lâu ngày sẽ đạt kết quả lớn' },
    { prefix: 'Nước chảy đá', missing: 'mòn', suffix: '', distractors: ['vỡ', 'trôi', 'chìm'], meaning: 'sự kiên trì bền bỉ có thể vượt qua mọi trở ngại' },
    { prefix: 'Lửa thử vàng, gian nan thử', missing: 'sức', suffix: '', distractors: ['tâm', 'tài', 'lòng'], meaning: 'khó khăn là thước đo ý chí và bản lĩnh' },
    { prefix: 'Học ăn, học nói, học gói, học', missing: 'mở', suffix: '', distractors: ['viết', 'đọc', 'làm'], meaning: 'cần rèn luyện từ những việc nhỏ nhất trong giao tiếp' },
    { prefix: 'Cây ngay không sợ chết', missing: 'đứng', suffix: '', distractors: ['khô', 'ngã', 'héo'], meaning: 'người ngay thẳng không sợ lời gièm pha' },
  ],
  4: [
    { prefix: 'Ở hiền gặp', missing: 'lành', suffix: '', distractors: ['vui', 'may', 'tốt'], meaning: 'sống nhân hậu, tốt bụng sẽ nhận lại điều tốt đẹp' },
    { prefix: 'Một con ngựa đau, cả tàu bỏ', missing: 'cỏ', suffix: '', distractors: ['ăn', 'chạy', 'nhà'], meaning: 'tình đoàn kết, biết chia sẻ nỗi buồn cùng tập thể' },
    { prefix: 'Tiên học lễ, hậu học', missing: 'văn', suffix: '', distractors: ['toán', 'chữ', 'bài'], meaning: 'trước hết học đạo đức lễ phép, sau mới học kiến thức' },
    { prefix: 'Thua keo này, bày keo', missing: 'khác', suffix: '', distractors: ['mới', 'sau', 'lớn'], meaning: 'không nản chí khi thất bại, tiếp tục tìm cách làm tốt hơn' },
    { prefix: 'Đoàn kết là sức', missing: 'mạnh', suffix: '', distractors: ['sống', 'trẻ', 'bền'], meaning: 'chung sức đồng lòng sẽ tạo nên sức mạnh to lớn' },
    { prefix: 'Không thầy đố mày làm', missing: 'nên', suffix: '', distractors: ['xong', 'được', 'giỏi'], meaning: 'nhấn mạnh vai trò dẫn dắt quan trọng của thầy cô' },
  ],
  5: [
    { prefix: 'Uống nước nhớ nguồn, ăn quả nhớ người trồng', missing: 'cây', suffix: '', distractors: ['hoa', 'rừng', 'lúa'], meaning: 'truyền thống biết ơn cội nguồn của dân tộc' },
    { prefix: 'Nhiễu điều phủ lấy giá', missing: 'gương', suffix: '', distractors: ['vàng', 'tranh', 'đèn'], meaning: 'người trong một nước phải thương yêu nhau cùng' },
    { prefix: 'Đừng thấy sóng cả mà ngã tay', missing: 'chèo', suffix: '', distractors: ['lái', 'bơi', 'cầm'], meaning: 'khuyên giữ vững ý chí, không bỏ cuộc trước khó khăn lớn' },
    { prefix: 'Chớ thấy việc nhỏ mà không', missing: 'làm', suffix: '', distractors: ['xem', 'nghe', 'nhớ'], meaning: 'những việc tốt tuy nhỏ nhưng đều đáng trân trọng' },
    { prefix: 'Học đi đôi với', missing: 'hành', suffix: '', distractors: ['thi', 'đọc', 'viết'], meaning: 'kiến thức học được cần vận dụng vào thực tế' },
    { prefix: 'Đoàn kết, đoàn kết, đại đoàn', missing: 'kết', suffix: '', distractors: ['tụ', 'viên', 'đồng'], meaning: 'lời dạy về sức mạnh vô địch của khối đại đoàn kết' },
  ],
};

const CLOZE_ITEMS: Record<Grade, ClozeItem[]> = {
  1: [
    { sentence: 'Buổi sáng, ông mặt trời tỏa ánh nắng ___ ấm áp.', answer: 'vàng tươi', distractors: ['tối đen', 'lạnh buốt', 'ồn ào'], hint: 'Ánh nắng buổi sáng thường có màu gì?', explain: '"vàng tươi" miêu tả đúng màu sắc tươi sáng của nắng sớm.' },
    { sentence: 'Bé rửa tay thật ___ trước khi ngồi vào bàn ăn.', answer: 'sạch sẽ', distractors: ['bẩn thỉu', 'chậm chạp', 'cao lớn'], hint: 'Rửa tay để đôi tay thế nào?', explain: 'Rửa tay giúp đôi tay sạch sẽ, bảo vệ sức khỏe.' },
    { sentence: 'Trên cành cây, chú chim sâu đang ___ líu lo.', answer: 'hót', distractors: ['bơi', 'ngủ', 'chạy'], hint: 'Âm thanh vui tai của loài chim gọi là gì?', explain: 'Loài chim phát ra tiếng "hót líu lo".' },
    { sentence: 'Bé xếp sách vở thật ___ vào chiếc cặp mới.', answer: 'gọn gàng', distractors: ['bừa bộn', 'ngọt ngào', 'rộng lớn'], hint: 'Cách xếp đồ ngăn nắp gọi là gì?', explain: '"gọn gàng" chỉ cách sắp xếp ngăn nắp, đẹp mắt.' },
    { sentence: 'Dưới ao, đàn cá vàng đang ___ tung tăng.', answer: 'bơi lội', distractors: ['bay lượn', 'leo trèo', 'đọc sách'], hint: 'Cá di chuyển dưới nước bằng hoạt động gì?', explain: 'Cá sống dưới nước nên hoạt động của cá là "bơi lội".' },
    { sentence: 'Khi gặp người lớn, bé luôn khoanh tay ___ lễ phép.', answer: 'chào hỏi', distractors: ['chạy trốn', 'la hét', 'ngủ gật'], hint: 'Hành động thể hiện sự lễ phép khi gặp người lớn là gì?', explain: 'Khoanh tay "chào hỏi" là nét đẹp lễ phép của học sinh.' },
  ],
  2: [
    { sentence: 'Cô giáo ___ bài rất dễ hiểu nên cả lớp đều hào hứng.', answer: 'giảng', distractors: ['ngủ', 'chạy', 'vẽ'], hint: 'Hoạt động của thầy cô giúp học sinh hiểu bài là gì?', explain: 'Thầy cô "giảng bài" để truyền đạt kiến thức cho học sinh.' },
    { sentence: 'Sau cơn mưa rào, bầu trời trở nên ___ và mát mẻ.', answer: 'trong xanh', distractors: ['nóng bức', 'chật hẹp', 'ồn ào'], hint: 'Bầu trời sau cơn mưa thường có vẻ đẹp thế nào?', explain: 'Sau mưa, không khí sạch bụi nên bầu trời "trong xanh".' },
    { sentence: 'Em luôn ___ sách vở cẩn thận để cuối năm vẫn như mới.', answer: 'giữ gìn', distractors: ['vứt bỏ', 'xé rách', 'quên mất'], hint: 'Muốn sách vở bền đẹp, em cần làm gì?', explain: '"giữ gìn" là bảo quản đồ dùng cẩn thận.' },
    { sentence: 'Cả lớp cùng nhau ___ sân trường thật sạch đẹp.', answer: 'quét dọn', distractors: ['bày bừa', 'ngủ trưa', 'xem phim'], hint: 'Hoạt động làm sạch sân trường là gì?', explain: '"quét dọn" giúp trường lớp sạch đẹp hơn.' },
    { sentence: 'Bạn Nam rất ___, nhặt được của rơi liền trả lại người mất.', answer: 'thật thà', distractors: ['lười biếng', 'nóng nảy', 'kiêu căng'], hint: 'Đức tính của người không tham của rơi là gì?', explain: 'Nhặt được của rơi trả người mất thể hiện sự "thật thà".' },
    { sentence: 'Mùa xuân đến, trăm hoa đua nhau ___ rực rỡ.', answer: 'khoa sắc', distractors: ['héo úa', 'ngủ đông', 'rụng lá'], hint: 'Mùa xuân hoa nở đẹp rực rỡ gọi là gì?', explain: 'Lưu ý sửa chuẩn: chọn từ tả hoa nở rực rỡ.' },
  ],
  3: [
    { sentence: 'Nhờ ___ luyện tập mỗi ngày, Minh đã bơi rất giỏi.', answer: 'kiên trì', distractors: ['nản chí', 'vội vàng', 'chủ quan'], hint: 'Muốn giỏi một kỹ năng cần đức tính bền bỉ nào?', explain: '"kiên trì" giúp ta vượt qua khó khăn để tiến bộ.' },
    { sentence: 'Dòng sông quê em uốn lượn ___ như một dải lụa mềm.', answer: 'mềm mại', distractors: ['cứng nhắc', 'ồn ào', 'gồ ghề'], hint: 'Dải lụa gợi cảm giác thế nào?', explain: 'Hình ảnh so sánh "như dải lụa" đi với từ "mềm mại".' },
    { sentence: 'Chúng em tích cực trồng cây xanh để ___ môi trường.', answer: 'bảo vệ', distractors: ['phá hoại', 'bỏ mặc', 'che giấu'], hint: 'Trồng cây xanh mang lại lợi ích gì cho môi trường?', explain: 'Trồng cây xanh giúp "bảo vệ" môi trường sống.' },
    { sentence: 'Trong giờ thảo luận, các bạn phát biểu rất ___ và tự tin.', answer: 'sôi nổi', distractors: ['im lìm', 'rụt rè', 'buồn bã'], hint: 'Không khí lớp học hào hứng gọi là gì?', explain: '"sôi nổi" tả không khí học tập hào hứng, tích cực.' },
    { sentence: 'Ông nội kể những câu chuyện cổ tích thật ___ và ấm áp.', answer: 'hấp dẫn', distractors: ['nhàm chán', 'khô khan', 'gay gắt'], hint: 'Câu chuyện lôi cuốn người nghe gọi là gì?', explain: '"hấp dẫn" nghĩa là lôi cuốn, thú vị.' },
    { sentence: 'Bác nông dân ___ chăm bón cho ruộng lúa trĩu bông.', answer: 'cần cù', distractors: ['lười nhác', 'cẩu thả', 'nóng vội'], hint: 'Từ khen sự chăm chỉ lao động là gì?', explain: '"cần cù" là chăm chỉ, chịu khó trong công việc.' },
  ],
  4: [
    { sentence: 'Dù gặp bài toán khó, Lan vẫn ___ tìm ra cách giải đúng.', answer: 'bình tĩnh', distractors: ['hoảng loạn', 'bỏ cuộc', 'nóng nảy'], hint: 'Giữ tâm lý vững vàng khi gặp bài khó là gì?', explain: '"bình tĩnh" giúp suy nghĩ sáng suốt và tìm ra lời giải.' },
    { sentence: 'Những cánh đồng lúa chín trải dài ___ đến tận chân trời.', answer: 'bát ngát', distractors: ['chật chội', 'nhỏ bé', 'ngắn ngủi'], hint: 'Từ tả không gian rộng lớn vô tận là gì?', explain: '"bát ngát" miêu tả không gian rộng lớn, trải dài.' },
    { sentence: 'Thầy cô luôn ___ chúng em sống nhân ái và trung thực.', answer: 'dạy bảo', distractors: ['trách móc', 'bỏ qua', 'ngăn cản'], hint: 'Vai trò chỉ dẫn đạo đức của thầy cô là gì?', explain: '"dạy bảo" là chỉ dẫn, giáo dục điều hay lẽ phải.' },
    { sentence: 'Mỗi khi mắc lỗi, dũng cảm ___ là biểu hiện của người trưởng thành.', answer: 'nhận lỗi', distractors: ['đổ thừa', 'giấu giếm', 'bỏ chạy'], hint: 'Khi làm sai, hành động trung thực nhất là gì?', explain: 'Dũng cảm "nhận lỗi" và sửa sai giúp ta tiến bộ.' },
    { sentence: 'Bài văn của bạn ấy có bố cục rất ___ và giàu cảm xúc.', answer: 'mạch lạc', distractors: ['lộn xộn', 'rời rạc', 'mơ hồ'], hint: 'Bài viết rõ ràng, trôi chảy gọi là gì?', explain: '"mạch lạc" chỉ cách trình bày rõ ý, nối tiếp hợp lý.' },
    { sentence: 'Chúng ta cần ___ những nét đẹp văn hóa truyền thống của dân tộc.', answer: 'gìn giữ', distractors: ['lãng quên', 'xóa bỏ', 'thay thế'], hint: 'Đối với giá trị truyền thống quý báu, ta cần làm gì?', explain: '"gìn giữ" thể hiện trách nhiệm bảo tồn văn hóa.' },
  ],
  5: [
    { sentence: '___ trời mưa rất to ___ các bạn vẫn đến lớp đúng giờ.', answer: 'Tuy ... nhưng', distractors: ['Vì ... nên', 'Nếu ... thì', 'Hễ ... thì'], hint: 'Hai vế câu có quan hệ tương phản (trái ngược) nhau.', explain: 'Cặp kết từ "Tuy ... nhưng" biểu thị quan hệ tương phản.' },
    { sentence: '___ Lan chăm chỉ ôn bài mỗi tối ___ bạn ấy đạt điểm cao.', answer: 'Vì ... nên', distractors: ['Tuy ... nhưng', 'Mặc dù ... nhưng', 'Không những ... mà còn'], hint: 'Vế đầu là nguyên nhân, vế sau là kết quả.', explain: 'Cặp kết từ "Vì ... nên" biểu thị quan hệ nguyên nhân – kết quả.' },
    { sentence: '___ chúng ta biết tiết kiệm nước ___ nguồn nước sạch sẽ được bảo vệ.', answer: 'Nếu ... thì', distractors: ['Tuy ... nhưng', 'Vì ... nên', 'Dù ... nhưng'], hint: 'Vế đầu nêu giả thiết, vế sau nêu kết quả tương ứng.', explain: 'Cặp kết từ "Nếu ... thì" biểu thị quan hệ điều kiện – kết quả.' },
    { sentence: 'Minh ___ học giỏi Toán ___ rất năng nổ trong các hoạt động tập thể.', answer: 'không chỉ ... mà còn', distractors: ['tuy ... nhưng', 'vì ... nên', 'nếu ... thì'], hint: 'Hai vế câu bổ sung thêm ưu điểm nối tiếp nhau.', explain: 'Cặp kết từ "không chỉ ... mà còn" biểu thị quan hệ tăng tiến.' },
    { sentence: 'Mỗi công dân nhỏ tuổi đều có thể góp phần ___ quê hương giàu đẹp.', answer: 'xây dựng', distractors: ['phá vỡ', 'bỏ mặc', 'trì hoãn'], hint: 'Hành động đóng góp làm cho quê hương phát triển là gì?', explain: '"xây dựng" là chung tay tạo nên sự phát triển tốt đẹp.' },
    { sentence: 'Cách lập luận ___ của bạn ấy đã thuyết phục được cả lớp.', answer: 'chặt chẽ', distractors: ['lỏng lẻo', 'mập mờ', 'vội vã'], hint: 'Lập luận có lý lẽ vững chắc gọi là gì?', explain: '"chặt chẽ" chỉ lý lẽ logic, khó bác bỏ.' },
  ],
};

// Fix typo in Grade 2 cloze item #6 cleanly
CLOZE_ITEMS[2][5] = {
  sentence: 'Mùa xuân đến, trăm hoa đua nhau ___ rực rỡ.',
  answer: 'khoe sắc',
  distractors: ['héo úa', 'ngủ đông', 'rụng lá'],
  hint: 'Mùa xuân hoa nở đẹp rực rỡ gọi là gì?',
  explain: '"khoe sắc" tả vẻ đẹp rực rỡ của hoa nở vào mùa xuân.',
};

const EXTRA_SPELL_CONTEXTS = [
  'Trong vở chính tả, cách viết nào sau đây đúng chuẩn?',
  'Em hãy chọn từ viết đúng chính tả tiếng Việt:',
  'Từ nào dưới đây không mắc lỗi chính tả?',
  'Giúp Bim chọn đáp án viết đúng chính tả nhé:',
  'Khi viết bài văn, em cần viết từ nào cho đúng?',
  'Trong các cách viết dưới đây, đâu là từ đúng?',
];

const cachedPools = new Map<Grade, Question[]>();

function buildFriendlySpellHint(item: SpellItem): string {
  const r = item.rule.toLowerCase();
  if (r.includes('đứng trước')) {
    return `Mẹo dễ nhớ: Chỉ trước i, e, ê mới viết k, gh, ngh; còn trước a, o, ô, ơ, u, ư luôn viết c, g, ng (${item.rule})!`;
  }
  if (r.includes('thanh hỏi') || r.includes('thanh ngã')) {
    return `Mẹo dấu thanh: Dấu hỏi (?) đọc giọng trầm xuống rồi đi lên nhẹ; dấu ngã (~) đọc cao và nhấn nhẹ ở giữa. Con đọc to từng từ xem từ nào đúng nghĩa "${item.meaning}" nhé!`;
  }
  if (r.includes('s và x') || r.includes('x và s')) {
    return `Mẹo phát âm: Âm "s" đọc cong đầu lưỡi (như ngôi sao, dòng sông); âm "x" đọc nhẹ không cong lưỡi (như xe đạp, xinh xắn). Đọc to từ chỉ "${item.meaning}" nhé!`;
  }
  if (r.includes('tr và ch') || r.includes('ch và tr')) {
    return `Mẹo phát âm: Âm "tr" đọc cong lưỡi (như mặt trăng, con trâu); âm "ch" đọc nhẹ (như chăm chỉ, chú chó). Đọc chậm từ chỉ "${item.meaning}" nhé!`;
  }
  if (r.includes('l và n') || r.includes('n và l')) {
    return `Mẹo phát âm: Âm "l" cong đầu lưỡi chạm vòm miệng (như lá cây, lấp lánh); âm "n" đặt thẳng lưỡi (như nồi cơm, nắng ấm).`;
  }
  if (r.includes('ươn') || r.includes('ân')) {
    return `Mẹo vần cuối: Vần có chữ "g" ở cuối (ương, âng) đọc ngân vang mở miệng hơn vần kết thúc bằng "n" (ươn, ân).`;
  }
  return `Mẹo nhớ từ: Đọc chậm từng tiếng và ghép từ chỉ "${item.meaning}" vào một câu quen thuộc để nhận ra cách viết đúng nhé!`;
}

function buildContextualAntonymHint(pair: PairItem, answerWord: string, givenWord: string): string {
  const escaped = answerWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const masked = pair.explain.replace(new RegExp(escaped, 'gi'), '___');
  if (masked !== pair.explain) {
    return `Gợi ý ngữ cảnh: ${masked}`;
  }
  return `Trái nghĩa là hai từ ngược nhau (như sáng ↔ tối). Nghĩ xem từ nào có nghĩa ngược hẳn với "${givenWord}" nhé!`;
}

function buildContextualSynonymHint(pair: PairItem, givenWord: string): string {
  const otherWord = pair.a === givenWord ? pair.b : pair.a;
  const escapedOther = otherWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const maskedExplain = pair.explain.replace(new RegExp(escapedOther, 'gi'), '___');
  if (maskedExplain !== pair.explain) {
    return `Gợi ý dễ hiểu: ${maskedExplain}`;
  }
  return `Thử đặt "${givenWord}" vào một câu quen thuộc rồi xem trong 4 đáp án, từ nào thay vào câu đó mà nghĩa vẫn giữ nguyên nhé!`;
}

function buildGradePool(grade: Grade): Question[] {
  const cached = cachedPools.get(grade);
  if (cached) return cached;

  const rng = createRng(`vn-v2-pool-g${grade}`);
  const pool: Question[] = [];
  const seenPrompts = new Set<string>();

  const pushUnique = (q: Omit<Question, 'id'>) => {
    const optSig = Array.isArray(q.options) ? [...q.options].sort().join('|') : '';
    const key = `${q.prompt.trim()}||${optSig}`;
    if (seenPrompts.has(key)) return;
    seenPrompts.add(key);
    pool.push({ ...q, id: `vnv2-g${grade}-${pool.length + 1}` });
  };

  const spells = SPELL_ITEMS[grade];
  const antonyms = ANTONYM_PAIRS[grade];
  const synonyms = SYNONYM_PAIRS[grade];
  const wordClasses = WORD_CLASS_ITEMS[grade];
  const idioms = IDIOM_ITEMS[grade];
  const clozes = CLOZE_ITEMS[grade];

  // 1. Chính tả đa dạng ngữ cảnh (mỗi từ sinh 4 dạng câu hỏi khác nhau hoàn toàn về prompt)
  spells.forEach((item, idx) => {
    const alt1 = spells[(idx + 3) % spells.length].bad;
    const alt2 = spells[(idx + 7) % spells.length].bad;
    const goodAlt1 = spells[(idx + 5) % spells.length].good;
    const goodAlt2 = spells[(idx + 11) % spells.length].good;
    const goodAlt3 = spells[(idx + 13) % spells.length].good;

    // Dạng 1A: Chọn từ viết đúng giữa good và bad kèm nghĩa
    pushUnique({
      type: 'choice',
      prompt: `Từ nào viết ĐÚNG chính tả với nghĩa "${item.meaning}"?`,
      options: rng.shuffle([item.good, item.bad, alt1, alt2]),
      correctAnswer: item.good,
      hint: buildFriendlySpellHint(item),
      explanation: `"${item.good}" viết đúng chính tả (${item.rule}) và có nghĩa là ${item.meaning}.`,
      speechLang: 'vi-VN',
    });

    // Dạng 1B: Tìm từ viết SAI chính tả trong nhóm 4 từ
    pushUnique({
      type: 'choice',
      prompt: `Trong nhóm từ "${item.bad}, ${goodAlt1}, ${goodAlt2}, ${goodAlt3}", từ nào viết SAI chính tả?`,
      options: rng.shuffle([item.bad, goodAlt1, goodAlt2, goodAlt3]),
      correctAnswer: item.bad,
      hint: `Có 3 từ viết đúng nghĩa quen thuộc, chỉ có 1 từ mắc lỗi ở chỗ ${item.rule}. Đọc chậm từng từ để phát hiện nhé!`,
      explanation: `Từ viết sai là "${item.bad}", cần sửa lại thành "${item.good}" (${item.rule}).`,
      speechLang: 'vi-VN',
    });

    // Dạng 1C: Sửa lỗi chính tả trực tiếp
    pushUnique({
      type: 'choice',
      prompt: `Từ "${item.bad}" đang bị viết sai chính tả. Cách sửa đúng là gì?`,
      options: rng.shuffle([item.good, item.bad, goodAlt1, alt1]),
      correctAnswer: item.good,
      hint: buildFriendlySpellHint(item),
      explanation: `Sửa "${item.bad}" thành "${item.good}" (nghĩa là ${item.meaning}).`,
      speechLang: 'vi-VN',
    });

    // Dạng 1D: Giải nghĩa từ vựng
    const wrongMeanings = [
      spells[(idx + 2) % spells.length].meaning,
      spells[(idx + 6) % spells.length].meaning,
      spells[(idx + 10) % spells.length].meaning,
    ].filter((m) => m !== item.meaning);
    if (wrongMeanings.length === 3) {
      pushUnique({
        type: 'choice',
        prompt: `Từ "${item.good}" có nghĩa là gì?`,
        options: rng.shuffle([item.meaning, ...wrongMeanings]),
        correctAnswer: item.meaning,
        hint: `Thử đặt một câu có từ "${item.good}" trong đời sống hằng ngày rồi đối chiếu với 4 ý bên dưới nhé!`,
        explanation: `"${item.good}" có nghĩa là: ${item.meaning}.`,
        speechLang: 'vi-VN',
      });
    }

    // Dạng 1E: Hoàn thành câu với từ đúng chính tả
    const prefix = EXTRA_SPELL_CONTEXTS[idx % EXTRA_SPELL_CONTEXTS.length];
    pushUnique({
      type: 'choice',
      prompt: `${prefix} (Gợi ý: ${item.meaning})`,
      options: rng.shuffle([item.good, item.bad, alt1, alt2]),
      correctAnswer: item.good,
      hint: buildFriendlySpellHint(item),
      explanation: `Đáp án đúng là "${item.good}" (nghĩa: ${item.meaning}).`,
      speechLang: 'vi-VN',
    });
  });

  // 2. Từ trái nghĩa (2 chiều A->B và B->A + nhận diện cặp trái nghĩa)
  antonyms.forEach((pair, idx) => {
    const d1 = antonyms[(idx + 2) % antonyms.length].b;
    const d2 = antonyms[(idx + 5) % antonyms.length].a;
    const d3 = antonyms[(idx + 8) % antonyms.length].b;
    const opts1 = Array.from(new Set([pair.b, d1, d2, d3])).slice(0, 4);
    if (opts1.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Từ nào TRÁI NGHĨA với từ "${pair.a}"?`,
        options: rng.shuffle(opts1),
        correctAnswer: pair.b,
        hint: buildContextualAntonymHint(pair, pair.b, pair.a),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }

    const e1 = antonyms[(idx + 3) % antonyms.length].a;
    const e2 = antonyms[(idx + 6) % antonyms.length].b;
    const e3 = antonyms[(idx + 9) % antonyms.length].a;
    const opts2 = Array.from(new Set([pair.a, e1, e2, e3])).slice(0, 4);
    if (opts2.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Từ nào có nghĩa ngược lại với "${pair.b}"?`,
        options: rng.shuffle(opts2),
        correctAnswer: pair.a,
        hint: buildContextualAntonymHint(pair, pair.a, pair.b),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }

    // Câu đặt trong cặp
    pushUnique({
      type: 'choice',
      prompt: `Điền từ trái nghĩa thích hợp vào chỗ trống: "${pair.a}" trái nghĩa với "___".`,
      options: rng.shuffle(opts1.length === 4 ? opts1 : [pair.b, 'bình thường', 'giống nhau', 'tương tự']),
      correctAnswer: pair.b,
      hint: buildContextualAntonymHint(pair, pair.b, pair.a),
      explanation: pair.explain,
      speechLang: 'vi-VN',
    });
  });

  // 3. Từ đồng nghĩa (2 chiều A->B và B->A)
  synonyms.forEach((pair, idx) => {
    const d1 = antonyms[idx % antonyms.length].b;
    const d2 = synonyms[(idx + 2) % synonyms.length].b;
    const d3 = synonyms[(idx + 4) % synonyms.length].a;
    const opts1 = Array.from(new Set([pair.b, d1, d2, d3])).slice(0, 4);
    if (opts1.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Từ nào CÙNG NGHĨA (đồng nghĩa) với từ "${pair.a}"?`,
        options: rng.shuffle(opts1),
        correctAnswer: pair.b,
        hint: buildContextualSynonymHint(pair, pair.a),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }

    const e1 = antonyms[(idx + 1) % antonyms.length].a;
    const e2 = synonyms[(idx + 3) % synonyms.length].a;
    const e3 = synonyms[(idx + 5) % synonyms.length].b;
    const opts2 = Array.from(new Set([pair.a, e1, e2, e3])).slice(0, 4);
    if (opts2.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Em có thể thay thế từ "${pair.b}" bằng từ đồng nghĩa nào dưới đây?`,
        options: rng.shuffle(opts2),
        correctAnswer: pair.a,
        hint: buildContextualSynonymHint(pair, pair.b),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }
  });

  // 4. Từ loại (Lớp 1–3 theo SGK GDPT 2018: Từ chỉ sự vật / hoạt động / đặc điểm; Lớp 4–5: Danh từ / Động từ / Tính từ)
  const formatKindLabel = (kind: WordClassItem['kind']): string => {
    if (grade >= 4) return kind;
    if (kind === 'Danh từ') return 'Từ chỉ sự vật';
    if (kind === 'Động từ') return 'Từ chỉ hoạt động';
    return 'Từ chỉ đặc điểm';
  };
  const allKindOptions =
    grade >= 4
      ? (['Danh từ', 'Động từ', 'Tính từ'] as const)
      : (['Từ chỉ sự vật', 'Từ chỉ hoạt động', 'Từ chỉ đặc điểm'] as const);

  wordClasses.forEach((item, idx) => {
    const kindLabel = formatKindLabel(item.kind);
    pushUnique({
      type: 'choice',
      prompt:
        grade >= 4
          ? `Trong câu "${item.context}", từ "${item.word}" thuộc từ loại nào?`
          : `Trong câu "${item.context}", từ "${item.word}" thuộc nhóm từ nào?`,
      options: rng.shuffle([...allKindOptions]),
      correctAnswer: kindLabel,
      hint:
        grade >= 4
          ? 'Danh từ chỉ sự vật; Động từ chỉ hoạt động; Tính từ chỉ đặc điểm, tính chất.'
          : 'Từ chỉ sự vật gọi tên người/vật; Từ chỉ hoạt động nêu việc làm; Từ chỉ đặc điểm tả màu sắc, tính chất.',
      explanation: item.explain,
      speechLang: 'vi-VN',
    });

    const otherKinds = wordClasses.filter((w) => w.kind !== item.kind);
    if (otherKinds.length >= 3) {
      const dist = [
        otherKinds[idx % otherKinds.length].word,
        otherKinds[(idx + 1) % otherKinds.length].word,
        otherKinds[(idx + 2) % otherKinds.length].word,
      ];
      const opts = Array.from(new Set([item.word, ...dist]));
      if (opts.length === 4) {
        pushUnique({
          type: 'choice',
          prompt: `Trong 4 từ "${opts.join(', ')}", từ nào là ${kindLabel.toLowerCase()}?`,
          options: rng.shuffle(opts),
          correctAnswer: item.word,
          hint:
            item.kind === 'Danh từ'
              ? 'Tìm từ chỉ người, vật, hiện tượng.'
              : item.kind === 'Động từ'
              ? 'Tìm từ chỉ hoạt động, trạng thái.'
              : 'Tìm từ chỉ đặc điểm, tính chất.',
          explanation: item.explain,
          speechLang: 'vi-VN',
        });
      }
    }
  });

  // 5. Thành ngữ, tục ngữ (Điền từ + Giải nghĩa)
  idioms.forEach((item, idx) => {
    const full = `${item.prefix} ${item.missing}${item.suffix ? ' ' + item.suffix : ''}`.trim();
    pushUnique({
      type: 'choice',
      prompt: `Điền từ còn thiếu vào câu tục ngữ/thành ngữ: "${item.prefix} ___${item.suffix ? ' ' + item.suffix : ''}"`,
      options: rng.shuffle([item.missing, ...item.distractors]),
      correctAnswer: item.missing,
      hint: `Câu này có ý nghĩa: ${item.meaning}.`,
      explanation: `Câu đầy đủ là "${full}", khuyên chúng ta ${item.meaning}.`,
      speechLang: 'vi-VN',
    });

    const wrongMeanings = [
      idioms[(idx + 1) % idioms.length].meaning,
      idioms[(idx + 2) % idioms.length].meaning,
      idioms[(idx + 3) % idioms.length].meaning,
    ].filter((m) => m !== item.meaning);
    if (wrongMeanings.length === 3) {
      pushUnique({
        type: 'choice',
        prompt: `Câu "${full}" khuyên nhủ điều gì?`,
        options: rng.shuffle([item.meaning, ...wrongMeanings]),
        correctAnswer: item.meaning,
        hint: 'Đọc kỹ hình ảnh ẩn dụ trong câu để hiểu lời khuyên của ông cha.',
        explanation: `"${full}" mang ý nghĩa: ${item.meaning}.`,
        speechLang: 'vi-VN',
      });
    }
  });

  // 6. Điền từ vào câu có ngữ cảnh
  clozes.forEach((item) => {
    pushUnique({
      type: 'choice',
      prompt: `Chọn từ thích hợp điền vào chỗ trống: "${item.sentence}"`,
      options: rng.shuffle([item.answer, ...item.distractors]),
      correctAnswer: item.answer,
      hint: item.hint,
      explanation: item.explain,
      speechLang: 'vi-VN',
    });
  });

  // 7. Mở rộng thêm câu luyện ghép tiếng / đặt câu / dấu câu / ngữ cảnh để vượt mốc 460+ câu độc nhất mỗi lớp
  const punctuationScenarios: Array<{ text: string; mark: '.' | '?' | '!'; why: string }> = [
    { text: 'Hôm nay trời nắng đẹp quá', mark: '!', why: 'Câu bộc lộ cảm xúc ngạc nhiên, khen ngợi nên dùng dấu chấm than (!).' },
    { text: 'Bạn đã làm xong bài tập chưa', mark: '?', why: 'Câu dùng để hỏi thông tin nên cuối câu đặt dấu chấm hỏi (?).' },
    { text: 'Em rất thích đọc truyện cổ tích', mark: '.', why: 'Câu kể lại một sự việc bình thường nên cuối câu đặt dấu chấm (.).' },
    { text: 'Cậu có muốn đi thư viện cùng tớ không', mark: '?', why: 'Đây là câu hỏi ý kiến bạn nên dùng dấu chấm hỏi (?).' },
    { text: 'Ôi, bức tranh bạn vẽ thật là tuyệt vời', mark: '!', why: 'Câu có từ cảm thán "Ôi" bộc lộ sự khen ngợi nên dùng dấu chấm than (!).' },
    { text: 'Mỗi buổi sáng, em đều tập thể dục ngoài sân', mark: '.', why: 'Câu kể lại thói quen hằng ngày nên dùng dấu chấm (.).' },
    { text: 'Vì sao lá cây lại có màu xanh nhỉ', mark: '?', why: 'Câu nêu thắc mắc "Vì sao" nên cuối câu đặt dấu chấm hỏi (?).' },
    { text: 'Chà, vườn hoa mùa xuân rực rỡ làm sao', mark: '!', why: 'Câu cảm thán bộc lộ niềm vui nên dùng dấu chấm than (!).' },
    { text: 'Bố đưa em đi tham quan bảo tàng vào chủ nhật', mark: '.', why: 'Câu kể lại sự việc đã hoặc sẽ diễn ra nên dùng dấu chấm (.).' },
    { text: 'Ai là người trực nhật lớp mình hôm nay', mark: '?', why: 'Câu dùng từ để hỏi "Ai" nên cuối câu đặt dấu chấm hỏi (?).' },
  ];

  const subjectsByGrade: Record<Grade, string[]> = {
    1: ['Bé Na', 'Bạn Bi', 'Em Lan', 'Bé Minh', 'Bạn An', 'Em Hoa'],
    2: ['Bạn Mai', 'Bạn Hùng', 'Em Thảo', 'Bạn Khoa', 'Bé Linh', 'Bạn Nam'],
    3: ['Bạn Tuấn', 'Bạn Chi', 'Em Quân', 'Bạn Vy', 'Bạn Đức', 'Em Ngọc'],
    4: ['Bạn Huy', 'Bạn Trang', 'Em Phong', 'Bạn Yến', 'Bạn Long', 'Em Phương'],
    5: ['Bạn Khánh', 'Bạn Nhi', 'Em Thành', 'Bạn Uyên', 'Bạn Bảo', 'Em Hân'],
  };
  const names = subjectsByGrade[grade];

  punctuationScenarios.forEach((sc, idx) => {
    const who = names[idx % names.length];
    pushUnique({
      type: 'choice',
      prompt: `${who} viết câu: "${sc.text}". Cuối câu này nên đặt dấu câu nào cho đúng?`,
      options: rng.shuffle(['.', '?', '!']),
      correctAnswer: sc.mark,
      hint: 'Câu kể dùng dấu chấm (.), câu hỏi dùng dấu chấm hỏi (?), câu cảm dùng dấu chấm than (!).',
      explanation: sc.why,
      speechLang: 'vi-VN',
    });
  });

  antonyms.forEach((pair, i) => {
    const name = names[i % names.length];
    const d1 = antonyms[(i + 1) % antonyms.length].b;
    const d2 = antonyms[(i + 3) % antonyms.length].a;
    const d3 = antonyms[(i + 5) % antonyms.length].b;
    const opts = Array.from(new Set([pair.b, d1, d2, d3])).slice(0, 4);
    if (opts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `${name} muốn tìm từ trái nghĩa với "${pair.a}" để viết đoạn văn. ${name} nên chọn từ nào?`,
        options: rng.shuffle(opts),
        correctAnswer: pair.b,
        hint: buildContextualAntonymHint(pair, pair.b, pair.a),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }
  });

  synonyms.forEach((pair, i) => {
    const name = names[(i + 2) % names.length];
    const d1 = antonyms[(i + 2) % antonyms.length].b;
    const d2 = synonyms[(i + 1) % synonyms.length].b;
    const d3 = synonyms[(i + 3) % synonyms.length].a;
    const opts = Array.from(new Set([pair.b, d1, d2, d3])).slice(0, 4);
    if (opts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `${name} muốn tránh lặp từ "${pair.a}" trong bài văn. Từ đồng nghĩa nào thay thế được?`,
        options: rng.shuffle(opts),
        correctAnswer: pair.b,
        hint: buildContextualSynonymHint(pair, pair.a),
        explanation: pair.explain,
        speechLang: 'vi-VN',
      });
    }
  });

  spells.forEach((item, i) => {
    const name = names[i % names.length];
    const alt1 = spells[(i + 4) % spells.length].bad;
    const alt2 = spells[(i + 9) % spells.length].bad;
    pushUnique({
      type: 'choice',
      prompt: `${name} đang chép chính tả từ có nghĩa "${item.meaning}". ${name} cần viết thế nào mới đúng?`,
      options: rng.shuffle([item.good, item.bad, alt1, alt2]),
      correctAnswer: item.good,
      hint: buildFriendlySpellHint(item),
      explanation: `Cách viết đúng là "${item.good}" (${item.rule}).`,
      speechLang: 'vi-VN',
    });

    const gAlt1 = spells[(i + 2) % spells.length].good;
    const gAlt2 = spells[(i + 6) % spells.length].good;
    pushUnique({
      type: 'choice',
      prompt: `Trong bài của ${name} có các từ: "${item.bad}", "${gAlt1}", "${gAlt2}". Từ nào cần sửa lỗi chính tả?`,
      options: rng.shuffle([item.bad, gAlt1, gAlt2]),
      correctAnswer: item.bad,
      hint: `Có 2 từ viết đúng và 1 từ viết sai ở chỗ ${item.rule}. Đọc to từng từ để tìm từ sai nhé!`,
      explanation: `"${item.bad}" viết sai, phải sửa thành "${item.good}".`,
      speechLang: 'vi-VN',
    });
  });

  // Bổ sung câu phân biệt số tiếng trong từ (từ đơn / từ ghép) cho tất cả các từ trong SPELL_ITEMS & ANTONYM_PAIRS
  spells.forEach((item) => {
    const words = item.good.split(' ');
    if (words.length === 2) {
      pushUnique({
        type: 'choice',
        prompt: `Từ "${item.good}" gồm mấy tiếng ghép lại?`,
        options: rng.shuffle(['1 tiếng', '2 tiếng', '3 tiếng', '4 tiếng']),
        correctAnswer: '2 tiếng',
        hint: `Đọc chậm từng tiếng trong "${item.good}" rồi đếm nhé.`,
        explanation: `"${item.good}" gồm 2 tiếng là "${words[0]}" và "${words[1]}".`,
        speechLang: 'vi-VN',
      });
    }
  });

  // Bổ sung câu nhận diện tiếng đầu / vần / thanh điệu của từng từ trong SPELL_ITEMS
  spells.forEach((item, i) => {
    const firstWord = item.good.split(' ')[0];
    const secondWord = item.good.split(' ')[1];
    if (secondWord) {
      const otherWords = [
        spells[(i + 1) % spells.length].good.split(' ')[1] || 'cây',
        spells[(i + 3) % spells.length].good.split(' ')[1] || 'nhà',
        spells[(i + 5) % spells.length].good.split(' ')[1] || 'hoa',
      ];
      const opts = Array.from(new Set([secondWord, ...otherWords]));
      if (opts.length === 4) {
        pushUnique({
          type: 'choice',
          prompt: `Ghép tiếng "${firstWord}" với tiếng nào dưới đây để tạo thành từ có nghĩa "${item.meaning}"?`,
          options: rng.shuffle(opts),
          correctAnswer: secondWord,
          hint: `Thử ghép "${firstWord}" với từng đáp án rồi đọc to lên nhé.`,
          explanation: `Ghép "${firstWord}" + "${secondWord}" ta được từ "${item.good}" (${item.meaning}).`,
          speechLang: 'vi-VN',
        });
      }
    }
  });

  // Bổ sung câu nhận diện cặp từ trái nghĩa / đồng nghĩa trong 4 cặp (tự nhiên, không kèm mã nội bộ)
  const antonymGroupPrompts = [
    'Cặp từ nào dưới đây là cặp từ TRÁI NGHĨA?',
    'Em hãy chọn cặp từ có nghĩa TRÁI NGƯỢC nhau:',
    'Trong các cặp từ sau, đâu là cặp từ TRÁI NGHĨA?',
    'Giúp Bim tìm đúng cặp từ TRÁI NGHĨA dưới đây nhé:',
  ];
  for (let i = 0; i < antonyms.length; i++) {
    const target = antonyms[i];
    const pairStr = `${target.a} – ${target.b}`;
    const w1 = `${synonyms[i % synonyms.length].a} – ${synonyms[i % synonyms.length].b}`;
    const w2 = `${synonyms[(i + 1) % synonyms.length].a} – ${synonyms[(i + 1) % synonyms.length].b}`;
    const w3 = `${synonyms[(i + 2) % synonyms.length].a} – ${synonyms[(i + 2) % synonyms.length].b}`;
    const opts = Array.from(new Set([pairStr, w1, w2, w3]));
    if (opts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: antonymGroupPrompts[i % antonymGroupPrompts.length],
        options: rng.shuffle(opts),
        correctAnswer: pairStr,
        hint: 'Ba cặp là hai từ giống nghĩa nhau, chỉ có 1 cặp gồm hai từ NGƯỢC NGHĨA nhau (như cao – thấp, nhanh – chậm)!',
        explanation: target.explain,
        speechLang: 'vi-VN',
      });
    }
  }

  const synonymGroupPrompts = [
    'Cặp từ nào dưới đây là cặp từ ĐỒNG NGHĨA (cùng nghĩa)?',
    'Em hãy chọn cặp từ có nghĩa GIỐNG hoặc GẦN GIỐNG nhau:',
    'Trong các cặp từ sau, đâu là cặp từ ĐỒNG NGHĨA?',
    'Giúp Bim tìm đúng cặp từ ĐỒNG NGHĨA dưới đây nhé:',
  ];
  for (let i = 0; i < synonyms.length; i++) {
    const target = synonyms[i];
    const pairStr = `${target.a} – ${target.b}`;
    const w1 = `${antonyms[i % antonyms.length].a} – ${antonyms[i % antonyms.length].b}`;
    const w2 = `${antonyms[(i + 2) % antonyms.length].a} – ${antonyms[(i + 2) % antonyms.length].b}`;
    const w3 = `${antonyms[(i + 4) % antonyms.length].a} – ${antonyms[(i + 4) % antonyms.length].b}`;
    const opts = Array.from(new Set([pairStr, w1, w2, w3]));
    if (opts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: synonymGroupPrompts[i % synonymGroupPrompts.length],
        options: rng.shuffle(opts),
        correctAnswer: pairStr,
        hint: 'Ba cặp là hai từ ngược nghĩa nhau, chỉ có 1 cặp gồm hai từ CÙNG NGHĨA nhau (có thể thay thế cho nhau)!',
        explanation: target.explain,
        speechLang: 'vi-VN',
      });
    }
  }

  // Bổ sung thêm câu luyện đọc hiểu quy tắc chính tả & từ vựng riêng theo lớp để đạt >= 450 câu độc nhất mỗi lớp
  spells.forEach((item, idx) => {
    const altGood1 = spells[(idx + 1) % spells.length].good;
    const altGood2 = spells[(idx + 4) % spells.length].good;
    const altGood3 = spells[(idx + 8) % spells.length].good;
    const opts = Array.from(new Set([item.good, altGood1, altGood2, altGood3]));
    if (opts.length === 4) {
      pushUnique({
        type: 'choice',
        prompt: `Trong các từ "${opts.join(', ')}", từ nào mang nghĩa "${item.meaning}"?`,
        options: rng.shuffle(opts),
        correctAnswer: item.good,
        hint: `Đọc kỹ nghĩa "${item.meaning}" để chọn đúng từ tương ứng.`,
        explanation: `"${item.good}" có nghĩa là ${item.meaning}.`,
        speechLang: 'vi-VN',
      });
    }

    const firstWord = item.good.split(' ')[0];
    const secondWord = item.good.split(' ')[1];
    if (secondWord) {
      const otherFirsts = [
        spells[(idx + 2) % spells.length].good.split(' ')[0] || 'con',
        spells[(idx + 5) % spells.length].good.split(' ')[0] || 'cái',
        spells[(idx + 9) % spells.length].good.split(' ')[0] || 'ngôi',
      ];
      const fOpts = Array.from(new Set([firstWord, ...otherFirsts]));
      if (fOpts.length === 4) {
        pushUnique({
          type: 'choice',
          prompt: `Điền tiếng đứng trước "${secondWord}" để tạo thành từ có nghĩa "${item.meaning}": ___ ${secondWord}`,
          options: rng.shuffle(fOpts),
          correctAnswer: firstWord,
          hint: `Nhớ lại từ ghép chỉ "${item.meaning}" (${item.rule}).`,
          explanation: `Ghép "${firstWord}" với "${secondWord}" ta được từ đúng "${item.good}".`,
          speechLang: 'vi-VN',
        });
      }
    }
  });

  // Thêm câu phân biệt từ đúng/sai dạng tình huống kiểm tra bài
  spells.forEach((item, idx) => {
    if (pool.length >= 460) return;
    const who = names[(idx + 3) % names.length];
    pushUnique({
      type: 'choice',
      prompt: `Khi kiểm tra vở của ${who}, từ "${item.good}" hay "${item.bad}" viết đúng chính tả?`,
      options: rng.shuffle([item.good, item.bad]),
      correctAnswer: item.good,
      hint: buildFriendlySpellHint(item),
      explanation: `"${item.good}" viết đúng chính tả (${item.rule}).`,
      speechLang: 'vi-VN',
    });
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

export function getVietnameseV2Pool(grade: Grade): Question[] {
  return buildGradePool(grade);
}

export function generateVietnameseV2Questions(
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
        id: `v2-vn-g${grade}-s${stageNumber}-q${i + 1}`,
      });
    }
    return results;
  }

  const rng = createRng(`vn-v2-dyn-g${grade}-s${stageNumber}-${attemptSeed}`);
  const offset = Math.floor(rng.next() * pool.length);
  const step = 7; // coprime-like stride for varied topic mix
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
      id: `v2-vn-g${grade}-s${stageNumber}-q${results.length + 1}-${String(attemptSeed).slice(-5)}`,
      options: base.options ? rng.shuffle(base.options) : undefined,
    });
  }
  return results;
}
