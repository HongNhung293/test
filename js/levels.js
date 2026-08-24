/* Dữ liệu và nội dung các màn chơi. Tách riêng để giáo viên dễ điều chỉnh. */
const LEVELS = [
  {
    id: 1,
    mapTitle: "Training Data",
    title: "Robot chưa biết gì!",
    icon: "🏷️",
    summary: "Gắn nhãn dữ liệu để dạy robot phân loại.",
    tutorial: "Kéo một vật vào đúng nhóm. Trên điện thoại, chạm vật rồi chạm nhóm muốn đặt.",
    xp: 100,
    quiz: {
      question: "Label (nhãn) có vai trò gì?",
      options: ["Cho AI biết dữ liệu thuộc nhóm nào", "Làm robot chạy nhanh hơn", "Trang trí dữ liệu"],
      correct: 0,
      explanation: "Label là nhãn con người gắn cho dữ liệu, giúp AI biết mỗi ví dụ thuộc nhóm nào."
    },
    objects: [
      { id: "apple", emoji: "🍎", name: "Táo", group: "fruit" },
      { id: "banana", emoji: "🍌", name: "Chuối", group: "fruit" },
      { id: "orange", emoji: "🍊", name: "Cam", group: "fruit" },
      { id: "carrot", emoji: "🥕", name: "Cà rốt", group: "other" },
      { id: "car", emoji: "🚗", name: "Ô tô", group: "other" },
      { id: "bus", emoji: "🚌", name: "Xe buýt", group: "other" },
      { id: "bike", emoji: "🚲", name: "Xe đạp", group: "other" },
      { id: "strawberry", emoji: "🍓", name: "Dâu", group: "fruit" },
      { id: "broccoli", emoji: "🥦", name: "Bông cải", group: "other" },
      { id: "grape", emoji: "🍇", name: "Nho", group: "fruit" },
      { id: "pear", emoji: "🍐", name: "Lê", group: "fruit" },
      { id: "ball", emoji: "⚽", name: "Bóng", group: "other" },
      { id: "watermelon", emoji: "🍉", name: "Dưa hấu", group: "fruit" },
      { id: "book", emoji: "📘", name: "Sách", group: "other" }
    ]
  },
  {
    id: 2,
    mapTitle: "Train Your AI",
    title: "AI học từ ví dụ",
    icon: "🧠",
    summary: "Chọn mẫu mèo và chó để huấn luyện AI.",
    tutorial: "Chọn từ 8–12 mẫu đa dạng, có cả mèo lẫn chó, rồi nhấn TRAIN AI.",
    xp: 200,
    quiz: {
      question: "AI làm gì với các ví dụ training?",
      options: ["Tìm các pattern (mẫu) chung", "Hiểu thế giới như con người", "Luôn ghi nhớ chính xác mọi thứ"],
      correct: 0,
      explanation: "AI tìm pattern trong các đặc điểm đã thấy. Nó không hiểu mèo hay chó giống như con người."
    },
    animals: [
      { id:"c1", label:"cat", emoji:"🐱", name:"Mèo Mây", ears:"nhọn", size:"nhỏ", fur:"dài" },
      { id:"c2", label:"cat", emoji:"🐈", name:"Mèo Mun", ears:"nhọn", size:"nhỏ", fur:"ngắn" },
      { id:"c3", label:"cat", emoji:"🐱", name:"Mèo Cam", ears:"nhọn", size:"vừa", fur:"ngắn" },
      { id:"c4", label:"cat", emoji:"🐈‍⬛", name:"Mèo Đen", ears:"nhọn", size:"vừa", fur:"dài" },
      { id:"c5", label:"cat", emoji:"🐱", name:"Mèo Ta", ears:"tròn", size:"nhỏ", fur:"ngắn" },
      { id:"c6", label:"cat", emoji:"🐈", name:"Mèo Lớn", ears:"nhọn", size:"lớn", fur:"dài" },
      { id:"d1", label:"dog", emoji:"🐶", name:"Cún Nâu", ears:"cụp", size:"nhỏ", fur:"ngắn" },
      { id:"d2", label:"dog", emoji:"🐕", name:"Chó Vàng", ears:"cụp", size:"lớn", fur:"ngắn" },
      { id:"d3", label:"dog", emoji:"🐩", name:"Poodle", ears:"cụp", size:"nhỏ", fur:"dài" },
      { id:"d4", label:"dog", emoji:"🐕‍🦺", name:"Chó Dẫn Đường", ears:"cụp", size:"lớn", fur:"dài" },
      { id:"d5", label:"dog", emoji:"🐶", name:"Cún Tai Nhọn", ears:"nhọn", size:"lớn", fur:"ngắn" },
      { id:"d6", label:"dog", emoji:"🐕", name:"Chó Ta", ears:"tròn", size:"vừa", fur:"ngắn" }
    ],
    tests: [
      { id:"t1", label:"cat", emoji:"🐱", name:"Mẫu A", ears:"nhọn", size:"nhỏ", fur:"dài" },
      { id:"t2", label:"dog", emoji:"🐕", name:"Mẫu B", ears:"cụp", size:"lớn", fur:"ngắn" },
      { id:"t3", label:"dog", emoji:"🐩", name:"Mẫu C", ears:"cụp", size:"nhỏ", fur:"dài" },
      { id:"t4", label:"cat", emoji:"🐈", name:"Mẫu D", ears:"nhọn", size:"vừa", fur:"ngắn" },
      { id:"t5", label:"dog", emoji:"🐶", name:"Mẫu E", ears:"nhọn", size:"lớn", fur:"ngắn" }
    ]
  },
  {
    id: 3,
    mapTitle: "AI Detective",
    title: "AI đang nhìn vào điều gì?",
    icon: "🔎",
    summary: "Điều tra đặc điểm AI dùng để dự đoán.",
    tutorial: "Quan sát dataset, so sánh các đặc điểm rồi chọn feature mà AI có thể dùng nhiều nhất.",
    xp: 300,
    quiz: {
      question: "Feature trong AI là gì?",
      options: ["Đặc điểm của dữ liệu", "Tên của robot", "Kết quả cuối trò chơi"],
      correct: 0,
      explanation: "Feature là đặc điểm AI có thể quan sát, như tai, kích thước hay độ dài lông."
    },
    dataset: [
      { emoji:"🐱", name:"Animal A", ears:"nhọn", size:"nhỏ", fur:"dài", color:"vàng", label:"CAT" },
      { emoji:"🐕", name:"Animal B", ears:"cụp", size:"lớn", fur:"ngắn", color:"vàng", label:"DOG" },
      { emoji:"🐈‍⬛", name:"Animal C", ears:"nhọn", size:"vừa", fur:"ngắn", color:"đen", label:"CAT" },
      { emoji:"🐩", name:"Animal D", ears:"cụp", size:"nhỏ", fur:"dài", color:"trắng", label:"DOG" },
      { emoji:"🐱", name:"Animal E", ears:"nhọn", size:"nhỏ", fur:"ngắn", color:"trắng", label:"CAT" }
    ],
    detectiveOptions: ["Tai", "Màu sắc", "Kích thước", "Độ dài lông"],
    correctDetective: 0
  },
  {
    id: 4,
    mapTitle: "Hack The AI",
    title: "Bạn có đánh lừa được AI?",
    icon: "⚡",
    summary: "Tìm lỗ hổng do training data thiên lệch.",
    tutorial: "Nhấn HACK THE AI để thử một dữ liệu khác với những gì robot từng thấy, rồi sửa dataset.",
    xp: 400,
    quiz: {
      question: "Data bias xảy ra khi nào?",
      options: ["Dữ liệu không đủ đa dạng hoặc thiên lệch", "Robot hết pin", "Có quá nhiều màu trên màn hình"],
      correct: 0,
      explanation: "Dataset thiếu đa dạng có thể khiến AI học quy luật sai và dự đoán thiên lệch."
    }
  },
  {
    id: 5,
    mapTitle: "Human vs AI",
    title: "Ai nên quyết định?",
    icon: "🤝",
    summary: "Cân nhắc trách nhiệm của AI và con người.",
    tutorial: "Mỗi tình huống có nhiều góc nhìn. Hãy chọn vai trò hợp lý nhất cho AI và đọc giải thích.",
    xp: 600,
    quiz: {
      question: "Ai chịu trách nhiệm khi dùng AI cho quyết định quan trọng?",
      options: ["Con người và tổ chức sử dụng AI", "Chỉ chiếc máy", "Không ai cả"],
      correct: 0,
      explanation: "Con người vẫn phải kiểm tra, giải thích và chịu trách nhiệm với cách AI được sử dụng."
    },
    scenarios: [
      { icon:"📺", title:"Gợi ý video", text:"Netflix hoặc YouTube gợi ý video bạn có thể thích.", best:"ai", risk:1, explanation:"AI phù hợp để tự động gợi ý theo sở thích. Bạn vẫn có thể bỏ qua hoặc điều chỉnh gợi ý." },
      { icon:"🩻", title:"Đọc ảnh X-quang", text:"AI phát hiện vùng bất thường để giúp bác sĩ chẩn đoán.", best:"support", risk:3, explanation:"AI có thể hỗ trợ phân tích nhanh, nhưng bác sĩ cần kiểm tra và đưa ra quyết định y tế." },
      { icon:"🏫", title:"Phạt học sinh", text:"Hệ thống chọn học sinh nào sẽ bị phạt dựa trên dữ liệu hành vi.", best:"human", risk:3, explanation:"Đây là quyết định ảnh hưởng trực tiếp tới một người. Con người cần xem bối cảnh, lắng nghe và chịu trách nhiệm." },
      { icon:"🎵", title:"Gợi ý bài hát", text:"Ứng dụng tạo playlist dựa trên những bài bạn đã nghe.", best:"ai", risk:1, explanation:"AI có thể tự động gợi ý vì rủi ro thấp. Người nghe luôn là người chọn có bật bài đó hay không." },
      { icon:"🏦", title:"Xét khoản vay", text:"AI đánh giá dữ liệu để quyết định một người có được vay tiền.", best:"support", risk:3, explanation:"AI có thể hỗ trợ phân tích, nhưng dữ liệu có thể thiên lệch. Con người phải kiểm tra, giải thích và có cơ chế khiếu nại." },
      { icon:"✍️", title:"Ý tưởng câu chuyện", text:"AI gợi ý nhân vật và tình tiết cho bài viết sáng tạo.", best:"support", risk:1, explanation:"AI là công cụ gợi ý hữu ích, còn con người chọn lọc, sáng tạo và chịu trách nhiệm về tác phẩm." }
    ]
  }
];

window.AI_TRAINER_LEVELS = LEVELS;
